import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// Realtime giả: ghi lại kênh tạo ra, để test việc tải riêng và dọn kênh của watchTableChanges.
const realtime = vi.hoisted(() => {
  type StatusCallback = (status: string) => void;
  class FakeChannel {
    readonly tables: string[] = [];
    onChange: (() => void) | null = null;
    onStatus: StatusCallback | null = null;
    readonly name: string;
    constructor(name: string) {
      this.name = name;
    }
    on(_type: string, filter: { table: string }, callback: () => void) {
      this.tables.push(filter.table);
      this.onChange = callback;
      return this;
    }
    subscribe(callback: StatusCallback) {
      this.onStatus = callback;
      return this;
    }
  }
  const state = {
    failNextLoad: false,
    channels: [] as FakeChannel[],
    removed: [] as FakeChannel[],
  };
  class FakeRealtimeClient {
    constructor() {
      if (state.failNextLoad) {
        state.failNextLoad = false;
        throw new Error('chunk failed');
      }
    }
    setAuth = async () => {};
    channel(name: string) {
      const channel = new FakeChannel(name);
      state.channels.push(channel);
      return channel;
    }
    removeChannel = async (channel: FakeChannel) => {
      state.removed.push(channel);
      return 'ok';
    };
  }
  return { state, FakeRealtimeClient };
});

vi.mock('@supabase/realtime-js', () => ({ RealtimeClient: realtime.FakeRealtimeClient }));
vi.mock('@supabase/auth-js', () => ({
  AuthClient: class {
    getSession = async () => ({ data: { session: null } });
    onAuthStateChange = () => ({ data: { subscription: { unsubscribe: () => {} } } });
  },
}));

async function loadModule() {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefgh.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  return import('./supabase');
}

async function settle() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

beforeEach(() => {
  realtime.state.channels.length = 0;
  realtime.state.removed.length = 0;
  realtime.state.failNextLoad = false;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('watchTableChanges', () => {
  test('listens to the tables, reports when live, and removes the channel on cleanup', async () => {
    const { watchTableChanges } = await loadModule();
    const onChange = vi.fn();
    const onStatus = vi.fn();

    const stop = watchTableChanges(
      'admin-orders',
      [{ table: 'orders' }, { table: 'refunds' }],
      onChange,
      onStatus,
    );
    await vi.waitFor(() => expect(realtime.state.channels).toHaveLength(1));
    const [channel] = realtime.state.channels;
    channel!.onStatus!('SUBSCRIBED');
    channel!.onChange!();
    stop();

    expect(channel!.tables).toEqual(['orders', 'refunds']);
    expect(onStatus).toHaveBeenCalledWith(true);
    expect(onChange).toHaveBeenCalledOnce();
    expect(realtime.state.removed).toEqual([channel]);
  });

  test('ignores events that arrive after cleanup', async () => {
    const { watchTableChanges } = await loadModule();
    const onChange = vi.fn();
    const onStatus = vi.fn();

    const stop = watchTableChanges(
      'order-1',
      [{ table: 'orders', filter: 'id=eq.1' }],
      onChange,
      onStatus,
    );
    await vi.waitFor(() => expect(realtime.state.channels).toHaveLength(1));
    stop();
    realtime.state.channels[0]!.onStatus!('SUBSCRIBED');
    realtime.state.channels[0]!.onChange!();

    expect(onStatus).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('opens no channel when cleaned up before Realtime finished loading', async () => {
    const { watchTableChanges } = await loadModule();

    const stop = watchTableChanges('order-1', [{ table: 'orders' }], vi.fn());
    stop();
    await settle();

    expect(realtime.state.channels).toHaveLength(0);
  });

  test('only warns when Realtime cannot load, and tries again next time', async () => {
    const { watchTableChanges } = await loadModule();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    realtime.state.failNextLoad = true;

    watchTableChanges('order-1', [{ table: 'orders' }], vi.fn());
    await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
    watchTableChanges('order-1', [{ table: 'orders' }], vi.fn());

    await vi.waitFor(() => expect(realtime.state.channels).toHaveLength(1));
  });
});

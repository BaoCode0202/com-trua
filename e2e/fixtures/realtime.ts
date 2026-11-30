import type { BrowserContext, WebSocketRoute } from '@playwright/test';

// Realtime giả (giao thức Phoenix v2 của realtime-js: mảng [join_ref, ref, topic, event, payload]).
// Nhận join và trả về id cho từng bộ lọc postgres_changes, trả lời heartbeat, và cho test đẩy một
// thay đổi xuống mọi kênh đang nghe bảng đó.

type PhoenixMessage = [string | null, string | null, string, string, Record<string, unknown>];

interface ChangeFilter {
  event: string;
  schema: string;
  table: string;
  filter?: string;
}

interface Binding {
  socket: WebSocketRoute;
  topic: string;
  joinRef: string | null;
  filters: (ChangeFilter & { id: number })[];
}

const REALTIME_URL = /\/realtime\/v1\/websocket/;

export class FakeRealtime {
  private bindings: Binding[] = [];
  private nextId = 1;

  async attach(context: BrowserContext): Promise<void> {
    await context.routeWebSocket(REALTIME_URL, (socket) => {
      socket.onMessage((message) => this.receive(socket, String(message)));
      socket.onClose(() => {
        this.bindings = this.bindings.filter((binding) => binding.socket !== socket);
      });
    });
  }

  /** Các kênh đang nghe (VD "realtime:order-<id>", "realtime:admin-orders"). */
  get topics(): string[] {
    return this.bindings.map((binding) => binding.topic);
  }

  /** Đẩy một UPDATE của `table` xuống mọi kênh nghe bảng đó. */
  emitChange(table: string, record: Record<string, unknown>): number {
    let sent = 0;
    for (const binding of this.bindings) {
      const ids = binding.filters.filter((f) => f.table === table).map((f) => f.id);
      if (ids.length === 0) continue;
      const payload = {
        ids,
        data: {
          type: 'UPDATE',
          schema: 'public',
          table,
          commit_timestamp: new Date().toISOString(),
          columns: [],
          record,
          old_record: {},
          errors: null,
        },
      };
      this.send(binding.socket, [
        binding.joinRef,
        null,
        binding.topic,
        'postgres_changes',
        payload,
      ]);
      sent += 1;
    }
    return sent;
  }

  private receive(socket: WebSocketRoute, raw: string): void {
    let message: PhoenixMessage;
    try {
      message = JSON.parse(raw) as PhoenixMessage;
    } catch {
      return;
    }
    if (!Array.isArray(message)) return;
    const [joinRef, ref, topic, event, payload] = message;
    if (event === 'phx_join') {
      this.join(socket, message);
      return;
    }
    if (event === 'phx_leave') {
      this.bindings = this.bindings.filter((b) => !(b.socket === socket && b.topic === topic));
    }
    // heartbeat, access_token, phx_leave: chỉ cần trả lời "ok".
    void payload;
    this.send(socket, [joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]);
  }

  private join(socket: WebSocketRoute, [joinRef, ref, topic, , payload]: PhoenixMessage): void {
    const config = (payload.config ?? {}) as { postgres_changes?: ChangeFilter[] };
    const filters = (config.postgres_changes ?? []).map((filter) => ({
      ...filter,
      id: this.nextId++,
    }));
    this.bindings.push({ socket, topic, joinRef, filters });
    this.send(socket, [
      joinRef,
      ref,
      topic,
      'phx_reply',
      { status: 'ok', response: { postgres_changes: filters } },
    ]);
  }

  private send(socket: WebSocketRoute, message: PhoenixMessage): void {
    socket.send(JSON.stringify(message));
  }
}

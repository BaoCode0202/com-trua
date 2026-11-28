import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { postToDiscord } from './discord';

const WEBHOOK = 'https://discord.com/api/webhooks/123456/SECRETTOKEN';

let warn: MockInstance<typeof console.warn>;

function loggedText(): string {
  return warn.mock.calls.map((call) => call.map((part) => String(part)).join(' ')).join('\n');
}

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('postToDiscord', () => {
  test('sends the content with mentions disabled', async () => {
    // Arrange
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    const outcome = await postToDiscord(WEBHOOK, 'Xin chào');

    // Assert
    expect(outcome).toBe('sent');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(WEBHOOK);
    expect(JSON.parse(String(init.body))).toEqual({
      content: 'Xin chào',
      allowed_mentions: { parse: [] },
      flags: 4,
    });
  });

  test('trims whitespace pasted around the webhook secret', async () => {
    // Arrange
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    await postToDiscord(`  ${WEBHOOK}\n`, 'Xin chào');

    // Assert
    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe(WEBHOOK);
  });

  test('skips quietly when no webhook is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await postToDiscord(undefined, 'x')).toBe('skipped');
    expect(await postToDiscord('   ', 'x')).toBe('skipped');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('reports a rejected message without logging the webhook URL', async () => {
    // Arrange
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('bad', { status: 400 })),
    );

    // Act
    const outcome = await postToDiscord(WEBHOOK, 'x');

    // Assert
    expect(outcome).toBe('failed');
    expect(loggedText()).toContain('400');
    expect(loggedText()).not.toContain('SECRETTOKEN');
  });

  test('never logs the webhook URL, even when the fetch error message contains it', async () => {
    // Arrange: URL gõ sai (thiếu https://) làm fetch báo lỗi có kèm nguyên URL.
    const malformed = 'discord.com/api/webhooks/123456/SECRETTOKEN';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError(`Failed to parse URL from ${malformed}`);
      }),
    );

    // Act
    const outcome = await postToDiscord(malformed, 'x');

    // Assert
    expect(outcome).toBe('failed');
    expect(loggedText()).not.toContain('SECRETTOKEN');
    expect(loggedText()).toContain('TypeError');
  });
});

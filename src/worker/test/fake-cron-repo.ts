import { vi } from 'vitest';
import type { Json } from '@shared/db.types';
import type { CronRepository, CronSettings, ReconcileOutcome } from '../services/cron-repository';

/** Repository giả cho test cron: mặc định không có gì để làm; ghi đè từng hàm khi cần. */
export function createFakeCronRepo<T extends Partial<CronRepository>>(
  overrides: T = {} as T,
  settings: Partial<CronSettings> = {},
) {
  const defaults = {
    expireOverdueOrders: vi.fn(async () => 0),
    closeDueMenus: vi.fn(async () => []),
    paidOrdersOfMenu: vi.fn(async () => []),
    readSettings: vi.fn(async (): Promise<CronSettings> => ({
      deliveryTime: '12:00:00',
      shopAccountNo: '0123456789',
      ...settings,
    })),
    claimClosingReminders: vi.fn(async () => []),
    claimClosingAnnouncements: vi.fn(async () => []),
    claimNewRefunds: vi.fn(async () => []),
    releaseClaims: vi.fn<CronRepository['releaseClaims']>(async () => {}),
    existingSepayIds: vi.fn(async () => new Set<number>()),
    reconcileTransaction: vi.fn<(raw: Json) => Promise<ReconcileOutcome>>(async () => ({
      result: 'no_order',
      orderCode: null,
    })),
    existingOrderCodes: vi.fn(async () => new Set<string>()),
    claimForeignAccountAlerts: vi.fn(async (ids: readonly number[]) => [...ids]),
  } satisfies CronRepository;
  // Giữ kiểu vi.fn của cả hàm mặc định lẫn hàm ghi đè, để test đọc được `.mock`.
  return { ...defaults, ...overrides };
}

export const CRON_ENV = {
  APP_URL: 'https://app.example',
  DISCORD_WEBHOOK_PUBLIC: 'https://discord.example/api/webhooks/1/public',
  DISCORD_WEBHOOK_ADMIN: 'https://discord.example/api/webhooks/2/admin',
  SEPAY_API_TOKEN: 'sepay-token',
} as unknown as Env;

/** Nội dung các tin đã gửi tới một webhook Discord (fetch đã bị thay bằng vi.fn). */
export function discordMessages(fetchMock: ReturnType<typeof vi.fn>, webhookUrl: string): string[] {
  return fetchMock.mock.calls
    .filter(([url]) => String(url) === webhookUrl)
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)).content as string);
}

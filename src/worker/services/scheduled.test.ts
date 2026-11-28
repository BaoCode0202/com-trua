import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CRON_ENV, createFakeCronRepo } from '../test/fake-cron-repo';
import { runScheduledJobs } from './scheduled';

/** 10:05 giờ VN: không phải phút đối soát. */
const AT_10_05 = Date.parse('2026-11-30T03:05:00Z');
/** 10:15 giờ VN: phút đối soát. */
const AT_10_15 = Date.parse('2026-11-30T03:15:00Z');

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('runScheduledJobs', () => {
  test('runs every step and leaves reconciliation for the quarter hour', async () => {
    // Arrange
    const repo = createFakeCronRepo();
    const fetchTransactions = vi.fn(async () => []);

    // Act
    await runScheduledJobs(CRON_ENV, AT_10_05, { repo, fetchTransactions });

    // Assert
    expect(repo.expireOverdueOrders).toHaveBeenCalledOnce();
    expect(repo.closeDueMenus).toHaveBeenCalledOnce();
    expect(repo.claimClosingReminders).toHaveBeenCalledOnce();
    expect(repo.claimNewRefunds).toHaveBeenCalledOnce();
    expect(fetchTransactions).not.toHaveBeenCalled();
  });

  test('reconciles the last 2 hours (Vietnam time) on the quarter hour', async () => {
    const repo = createFakeCronRepo();
    const fetchTransactions = vi.fn(async () => []);

    await runScheduledJobs(CRON_ENV, AT_10_15, { repo, fetchTransactions });

    expect(fetchTransactions).toHaveBeenCalledWith('sepay-token', '2026-11-30 08:15:00');
  });

  test('keeps going after a failing step, then fails the run naming that step', async () => {
    const repo = createFakeCronRepo({
      closeDueMenus: vi.fn(async () => {
        throw new Error('Cron: close_due_menus lỗi: connection refused');
      }),
    });

    const run = runScheduledJobs(CRON_ENV, AT_10_05, { repo });

    await expect(run).rejects.toThrow('Cron lỗi ở: chốt mâm');
    expect(repo.claimClosingReminders).toHaveBeenCalledOnce();
    expect(repo.claimNewRefunds).toHaveBeenCalledOnce();
  });
});

import { describe, expect, test } from 'vitest';
import { createFakeDb, type FakeResult } from '../test/fake-db';
import { runScheduledJobs } from './scheduled';

describe('runScheduledJobs', () => {
  test('expires overdue orders and reports how many', async () => {
    // Arrange
    const fake = createFakeDb({ rpc: (): FakeResult => ({ data: 2, error: null }) });

    // Act
    const expired = await runScheduledJobs({} as Env, fake.getDb);

    // Assert
    expect(expired).toBe(2);
    expect(fake.rpc).toHaveBeenCalledWith('expire_overdue_orders');
  });

  test('fails the cron run when the database call fails', async () => {
    const fake = createFakeDb({
      rpc: (): FakeResult => ({ data: null, error: { message: 'connection refused' } }),
    });

    await expect(runScheduledJobs({} as Env, fake.getDb)).rejects.toThrow('connection refused');
  });
});

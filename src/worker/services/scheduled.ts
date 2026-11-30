import {
  announceClosedMenus,
  announceNewRefunds,
  closeDueMenus,
  remindClosing,
  type CronContext,
} from './cron-jobs';
import { createCronRepository, type CronRepository } from './cron-repository';
import type { FetchLike } from '../lib/google-sheets';
import { isReconcileTick, reconcileSepay, type FetchTransactions } from './reconcile';
import { isSheetsBackupTick, runSheetsBackup } from './sheets-backup';
import { createSheetsRepository, type SheetsRepository } from './sheets-repository';
import { adminDb, type GetAdminDb } from './supabase';

// Cron `*/5` (PLAN mục 12). Thứ tự: cho đơn quá hạn hết hạn → chốt mâm → báo chốt mâm (Discord)
// → nhắc sắp chốt → báo dòng hoàn mới → đối soát SePay (phút chia hết cho 15) → sao lưu Google Sheet
// (giờ 2:00 sáng giờ VN, ghi tới hết hôm qua, Phase 12). Mỗi bước chạy riêng: một bước
// lỗi không chặn các bước sau, nhưng cả lượt vẫn báo thất bại để thấy trong log của Worker.

interface CronStep {
  name: string;
  run: (ctx: CronContext) => Promise<unknown>;
}

/** Thay được trong test: repository giả, hoặc client database giả, và cách gọi SePay API. */
export interface ScheduledDeps {
  repo?: CronRepository;
  getDb?: GetAdminDb;
  fetchTransactions?: FetchTransactions;
  sheetsRepo?: SheetsRepository;
  /** fetch gọi Google (token, Sheets API). */
  fetchGoogle?: FetchLike;
}

function stepsFor(now: Date, deps: ScheduledDeps): CronStep[] {
  const steps: CronStep[] = [
    { name: 'hết hạn đơn', run: ({ repo }) => repo.expireOverdueOrders() },
    { name: 'chốt mâm', run: closeDueMenus },
    { name: 'báo chốt mâm', run: announceClosedMenus },
    { name: 'nhắc chốt', run: remindClosing },
    { name: 'báo dòng hoàn', run: announceNewRefunds },
  ];
  if (isReconcileTick(now)) {
    steps.push({
      name: 'đối soát SePay',
      run: (ctx) => reconcileSepay(ctx, deps.fetchTransactions),
    });
  }
  if (isSheetsBackupTick(now)) {
    steps.push({
      name: 'sao lưu Google Sheet',
      run: ({ env }) =>
        runSheetsBackup({
          repo: deps.sheetsRepo ?? createSheetsRepository((deps.getDb ?? adminDb)(env)),
          env,
          now,
          fetchImpl: deps.fetchGoogle,
        }),
    });
  }
  return steps;
}

/** Một lượt cron. `scheduledTime`: mốc giờ cron được lên lịch (ms). */
export async function runScheduledJobs(
  env: Env,
  scheduledTime: number,
  deps: ScheduledDeps = {},
): Promise<void> {
  const now = new Date(scheduledTime);
  const repo = deps.repo ?? createCronRepository((deps.getDb ?? adminDb)(env));
  const ctx: CronContext = { repo, env, now };

  const failed: string[] = [];
  for (const step of stepsFor(now, deps)) {
    try {
      await step.run(ctx);
    } catch (error) {
      failed.push(step.name);
      console.error(
        `Cron lỗi ở bước "${step.name}":`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  if (failed.length > 0) throw new Error(`Cron lỗi ở: ${failed.join(', ')}`);
}

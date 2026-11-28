import { dishSummary, simulatedPaidCount, totalPortions } from '@shared/shop-summary';
import {
  buildClosingReminderMessage,
  buildMenuClosedMessage,
  buildRefundsMessage,
  buildShopSummaryMessage,
} from '../lib/cron-messages';
import type { ClosedMenu, CronRepository } from './cron-repository';
import { postToDiscord } from './discord';

// Các bước báo tin của cron (PLAN mục 12, 13). Việc cần báo được "nhận" trong database trước (mỗi
// thứ một lần, kể cả khi hai lượt cron chồng nhau), rồi mới gửi Discord. Chưa cấu hình webhook thì
// không nhận gì (cấu hình xong vẫn báo được); gửi không được thì trả lại để lượt sau gửi lại.

export interface CronContext {
  repo: CronRepository;
  env: Env;
  /** Giờ cron được lên lịch (controller.scheduledTime). */
  now: Date;
}

/** Mỗi lượt báo tối đa chừng này dòng hoàn; còn nữa thì lượt sau (5 phút) báo tiếp. */
export const REFUNDS_PER_RUN = 10;
const MS_PER_MINUTE = 60_000;

export function hasWebhook(url: string | undefined): boolean {
  return Boolean(url?.trim());
}

/** Chốt các menu tới giờ (đổi sang 'closed'). Báo tin ở bước announceClosedMenus. */
export async function closeDueMenus({ repo }: CronContext): Promise<number> {
  return (await repo.closeDueMenus()).length;
}

/** Giờ giao trong Cài đặt; đọc lỗi thì bỏ vế "Cơm về lúc", không làm hỏng tin. */
async function deliveryTimeOrNull(repo: CronRepository): Promise<string | null> {
  try {
    return (await repo.readSettings()).deliveryTime;
  } catch (error) {
    console.warn('Không đọc được giờ giao, báo chốt mâm không kèm giờ:', errorText(error));
    return null;
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Báo một mâm vừa chốt. Trả về false khi bảng gửi quán chưa tới được `#com-admin`. */
async function announceClosedMenu({ repo, env }: CronContext, menu: ClosedMenu): Promise<boolean> {
  const orders = await repo.paidOrdersOfMenu(menu.id);
  const summary = dishSummary(orders);
  const sent = await postToDiscord(
    env.DISCORD_WEBHOOK_ADMIN,
    buildShopSummaryMessage({
      menuDate: menu.menuDate,
      summary,
      simulatedCount: simulatedPaidCount(orders),
      appUrl: env.APP_URL,
    }),
  );
  if (sent !== 'sent') return false;

  // Tin chung chỉ gửi sau khi bảng gửi quán đã tới admin (báo lại sẽ không gửi trùng tin chung).
  const portions = totalPortions(summary);
  if (portions > 0) {
    const deliveryTime = await deliveryTimeOrNull(repo);
    await postToDiscord(
      env.DISCORD_WEBHOOK_PUBLIC,
      buildMenuClosedMessage({ portions, deliveryTime }),
    );
  }
  return true;
}

/**
 * Mâm HÔM NAY đã chốt mà chưa báo: gửi `#com-admin` bảng gửi quán, rồi `#com-trua` số suất (không
 * ai đặt thì thôi). Menu ngày cũ còn sót thì không báo. Lỗi đọc dữ liệu hay gửi Discord thì trả
 * lại để lượt sau báo lại. Trả về số mâm đã báo.
 */
export async function announceClosedMenus(ctx: CronContext): Promise<number> {
  if (!hasWebhook(ctx.env.DISCORD_WEBHOOK_ADMIN)) return 0;
  const menus = await ctx.repo.claimClosingAnnouncements();
  let announced = 0;
  let failure: unknown = null;
  for (const menu of menus) {
    try {
      if (await announceClosedMenu(ctx, menu)) {
        announced += 1;
        continue;
      }
    } catch (error) {
      failure = error;
    }
    await ctx.repo.releaseClaims('closing', [menu.id]);
  }
  if (failure) throw failure;
  return announced;
}

/** "⏰ Còn N phút là chốt mâm!" cho mâm hôm nay còn 5–15 phút (database chọn, mỗi mâm một lần). */
export async function remindClosing({ repo, env, now }: CronContext): Promise<number> {
  if (!hasWebhook(env.DISCORD_WEBHOOK_PUBLIC)) return 0;
  const menus = await repo.claimClosingReminders();
  let reminded = 0;
  for (const menu of menus) {
    const minutesLeft = Math.max(
      1,
      Math.round((Date.parse(menu.closesAt) - now.getTime()) / MS_PER_MINUTE),
    );
    const sent = await postToDiscord(
      env.DISCORD_WEBHOOK_PUBLIC,
      buildClosingReminderMessage({ minutesLeft, appUrl: env.APP_URL }),
    );
    if (sent === 'sent') reminded += 1;
    else await repo.releaseClaims('reminder', [menu.id]);
  }
  return reminded;
}

/** Báo `#com-admin` các dòng hoàn mới (gộp một tin). Trả về số dòng đã báo. */
export async function announceNewRefunds({ repo, env }: CronContext): Promise<number> {
  if (!hasWebhook(env.DISCORD_WEBHOOK_ADMIN)) return 0;
  const refunds = await repo.claimNewRefunds(REFUNDS_PER_RUN);
  if (refunds.length === 0) return 0;
  const sent = await postToDiscord(
    env.DISCORD_WEBHOOK_ADMIN,
    buildRefundsMessage(refunds, env.APP_URL),
  );
  if (sent !== 'sent') {
    await repo.releaseClaims(
      'refund',
      refunds.map((refund) => refund.id),
    );
    return 0;
  }
  return refunds.length;
}

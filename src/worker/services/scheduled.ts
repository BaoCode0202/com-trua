import { adminDb, type GetAdminDb } from './supabase';

/**
 * Việc của cron `*\/5` (PLAN mục 12). Hiện chỉ cho đơn quá hạn thanh toán hết hạn để trả suất và
 * gỡ chặn "1 đơn chờ/người" (Baro duyệt làm sớm ở Phase 5). Chốt menu, báo Discord, đối soát
 * làm ở Phase 9. Mọi lỗi (kể cả thiếu cấu hình) thành promise bị từ chối, để lần chạy cron đó
 * hiện là thất bại trong log của Worker.
 *
 * Trả về số đơn vừa hết hạn.
 */
export async function runScheduledJobs(env: Env, getDb: GetAdminDb = adminDb): Promise<number> {
  const { data, error } = await getDb(env).rpc('expire_overdue_orders');
  if (error) throw new Error(`Cron: expire_overdue_orders lỗi: ${error.message}`);
  return data;
}

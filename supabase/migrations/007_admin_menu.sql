-- =====================================================================
-- 007_admin_menu.sql — Publish và Chốt sớm menu (Phase 4, PLAN mục 10 và 15.6)
--   Worker gọi bằng service role sau khi đã kiểm tra quyền admin. Quy tắc (Baro duyệt 28/11/2026):
--   • Publish: chỉ menu nháp, chưa qua giờ chốt, có ít nhất một món đang bán.
--   • Chốt sớm: chỉ menu đang mở; giờ chốt về bây giờ, hạn trả tiền của các đơn đang chờ cũng
--     về bây giờ (như chốt đúng giờ: hạn trả tiền không bao giờ quá giờ chốt) và các đơn đó hết
--     hạn luôn (trả suất, hoàn phần đã chuyển thiếu), không đợi cron.
--   Mã lỗi: MENU_NOT_FOUND, MENU_NOT_DRAFT, MENU_PAST_CUTOFF, MENU_EMPTY, MENU_NOT_OPEN.
-- =====================================================================

create function publish_menu(p_menu_id bigint) returns daily_menus
language plpgsql security definer set search_path = public as $$
declare m daily_menus%rowtype;
begin
  select * into m from daily_menus where id = p_menu_id for update;
  if not found then raise exception 'MENU_NOT_FOUND'; end if;
  if m.status <> 'draft' then raise exception 'MENU_NOT_DRAFT'; end if;
  if m.closes_at <= now() then raise exception 'MENU_PAST_CUTOFF'; end if;
  if not exists (select 1 from daily_menu_items where menu_id = m.id and is_available) then
    raise exception 'MENU_EMPTY';
  end if;

  update daily_menus set status = 'published', published_at = now()
   where id = m.id
  returning * into m;
  return m;
end $$;

create function close_menu_early(p_menu_id bigint) returns daily_menus
language plpgsql security definer set search_path = public as $$
declare m daily_menus%rowtype;
begin
  select * into m from daily_menus where id = p_menu_id for update;
  if not found then raise exception 'MENU_NOT_FOUND'; end if;
  if m.status <> 'published' or m.closes_at <= now() then raise exception 'MENU_NOT_OPEN'; end if;

  update orders set payment_expires_at = now()
   where menu_id = m.id and status = 'pending_payment' and payment_expires_at > now();
  perform expire_overdue_orders();

  -- Trạng thái vẫn là 'published': cron (close_due_menus) chuyển sang 'closed' và báo Discord
  -- như chốt đúng giờ (PLAN mục 12).
  update daily_menus set closes_at = now()
   where id = m.id
  returning * into m;
  return m;
end $$;

revoke execute on function publish_menu(bigint) from public, anon, authenticated;
revoke execute on function close_menu_early(bigint) from public, anon, authenticated;
grant  execute on function publish_menu(bigint) to service_role;
grant  execute on function close_menu_early(bigint) to service_role;

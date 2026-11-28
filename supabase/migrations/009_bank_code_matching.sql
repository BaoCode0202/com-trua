-- =====================================================================
-- 009_bank_code_matching.sql — Khớp giao dịch SePay vào đơn chắc hơn (Phase 6)
--   001 lấy `code` SePay tách được, chỉ khi không có mới tìm trong nội dung. Mã đơn luôn là
--   "CM" + 6 ký tự, nhưng SePay tách theo "Cấu trúc mã thanh toán" (mặc định hậu tố 6–8 ký tự):
--   người chuyển gõ dính liền "CMA7K2Q9CHUYENTIEN" thì SePay trả "CMA7K2Q9CH", không khớp đơn
--   nào và tiền rơi vào mục "chưa khớp".
--   Nay:
--   • Ứng viên: mã SePay tách được (cắt về đúng "CM" + 6 ký tự), và mọi chuỗi "CM" + 6 ký tự
--     trong nội dung, xét ở TỪNG vị trí (bắt được cả mã nằm chồng, VD "CMCMA7K2Q9").
--   • Mã SePay khớp một đơn có thật → dùng đơn đó.
--   • Không thì: nội dung khớp đúng MỘT đơn có thật → dùng đơn đó; khớp từ hai đơn khác nhau trở
--     lên → không đoán (no_order), để admin gán tay, tránh ghi tiền nhầm đơn người khác.
--   Phần còn lại giữ nguyên như 001.
-- =====================================================================

create or replace function apply_bank_transaction(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id           bigint := (p->>'id')::bigint;
  v_amount       int    := (p->>'transferAmount')::int;
  v_content      text   := upper(coalesce(p->>'content', ''));
  v_sepay_code   text   := substring(upper(p->>'code') from 'CM[A-Z0-9]{6}');
  v_order_ids    uuid[];
  v_order_codes  text[];
  v_from_sepay   boolean;
  v_code         text;
  v_order_id     uuid;
  v_result       text;
begin
  -- Các đơn có thật khớp với ứng viên, mỗi đơn một dòng (giữ nguồn tốt nhất: mã SePay trước,
  -- rồi vị trí xuất hiện sớm nhất trong nội dung).
  select array_agg(m.id order by m.source, m.pos),
         array_agg(m.code order by m.source, m.pos),
         coalesce(bool_or(m.source = 0), false)
    into v_order_ids, v_order_codes, v_from_sepay
    from (
      select distinct on (o.id) o.id, o.code, c.source, c.pos
        from (
          select v_sepay_code as code, 0 as source, 0 as pos
          union all
          select substr(v_content, i, 8), 1, i
            from generate_series(1, greatest(length(v_content) - 7, 0)) as i
           where substr(v_content, i, 8) ~ '^CM[A-Z0-9]{6}$'
        ) c
        join orders o on o.code = c.code
       order by o.id, c.source, c.pos
    ) m;

  if v_from_sepay or coalesce(array_length(v_order_ids, 1), 0) = 1 then
    v_order_id := v_order_ids[1];
    v_code := v_order_codes[1];
  else
    -- Không khớp, hoặc nội dung nhắc tới nhiều đơn: vẫn lưu mã đoán được để admin dễ gán tay.
    v_code := coalesce(v_sepay_code,
                       substring(v_content from 'CM[A-Z0-9]{6}'),
                       nullif(upper(p->>'code'), ''));
  end if;

  -- Idempotent: SePay gửi lại cùng id thì bỏ qua
  insert into bank_transactions (sepay_id, code, content, amount, transaction_date,
                                 reference_code, match_status, raw)
  values (v_id, v_code, p->>'content', v_amount,
          ((p->>'transactionDate') || '+07')::timestamptz,   -- SePay gửi giờ VN, không kèm múi giờ
          p->>'referenceCode', 'processing', p)
  on conflict (sepay_id) do nothing;
  if not found then return 'duplicate'; end if;

  if v_order_id is null then
    v_result := 'no_order';   -- hiện ở tab "Giao dịch chưa khớp" để admin gán tay
  else
    v_result := apply_payment(v_order_id, v_amount, v_id);
  end if;

  update bank_transactions set order_id = v_order_id, match_status = v_result
   where sepay_id = v_id;
  return v_result;
end $$;

revoke execute on function apply_bank_transaction(jsonb) from public, anon, authenticated;
grant  execute on function apply_bank_transaction(jsonb) to service_role;

-- Kịch bản kiểm thử DB: chạy sau khi apply migrations. Mỗi NOTICE "OK ..." là một case pass; lỗi "FAIL ..." là case hỏng.
\set ON_ERROR_STOP 1
\set QUIET 1
-- Giờ ngân hàng ghi nhận giao dịch trong các kịch bản = bây giờ (giờ VN), như ngoài đời.
select to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') as tx_now \gset
-- 1. Chặn domain
do $$ begin
  begin insert into auth.users (id, email) values (gen_random_uuid(), 'a@gmail.com'); raise exception 'FAIL';
  exception when others then if sqlerrm not like 'Chỉ chấp nhận%' then raise exception 'FAIL 1: %', sqlerrm; end if;
    raise notice 'OK 1 gmail bị chặn: %', sqlerrm; end;
end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','Baro@TicketBox.vn','{"full_name":"Baro"}'),
 ('00000000-0000-0000-0000-000000000002','lan@ticketbox.vn','{"name":"Lan"}'),
 ('00000000-0000-0000-0000-000000000003','minh@ticketbox.vn','{}');
update profiles set role='admin' where email='baro@ticketbox.vn';
select email, full_name, role from profiles order by email;

-- 2. Menu + giờ chốt tự tính theo giờ VN
insert into dishes (name, default_price) values ('Cơm gà', 45000), ('Cá kho', 40000);
insert into daily_menus (menu_date) values ('2026-11-30');
select menu_date, closes_at at time zone 'Asia/Ho_Chi_Minh' as chot_gio_vn from daily_menus;
update daily_menus set closes_at = now() + interval '1 hour', status='published', published_at=now();
insert into daily_menu_items (menu_id, dish_id, price, quota)
  select 1, id, default_price, case when name='Cá kho' then 2 end from dishes;

-- 3. Đặt đơn, hết suất, idempotency, 1 đơn chờ/người
select code, total, status from create_order('00000000-0000-0000-0000-000000000002', 1,
  '[{"menu_item_id":2,"qty":2}]', 'đặt hộ Minh', 'k1') \gset lan_
\echo Lan order :lan_code total :lan_total
do $$ begin
  perform create_order('00000000-0000-0000-0000-000000000003', 1, '[{"menu_item_id":2,"qty":1}]', null, 'm1');
  raise exception 'FAIL 3';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 3a: %', sqlerrm; end $$;
select case when (select code from create_order('00000000-0000-0000-0000-000000000002',1,'[{"menu_item_id":2,"qty":2}]',null,'k1')) = :'lan_code'
  then 'OK 3b idempotent' else 'FAIL 3b' end;
do $$ begin
  perform create_order('00000000-0000-0000-0000-000000000002', 1, '[{"menu_item_id":1,"qty":1}]', null, 'k2');
  raise exception 'FAIL 3c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 3c: %', sqlerrm; end $$;
select id, taken, quota from daily_menu_items order by id;

-- 4. Thanh toán: thiếu → đủ → webhook trùng → trả trùng
select apply_bank_transaction(jsonb_build_object('id',1,'transferAmount',70000,'content','MBVCB '||:'lan_code'||' chuyen tien','transactionDate', :'tx_now')) as r1;
select apply_bank_transaction(jsonb_build_object('id',2,'transferAmount',10000,'code',:'lan_code','content','x','transactionDate', :'tx_now')) as r2;
select apply_bank_transaction(jsonb_build_object('id',2,'transferAmount',10000,'code',:'lan_code','content','x')) as r3_dup_webhook;
select apply_bank_transaction(jsonb_build_object('id',3,'transferAmount',80000,'content',lower(:'lan_code'))) as r4_paid_twice;
select code, status, paid_amount from orders;

-- 5. Minh đặt, hết hạn, tiền về muộn
select code from create_order('00000000-0000-0000-0000-000000000003', 1, '[{"menu_item_id":1,"qty":1}]', null, 'm2') \gset minh_
update orders set payment_expires_at = now() - interval '1 second' where code = :'minh_code';
select expire_overdue_orders() as expired_count;
select apply_bank_transaction(jsonb_build_object('id',4,'transferAmount',45000,'content',:'minh_code')) as r5_late;

-- 6. Giao dịch không khớp → admin gán tay vào đơn mới
select apply_bank_transaction(jsonb_build_object('id',5,'transferAmount',45000,'content','tien com')) as r6;
select code from create_order('00000000-0000-0000-0000-000000000003', 1, '[{"menu_item_id":1,"qty":1}]', null, 'm3') \gset minh2_
select admin_assign_transaction(5, lower(:'minh2_code')) as r6_assign;

-- 7. Lan hủy: chưa có STK nhận hoàn → chặn; có rồi → hủy + hoàn + trả suất
do $$ begin
  perform cancel_order('00000000-0000-0000-0000-000000000002', (select id from orders where user_id='00000000-0000-0000-0000-000000000002'));
  raise exception 'FAIL 7';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 7a: %', sqlerrm; end $$;
update profiles set refund_bank_code='970422', refund_account_no='0123456789', refund_account_name='NGUYEN THI LAN' where email='lan@ticketbox.vn';
select status, cancelled_by from cancel_order('00000000-0000-0000-0000-000000000002', (select id from orders where user_id='00000000-0000-0000-0000-000000000002'));
select id, taken from daily_menu_items order by id;
select r.reason, r.amount, r.to_account_no, o.code from refunds r left join orders o on o.id=r.order_id order by r.id;
select sepay_id, match_status from bank_transactions order by 1;
select * from menu_item_summary;

-- 8. RLS
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002', false);
select 'lan sees orders' as t, count(*) from orders;
select 'lan sees bank_tx' as t, count(*) from bank_transactions;
update profiles set refund_account_no='9990001' where id = auth.uid();
do $$ begin update profiles set role='admin' where id = auth.uid(); raise exception 'FAIL 8a';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 8a: %', sqlerrm; end $$;
do $$ begin perform create_order(auth.uid(), 1, '[]', null, 'x'); raise exception 'FAIL 8b';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 8b: %', sqlerrm; end $$;
do $$ begin insert into dishes(name, default_price) values ('hack', 1); raise exception 'FAIL 8c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 8c: %', sqlerrm; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001', false);
select 'admin sees orders' as t, count(*) from orders;
select 'admin sees bank_tx' as t, count(*) from bank_transactions;
insert into dishes(name, default_price) values ('Canh chua', 15000);
reset role;
-- Chuẩn bị cho 8g–8i (migration 005): một menu của hôm qua và một menu của hôm nay (giờ VN), mỗi menu một món riêng.
insert into daily_menus (menu_date, status) values
  ((now() at time zone 'Asia/Ho_Chi_Minh')::date - 1, 'closed'),
  ((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'published')
  on conflict (menu_date) do nothing;
insert into dishes (name, default_price) values ('Món hôm qua', 30000), ('Món hôm nay', 30000);
insert into daily_menu_items (menu_id, dish_id, price)
  select m.id, d.id, d.default_price from daily_menus m join dishes d
    on (d.name = 'Món hôm qua' and m.menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1)
    or (d.name = 'Món hôm nay' and m.menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date);
select id as past_menu_id from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1 \gset
set role anon;
do $$ begin perform count(*) from orders; raise exception 'FAIL 8d';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 8d anon không đọc được orders: %', sqlerrm; end $$;
select case when (select count(*) from daily_menus where status = 'draft') = 0 then 'OK 8e anon chỉ thấy menu đã publish' else 'FAIL 8e' end;
select case when has_column_privilege('anon', 'settings', 'bank_account_no', 'select') then 'FAIL 8f' else 'OK 8f anon không đọc được số tài khoản' end;
select case when (select count(*) from daily_menus where menu_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date) = 0 then 'OK 8g anon không thấy menu ngày cũ' else 'FAIL 8g' end;
select case when (select count(*) from daily_menu_items where menu_id = :past_menu_id) = 0 and (select count(*) from dishes where name = 'Món hôm qua') = 0 then 'OK 8h anon không thấy món của menu ngày cũ' else 'FAIL 8h' end;
select case when (select count(*) from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date) = 1 and (select count(*) from dishes where name = 'Món hôm nay') = 1 then 'OK 8i anon thấy menu hôm nay và món của nó' else 'FAIL 8i' end;
reset role;
-- 8j: bảng tạo sau migration 005 không tự mở quyền cho khách chưa đăng nhập
create table zz_default_privilege_probe (id int);
select case when has_table_privilege('anon', 'zz_default_privilege_probe', 'select') then 'FAIL 8j' else 'OK 8j bảng mới không tự mở cho anon' end;
drop table zz_default_privilege_probe;

-- 10. Phí dịch vụ khi hủy / hết hạn (migration 006). Chạy TRƯỚC mục 9 vì cần menu còn mở.
--     Món 1 (Cơm gà) 45.000đ + phí 2.000đ = 47.000đ mỗi đơn.
update settings set service_fee = 2000;
update profiles set refund_bank_code='970422', refund_account_no='111222333', refund_account_name='BARO' where email='baro@ticketbox.vn';
-- 10a. Người đặt tự hủy đơn đã trả đủ: hoàn tiền món, không hoàn phí
select id, code, total from create_order('00000000-0000-0000-0000-000000000001', 1, '[{"menu_item_id":1,"qty":1}]', null, 'f1') \gset f1_
select apply_bank_transaction(jsonb_build_object('id',101,'transferAmount',47000,'content',:'f1_code')) as f1_pay;
select status as f1_status from cancel_order('00000000-0000-0000-0000-000000000001', :'f1_id');
select case when :f1_total = 47000 and (select sum(amount) from refunds where order_id = :'f1_id') = 45000 then 'OK 10a tự hủy đơn đã trả: hoàn 45.000, giữ phí 2.000' else 'FAIL 10a' end;
-- 10b. Admin hủy (VD quán báo hết món): hoàn cả phí
select id, code from create_order('00000000-0000-0000-0000-000000000001', 1, '[{"menu_item_id":1,"qty":1}]', null, 'f2') \gset f2_
select apply_bank_transaction(jsonb_build_object('id',102,'transferAmount',47000,'content',:'f2_code')) as f2_pay;
select status as f2_status from admin_cancel_order(:'f2_id', 'quán báo hết món');
select case when (select sum(amount) from refunds where order_id = :'f2_id') = 47000 then 'OK 10b admin hủy: hoàn đủ 47.000 gồm cả phí' else 'FAIL 10b' end;
-- 10c. Chuyển thiếu rồi hết hạn: hoàn phần đã chuyển trừ phí
select id, code from create_order('00000000-0000-0000-0000-000000000001', 1, '[{"menu_item_id":1,"qty":1}]', null, 'f3') \gset f3_
select apply_bank_transaction(jsonb_build_object('id',103,'transferAmount',30000,'content',:'f3_code')) as f3_pay;
update orders set payment_expires_at = now() - interval '1 second' where id = :'f3_id';
select expire_overdue_orders() as f3_expired;
select case when (select sum(amount) from refunds where order_id = :'f3_id') = 28000 then 'OK 10c chuyển thiếu hết hạn: hoàn 28.000 (đã trừ phí)' else 'FAIL 10c' end;
-- 10d. Chuyển ít hơn cả phí rồi hết hạn: không hoàn gì
select id, code from create_order('00000000-0000-0000-0000-000000000001', 1, '[{"menu_item_id":1,"qty":1}]', null, 'f4') \gset f4_
select apply_bank_transaction(jsonb_build_object('id',104,'transferAmount',1500,'content',:'f4_code')) as f4_pay;
update orders set payment_expires_at = now() - interval '1 second' where id = :'f4_id';
select expire_overdue_orders() as f4_expired;
select case when (select count(*) from refunds where order_id = :'f4_id') = 0 then 'OK 10d chuyển ít hơn phí rồi hết hạn: không hoàn' else 'FAIL 10d' end;
-- 10e. Chuyển thừa rồi tự hủy: phần thừa chỉ hoàn một lần, tổng hoàn = đã trả − phí
select id, code from create_order('00000000-0000-0000-0000-000000000001', 1, '[{"menu_item_id":1,"qty":1}]', null, 'f5') \gset f5_
select apply_bank_transaction(jsonb_build_object('id',105,'transferAmount',50000,'content',:'f5_code')) as f5_pay;
select status as f5_status from cancel_order('00000000-0000-0000-0000-000000000001', :'f5_id');
select case when (select sum(amount) from refunds where order_id = :'f5_id') = 48000 then 'OK 10e chuyển thừa rồi tự hủy: tổng hoàn 48.000 = 50.000 − phí' else 'FAIL 10e' end;
-- 10f. Không còn gì phải hoàn thì hủy không đòi tài khoản nhận hoàn (Minh chưa lưu tài khoản)
select id, code from create_order('00000000-0000-0000-0000-000000000003', 1, '[{"menu_item_id":1,"qty":1}]', null, 'g1') \gset g1_
select apply_bank_transaction(jsonb_build_object('id',106,'transferAmount',1500,'content',:'g1_code')) as g1_pay;
select case when (select status from cancel_order('00000000-0000-0000-0000-000000000003', :'g1_id')) = 'cancelled' and (select count(*) from refunds where order_id = :'g1_id') = 0 then 'OK 10f đã trả không quá phí: hủy được, không cần tài khoản nhận hoàn' else 'FAIL 10f' end;
update settings set service_fee = 0;

-- 11. Publish và Chốt sớm (migration 007). Dùng menu ngày xa để không đụng các mục khác.
insert into daily_menus (menu_date) values ('2099-01-01'), ('2099-01-02'), ('2099-01-03'), ('2000-01-01');
select id as p_ok    from daily_menus where menu_date = '2099-01-01' \gset
select id as p_empty from daily_menus where menu_date = '2099-01-02' \gset
select id as p_draft from daily_menus where menu_date = '2099-01-03' \gset
select id as p_past  from daily_menus where menu_date = '2000-01-01' \gset
insert into daily_menu_items (menu_id, dish_id, price) select :p_ok, id, default_price from dishes where name = 'Cơm gà';
insert into daily_menu_items (menu_id, dish_id, price, is_available) select :p_empty, id, default_price, false from dishes where name = 'Cơm gà';
insert into daily_menu_items (menu_id, dish_id, price) select :p_past, id, default_price from dishes where name = 'Cơm gà';
-- 11a. Menu nháp có món đang bán: publish được (gọi hàm và kiểm tra ở hai câu riêng, vì trong cùng
--      một câu lệnh, truy vấn con chỉ thấy dữ liệu từ trước khi hàm chạy)
select status as p11a_status from publish_menu(:p_ok) \gset
select case when :'p11a_status' = 'published'
             and (select status = 'published' and published_at is not null from daily_menus where id = :p_ok)
  then 'OK 11a publish menu nháp' else 'FAIL 11a' end;
-- 11b. Publish lần nữa: chỉ menu nháp mới publish được
do $$ begin perform publish_menu((select id from daily_menus where menu_date = '2099-01-01')); raise exception 'FAIL 11b';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_DRAFT' then raise exception 'FAIL 11b: %', sqlerrm; end if; raise notice 'OK 11b: %', sqlerrm; end $$;
-- 11c. Không có món nào đang bán: không publish
do $$ begin perform publish_menu((select id from daily_menus where menu_date = '2099-01-02')); raise exception 'FAIL 11c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_EMPTY' then raise exception 'FAIL 11c: %', sqlerrm; end if; raise notice 'OK 11c: %', sqlerrm; end $$;
-- 11d. Đã qua giờ chốt: không publish
do $$ begin perform publish_menu((select id from daily_menus where menu_date = '2000-01-01')); raise exception 'FAIL 11d';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_PAST_CUTOFF' then raise exception 'FAIL 11d: %', sqlerrm; end if; raise notice 'OK 11d: %', sqlerrm; end $$;
-- 11e. Menu không tồn tại
do $$ begin perform publish_menu(-1); raise exception 'FAIL 11e';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_FOUND' then raise exception 'FAIL 11e: %', sqlerrm; end if; raise notice 'OK 11e: %', sqlerrm; end $$;
-- 11f. Chốt sớm: giờ chốt về bây giờ, hạn trả tiền của đơn đang chờ cũng về bây giờ, không đặt thêm được
select id from create_order('00000000-0000-0000-0000-000000000002', :p_ok,
  jsonb_build_array(jsonb_build_object('menu_item_id', (select id from daily_menu_items where menu_id = :p_ok), 'qty', 1)), null, 'p11') \gset pf_
select status as p11f_status from close_menu_early(:p_ok) \gset
select case when :'p11f_status' = 'published'
             and (select closes_at <= now() from daily_menus where id = :p_ok)
             and (select payment_expires_at <= now() and status = 'expired' from orders where id = :'pf_id')
             and (select taken = 0 from daily_menu_items where menu_id = :p_ok)
  then 'OK 11f chốt sớm: giờ chốt về bây giờ, đơn đang chờ hết hạn luôn và trả suất' else 'FAIL 11f' end;
do $$ begin perform create_order('00000000-0000-0000-0000-000000000003', (select id from daily_menus where menu_date = '2099-01-01'),
  jsonb_build_array(jsonb_build_object('menu_item_id', (select mi.id from daily_menu_items mi join daily_menus m on m.id = mi.menu_id where m.menu_date = '2099-01-01'), 'qty', 1)), null, 'p12');
  raise exception 'FAIL 11g';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_OPEN' then raise exception 'FAIL 11g: %', sqlerrm; end if; raise notice 'OK 11g sau chốt sớm không đặt được: %', sqlerrm; end $$;
-- 11h. Chốt sớm lần nữa, hoặc chốt menu nháp: không được
do $$ begin perform close_menu_early((select id from daily_menus where menu_date = '2099-01-01')); raise exception 'FAIL 11h';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_OPEN' then raise exception 'FAIL 11h: %', sqlerrm; end if; raise notice 'OK 11h chốt lần hai: %', sqlerrm; end $$;
do $$ begin perform close_menu_early((select id from daily_menus where menu_date = '2099-01-03')); raise exception 'FAIL 11i';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_OPEN' then raise exception 'FAIL 11i: %', sqlerrm; end if; raise notice 'OK 11i chốt menu nháp: %', sqlerrm; end $$;
-- 11j. Người dùng (kể cả admin) không tự gọi được hai hàm này: chỉ Worker (service_role)
select case when has_function_privilege('authenticated', 'publish_menu(bigint)', 'execute')
              or has_function_privilege('anon', 'publish_menu(bigint)', 'execute')
              or has_function_privilege('authenticated', 'close_menu_early(bigint)', 'execute')
              or has_function_privilege('anon', 'close_menu_early(bigint)', 'execute')
  then 'FAIL 11j' else 'OK 11j chỉ service_role gọi được publish_menu, close_menu_early' end;
-- 11k. Chốt sớm chỉ cắt hạn của đơn đang chờ thuộc đúng menu đó: không đụng menu khác, không đụng đơn đã trả
insert into daily_menus (menu_date) values ('2099-03-01'), ('2099-03-02');
insert into daily_menu_items (menu_id, dish_id, price)
  select m.id, d.id, d.default_price from daily_menus m, dishes d
   where m.menu_date in ('2099-03-01', '2099-03-02') and d.name = 'Cơm gà';
update daily_menus set status = 'published', published_at = now() where menu_date in ('2099-03-01', '2099-03-02');
select id as k_a from daily_menus where menu_date = '2099-03-01' \gset
select id as k_b from daily_menus where menu_date = '2099-03-02' \gset
select id, code, total from create_order('00000000-0000-0000-0000-000000000001', :k_a,
  jsonb_build_array(jsonb_build_object('menu_item_id', (select id from daily_menu_items where menu_id = :k_a), 'qty', 1)), null, 'k11a') \gset ka_
select apply_bank_transaction(jsonb_build_object('id', 1101, 'transferAmount', :ka_total, 'content', :'ka_code')) as k_paid;
select id from create_order('00000000-0000-0000-0000-000000000003', :k_b,
  jsonb_build_array(jsonb_build_object('menu_item_id', (select id from daily_menu_items where menu_id = :k_b), 'qty', 1)), null, 'k11b') \gset kb_
select payment_expires_at as ka_expiry_before from orders where id = :'ka_id' \gset
select status as k11k_status from close_menu_early(:k_a) \gset
select case when (select payment_expires_at > now() from orders where id = :'kb_id')
             and (select payment_expires_at = :'ka_expiry_before'::timestamptz and status = 'paid' from orders where id = :'ka_id')
  then 'OK 11k chốt sớm không đụng đơn của menu khác và đơn đã trả' else 'FAIL 11k' end;

-- 12. Admin ghi trực tiếp (supabase-js) chỉ được đúng các cột cần cho trang admin (migration 008)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
do $$ begin update daily_menus set status = 'published' where menu_date = '2099-01-03'; raise exception 'FAIL 12a';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12a admin không tự đổi trạng thái menu (phải qua Worker): %', sqlerrm; end $$;
do $$ begin update daily_menus set closes_at = now() + interval '30 days' where menu_date = '2099-01-03'; raise exception 'FAIL 12b';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12b admin không tự dời giờ chốt: %', sqlerrm; end $$;
do $$ begin insert into daily_menus (menu_date, status) values ('2099-04-01', 'published'); raise exception 'FAIL 12c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12c admin không tạo được menu đã publish sẵn: %', sqlerrm; end $$;
insert into daily_menus (menu_date) values ('2099-04-02');
select case when (select status = 'draft' and closes_at is not null from daily_menus where menu_date = '2099-04-02')
  then 'OK 12d admin tạo được menu nháp, giờ chốt do trigger tính' else 'FAIL 12d' end;
do $$ begin update daily_menu_items set taken = 0; raise exception 'FAIL 12e';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12e admin không sửa được số suất đang giữ: %', sqlerrm; end $$;
update daily_menu_items set price = 41000, quota = 9, is_available = true, sort = 2 where menu_id = :k_b;
select case when (select price = 41000 and quota = 9 from daily_menu_items where menu_id = :k_b)
  then 'OK 12f admin sửa được giá, số suất, bật/tắt, thứ tự' else 'FAIL 12f' end;
insert into daily_menu_items (menu_id, dish_id, price, quota, is_available, sort)
  select (select id from daily_menus where menu_date = '2099-04-02'), id, default_price, null, true, 1 from dishes where name = 'Cơm gà';
do $$ begin insert into daily_menu_items (menu_id, dish_id, price, taken)
  select (select id from daily_menus where menu_date = '2099-04-02'), id, default_price, 5 from dishes where name = 'Cá kho'; raise exception 'FAIL 12g';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12g admin không thêm món kèm số suất đã giữ: %', sqlerrm; end $$;
do $$ begin delete from settings; raise exception 'FAIL 12h';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12h admin không xoá được dòng cài đặt: %', sqlerrm; end $$;
do $$ begin insert into settings default values; raise exception 'FAIL 12i';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12i admin không thêm dòng cài đặt thứ hai: %', sqlerrm; end $$;
do $$ begin delete from dishes where name = 'Món hôm qua'; raise exception 'FAIL 12j';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 12j admin không xoá món (lưu trữ thay vì xoá): %', sqlerrm; end $$;
update settings set service_fee = 0;
select 'OK 12k admin vẫn sửa được cài đặt' where (select service_fee from settings) = 0;
-- 12o–12r. Ngày đã qua chỉ xem: không sửa, thêm món; không tạo, xoá menu của ngày cũ
do $$ begin update daily_menu_items set price = 1000 where menu_id = (select id from daily_menus where menu_date = '2000-01-01'); raise exception 'FAIL 12o';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_READ_ONLY' then raise exception 'FAIL 12o: %', sqlerrm; end if; raise notice 'OK 12o không sửa món của ngày đã qua: %', sqlerrm; end $$;
do $$ begin insert into daily_menu_items (menu_id, dish_id, price, quota, is_available, sort)
  select (select id from daily_menus where menu_date = '2000-01-01'), id, default_price, null, true, 9 from dishes where name = 'Cá kho'; raise exception 'FAIL 12p';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_READ_ONLY' then raise exception 'FAIL 12p: %', sqlerrm; end if; raise notice 'OK 12p không thêm món vào ngày đã qua: %', sqlerrm; end $$;
do $$ begin insert into daily_menus (menu_date) values ('2000-02-01'); raise exception 'FAIL 12q';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_READ_ONLY' then raise exception 'FAIL 12q: %', sqlerrm; end if; raise notice 'OK 12q không tạo menu cho ngày đã qua: %', sqlerrm; end $$;
do $$ begin delete from daily_menus where menu_date = '2000-01-01'; raise exception 'FAIL 12r';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_READ_ONLY' then raise exception 'FAIL 12r: %', sqlerrm; end if; raise notice 'OK 12r không xoá menu nháp của ngày đã qua: %', sqlerrm; end $$;
-- 12s. Menu đã chốt (Chốt sớm ở 11f) chỉ xem
do $$ begin update daily_menu_items set is_available = false where menu_id = (select id from daily_menus where menu_date = '2099-01-01'); raise exception 'FAIL 12s';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_READ_ONLY' then raise exception 'FAIL 12s: %', sqlerrm; end if; raise notice 'OK 12s không sửa món của menu đã chốt: %', sqlerrm; end $$;
-- 12t. Chỉ xoá được menu nháp: không "bỏ publish" bằng cách xoá rồi tạo lại
do $$ begin delete from daily_menus where menu_date = '2099-03-02'; raise exception 'FAIL 12t';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_DRAFT' then raise exception 'FAIL 12t: %', sqlerrm; end if; raise notice 'OK 12t không xoá được menu đã publish: %', sqlerrm; end $$;
-- 12u. Xoá được menu nháp của ngày tới, các món của nó đi theo
insert into daily_menus (menu_date) values ('2099-05-01');
select id as u_menu from daily_menus where menu_date = '2099-05-01' \gset
insert into daily_menu_items (menu_id, dish_id, price, quota, is_available, sort)
  select :u_menu, id, default_price, null, true, 1 from dishes where name = 'Cơm gà';
delete from daily_menus where id = :u_menu;
select case when not exists (select 1 from daily_menus where id = :u_menu)
             and not exists (select 1 from daily_menu_items where menu_id = :u_menu)
  then 'OK 12u xoá được menu nháp, món đi theo' else 'FAIL 12u' end;
-- 12v. Giới hạn của trang Cài đặt nằm ở DB
do $$ begin update settings set payment_window = '2 minutes'; raise exception 'FAIL 12v';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%settings_payment_window_range%' then raise exception 'FAIL 12v: %', sqlerrm; end if; raise notice 'OK 12v hạn trả tiền ngoài 5–60 phút bị chặn'; end $$;
do $$ begin update settings set service_fee = 30000; raise exception 'FAIL 12w';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%settings_service_fee_range%' then raise exception 'FAIL 12w: %', sqlerrm; end if; raise notice 'OK 12w phí quá 20.000đ bị chặn'; end $$;
do $$ begin update settings set bank_code = '', bank_account_no = '0123456789'; raise exception 'FAIL 12x';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%settings_bank_complete%' then raise exception 'FAIL 12x: %', sqlerrm; end if; raise notice 'OK 12x số tài khoản mà thiếu ngân hàng bị chặn'; end $$;
do $$ begin update settings set bank_code = 'MB', bank_account_no = '0123456789'; raise exception 'FAIL 12y';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%settings_bank_code_format%' then raise exception 'FAIL 12y: %', sqlerrm; end if; raise notice 'OK 12y mã ngân hàng phải là BIN 6 số'; end $$;
reset role;
-- 12l. Publish từ chối khi quán đang tắt nhận đơn, và khi món duy nhất đã hết suất
select id as q_menu from daily_menus where menu_date = '2099-04-02' \gset
update settings set is_open = false;
do $$ begin perform publish_menu((select id from daily_menus where menu_date = '2099-04-02')); raise exception 'FAIL 12l';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_SHOP_CLOSED' then raise exception 'FAIL 12l: %', sqlerrm; end if; raise notice 'OK 12l quán đang tắt nhận đơn thì không publish: %', sqlerrm; end $$;
update settings set is_open = true;
update daily_menu_items set quota = 0 where menu_id = :q_menu;
do $$ begin perform publish_menu((select id from daily_menus where menu_date = '2099-04-02')); raise exception 'FAIL 12m';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_EMPTY' then raise exception 'FAIL 12m: %', sqlerrm; end if; raise notice 'OK 12m món hết suất không tính là đang bán: %', sqlerrm; end $$;
-- 12n. Đặt đơn vào menu đã chốt bị chặn ngay cả khi đi thẳng vào bảng orders (trigger chặn đua với Chốt sớm)
do $$ begin insert into orders (code, user_id, menu_id, idempotency_key, payment_expires_at)
  values ('CMTEST99', '00000000-0000-0000-0000-000000000002', (select id from daily_menus where menu_date = '2099-03-01'), 'race', now() + interval '15 minutes');
  raise exception 'FAIL 12n';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_OPEN' then raise exception 'FAIL 12n: %', sqlerrm; end if; raise notice 'OK 12n không tạo được đơn cho menu đã chốt: %', sqlerrm; end $$;
-- 12z. Đua với Chốt sớm: giao dịch đặt đơn bắt đầu TRƯỚC khi giờ chốt bị dời về "bây giờ" vẫn bị
--      chặn (trigger so với giờ thật clock_timestamp(), không so với now() = giờ bắt đầu giao dịch)
do $$ declare v_menu bigint; begin
  insert into daily_menus (menu_date, status, published_at) values ('2099-06-01', 'published', now()) returning id into v_menu;
  perform pg_sleep(0.05);
  update daily_menus set closes_at = clock_timestamp() where id = v_menu;  -- sau now() của giao dịch này
  begin
    insert into orders (code, user_id, menu_id, idempotency_key, payment_expires_at)
      values ('CMRACE01', '00000000-0000-0000-0000-000000000002', v_menu, 'race-2', now() + interval '15 minutes');
    raise exception 'FAIL 12z';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_OPEN' then raise exception 'FAIL 12z: %', sqlerrm; end if;
    raise notice 'OK 12z đặt đơn đua với Chốt sớm vẫn bị chặn: %', sqlerrm; end;
end $$;

-- 13. Khớp giao dịch vào đơn chắc hơn (migration 009). Hai người mới để không vướng "1 đơn chờ/người".
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000004','hoa@ticketbox.vn','{"full_name":"Hoa"}'),
 ('00000000-0000-0000-0000-000000000005','tuan@ticketbox.vn','{"full_name":"Tuấn"}');
insert into daily_menus (menu_date, status, published_at) values ('2099-07-01', 'published', now());
select id as m13 from daily_menus where menu_date = '2099-07-01' \gset
insert into daily_menu_items (menu_id, dish_id, price) select :m13, id, default_price from dishes where name = 'Cơm gà';
select id as i13 from daily_menu_items where menu_id = :m13 \gset
select code as c13a, total as t13a from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm13a') \gset
select code as c13b, total as t13b from create_order('00000000-0000-0000-0000-000000000005', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm13b') \gset
-- 13a. SePay tách dư (hậu tố 6–8 ký tự) vì người chuyển gõ dính liền: vẫn khớp đúng đơn
select apply_bank_transaction(jsonb_build_object('id', 1301, 'transferAmount', :t13a,
  'code', :'c13a' || 'CH', 'content', :'c13a' || 'CHUYENTIEN', 'transactionDate', :'tx_now')) as r13a \gset
select case when :'r13a' = 'matched' and (select status = 'paid' from orders where code = :'c13a')
             and (select code = :'c13a' from bank_transactions where sepay_id = 1301)
  then 'OK 13a mã SePay dư ký tự vẫn khớp đúng đơn' else 'FAIL 13a' end;
-- 13b. Không có mã SePay, nội dung có một chuỗi giống mã nhưng không phải đơn nào, rồi mới tới mã thật
select apply_bank_transaction(jsonb_build_object('id', 1302, 'transferAmount', :t13b,
  'content', 'CMXXXXXX tra tien ' || :'c13b', 'transactionDate', :'tx_now')) as r13b \gset
select case when :'r13b' = 'matched' and (select status = 'paid' from orders where code = :'c13b')
  then 'OK 13b bỏ qua chuỗi giống mã, khớp đúng mã của đơn thật' else 'FAIL 13b' end;
-- 13c. Không khớp đơn nào: vẫn lưu mã đoán được để admin gán tay
select apply_bank_transaction(jsonb_build_object('id', 1303, 'transferAmount', 45000,
  'content', 'tien com cmzzzzzz', 'transactionDate', :'tx_now')) as r13c \gset
select case when :'r13c' = 'no_order'
             and (select code = 'CMZZZZZZ' and order_id is null from bank_transactions where sepay_id = 1303)
  then 'OK 13c không khớp đơn: lưu mã đoán được, chờ admin gán' else 'FAIL 13c' end;
-- 13d. SePay gửi lại đúng giao dịch đó: không ghi trùng, không trừ tiền lần nữa
select apply_bank_transaction(jsonb_build_object('id', 1301, 'transferAmount', :t13a,
  'code', :'c13a' || 'CH', 'content', :'c13a' || 'CHUYENTIEN', 'transactionDate', :'tx_now')) as r13d \gset
select case when :'r13d' = 'duplicate'
             and (select paid_amount = :t13a from orders where code = :'c13a')
             and (select count(*) = 1 from bank_transactions where sepay_id = 1301)
  then 'OK 13d webhook gửi lại không ghi trùng' else 'FAIL 13d' end;
-- 13e. Chuyển thiếu rồi chuyển nốt: lần đầu "underpaid", lần sau đủ thì "matched"
select code as c13e, total as t13e from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm13e') \gset
select apply_bank_transaction(jsonb_build_object('id', 1304, 'transferAmount', 20000,
  'code', :'c13e', 'content', :'c13e', 'transactionDate', :'tx_now')) as r13e1 \gset
select apply_bank_transaction(jsonb_build_object('id', 1305, 'transferAmount', :t13e - 20000,
  'code', :'c13e', 'content', :'c13e', 'transactionDate', :'tx_now')) as r13e2 \gset
select case when :'r13e1' = 'underpaid' and :'r13e2' = 'matched'
             and (select status = 'paid' and paid_amount = total from orders where code = :'c13e')
  then 'OK 13e chuyển thiếu rồi chuyển nốt' else 'FAIL 13e: ' || :'r13e1' || ' / ' || :'r13e2' end;
-- 13f. Nội dung nhắc tới hai đơn có thật, không có mã SePay: không đoán, để admin gán tay
select apply_bank_transaction(jsonb_build_object('id', 1306, 'transferAmount', 45000,
  'content', :'c13a' || ' ' || :'c13b', 'transactionDate', :'tx_now')) as r13f \gset
select case when :'r13f' = 'no_order'
             and (select order_id is null from bank_transactions where sepay_id = 1306)
  then 'OK 13f nội dung có hai mã đơn thật: không đoán' else 'FAIL 13f: ' || :'r13f' end;
-- 13g. Mã nằm chồng sau chữ "CM" thừa ("CMCMxxxxxx"): vẫn tìm ra đúng mã
select code as c13g, total as t13g from create_order('00000000-0000-0000-0000-000000000005', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm13g') \gset
select apply_bank_transaction(jsonb_build_object('id', 1307, 'transferAmount', :t13g,
  'content', 'CM' || :'c13g' || ' com trua', 'transactionDate', :'tx_now')) as r13g \gset
select case when :'r13g' = 'matched' and (select status = 'paid' from orders where code = :'c13g')
  then 'OK 13g mã nằm chồng vẫn khớp' else 'FAIL 13g: ' || :'r13g' end;
-- 13h. Mã SePay khớp một đơn thì dùng đơn đó, kể cả khi nội dung nhắc thêm đơn khác
select code as c13h, total as t13h from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm13h') \gset
select apply_bank_transaction(jsonb_build_object('id', 1308, 'transferAmount', :t13h,
  'code', :'c13h', 'content', :'c13a' || ' ' || :'c13h', 'transactionDate', :'tx_now')) as r13h \gset
select case when :'r13h' = 'matched' and (select status = 'paid' from orders where code = :'c13h')
  then 'OK 13h ưu tiên mã SePay tách được' else 'FAIL 13h: ' || :'r13h' end;
-- 13i. Ngày giờ không có thật thì database báo lỗi (Worker đã chặn trước bằng kiểm tra ngày)
do $$ begin perform apply_bank_transaction(jsonb_build_object('id', 1309, 'transferAmount', 1000,
  'content', 'x', 'transactionDate', '2026-13-45 99:99:99')); raise exception 'FAIL 13i';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 13i ngày không có thật bị từ chối: %', sqlerrm; end $$;

-- 14. Hạn thanh toán là hạn thật (migration 010)
-- 14a. Tiền chuyển SAU hạn vào đơn còn "chờ" (cron chưa chạy): đơn hết hạn, trả suất, hoàn như tiền về muộn
select code as c14a, total as t14a, id as o14a from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm14a') \gset
select taken as taken14a from daily_menu_items where id = :i13 \gset
update orders set payment_expires_at = now() - interval '2 minutes' where id = :'o14a';
select apply_bank_transaction(jsonb_build_object('id', 1401, 'transferAmount', :t14a, 'code', :'c14a', 'content', :'c14a',
  'transactionDate', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'))) as r14a \gset
select case when :'r14a' = 'late_payment'
             and (select status = 'expired' and paid_amount = 0 from orders where id = :'o14a')
             and (select taken = :taken14a - 1 from daily_menu_items where id = :i13)
             and exists (select 1 from refunds where order_id = :'o14a' and reason = 'late_payment' and amount = :t14a)
  then 'OK 14a tiền chuyển sau hạn: đơn hết hạn, trả suất, hoàn tiền về muộn' else 'FAIL 14a: ' || :'r14a' end;
-- 14b. Chuyển KỊP hạn nhưng webhook tới sau hạn (SePay gửi lại sau sự cố): vẫn nhận là đã trả
select code as c14b, total as t14b, id as o14b from create_order('00000000-0000-0000-0000-000000000005', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm14b') \gset
update orders set payment_expires_at = now() - interval '1 minute' where id = :'o14b';
select apply_bank_transaction(jsonb_build_object('id', 1402, 'transferAmount', :t14b, 'code', :'c14b', 'content', :'c14b',
  'transactionDate', to_char((now() - interval '10 minutes') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'))) as r14b \gset
select case when :'r14b' = 'matched' and (select status = 'paid' from orders where id = :'o14b')
  then 'OK 14b chuyển kịp hạn, webhook tới muộn: vẫn nhận' else 'FAIL 14b: ' || :'r14b' end;
-- 14c. Đặt lại ngay khi đơn cũ vừa quá hạn (cron chưa chạy): đơn cũ hết hạn, đơn mới tạo được
select id as o14c from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm14c') \gset
update orders set payment_expires_at = now() - interval '1 minute' where id = :'o14c';
select id as o14c2 from create_order('00000000-0000-0000-0000-000000000004', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm14c2') \gset
select case when (select status = 'expired' from orders where id = :'o14c')
             and (select status = 'pending_payment' from orders where id = :'o14c2')
  then 'OK 14c đặt lại ngay khi đơn cũ quá hạn: không bị chặn "còn đơn chờ"' else 'FAIL 14c' end;
-- 14d. Đơn còn hạn thì đặt đơn khác vẫn bị chặn như cũ (trigger không hết hạn nhầm đơn còn hạn)
do $$ begin
  perform create_order('00000000-0000-0000-0000-000000000004', (select id from daily_menus where menu_date = '2099-07-01'),
    jsonb_build_array(jsonb_build_object('menu_item_id', (select mi.id from daily_menu_items mi join daily_menus m on m.id = mi.menu_id where m.menu_date = '2099-07-01'), 'qty', 1)), null, 'm14d');
  raise exception 'FAIL 14d';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'HAS_PENDING_ORDER' then raise exception 'FAIL 14d: %', sqlerrm; end if;
  raise notice 'OK 14d đơn còn hạn vẫn chặn đơn chờ thứ hai: %', sqlerrm; end $$;

-- 15. Tài khoản nhận hoàn trong hồ sơ (migration 011) và hủy đơn đã trả (Phase 7)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
do $$ begin update profiles set refund_bank_code = 'MB', refund_account_no = '0123456789', refund_account_name = 'MINH' where id = auth.uid(); raise exception 'FAIL 15a';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%profiles_refund_bank_code_format%' then raise exception 'FAIL 15a: %', sqlerrm; end if; raise notice 'OK 15a ngân hàng phải là BIN 6 số'; end $$;
do $$ begin update profiles set refund_account_no = '0123456789' where id = auth.uid(); raise exception 'FAIL 15b';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%profiles_refund_account_complete%' then raise exception 'FAIL 15b: %', sqlerrm; end if; raise notice 'OK 15b thiếu ngân hàng hoặc tên thì không lưu được'; end $$;
do $$ begin update profiles set refund_bank_code = '970422', refund_account_no = '12', refund_account_name = 'MINH' where id = auth.uid(); raise exception 'FAIL 15c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%profiles_refund_account_no_format%' then raise exception 'FAIL 15c: %', sqlerrm; end if; raise notice 'OK 15c số tài khoản 4–20 chữ số'; end $$;
update profiles set refund_bank_code = '970422', refund_account_no = '5550001', refund_account_name = 'NGUYEN VAN MINH' where id = auth.uid();
select case when (select refund_account_no = '5550001' from profiles where id = '00000000-0000-0000-0000-000000000003')
  then 'OK 15d lưu được tài khoản nhận hoàn của chính mình' else 'FAIL 15d' end;
-- 15e. Không sửa được tài khoản nhận hoàn của người khác (RLS: 0 dòng)
update profiles set refund_account_no = '6660001' where id = '00000000-0000-0000-0000-000000000005';
reset role;
select case when (select refund_account_no is null from profiles where id = '00000000-0000-0000-0000-000000000005')
  then 'OK 15e không sửa được tài khoản của người khác' else 'FAIL 15e' end;
-- 15f. Hủy đơn đã trả: chưa có tài khoản thì chặn; lưu rồi thì hủy, trả suất, dòng hoàn đủ thông tin nhận
update settings set service_fee = 2000;
select id as o15, code as c15, total as t15 from create_order('00000000-0000-0000-0000-000000000005', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 2)), null, 'm15') \gset
select apply_bank_transaction(jsonb_build_object('id', 1501, 'transferAmount', :t15, 'code', :'c15', 'content', :'c15',
  'transactionDate', :'tx_now')) as r15 \gset
select taken as taken15 from daily_menu_items where id = :i13 \gset
do $$ begin perform cancel_order('00000000-0000-0000-0000-000000000005', (select id from orders where idempotency_key = 'm15')); raise exception 'FAIL 15f';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'NEED_REFUND_ACCOUNT' then raise exception 'FAIL 15f: %', sqlerrm; end if; raise notice 'OK 15f đơn đã trả mà chưa có tài khoản: chặn hủy'; end $$;
update profiles set refund_bank_code = '970436', refund_account_no = '0441000123456', refund_account_name = 'TRAN VAN TUAN'
 where id = '00000000-0000-0000-0000-000000000005';
select status as s15 from cancel_order('00000000-0000-0000-0000-000000000005', :'o15') \gset
select case when :'r15' = 'matched' and :'s15' = 'cancelled'
             and (select taken = :taken15 - 2 from daily_menu_items where id = :i13)
             and exists (select 1 from refunds where order_id = :'o15' and reason = 'user_cancel'
                           and amount = :t15 - 2000 and status = 'pending'
                           and to_bank_code = '970436' and to_account_no = '0441000123456'
                           and to_account_name = 'TRAN VAN TUAN')
  then 'OK 15g hủy đơn đã trả: trả suất, hoàn (trừ phí) về đúng tài khoản đã lưu' else 'FAIL 15g' end;
update settings set service_fee = 0;
-- 15h. Tên chủ tài khoản chỉ toàn khoảng trắng: không lưu được
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
do $$ begin update profiles set refund_account_name = '   ' where id = auth.uid(); raise exception 'FAIL 15h';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%profiles_refund_account_name_length%' then raise exception 'FAIL 15h: %', sqlerrm; end if; raise notice 'OK 15h tên toàn khoảng trắng bị chặn'; end $$;
reset role;
-- 15i. Dòng hoàn tạo khi chưa có tài khoản (chuyển thừa): lưu tài khoản xong thì dòng đó có chỗ nhận
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000006','hai@ticketbox.vn','{"full_name":"Hải"}');
select id as o15i, code as c15i, total as t15i from create_order('00000000-0000-0000-0000-000000000006', :m13,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i13, 'qty', 1)), null, 'm15i') \gset
select apply_bank_transaction(jsonb_build_object('id', 1502, 'transferAmount', :t15i + 4000, 'code', :'c15i', 'content', :'c15i',
  'transactionDate', :'tx_now')) as r15i \gset
select case when (select to_account_no is null from refunds where order_id = :'o15i' and reason = 'overpaid')
  then 'OK 15i1 chuyển thừa khi chưa có tài khoản: dòng hoàn chưa có chỗ nhận' else 'FAIL 15i1' end;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', false);
update profiles set refund_bank_code = '970422', refund_account_no = '7770001', refund_account_name = 'LE VAN HAI' where id = auth.uid();
reset role;
select case when (select to_bank_code = '970422' and to_account_no = '7770001' and to_account_name = 'LE VAN HAI'
                    from refunds where order_id = :'o15i' and reason = 'overpaid')
  then 'OK 15i2 lưu tài khoản xong: dòng hoàn đang chờ được điền tài khoản' else 'FAIL 15i2' end;
-- 15j. Đổi tài khoản lần nữa: dòng đã có tài khoản thì giữ nguyên (admin có thể đang chuyển)
update profiles set refund_bank_code = '970436', refund_account_no = '8880001', refund_account_name = 'LE VAN HAI'
 where id = '00000000-0000-0000-0000-000000000006';
select case when (select to_account_no = '7770001' from refunds where order_id = :'o15i' and reason = 'overpaid')
  then 'OK 15j đổi tài khoản không sửa dòng hoàn đã có tài khoản' else 'FAIL 15j' end;

-- 16. Admin vận hành (migration 012)
-- 16a. Admin không sửa thẳng bảng refunds (phải qua hàm của Worker)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
do $$ begin update refunds set status = 'done'; raise exception 'FAIL 16a';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 16a admin không sửa thẳng refunds: %', sqlerrm; end $$;
do $$ begin insert into refunds (amount, reason) values (1000, 'manual'); raise exception 'FAIL 16a2';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 16a2 admin không tự thêm dòng hoàn: %', sqlerrm; end $$;
reset role;
-- 16b. Đánh dấu đã hoàn: chờ → đã hoàn, một lần
select id as rf16 from refunds where status = 'pending' order by id limit 1 \gset
select status as s16b, done_at is not null as d16b from mark_refund_done(:rf16) \gset
select case when :'s16b' = 'done' and :'d16b' then 'OK 16b đánh dấu đã hoàn, có giờ hoàn' else 'FAIL 16b' end;
do $$ begin perform mark_refund_done((select id from refunds where status = 'done' order by id limit 1)); raise exception 'FAIL 16c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'REFUND_ALREADY_DONE' then raise exception 'FAIL 16c: %', sqlerrm; end if; raise notice 'OK 16c không hoàn lần hai: %', sqlerrm; end $$;
do $$ begin perform mark_refund_done(-1); raise exception 'FAIL 16d';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'REFUND_NOT_FOUND' then raise exception 'FAIL 16d: %', sqlerrm; end if; raise notice 'OK 16d dòng hoàn không tồn tại: %', sqlerrm; end $$;
-- 16e. Giao dịch không khớp → yêu cầu hoàn tay về tài khoản admin nhập, rời danh sách "chưa khớp"
do $$ begin perform refund_unmatched_transaction(1303, 'MB', '0123456789', 'NGUOI CHUYEN', null); raise exception 'FAIL 16e';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%refunds_manual_account_valid%' then raise exception 'FAIL 16e: %', sqlerrm; end if; raise notice 'OK 16e tài khoản nhận sai dạng bị chặn'; end $$;
select reason as rs16, amount as am16, to_account_no as ac16 from refund_unmatched_transaction(1303, '970422', '0123456789', '  NGUOI CHUYEN ', 'chuyển nhầm') \gset
select case when :'rs16' = 'manual' and :am16 = 45000 and :'ac16' = '0123456789'
             and (select match_status = 'refund_requested' from bank_transactions where sepay_id = 1303)
             and (select to_account_name = 'NGUOI CHUYEN' and bank_transaction_id = 1303 and user_id is null
                    from refunds where bank_transaction_id = 1303 and reason = 'manual')
  then 'OK 16f yêu cầu hoàn tay cho giao dịch không khớp' else 'FAIL 16f' end;
do $$ begin perform refund_unmatched_transaction(1303, '970422', '0123456789', 'NGUOI CHUYEN', null); raise exception 'FAIL 16g';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'TX_NOT_ASSIGNABLE' then raise exception 'FAIL 16g: %', sqlerrm; end if; raise notice 'OK 16g không tạo yêu cầu hoàn hai lần: %', sqlerrm; end $$;
-- 16h. "Cơm đã tới": chỉ mâm hôm nay (giờ VN), sau giờ chốt, mỗi menu một lần
insert into daily_menus (menu_date) values ((now() at time zone 'Asia/Ho_Chi_Minh')::date)
  on conflict (menu_date) do nothing;
select id as m16 from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date \gset
update daily_menus set status = 'published', published_at = now(), closes_at = now() + interval '1 hour' where id = :m16;
do $$ begin perform mark_menu_delivered((select id from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date)); raise exception 'FAIL 16h';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_CLOSED' then raise exception 'FAIL 16h: %', sqlerrm; end if; raise notice 'OK 16h chưa tới giờ chốt thì chưa báo cơm tới: %', sqlerrm; end $$;
update daily_menus set status = 'draft', closes_at = now() - interval '1 second' where id = :m16;
do $$ begin perform mark_menu_delivered((select id from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date)); raise exception 'FAIL 16i';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_CLOSED' then raise exception 'FAIL 16i: %', sqlerrm; end if; raise notice 'OK 16i menu nháp không báo cơm tới: %', sqlerrm; end $$;
do $$ begin perform mark_menu_delivered((select id from daily_menus where menu_date = '2000-01-01')); raise exception 'FAIL 16i2';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_TODAY' then raise exception 'FAIL 16i2: %', sqlerrm; end if; raise notice 'OK 16i2 mâm ngày đã qua không báo cơm tới: %', sqlerrm; end $$;
do $$ begin perform mark_menu_delivered((select id from daily_menus where menu_date = '2099-01-01')); raise exception 'FAIL 16i3';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_TODAY' then raise exception 'FAIL 16i3: %', sqlerrm; end if; raise notice 'OK 16i3 mâm ngày khác (đã chốt) không báo cơm tới: %', sqlerrm; end $$;
-- Qua giờ chốt mà cron chưa kịp đổi sang 'closed' vẫn báo được.
update daily_menus set status = 'published' where id = :m16;
select delivered_at is not null as d16j from mark_menu_delivered(:m16) \gset
select case when :'d16j' then 'OK 16j mâm hôm nay qua giờ chốt: báo cơm tới được' else 'FAIL 16j' end;
do $$ begin perform mark_menu_delivered((select id from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date)); raise exception 'FAIL 16k';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_ALREADY_DELIVERED' then raise exception 'FAIL 16k: %', sqlerrm; end if; raise notice 'OK 16k không báo cơm tới hai lần: %', sqlerrm; end $$;
do $$ begin perform mark_menu_delivered(-1); raise exception 'FAIL 16l';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'MENU_NOT_FOUND' then raise exception 'FAIL 16l: %', sqlerrm; end if; raise notice 'OK 16l menu không tồn tại: %', sqlerrm; end $$;
-- 16m. Chỉ Worker (service_role) gọi được các hàm này; Realtime có thêm refunds và bank_transactions
select case when exists (
         select 1 from unnest(array['anon', 'authenticated']) as r(role_name),
                       unnest(array['mark_refund_done(bigint)',
                                    'refund_unmatched_transaction(bigint,text,text,text,text)',
                                    'mark_menu_delivered(bigint)',
                                    'admin_cancel_order(uuid,text)']) as f(fn)
          where has_function_privilege(r.role_name, f.fn, 'execute'))
              or not has_function_privilege('service_role', 'mark_menu_delivered(bigint)', 'execute')
              or not has_function_privilege('service_role', 'admin_cancel_order(uuid,text)', 'execute')
  then 'FAIL 16m' else 'OK 16m chỉ Worker gọi được các hàm vận hành' end;
select case when (select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
                    and tablename in ('orders', 'refunds', 'bank_transactions')) = 3
  then 'OK 16n Realtime có orders, refunds, bank_transactions' else 'FAIL 16n' end;
-- 16o. Admin hủy đơn: id không có thật → ORDER_NOT_FOUND; lý do để trống lưu NULL
do $$ begin perform admin_cancel_order('00000000-0000-0000-0000-0000000000aa', 'x'); raise exception 'FAIL 16o';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'ORDER_NOT_FOUND' then raise exception 'FAIL 16o: %', sqlerrm; end if; raise notice 'OK 16o hủy đơn không tồn tại: %', sqlerrm; end $$;
select id as o16p from orders where status in ('pending_payment', 'paid') order by created_at limit 1 \gset
select status as s16p, cancel_note is null as n16p, cancelled_by as b16p from admin_cancel_order(:'o16p', '   ') \gset
select case when :'s16p' = 'cancelled' and :'n16p' and :'b16p' = 'admin'
  then 'OK 16p admin hủy đơn, lý do trống lưu NULL' else 'FAIL 16p' end;
-- 16q. Giao dịch đã có người xử lý thì không gán, không hoàn tay được nữa (hai admin bấm cùng lúc)
do $$ begin perform admin_assign_transaction(1303, (select code from orders order by created_at limit 1)); raise exception 'FAIL 16q';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'TX_NOT_ASSIGNABLE' then raise exception 'FAIL 16q: %', sqlerrm; end if; raise notice 'OK 16q giao dịch đã yêu cầu hoàn thì không gán được: %', sqlerrm; end $$;
do $$ begin perform refund_unmatched_transaction((select sepay_id from bank_transactions where match_status = 'matched' order by sepay_id limit 1), '970422', '0123456789', 'NGUOI CHUYEN', null); raise exception 'FAIL 16r';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'TX_NOT_ASSIGNABLE' then raise exception 'FAIL 16r: %', sqlerrm; end if; raise notice 'OK 16r giao dịch đã khớp đơn thì không hoàn tay được: %', sqlerrm; end $$;
-- 16s. Dòng hoàn tay phải có đủ tài khoản (NULL không lọt qua CHECK)
do $$ begin insert into refunds (amount, reason, to_bank_code, to_account_no, to_account_name) values (1000, 'manual', null, '0123456789', 'A'); raise exception 'FAIL 16s';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm not like '%refunds_manual_account_valid%' then raise exception 'FAIL 16s: %', sqlerrm; end if; raise notice 'OK 16s hoàn tay thiếu ngân hàng bị chặn'; end $$;
-- 16t. Người dùng thường: không thấy giao dịch ngân hàng, chỉ thấy dòng hoàn của mình; không ai ghi thẳng
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
select case when (select count(*) from bank_transactions) = 0
             and (select count(*) from refunds where user_id is distinct from auth.uid()) = 0
             and (select count(*) from refunds) > 0
  then 'OK 16t người dùng chỉ thấy dòng hoàn của mình, không thấy giao dịch' else 'FAIL 16t' end;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
do $$ begin update bank_transactions set amount = 0; raise exception 'FAIL 16u';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 16u admin không sửa thẳng bank_transactions: %', sqlerrm; end $$;
reset role;
-- 16v. Bỏ qua giao dịch không cần gán, không cần hoàn: bắt buộc lý do, chỉ một lần
select apply_bank_transaction(jsonb_build_object('id', 1601, 'transferAmount', 12345,
  'content', 'lai tiet kiem', 'transactionDate', :'tx_now')) as r16v \gset
do $$ begin perform ignore_unmatched_transaction(1601, '   '); raise exception 'FAIL 16v';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'NOTE_REQUIRED' then raise exception 'FAIL 16v: %', sqlerrm; end if; raise notice 'OK 16v bỏ qua phải có lý do: %', sqlerrm; end $$;
select match_status as m16w, admin_note as n16w from ignore_unmatched_transaction(1601, '  lãi ngân hàng ') \gset
select case when :'r16v' = 'no_order' and :'m16w' = 'ignored' and :'n16w' = 'lãi ngân hàng'
             and not exists (select 1 from refunds where bank_transaction_id = 1601)
  then 'OK 16w bỏ qua giao dịch, giữ lý do, không tạo dòng hoàn' else 'FAIL 16w' end;
do $$ begin perform ignore_unmatched_transaction(1601, 'lần hai'); raise exception 'FAIL 16x';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'TX_NOT_ASSIGNABLE' then raise exception 'FAIL 16x: %', sqlerrm; end if; raise notice 'OK 16x không bỏ qua hai lần: %', sqlerrm; end $$;
do $$ begin perform ignore_unmatched_transaction(1303, 'đã yêu cầu hoàn'); raise exception 'FAIL 16y';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'TX_NOT_ASSIGNABLE' then raise exception 'FAIL 16y: %', sqlerrm; end if; raise notice 'OK 16y giao dịch đã yêu cầu hoàn thì không bỏ qua được: %', sqlerrm; end $$;
select case when has_function_privilege('authenticated', 'ignore_unmatched_transaction(bigint,text)', 'execute')
              or has_function_privilege('anon', 'ignore_unmatched_transaction(bigint,text)', 'execute')
              or not has_function_privilege('service_role', 'ignore_unmatched_transaction(bigint,text)', 'execute')
  then 'FAIL 16z' else 'OK 16z chỉ Worker gọi được ignore_unmatched_transaction' end;

-- 17. Cron (migration 013)
-- 17a. Nhắc chốt: mâm hôm nay còn 5–15 phút, mỗi mâm một lần
update daily_menus set status = 'published', closes_at = now() + interval '10 minutes', reminder_sent_at = null where id = :m16;
update daily_menus set status = 'published', closes_at = now() + interval '10 minutes' where menu_date = '2099-07-01';
select count(*) as n17a, bool_and(id = :m16) as only_today17a from claim_closing_reminders() \gset
select count(*) as n17a2 from claim_closing_reminders() \gset
select case when :n17a = 1 and :'only_today17a' and :n17a2 = 0
  then 'OK 17a nhắc chốt mâm hôm nay đúng một lần' else 'FAIL 17a' end;
update daily_menus set closes_at = now() + interval '20 minutes', reminder_sent_at = null where id = :m16;
select count(*) as n17b from claim_closing_reminders() \gset
update daily_menus set closes_at = now() + interval '3 minutes' where id = :m16;
select count(*) as n17b2 from claim_closing_reminders() \gset
update daily_menus set closes_at = now() + interval '10 minutes' where id = :m16;
select release_cron_claims('reminder', array[:m16]::bigint[]) \gset
select count(*) as n17b3 from claim_closing_reminders() \gset
select case when :n17b = 0 and :n17b2 = 0 and :n17b3 = 1
  then 'OK 17b ngoài cửa sổ 5–15 phút thì không nhắc; trả lại thì nhắc lại được' else 'FAIL 17b' end;
-- 17a3. Báo đã chốt: mâm hôm nay đã chốt, mỗi mâm một lần; trả lại thì báo lại được
update daily_menus set status = 'closed', closing_announced_at = null where id = :m16;
update daily_menus set status = 'closed' where menu_date = '2099-07-01';
select count(*) as n17ca, bool_and(id = :m16) as only17ca from claim_closing_announcements() \gset
select count(*) as n17ca2 from claim_closing_announcements() \gset
select release_cron_claims('closing', array[:m16]::bigint[]) \gset
select count(*) as n17ca3 from claim_closing_announcements() \gset
select case when :n17ca = 1 and :'only17ca' and :n17ca2 = 0 and :n17ca3 = 1
  then 'OK 17a3 báo chốt mâm hôm nay một lần, trả lại thì báo lại' else 'FAIL 17a3' end;
-- 17c. Báo dòng hoàn mới: mỗi dòng một lần, có giới hạn mỗi lượt, đánh dấu giả lập, trả lại được
select apply_bank_transaction(jsonb_build_object('id', -1701, 'transferAmount', 15017,
  'content', 'thu gia lap', 'transactionDate', :'tx_now')) as r17c \gset
select reason from refund_unmatched_transaction(-1701, '970422', '0123456789', 'NGUOI THU', null) \gset
select count(*) as pend17c from refunds where status = 'pending' and notified_at is null \gset
select count(*) as n17c from claim_new_refunds(1) \gset
select count(*) as n17c2, bool_and(order_code is not null and customer_name is not null) filter (where reason <> 'manual') as named17c,
       bool_or(is_simulated) filter (where amount = 15017 and reason = 'manual') as sim17c
  from claim_new_refunds(1000) \gset
select count(*) as n17c3 from claim_new_refunds(1000) \gset
select release_cron_claims('refund', array(select id from refunds where status = 'pending')) \gset
select count(*) as n17c0 from claim_new_refunds(0) \gset
select count(*) as n17c4 from claim_new_refunds(1000) \gset
select case when :n17c = 1 and :n17c2 = :pend17c - 1 and :n17c3 = 0 and :'named17c' and :'sim17c'
             and :n17c0 = 0 and :n17c4 = :pend17c
  then 'OK 17c báo dòng hoàn mới một lần, kèm mã đơn, tên, cờ giả lập; trả lại thì báo lại' else 'FAIL 17c' end;
-- 17d. Đối soát: trùng id bỏ qua; KHÁC NGUỒN, khác id mà cùng tiền + cùng mã tham chiếu/giờ ngân hàng thì
--      nghi trùng (không ghi, lưu riêng); cùng nguồn thì không coi là trùng
select apply_bank_transaction(jsonb_build_object('id', 1701, 'transferAmount', 30017,
  'content', 'chuyen tien', 'referenceCode', 'FT1701', 'transactionDate', :'tx_now')) as r17d \gset
select result as d17d from reconcile_bank_transaction(jsonb_build_object('id', 1303, 'transferAmount', 45000,
  'content', 'tien com cmzzzzzz', 'transactionDate', :'tx_now')) \gset
select result as s17d from reconcile_bank_transaction(jsonb_build_object('id', 1702, 'transferAmount', 30017,
  'content', 'chuyen tien', 'referenceCode', 'FT1701', 'transactionDate', '2026-01-01 08:00:00')) \gset
select result as s17d2 from reconcile_bank_transaction(jsonb_build_object('id', 1703, 'transferAmount', 30017,
  'content', 'khac', 'transactionDate', :'tx_now')) \gset
select result as s17d3 from reconcile_bank_transaction(jsonb_build_object('id', 1702, 'transferAmount', 30017,
  'content', 'chuyen tien', 'referenceCode', 'FT1701', 'transactionDate', '2026-01-01 08:00:00')) \gset
select apply_bank_transaction(jsonb_build_object('id', 1708, 'transferAmount', 30017,
  'content', 'nguoi khac cung luc', 'transactionDate', :'tx_now')) as w17d \gset
select result as k17d from reconcile_bank_transaction(jsonb_build_object('id', 1709, 'transferAmount', 30017,
  'content', 'khoan khac', 'referenceCode', 'FT1709', 'transactionDate', '2026-01-02 08:00:00')) \gset
select count(*) as known17d from known_sepay_ids(array[1701, 1702, 1703, 1708, 1709, 9999]::bigint[]) \gset
select case when :'d17d' = 'duplicate' and :'s17d' = 'duplicate_suspect' and :'s17d2' = 'duplicate_suspect'
             and :'s17d3' = 'duplicate' and :'w17d' = 'no_order' and :'k17d' = 'no_order' and :known17d = 5
             and not exists (select 1 from bank_transactions where sepay_id in (1702, 1703))
             and (select count(*) = 2 and bool_and(suspected_of = 1701 and source = 'reconcile')
                    from bank_transaction_suspects where sepay_id in (1702, 1703))
  then 'OK 17d đối soát không ghi trùng, lưu riêng giao dịch nghi trùng, không chặn nhầm' else 'FAIL 17d' end;
-- 17d2. Webhook gửi lại SAU KHI đối soát đã ghi cùng giao dịch dưới id khác: không ghi lần hai
select result as r17d2 from reconcile_bank_transaction(jsonb_build_object('id', 1706, 'transferAmount', 33317,
  'content', 'chuyen tien', 'referenceCode', 'FT1706', 'transactionDate', '2026-01-03 09:00:00')) \gset
select apply_bank_transaction(jsonb_build_object('id', 1707, 'transferAmount', 33317,
  'content', 'chuyen tien', 'referenceCode', 'FT1706', 'transactionDate', '2026-01-03 09:00:00')) as w17d2 \gset
select apply_bank_transaction(jsonb_build_object('id', 1707, 'transferAmount', 33317,
  'content', 'chuyen tien', 'referenceCode', 'FT1706', 'transactionDate', '2026-01-03 09:00:00')) as w17d3 \gset
select case when :'r17d2' = 'no_order' and :'w17d2' = 'duplicate_suspect' and :'w17d3' = 'duplicate'
             and not exists (select 1 from bank_transactions where sepay_id = 1707)
             and (select source = 'webhook' and suspected_of = 1706 from bank_transaction_suspects where sepay_id = 1707)
  then 'OK 17d2 webhook tới sau đối soát (khác id) không cộng tiền lần hai' else 'FAIL 17d2' end;
-- 17e. Đối soát giao dịch còn thiếu: đi qua apply_bank_transaction, ghi nguồn reconcile, trả mã đơn đã khớp
select code as c17e from orders where status in ('cancelled', 'expired') order by created_at limit 1 \gset
select result as r17e, order_code as oc17e from reconcile_bank_transaction(jsonb_build_object('id', 1704,
  'transferAmount', 21017, 'content', 'com ' || :'c17e', 'transactionDate', :'tx_now')) \gset
select result as r17e2, coalesce(order_code, '') as oc17e2 from reconcile_bank_transaction(jsonb_build_object('id', 1705,
  'transferAmount', 22017, 'content', 'khong ma', 'transactionDate', :'tx_now', 'source', 'webhook')) \gset
select case when :'r17e' = 'late_payment' and :'oc17e' = :'c17e' and :'r17e2' = 'no_order' and :'oc17e2' = ''
             and (select raw->>'source' = 'reconcile' from bank_transactions where sepay_id = 1705)
  then 'OK 17e đối soát ghi giao dịch thiếu (luôn là nguồn reconcile), trả mã đơn đã khớp' else 'FAIL 17e' end;
-- 17f. Cảnh báo "vào nhầm tài khoản": mỗi giao dịch một lần; trả lại thì cảnh báo lại
select count(*) as n17f from claim_foreign_account_alerts(array[1801, 1802, 1801]::bigint[]) \gset
select array_agg(x) as a17f from claim_foreign_account_alerts(array[1802, 1803]::bigint[]) as x \gset
select release_cron_claims('foreign_alert', array[1803]::bigint[]) \gset
select count(*) as n17f2 from claim_foreign_account_alerts(array[1803]::bigint[]) \gset
select case when :n17f = 2 and :'a17f' = '{1803}' and :n17f2 = 1
  then 'OK 17f cảnh báo vào nhầm tài khoản mỗi giao dịch một lần' else 'FAIL 17f' end;
do $$ begin perform release_cron_claims('khac', array[1]::bigint[]); raise exception 'FAIL 17f2';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 17f2 loại việc lạ bị từ chối: %', sqlerrm; end $$;
-- 17g. Chỉ Worker gọi được các hàm cron; người dùng không đọc được bảng mới
select case when exists (
         select 1 from unnest(array['anon', 'authenticated']) as r(role_name),
                       unnest(array['claim_closing_reminders()', 'claim_closing_announcements()',
                                    'claim_new_refunds(integer)', 'apply_bank_transaction(jsonb)',
                                    'reconcile_bank_transaction(jsonb)', 'known_sepay_ids(bigint[])',
                                    'claim_foreign_account_alerts(bigint[])',
                                    'release_cron_claims(text,bigint[])']) as f(fn)
          where has_function_privilege(r.role_name, f.fn, 'execute'))
              or exists (
         select 1 from unnest(array['anon', 'authenticated']) as r(role_name)
          where has_table_privilege(r.role_name, 'sepay_foreign_alerts', 'select'))
              -- 014: admin đọc được bank_transaction_suspects qua RLS; anon thì không.
              or has_table_privilege('anon', 'bank_transaction_suspects', 'select')
              or not has_function_privilege('service_role', 'reconcile_bank_transaction(jsonb)', 'execute')
              or not has_function_privilege('service_role', 'release_cron_claims(text,bigint[])', 'execute')
  then 'FAIL 17g' else 'OK 17g chỉ Worker gọi được các hàm cron' end;

-- 18. Giao dịch nghi trùng xử lý trong app (migration 014). Đang có: 1702, 1703 (đối soát), 1707 (webhook).
\set admin '00000000-0000-0000-0000-000000000001'
-- 18a. "Bỏ qua": lý do bắt buộc, lưu admin đã bấm, chỉ một lần
do $$ begin perform dismiss_suspect_transaction(1703, '00000000-0000-0000-0000-000000000001', '  '); raise exception 'FAIL 18a';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'NOTE_REQUIRED' then raise exception 'FAIL 18a: %', sqlerrm; end if; raise notice 'OK 18a bỏ qua phải có lý do: %', sqlerrm; end $$;
select resolution as rs18a, admin_note as an18a, resolved_by as rb18a
  from dismiss_suspect_transaction(1703, :'admin', ' đúng là trùng ') \gset
do $$ begin perform dismiss_suspect_transaction(1703, '00000000-0000-0000-0000-000000000001', 'lần hai'); raise exception 'FAIL 18a2';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'SUSPECT_RESOLVED' then raise exception 'FAIL 18a2: %', sqlerrm; end if; raise notice 'OK 18a2 không xử lý hai lần: %', sqlerrm; end $$;
select case when :'rs18a' = 'dismissed' and :'an18a' = 'đúng là trùng' and :'rb18a' = :'admin'
             and not exists (select 1 from bank_transactions where sepay_id = 1703)
  then 'OK 18a3 bỏ qua giao dịch nghi trùng: giữ lý do, người bấm, không ghi' else 'FAIL 18a3' end;
-- 18b. "Ghi nhận": lý do bắt buộc; ghi như giao dịch thường (nguồn gốc giữ nguyên), chỉ một lần
do $$ begin perform accept_suspect_transaction(1702, '00000000-0000-0000-0000-000000000001', ''); raise exception 'FAIL 18b0';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'NOTE_REQUIRED' then raise exception 'FAIL 18b0: %', sqlerrm; end if; raise notice 'OK 18b0 ghi nhận phải có lý do: %', sqlerrm; end $$;
select accept_suspect_transaction(1702, :'admin', 'ngân hàng có 2 khoản') as r18b \gset
select case when :'r18b' = 'no_order'
             and (select raw->>'source' = 'reconcile' and match_status = 'no_order' from bank_transactions where sepay_id = 1702)
             and (select resolution = 'accepted' and resolved_at is not null and resolved_by = :'admin'
                         and admin_note = 'ngân hàng có 2 khoản'
                    from bank_transaction_suspects where sepay_id = 1702)
  then 'OK 18b ghi nhận giao dịch nghi trùng như giao dịch thường, lưu lý do và người bấm' else 'FAIL 18b' end;
do $$ begin perform accept_suspect_transaction(1702, '00000000-0000-0000-0000-000000000001', 'lần hai'); raise exception 'FAIL 18b2';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'SUSPECT_RESOLVED' then raise exception 'FAIL 18b2: %', sqlerrm; end if; raise notice 'OK 18b2 không ghi nhận hai lần: %', sqlerrm; end $$;
do $$ begin perform accept_suspect_transaction(-424242, '00000000-0000-0000-0000-000000000001', 'x'); raise exception 'FAIL 18b3';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'SUSPECT_NOT_FOUND' then raise exception 'FAIL 18b3: %', sqlerrm; end if; raise notice 'OK 18b3 giao dịch nghi trùng không tồn tại: %', sqlerrm; end $$;
-- 18c. Id đã có trong bank_transactions (hai nguồn trùng số id): không ghi đè
insert into bank_transaction_suspects (sepay_id, source, suspected_of, raw)
values (1701, 'reconcile', 1708, jsonb_build_object('id', 1701, 'transferAmount', 30017, 'transactionDate', :'tx_now'));
do $$ begin perform accept_suspect_transaction(1701, '00000000-0000-0000-0000-000000000001', 'x'); raise exception 'FAIL 18c';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; if sqlerrm <> 'SUSPECT_RESOLVED' then raise exception 'FAIL 18c: %', sqlerrm; end if; raise notice 'OK 18c không ghi đè giao dịch trùng id: %', sqlerrm; end $$;
-- 18d. Đối soát và webhook gửi lại id đã xử lý thì bỏ qua; xoá giao dịch gốc thì dòng nghi trùng vẫn còn
select count(*) as known18d from known_sepay_ids(array[1702, 1703, 1707]::bigint[]) \gset
select apply_bank_transaction(jsonb_build_object('id', 1703, 'transferAmount', 30017,
  'content', 'gửi lại', 'transactionDate', :'tx_now', 'source', 'reconcile')) as replay18d \gset
select apply_bank_transaction(jsonb_build_object('id', 1702, 'transferAmount', 30017,
  'content', 'gửi lại', 'referenceCode', 'FT1701', 'transactionDate', '2026-01-01 08:00:00')) as replay18d2 \gset
delete from bank_transactions where sepay_id = 1706;
select case when :known18d = 3 and :'replay18d' = 'duplicate' and :'replay18d2' = 'duplicate'
             and (select suspected_of is null and resolution is null from bank_transaction_suspects where sepay_id = 1707)
  then 'OK 18d gửi lại id đã xử lý thì bỏ qua; mất giao dịch gốc vẫn giữ dòng nghi trùng' else 'FAIL 18d' end;
-- 18g. Ghi nhận vào một đơn đang chờ: đơn thành đã trả. Ghi nhận khoản thứ hai: thành chuyển trùng, có dòng hoàn
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000018', 'tuan18@ticketbox.vn', '{"name":"Tuấn"}');
insert into daily_menus (menu_date, status, published_at) values ('2099-08-01', 'published', now()) returning id as m18 \gset
insert into daily_menu_items (menu_id, dish_id, price)
  select :m18, id, 33000 from dishes order by id limit 1 returning id as i18 \gset
select code as c18, total as t18, id as o18 from create_order('00000000-0000-0000-0000-000000000018', :m18,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i18, 'qty', 1)), null, 'k18') \gset
insert into bank_transaction_suspects (sepay_id, source, suspected_of, raw) values
  (1901, 'reconcile', null, jsonb_build_object('id', 1901, 'transferAmount', :t18,
     'content', 'com ' || :'c18', 'transactionDate', :'tx_now', 'source', 'reconcile')),
  (1902, 'webhook', null, jsonb_build_object('id', 1902, 'transferAmount', :t18,
     'content', :'c18' || ' lan 2', 'transactionDate', :'tx_now'));
select accept_suspect_transaction(1901, :'admin', 'ngân hàng có khoản này') as r18g \gset
select accept_suspect_transaction(1902, :'admin', 'kiểm tra lại') as r18h \gset
select case when :'r18g' = 'matched' and :'r18h' = 'duplicate_payment'
             and (select status = 'paid' and paid_amount = :t18 from orders where id = :'o18')
             and exists (select 1 from refunds where order_id = :'o18' and reason = 'duplicate_payment'
                           and bank_transaction_id = 1902 and amount = :t18 and status = 'pending')
  then 'OK 18g ghi nhận vào đơn chờ thì đơn đã trả; ghi nhận khoản thứ hai thì có dòng hoàn chuyển trùng' else 'FAIL 18g' end;
-- 18e. Chỉ admin đọc được danh sách nghi trùng; chỉ Worker xử lý được
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
select count(*) as user18e from bank_transaction_suspects \gset
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
select count(*) as admin18e from bank_transaction_suspects \gset
do $$ begin update bank_transaction_suspects set resolution = 'dismissed'; raise exception 'FAIL 18e';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'OK 18e admin không sửa thẳng bảng nghi trùng: %', sqlerrm; end $$;
reset role;
select case when :user18e = 0 and :admin18e >= 3
             and not exists (
               select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r(role_name)
                where has_function_privilege(r.role_name, 'record_bank_transaction(jsonb)', 'execute'))
             and not exists (
               select 1 from unnest(array['anon', 'authenticated']) as r(role_name),
                             unnest(array['accept_suspect_transaction(bigint,uuid,text)',
                                          'dismiss_suspect_transaction(bigint,uuid,text)']) as f(fn)
                where has_function_privilege(r.role_name, f.fn, 'execute'))
             and has_function_privilege('service_role', 'accept_suspect_transaction(bigint,uuid,text)', 'execute')
             and has_function_privilege('service_role', 'dismiss_suspect_transaction(bigint,uuid,text)', 'execute')
  then 'OK 18f chỉ admin đọc, chỉ Worker xử lý giao dịch nghi trùng' else 'FAIL 18f' end;

-- 19. Admin đổi món trên đơn (migration 016). Menu ngày xa, người mới, món riêng.
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000019', 'hoa19@ticketbox.vn', '{"name":"Hoa"}');
insert into dishes (name, default_price) values ('Cá kho 19', 45000) returning id as d19a \gset
insert into dishes (name, default_price) values ('Gà rang 19', 42000) returning id as d19b \gset
insert into dishes (name, default_price) values ('Thịt kho 19', 39000) returning id as d19c \gset
insert into daily_menus (menu_date, status, published_at) values ('2099-09-01', 'published', now()) returning id as m19 \gset
insert into daily_menu_items (menu_id, dish_id, price) values (:m19, :d19a, 40000) returning id as i19a \gset
insert into daily_menu_items (menu_id, dish_id, price, quota) values (:m19, :d19b, 45000, 1) returning id as i19b \gset
select id as o19, total as t19 from create_order('00000000-0000-0000-0000-000000000019', :m19,
  jsonb_build_array(jsonb_build_object('menu_item_id', :i19a, 'qty', 2),
                    jsonb_build_object('menu_item_id', :i19b, 'qty', 1)), null, 'k19') \gset
select id as l19a from order_items where order_id = :'o19' and menu_item_id = :i19a \gset
-- 19a. Đổi 1 trong 2 suất Cá sang Gà (Gà đã hết suất): dòng mới giữ giá Cá, tiền đơn giữ nguyên
select status as s19a from admin_swap_order_item(:'admin', :'o19', :l19a, 1, :i19b, null, 'Quán báo hết món') \gset
select case when (select total = :t19 and items_changed_at is not null from orders where id = :'o19')
             and (select qty from order_items where id = :l19a) = 1
             and exists (select 1 from order_items where order_id = :'o19' and menu_item_id = :i19b
                           and unit_price = 40000 and qty = 1 and swapped_from = 'Cá kho 19'
                           and swap_note = 'Quán báo hết món' and swapped_by = :'admin' and swapped_at is not null)
             and exists (select 1 from order_items where order_id = :'o19' and menu_item_id = :i19b
                           and unit_price = 45000 and qty = 1 and swapped_from is null)
             and (select taken from daily_menu_items where id = :i19a) = 1
             and (select taken = 2 and quota = 2 from daily_menu_items where id = :i19b)
  then 'OK 19a đổi 1 suất: tiền giữ nguyên, dòng mới giữ giá cũ, chuyển suất và nới quota' else 'FAIL 19a' end;
-- 19b. Đổi nốt suất Cá còn lại: gộp vào dòng đã đổi cùng giá, dòng Cá hết thì xoá
select status as s19b from admin_swap_order_item(:'admin', :'o19', :l19a, 1, :i19b, null, null) \gset
select case when not exists (select 1 from order_items where id = :l19a)
             and (select qty = 2 and swap_note = 'Quán báo hết món' from order_items
                   where order_id = :'o19' and menu_item_id = :i19b and swapped_from = 'Cá kho 19')
             and (select count(*) from order_items where order_id = :'o19') = 2
             and (select taken from daily_menu_items where id = :i19a) = 0
             and (select taken = 3 and quota = 3 from daily_menu_items where id = :i19b)
             and (select total from orders where id = :'o19') = :t19
  then 'OK 19b đổi nốt: gộp vào dòng đã đổi cùng giá, dòng cũ hết thì xoá' else 'FAIL 19b' end;
-- 19c. Đổi 1 suất về đúng món gốc: hết đánh dấu "đã đổi"
select id as l19s from order_items where order_id = :'o19' and swapped_from = 'Cá kho 19' \gset
select status as s19c from admin_swap_order_item(:'admin', :'o19', :l19s, 1, :i19a, null, null) \gset
select id as l19r from order_items where order_id = :'o19' and menu_item_id = :i19a \gset
select case when (select unit_price = 40000 and qty = 1 and swapped_from is null and swapped_at is null
                    from order_items where id = :l19r)
             and (select qty from order_items where id = :l19s) = 1
  then 'OK 19c đổi về đúng món gốc thì hết đánh dấu đã đổi' else 'FAIL 19c' end;
-- 19d. Món ngoài thực đơn (danh mục): thêm ẩn vào menu ngày đó với giá mặc định, dòng giữ giá cũ
select status as s19d from admin_swap_order_item(:'admin', :'o19', :l19r, 1, null, :d19c, 'Quán gợi ý món khác') \gset
select case when exists (select 1 from daily_menu_items where menu_id = :m19 and dish_id = :d19c
                           and not is_available and added_by_swap and price = 39000 and taken = 1 and quota is null)
             and not exists (select 1 from daily_menu_items where menu_id = :m19 and added_by_swap and dish_id <> :d19c)
             and exists (select 1 from order_items oi join daily_menu_items mi on mi.id = oi.menu_item_id
                          where oi.order_id = :'o19' and mi.dish_id = :d19c and oi.dish_name = 'Thịt kho 19'
                            and oi.unit_price = 40000 and oi.swapped_from = 'Cá kho 19')
             and (select total from orders where id = :'o19') = :t19
  then 'OK 19d món ngoài thực đơn: thêm ẩn vào menu ngày đó, dòng giữ giá cũ' else 'FAIL 19d' end;
-- 19e. Các trường hợp bị chặn
create function pg_temp.swap_error(p_admin uuid, p_order uuid, p_line bigint, p_qty int,
                                   p_item bigint, p_dish bigint) returns text
language plpgsql as $$
begin
  perform admin_swap_order_item(p_admin, p_order, p_line, p_qty, p_item, p_dish, null);
  return 'không lỗi';
exception when others then return sqlerrm;
end $$;
select id as l19x from order_items where order_id = :'o19' and menu_item_id = :i19b and swapped_from is null \gset
update daily_menus set delivered_at = now() where id = :m19;
select pg_temp.swap_error(:'admin', :'o19', :l19x, 1, :i19a, null) as e19delivered \gset
update daily_menus set delivered_at = null where id = :m19;
select case when pg_temp.swap_error(:'admin', :'o19', :l19x, 1, :i19b, null) = 'SWAP_SAME_DISH'
             and pg_temp.swap_error(:'admin', :'o19', :l19x, 5, :i19a, null) = 'INVALID_QTY'
             and pg_temp.swap_error(:'admin', :'o18', :l19x, 1, :i19a, null) = 'ORDER_ITEM_NOT_FOUND'
             and pg_temp.swap_error('00000000-0000-0000-0000-000000000019', :'o19', :l19x, 1, :i19a, null) = 'FORBIDDEN'
             and pg_temp.swap_error(:'admin', :'o19', :l19x, 1, null, null) = 'SWAP_TARGET_NOT_FOUND'
             and pg_temp.swap_error(:'admin', :'o19', :l19x, 1, :i18, null) = 'SWAP_TARGET_NOT_FOUND'
             and :'e19delivered' = 'MENU_ALREADY_DELIVERED'
  then 'OK 19e chặn: cùng món, quá số suất, dòng của đơn khác, không phải admin, món ngoài menu ngày đó, cơm đã tới'
  else 'FAIL 19e' end;
-- 19f. Hủy đơn đã đổi: trả đủ suất của từng món, kể cả món có hai dòng (Gà 45K và Gà giữ giá 40K)
select status as s19f from admin_cancel_order(:'o19', 'thử trả suất') \gset
select case when (select taken from daily_menu_items where id = :i19a) = 0
             and (select taken from daily_menu_items where id = :i19b) = 0
             and (select taken from daily_menu_items where menu_id = :m19 and dish_id = :d19c) = 0
             and pg_temp.swap_error(:'admin', :'o19', :l19x, 1, :i19a, null) = 'ORDER_NOT_SWAPPABLE'
  then 'OK 19f hủy đơn đã đổi: trả đủ suất từng món; đơn đã hủy không đổi được' else 'FAIL 19f' end;
-- 19g. Chỉ Worker gọi được
select case when not has_function_privilege('anon', 'admin_swap_order_item(uuid,uuid,bigint,int,bigint,bigint,text)', 'execute')
             and not has_function_privilege('authenticated', 'admin_swap_order_item(uuid,uuid,bigint,int,bigint,bigint,text)', 'execute')
             and has_function_privilege('service_role', 'admin_swap_order_item(uuid,uuid,bigint,int,bigint,bigint,text)', 'execute')
  then 'OK 19g chỉ Worker gọi được hàm đổi món' else 'FAIL 19g' end;

-- 20. Sao lưu ra Google Sheet (migration 017)
-- 20a. Dòng đơn: mỗi món một dòng, có món gốc của dòng đã đổi (đơn của mục 19, ngày 2099-09-01)
select count(*) as n20a, count(*) filter (where swapped_from = 'Cá kho 19') as sw20a,
       bool_and(status = 'cancelled' and customer_email = 'hoa19@ticketbox.vn') as ok20a
  from sheet_order_rows('2099-09-01') \gset
select case when :n20a = 3 and :sw20a = 2 and :'ok20a' = 't'
  then 'OK 20a dòng đơn: mỗi món một dòng, ghi món gốc của dòng đã đổi' else 'FAIL 20a' end;
-- 20b. Hoàn tiền đã chuyển: số tài khoản chỉ còn 4 số cuối
insert into refunds (user_id, amount, reason, status, done_at, to_bank_code, to_account_no, to_account_name)
values ('00000000-0000-0000-0000-000000000019', 20000, 'manual', 'done', now(), '970415', '0123456789', 'NGUYEN THI HOA');
select count(*) as n20b, bool_and(account_no_last4 = '****6789') as ok20b
  from sheet_refund_rows((now() at time zone 'Asia/Ho_Chi_Minh')::date) where amount = 20000 \gset
select case when :n20b = 1 and :'ok20b' = 't'
             and not exists (select 1 from sheet_refund_rows((now() at time zone 'Asia/Ho_Chi_Minh')::date)
                              where account_no_last4 like '%0123%')
  then 'OK 20b hoàn tiền: số tài khoản chỉ còn 4 số cuối' else 'FAIL 20b' end;
-- 20c. Giao dịch theo ngày giờ ngân hàng, đánh dấu giao dịch giả lập, không có payload gốc
insert into bank_transactions (sepay_id, amount, content, transaction_date, match_status, raw)
values (-2001, 5000, 'thử sao lưu', now(), 'no_order', '{"bí mật":"không ra Sheet"}');
select count(*) as n20c, bool_and(is_simulated) as sim20c
  from sheet_transaction_rows((now() at time zone 'Asia/Ho_Chi_Minh')::date) where sepay_id = -2001 \gset
select case when :n20c = 1 and :'sim20c' = 't' then 'OK 20c giao dịch: theo ngày ngân hàng, đánh dấu giả lập'
  else 'FAIL 20c' end;
-- 20d. Ngày đã sao lưu không bao giờ lùi; đo được dung lượng DB; chỉ Worker gọi được
select mark_sheet_backup('orders', '2099-12-31');
select mark_sheet_backup('orders', '2099-01-01');
select case when (select last_date = '2099-12-31' from sheet_backups where kind = 'orders')
             and database_size_bytes() > 0
             and not exists (
               select 1 from unnest(array['anon', 'authenticated']) as r(role_name),
                             unnest(array['sheet_order_rows(date)', 'sheet_transaction_rows(date)',
                                          'sheet_refund_rows(date)', 'database_size_bytes()',
                                          'mark_sheet_backup(text,date)']) as f(fn)
                where has_function_privilege(r.role_name, f.fn, 'execute'))
             and has_function_privilege('service_role', 'sheet_order_rows(date)', 'execute')
             and not has_table_privilege('authenticated', 'sheet_backups', 'select')
  then 'OK 20d ngày sao lưu không lùi; đo dung lượng; chỉ Worker gọi được' else 'FAIL 20d' end;

-- 9. Tới giờ chốt
update daily_menus set closes_at = now() - interval '1 second';
select id, status from close_due_menus();
select code, status from orders order by created_at;

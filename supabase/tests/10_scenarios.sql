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

-- 9. Tới giờ chốt
update daily_menus set closes_at = now() - interval '1 second';
select id, status from close_due_menus();
select code, status from orders order by created_at;

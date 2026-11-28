-- Kịch bản kiểm thử DB: chạy sau khi apply migrations. Mỗi NOTICE "OK ..." là một case pass; lỗi "FAIL ..." là case hỏng.
\set ON_ERROR_STOP 1
\set QUIET 1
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
select apply_bank_transaction(jsonb_build_object('id',1,'transferAmount',70000,'content','MBVCB '||:'lan_code'||' chuyen tien','transactionDate','2026-11-30 09:10:00')) as r1;
select apply_bank_transaction(jsonb_build_object('id',2,'transferAmount',10000,'code',:'lan_code','content','x','transactionDate','2026-11-30 09:11:00')) as r2;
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
update profiles set refund_bank_code='MB', refund_account_no='0123456789', refund_account_name='NGUYEN THI LAN' where email='lan@ticketbox.vn';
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
update profiles set refund_account_no='999' where id = auth.uid();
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
update profiles set refund_bank_code='MB', refund_account_no='111222333', refund_account_name='BARO' where email='baro@ticketbox.vn';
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

-- 9. Tới giờ chốt
update daily_menus set closes_at = now() - interval '1 second';
select id, status from close_due_menus();
select code, status from orders order by created_at;

-- =====================================================================
-- 20_security.sql  --  kiểm tra bảo mật DB (cần migration 001..015)
--
-- Run on a local DB:  docker exec -i supabase_db_com-trua psql -U postgres -d postgres < this_file
-- Everything happens inside one transaction that is rolled back; no data is left behind.
-- Every case prints "NOTICE:  OK S-nn ..."; a failure raises "FAIL S-nn ..." and stops (exit code != 0).
-- Run against 001..014 only (without 015) to watch the checks that guard F-01..F-05 fail.
-- =====================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
begin;

-- helper: expect an error whose message contains p_like
create function pg_temp.expect_error(p_id text, p_sql text, p_like text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm ilike '%' || p_like || '%' then
      raise notice 'OK % (denied: %)', p_id, left(sqlerrm, 80);
      return;
    end if;
    raise exception 'FAIL %: expected error like "%", got "%"', p_id, p_like, sqlerrm;
  end;
  raise exception 'FAIL %: statement succeeded but must be denied: %', p_id, p_sql;
end $$;

-- ---------------------------------------------------------------------
-- S1 sign-up gate (handle_new_user)
-- ---------------------------------------------------------------------
select pg_temp.expect_error('S-01a gmail', $$insert into auth.users (id, email) values (gen_random_uuid(), 'a@gmail.com')$$, 'ticketbox.vn');
select pg_temp.expect_error('S-01b suffix trick', $$insert into auth.users (id, email) values (gen_random_uuid(), 'x@ticketbox.vn.evil.com')$$, 'ticketbox.vn');
select pg_temp.expect_error('S-01c double @', $$insert into auth.users (id, email) values (gen_random_uuid(), 'x@ticketbox.vn@evil.com')$$, 'ticketbox.vn');
select pg_temp.expect_error('S-01d null email (phone / anonymous)', $$insert into auth.users (id, email) values (gen_random_uuid(), null)$$, 'ticketbox.vn');
select pg_temp.expect_error('S-01e email/password provider with a company address',
  $$insert into auth.users (id, email, raw_app_meta_data) values (gen_random_uuid(), 'ceo@ticketbox.vn', '{"provider":"email","providers":["email"]}')$$, 'Google');

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'Emp.One@TicketBox.vn', '{"provider":"google","providers":["google"]}', jsonb_build_object('full_name', repeat('x', 500))),
  ('00000000-0000-0000-0000-0000000000a2', 'emp.two@ticketbox.vn', '{"provider":"google","providers":["google"]}', '{"full_name":"Emp Two"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'boss@ticketbox.vn',    '{"provider":"google","providers":["google"]}', '{"full_name":"Boss"}');
update profiles set role = 'admin' where email = 'boss@ticketbox.vn';
do $$ begin
  if (select email from profiles where id = '00000000-0000-0000-0000-0000000000a1') <> 'emp.one@ticketbox.vn' then raise exception 'FAIL S-01f email not lower-cased'; end if;
  if (select char_length(full_name) from profiles where id = '00000000-0000-0000-0000-0000000000a1') <> 100 then raise exception 'FAIL S-01g full_name not capped at 100'; end if;
  raise notice 'OK S-01f/g google sign-up accepted, email lower-cased, name capped';
end $$;

-- ---------------------------------------------------------------------
-- S2 email change gate on auth.users
-- ---------------------------------------------------------------------
select pg_temp.expect_error('S-02a change email to outsider', $$update auth.users set email = 'outsider@gmail.com' where id = '00000000-0000-0000-0000-0000000000a2'$$, 'ticketbox.vn');
update auth.users set email = 'emp.two.renamed@ticketbox.vn' where id = '00000000-0000-0000-0000-0000000000a2';
update auth.users set raw_user_meta_data = raw_user_meta_data where id = '00000000-0000-0000-0000-0000000000a2';
do $$ begin raise notice 'OK S-02b company rename + no-op update still allowed'; end $$;

-- ---------------------------------------------------------------------
-- S3 privileges
-- ---------------------------------------------------------------------
do $$
declare r record; n int := 0;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    if has_function_privilege('anon', r.sig, 'execute') then raise exception 'FAIL S-03a anon can execute %', r.sig; end if;
    if has_function_privilege('authenticated', r.sig, 'execute') and r.proname not in ('is_admin', 'is_company_session') then
      raise exception 'FAIL S-03b authenticated can execute %', r.sig; end if;
    n := n + 1;
  end loop;
  raise notice 'OK S-03a/b % public functions: anon none, authenticated only is_admin/is_company_session', n;
end $$;
do $$
declare r record;
begin
  for r in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') and not c.relrowsecurity loop
    raise exception 'FAIL S-03c RLS off on %', r.relname; end loop;
  for r in select c.relname, p.priv from pg_class c cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER']) p(priv)
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','p') and has_table_privilege('authenticated', c.oid, p.priv) loop
    raise exception 'FAIL S-03d authenticated has % on %', r.priv, r.relname; end loop;
  for r in select c.relname, p.priv from pg_class c cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p(priv)
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','p') and has_table_privilege('anon', c.oid, p.priv) loop
    raise exception 'FAIL S-03e anon has % on %', r.priv, r.relname; end loop;
  raise notice 'OK S-03c/d/e RLS on everywhere; no TRUNCATE/REFERENCES/TRIGGER for authenticated; anon read-only';
end $$;

-- future objects must not be open by default
create table public.zz_future_table (id int primary key);
create function public.zz_future_fn() returns int language sql as $$ select 1 $$;
do $$ begin
  if has_table_privilege('authenticated', 'public.zz_future_table', 'select') or has_table_privilege('anon', 'public.zz_future_table', 'select') then
    raise exception 'FAIL S-04a new table is readable by API roles by default'; end if;
  if has_function_privilege('authenticated', 'public.zz_future_fn()', 'execute') or has_function_privilege('anon', 'public.zz_future_fn()', 'execute') then
    raise exception 'FAIL S-04b new function is executable by API roles by default'; end if;
  if not has_function_privilege('service_role', 'public.zz_future_fn()', 'execute') then
    raise exception 'FAIL S-04c service_role lost default EXECUTE on new functions'; end if;
  raise notice 'OK S-04 defaults: new table/function closed to anon+authenticated, still open to service_role';
end $$;

-- ---------------------------------------------------------------------
-- S5 RLS with real-shaped JWT claims
--   google = {"email":..,"app_metadata":{"provider":"google"}}
-- ---------------------------------------------------------------------
insert into dishes (name, default_price) values ('zz dish', 40000);
insert into daily_menus (menu_date) values ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 400);
update daily_menus set status = 'published', published_at = now(), closes_at = now() + interval '2 hours' where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date + 400;
insert into daily_menu_items (menu_id, dish_id, price, quota) select m.id, d.id, 40000, 10 from daily_menus m, dishes d where d.name = 'zz dish' and m.menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date + 400;
select id as zz_menu from daily_menus where menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date + 400 \gset
select id as zz_item from daily_menu_items where menu_id = :zz_menu \gset
select code from create_order('00000000-0000-0000-0000-0000000000a1', :zz_menu, format('[{"menu_item_id":%s,"qty":1}]', :zz_item)::jsonb, null, 'k1') \gset o1_
select code from create_order('00000000-0000-0000-0000-0000000000a2', :zz_menu, format('[{"menu_item_id":%s,"qty":1}]', :zz_item)::jsonb, null, 'k2') \gset o2_

create function pg_temp.as_session(p_claims text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', p_claims, true);
  set local role authenticated;
  begin execute p_sql into v; exception when others then reset role; perform set_config('request.jwt.claims', '', true); return 'ERR: ' || sqlerrm; end;
  reset role; perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

do $$
declare
  emp1  text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"emp.one@ticketbox.vn","app_metadata":{"provider":"google"}}';
  emp1_email_provider text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"emp.one@ticketbox.vn","app_metadata":{"provider":"email"}}';
  emp1_outsider text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"emp.one@gmail.com","app_metadata":{"provider":"google"}}';
  boss  text := '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated","email":"boss@ticketbox.vn","app_metadata":{"provider":"google"}}';
  boss_outsider text := '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated","email":"boss@gmail.com","app_metadata":{"provider":"google"}}';
begin
  if pg_temp.as_session(emp1, 'select count(*)::text from orders') <> '1' then raise exception 'FAIL S-05a employee must see exactly her own order'; end if;
  if pg_temp.as_session(emp1, 'select count(*)::text from profiles') <> '1' then raise exception 'FAIL S-05b employee must see only her own profile'; end if;
  if pg_temp.as_session(emp1, 'select count(*)::text from bank_transactions') <> '0' then raise exception 'FAIL S-05c employee must not see bank_transactions'; end if;
  if pg_temp.as_session(boss, 'select count(*)::text from orders') <> (select count(*)::text from orders) then raise exception 'FAIL S-05d admin must see all orders'; end if;
  if pg_temp.as_session(emp1_email_provider, 'select count(*)::text from orders') <> '0' then raise exception 'FAIL S-05e email-provider session must see nothing'; end if;
  if pg_temp.as_session(emp1_outsider, 'select count(*)::text from orders') <> '0' then raise exception 'FAIL S-05f non-company email session must see nothing'; end if;
  if pg_temp.as_session(boss_outsider, 'select count(*)::text from orders') <> '0' then raise exception 'FAIL S-05g admin uuid with non-company email must see nothing'; end if;
  if pg_temp.as_session(boss_outsider, 'select count(*)::text from settings') <> '0' then raise exception 'FAIL S-05h non-company session must not read settings (bank account)'; end if;
  raise notice 'OK S-05a..h RLS: own rows only, admin sees all, email-provider / non-company sessions see nothing';

  if pg_temp.as_session(emp1, 'update profiles set role = ''admin'' where id = auth.uid()') not like 'ERR: permission denied%' then raise exception 'FAIL S-06a employee can set role'; end if;
  if pg_temp.as_session(emp1, 'update profiles set email = ''boss@ticketbox.vn'' where id = auth.uid()') not like 'ERR: permission denied%' then raise exception 'FAIL S-06b employee can set email'; end if;
  if pg_temp.as_session(emp1, 'update orders set status = ''paid'', total = 0 where user_id = auth.uid()') not like 'ERR: permission denied%' then raise exception 'FAIL S-06c employee can update orders'; end if;
  if pg_temp.as_session(emp1, 'insert into bank_transactions (sepay_id, amount, match_status, raw) values (9001, 1, ''matched'', ''{}'')') not like 'ERR: permission denied%' then raise exception 'FAIL S-06d employee can insert bank_transactions'; end if;
  if pg_temp.as_session(emp1, 'truncate order_items') not like 'ERR: permission denied%' then raise exception 'FAIL S-06e employee can truncate'; end if;
  if pg_temp.as_session(emp1, 'select apply_bank_transaction(''{}''::jsonb)') not like 'ERR: permission denied%' then raise exception 'FAIL S-06f employee can call apply_bank_transaction'; end if;
  if pg_temp.as_session(emp1, 'update settings set bank_account_no = ''1234'' returning ''changed''') is not null then raise exception 'FAIL S-06g employee changed settings'; end if;
  raise notice 'OK S-06a..g employee cannot escalate, forge orders/transactions, truncate, call RPCs or edit settings';
end $$;

-- ---------------------------------------------------------------------
-- S7 audit trail on settings
-- ---------------------------------------------------------------------
do $$
declare n_before int; n_after int;
begin
  select count(*) into n_before from settings_audit;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated","email":"boss@ticketbox.vn","app_metadata":{"provider":"google"}}', true);
  set local role authenticated;
  update settings set bank_account_no = '99887766', bank_code = '970422', bank_account_name = 'X', updated_at = now();
  reset role; perform set_config('request.jwt.claims', '', true);
  select count(*) into n_after from settings_audit;
  if n_after <> n_before + 1 then raise exception 'FAIL S-07a settings change not audited'; end if;
  if (select changed_by from settings_audit order by id desc limit 1) <> '00000000-0000-0000-0000-0000000000a3' then raise exception 'FAIL S-07b audit row lacks the admin id'; end if;
  if pg_temp.as_session('{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"emp.one@ticketbox.vn","app_metadata":{"provider":"google"}}', 'select count(*)::text from settings_audit') <> '0' then
    raise exception 'FAIL S-07c employee can read the audit trail'; end if;
  raise notice 'OK S-07 settings change audited with the admin id; employees cannot read the audit trail';
end $$;

-- ---------------------------------------------------------------------
-- S8 cost cap
-- ---------------------------------------------------------------------
do $$
declare v text;
begin
  select coalesce((select split_part(c, '=', 2) from pg_db_role_setting s, unnest(s.setconfig) c
                    where s.setdatabase = 0 and s.setrole = (select oid from pg_roles where rolname = 'authenticated') and c like 'statement_timeout=%'), 'unset') into v;
  if v not in ('3s', '2s', '1s', '3000ms', '2000ms', '1000ms') then raise exception 'FAIL S-08 authenticated statement_timeout is %', v; end if;
  raise notice 'OK S-08 authenticated statement_timeout = %', v;
end $$;

rollback;

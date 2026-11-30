-- =====================================================================
-- 015_security_hardening.sql  --  kiểm tra bảo mật DB ngày 30/11/2026 (PLAN mục 16)
--
-- DB-side fixes from the security audit. Nothing here changes a business rule or an RPC
-- signature. Reads under RLS, Worker RPCs (service role), Realtime and supabase/tests/10_scenarios.sql
-- keep working. Regression checks: supabase/tests/20_security.sql.
--
-- From now on (section 3): a new table the API must read needs an explicit `grant select ... to
-- authenticated` plus RLS; a new function is closed to anon/authenticated by default.
--
-- Idempotent: every statement can be re-run (create or replace / drop ... if exists / if not exists /
-- revoke+grant of an explicit allow-list).
--
-- Sections
--   1. Company-only + Google-only boundary on auth.users (INSERT and email UPDATE)      F-01 F-02
--   2. RLS: RESTRICTIVE "company session" policy on every table                         F-01 F-02
--   3. Least-privilege table/column grants (allow-list) + safe default privileges       F-03 F-04
--   4. search_path of every public function pinned (pg_temp last)                       F-05
--   5. statement_timeout for `authenticated` (cap on nested-embed DoS)                  F-06
--   6. Policy clean-up: (select auth.uid()), no duplicate permissive policies           F-07
--   7. Indexes for foreign keys (incl. refunds.user_id used by a policy)                F-08
--   8. Audit trail for settings changes (payment destination)                           F-09
--   9. Self-check: the migration aborts if the end state is not least-privilege
--
-- Rollback of the riskiest piece (section 2) if it ever locks real users out:
--   drop policy <table>_company_only on public.<table>;  (one per table, or just
--   create or replace function is_company_session() returns boolean language sql as 'select true';)
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Auth boundary
-- ---------------------------------------------------------------------

-- handle_new_user (001): same rule, three fixes.
--   * Anchored match instead of split_part(...,'@',2): exactly one '@', non-empty local part,
--     domain exactly ticketbox.vn.
--   * Reject any sign-up whose provider is KNOWN and is not google (email/password, phone, anonymous).
--     GoTrue writes raw_app_meta_data.provider before the INSERT (verified against GoTrue v2.199 with
--     an email sign-up: the trigger saw {"provider":"email"}). Direct SQL inserts that carry no
--     provider (supabase/tests, dashboard "Add user") are still accepted, so tests keep working.
--     Without this, "Email" provider + "Confirm email = off" lets anyone create a session as
--     ceo@ticketbox.vn without owning that mailbox (domain is checked, ownership is not).
--   * full_name is trimmed and capped at 100 chars (it is attacker-controlled on non-OAuth paths).
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email    text := lower(btrim(coalesce(new.email, '')));
  v_provider text := new.raw_app_meta_data ->> 'provider';
  v_name     text;
begin
  if v_email !~ '^[^@\s]+@ticketbox\.vn$' then
    raise exception 'Chỉ chấp nhận tài khoản @ticketbox.vn';
  end if;
  if v_provider is not null and v_provider <> 'google' then
    raise exception 'Chỉ chấp nhận đăng nhập bằng Google';
  end if;

  v_name := left(coalesce(
              nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
              nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
              split_part(v_email, '@', 1)), 100);

  insert into profiles (id, email, full_name) values (new.id, v_email, v_name);
  return new;
end $$;

revoke execute on function handle_new_user() from public, anon, authenticated;

-- A signed-in user can ask GoTrue to change their email (PUT /auth/v1/user) EVEN WHEN the Email provider
-- is switched off (verified on GoTrue v2.199: only the SMTP step failed locally). The confirmed change
-- is a plain UPDATE of auth.users.email that no trigger looked at. Block any change to a non-company
-- address. Only fires when the value actually changes (GoTrue rewrites the whole row on many updates).
create or replace function guard_auth_user_email_change() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if new.email is distinct from old.email
     and lower(btrim(coalesce(new.email, ''))) !~ '^[^@\s]+@ticketbox\.vn$' then
    raise exception 'Chỉ chấp nhận tài khoản @ticketbox.vn';
  end if;
  return new;
end $$;

revoke execute on function guard_auth_user_email_change() from public, anon, authenticated;

-- `create or replace trigger` (PG14+) needs only the TRIGGER privilege that migration 001 already
-- relied on; auth.users is owned by supabase_auth_admin so we avoid DROP TRIGGER on it.
create or replace trigger on_auth_user_email_change
  before update of email on auth.users
  for each row execute function guard_auth_user_email_change();


-- ---------------------------------------------------------------------
-- 2. RLS: the API session itself must be a company Google session
--    The Worker already re-checks (middleware/auth.ts allowedEmailOf) but a browser talking straight to
--    /rest/v1 only meets RLS, which so far only looked at auth.uid(). Claims used are server-controlled:
--    `email` and `app_metadata.provider` (user_metadata is user-editable and is NOT used).
--    When the request has no JWT claims at all (SQL editor, migrations, tests) the check passes: an API
--    request as `authenticated` always carries claims.
-- ---------------------------------------------------------------------
create or replace function is_company_session() returns boolean
language sql stable set search_path = pg_catalog, pg_temp as $$
  select coalesce(
    (auth.jwt() ->> 'email') ~* '^[^@\s]+@ticketbox\.vn$'
      and (auth.jwt() -> 'app_metadata' ->> 'provider') = 'google',
    auth.jwt() is null)
$$;

revoke execute on function is_company_session() from public, anon, authenticated;
grant  execute on function is_company_session() to authenticated;   -- RLS evaluates it as the caller
grant  execute on function is_company_session() to service_role;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'settings', 'dishes', 'daily_menus', 'daily_menu_items', 'orders', 'order_items',
    'bank_transactions', 'refunds', 'bank_transaction_suspects'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_company_only', t);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated '
      'using ((select public.is_company_session())) with check ((select public.is_company_session()))',
      t || '_company_only', t);
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- 3. Least-privilege grants
--    Supabase default privileges give `authenticated` ALL on every new table (incl. TRUNCATE, TRIGGER,
--    REFERENCES, MAINTAIN) and EXECUTE on every new function (via PUBLIC). RLS stops the API from using
--    most of it, but one forgotten `enable row level security` in a future migration would expose the
--    whole table to every employee (proved in findings.md F-04). So: revoke everything, grant exactly
--    what src/client uses, and make the defaults safe for tables/functions created from now on.
-- ---------------------------------------------------------------------

-- Existing tables/views: reset to an explicit allow-list.
revoke all on public.profiles, public.settings, public.dishes, public.daily_menus,
              public.daily_menu_items, public.orders, public.order_items, public.bank_transactions,
              public.refunds, public.bank_transaction_suspects, public.sepay_foreign_alerts,
              public.menu_item_summary
  from anon, authenticated;

-- Everyone signed in may read (RLS decides which rows).
grant select on public.profiles, public.settings, public.dishes, public.daily_menus,
                public.daily_menu_items, public.orders, public.order_items, public.bank_transactions,
                public.refunds, public.bank_transaction_suspects, public.menu_item_summary
  to authenticated;

-- Employee self-service (profiles_update_self): refund account only.
grant update (refund_bank_code, refund_account_no, refund_account_name) on public.profiles to authenticated;

-- Admin pages that write straight through supabase-js (RLS requires is_admin(); columns = what
-- src/client/lib/admin/admin-repository.ts sends; `taken`, `status`, `closes_at`... stay service-only).
grant update (is_open, cutoff_time, payment_window, max_qty_per_order, max_orders_per_day,
              delivery_place, delivery_time, bank_code, bank_account_no, bank_account_name,
              service_fee, updated_at)
  on public.settings to authenticated;
grant insert (name, default_price, tag, is_archived), update (name, default_price, tag, is_archived)
  on public.dishes to authenticated;
grant insert (menu_date), delete on public.daily_menus to authenticated;
grant insert (menu_id, dish_id, price, quota, is_available, sort),
      update (price, quota, is_available, sort),
      delete
  on public.daily_menu_items to authenticated;

-- Public home page (migration 004/005): same as before.
grant select on public.dishes, public.daily_menus, public.daily_menu_items to anon;
grant select (is_open, cutoff_time, payment_window, max_qty_per_order, max_orders_per_day,
              service_fee, delivery_time)
  on public.settings to anon;

-- Sequences are not reachable through the API (identity columns need no sequence privilege).
revoke all on all sequences in schema public from anon, authenticated;

-- Objects created by `postgres` from now on: no automatic access for the API roles. A migration that
-- needs the API to see a table must `grant` explicitly (and enable RLS); a function that RLS needs must
-- `grant execute` explicitly. `service_role` keeps its defaults.
alter default privileges for role postgres in schema public revoke all on tables from authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
-- PUBLIC's implicit EXECUTE (what anon/authenticated actually inherit) can only be removed globally.
alter default privileges for role postgres revoke execute on functions from public;


-- ---------------------------------------------------------------------
-- 4. search_path of every function in public
--    `public` alone leaves pg_temp first for relation lookups. Unreachable today (no SQL access for the
--    API roles) but is_admin() is callable by employees and used in every policy.
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig
             from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
              and p.proname not in ('gen_order_code', 'is_company_session')
  loop
    execute format('alter function %s set search_path = public, pg_temp', r.sig);
  end loop;
end $$;
-- Touches no table: needs nothing but pg_catalog.
alter function gen_order_code() set search_path = pg_catalog, pg_temp;


-- ---------------------------------------------------------------------
-- 5. Cost cap for API reads
--    Nested PostgREST embeds are exponential in depth (dishes -> items -> menus -> items -> ...). With a
--    few dozen menus one request already burns the whole 8 s timeout and a handful in parallel starve
--    every other request, the Worker's RPCs included (findings.md F-06). anon already has 3 s.
-- ---------------------------------------------------------------------
alter role authenticated set statement_timeout = '3s';


-- ---------------------------------------------------------------------
-- 6. Policies: initplan-friendly + no duplicate permissive policies
-- ---------------------------------------------------------------------
alter policy profiles_select       on public.profiles    using (id = (select auth.uid()) or (select is_admin()));
alter policy profiles_update_self  on public.profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
alter policy orders_select         on public.orders      using (user_id = (select auth.uid()) or (select is_admin()));
alter policy refunds_select        on public.refunds     using (user_id = (select auth.uid()) or (select is_admin()));
alter policy order_items_select     on public.order_items
  using ((select is_admin()) or exists (
    select 1 from orders o where o.id = order_items.order_id and o.user_id = (select auth.uid())));
alter policy menus_select          on public.daily_menus using (status <> 'draft' or (select is_admin()));
alter policy menu_items_select     on public.daily_menu_items
  using ((select is_admin()) or exists (
    select 1 from daily_menus m where m.id = daily_menu_items.menu_id and m.status <> 'draft'));
alter policy bank_tx_admin         on public.bank_transactions using ((select is_admin()));
alter policy suspects_admin_select on public.bank_transaction_suspects using ((select is_admin()));

-- The four "<x>_admin ... for all" policies also granted SELECT, doubling every read of those tables.
-- Admin reads are already covered by the *_select policies; keep only the write commands the
-- column grants above allow.
drop policy if exists settings_admin   on public.settings;
drop policy if exists dishes_admin     on public.dishes;
drop policy if exists menus_admin      on public.daily_menus;
drop policy if exists menu_items_admin on public.daily_menu_items;

drop policy if exists settings_admin_update   on public.settings;
drop policy if exists dishes_admin_insert     on public.dishes;
drop policy if exists dishes_admin_update     on public.dishes;
drop policy if exists menus_admin_insert      on public.daily_menus;
drop policy if exists menus_admin_delete      on public.daily_menus;
drop policy if exists menu_items_admin_insert on public.daily_menu_items;
drop policy if exists menu_items_admin_update on public.daily_menu_items;
drop policy if exists menu_items_admin_delete on public.daily_menu_items;

create policy settings_admin_update   on public.settings for update to authenticated
  using ((select is_admin())) with check ((select is_admin()));
create policy dishes_admin_insert     on public.dishes for insert to authenticated
  with check ((select is_admin()));
create policy dishes_admin_update     on public.dishes for update to authenticated
  using ((select is_admin())) with check ((select is_admin()));
create policy menus_admin_insert      on public.daily_menus for insert to authenticated
  with check ((select is_admin()));
create policy menus_admin_delete      on public.daily_menus for delete to authenticated
  using ((select is_admin()));
create policy menu_items_admin_insert on public.daily_menu_items for insert to authenticated
  with check ((select is_admin()));
create policy menu_items_admin_update on public.daily_menu_items for update to authenticated
  using ((select is_admin())) with check ((select is_admin()));
create policy menu_items_admin_delete on public.daily_menu_items for delete to authenticated
  using ((select is_admin()));


-- ---------------------------------------------------------------------
-- 7. Indexes on foreign keys (refunds.user_id is also the column of refunds_select)
-- ---------------------------------------------------------------------
create index if not exists daily_menu_items_dish_id_idx            on public.daily_menu_items (dish_id);
create index if not exists order_items_menu_item_id_idx            on public.order_items (menu_item_id);
create index if not exists bank_transactions_order_id_idx          on public.bank_transactions (order_id);
create index if not exists refunds_user_id_idx                     on public.refunds (user_id);
create index if not exists refunds_order_id_idx                    on public.refunds (order_id);
create index if not exists refunds_bank_transaction_id_idx         on public.refunds (bank_transaction_id);
create index if not exists bank_transaction_suspects_resolved_by_idx  on public.bank_transaction_suspects (resolved_by);
create index if not exists bank_transaction_suspects_suspected_of_idx on public.bank_transaction_suspects (suspected_of);


-- ---------------------------------------------------------------------
-- 8. Audit trail: who changed the shop's bank account / fees / open switch, and what it was before.
--    An admin account (or a stolen admin session) can repoint every QR code with one UPDATE. This does
--    not prevent it, but the change is no longer silent. Written by the trigger (SECURITY DEFINER);
--    admins can read it; nobody but the database writes to it.
-- ---------------------------------------------------------------------
create table if not exists settings_audit (
  id         bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  changed_by uuid,                                   -- auth.uid() of the API caller; null = SQL editor / service role
  db_user    text not null default current_user,
  old_row    jsonb not null,
  new_row    jsonb not null
);
alter table settings_audit enable row level security;
revoke all on settings_audit from anon, authenticated;
grant select on settings_audit to authenticated;

drop policy if exists settings_audit_admin_select on settings_audit;
create policy settings_audit_admin_select on settings_audit for select to authenticated
  using ((select is_admin()));
drop policy if exists settings_audit_company_only on settings_audit;
create policy settings_audit_company_only on settings_audit as restrictive for all to authenticated
  using ((select is_company_session())) with check ((select is_company_session()));

create or replace function log_settings_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at') then
    insert into settings_audit (changed_by, old_row, new_row)
    values (auth.uid(), to_jsonb(old), to_jsonb(new));
  end if;
  return new;
end $$;

revoke execute on function log_settings_change() from public, anon, authenticated;

drop trigger if exists trg_settings_audit on settings;
create trigger trg_settings_audit after update on settings
  for each row execute function log_settings_change();


-- ---------------------------------------------------------------------
-- Profile names: bounded (handle_new_user truncates, so a login can never fail on this).
-- ---------------------------------------------------------------------
alter table profiles drop constraint if exists profiles_full_name_length;
alter table profiles add constraint profiles_full_name_length
  check (char_length(full_name) between 1 and 100) not valid;
alter table profiles validate constraint profiles_full_name_length;


-- ---------------------------------------------------------------------
-- 9. Self-check: abort (and roll the whole migration back) if the end state is not what we claim.
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select c.relname from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
  loop
    raise exception 'SECURITY CHECK FAILED: RLS is off on public.%', r.relname;
  end loop;

  for r in select p.oid::regprocedure as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname not in ('is_admin', 'is_company_session')
              and (has_function_privilege('anon', p.oid, 'execute')
                   or has_function_privilege('authenticated', p.oid, 'execute'))
  loop
    raise exception 'SECURITY CHECK FAILED: % is executable by anon/authenticated', r.sig;
  end loop;

  for r in select c.relname, p.priv
             from pg_class c
             cross join unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p(priv)
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p')
              and has_table_privilege('anon', c.oid, p.priv)
  loop
    raise exception 'SECURITY CHECK FAILED: anon has % on public.%', r.priv, r.relname;
  end loop;

  for r in select c.relname, p.priv
             from pg_class c
             cross join unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER']) p(priv)
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p')
              and has_table_privilege('authenticated', c.oid, p.priv)
  loop
    raise exception 'SECURITY CHECK FAILED: authenticated has % on public.%', r.priv, r.relname;
  end loop;
end $$;

-- PostgREST đọc lại cấu hình (statement_timeout theo role) và schema ngay, không chờ lần nạp sau.
notify pgrst, 'reload config';
notify pgrst, 'reload schema';

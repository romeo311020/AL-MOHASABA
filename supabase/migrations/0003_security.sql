-- Owner allowlist, RLS, privileges and the only write API (RPC functions).

create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_owner where user_id = (select auth.uid()))
$$;

alter table public.app_owner     enable row level security;
alter table public.customers     enable row level security;
alter table public.invoices      enable row level security;
alter table public.payments      enable row level security;
alter table public.activity_logs enable row level security;

-- Only SELECT policies exist. With RLS on, INSERT/UPDATE/DELETE are therefore denied to API roles.
create policy owner_row_select on public.app_owner for select to authenticated using (user_id = (select auth.uid()));
create policy owner_select on public.customers     for select to authenticated using ((select public.is_owner()));
create policy owner_select on public.invoices      for select to authenticated using ((select public.is_owner()));
create policy owner_select on public.payments      for select to authenticated using ((select public.is_owner()));
create policy owner_select on public.activity_logs for select to authenticated using ((select public.is_owner()));

-- Defence in depth: table privileges are removed as well (Supabase grants them by default).
revoke all on public.app_owner, public.customers, public.invoices, public.payments, public.activity_logs,
              public.invoice_balances, public.customer_balances, public.payment_details, public.activity_details,
              public.dashboard_summary, public.category_summary, public.monthly_collections
  from public, anon, authenticated;
revoke all on sequence public.invoice_number_seq from public, anon, authenticated;
grant select on public.app_owner, public.customers, public.invoices, public.payments, public.activity_logs,
              public.invoice_balances, public.customer_balances, public.payment_details, public.activity_details,
              public.dashboard_summary, public.category_summary, public.monthly_collections
  to authenticated;

-- ---------- write API ----------

create function public.assert_owner() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;
end $$;

create function public.assert_money(v numeric, allow_zero boolean) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if v is null or v = 'NaN' or v < 0 or (v = 0 and not allow_zero) or v <> round(v, 2) or v >= 1000000000000 then
    raise exception 'INVALID_AMOUNT';
  end if;
end $$;

create function public.create_invoice(
  p_request_id uuid, p_customer_id uuid, p_total numeric, p_date date,
  p_notes text default '', p_paid numeric default 0, p_method text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare existing public.invoices%rowtype; new_id uuid;
begin
  perform public.assert_owner();
  perform public.assert_money(p_total, false);
  perform public.assert_money(p_paid, true);
  if p_paid > p_total then raise exception 'PAYMENT_EXCEEDS_REMAINING'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into existing from public.invoices where request_id = p_request_id;
  if found then
    if existing.customer_id <> p_customer_id or existing.total_amount <> p_total then
      raise exception 'REQUEST_REUSED';
    end if;
    return existing.id;
  end if;

  perform 1 from public.customers where id = p_customer_id and archived_at is null for share;
  if not found then raise exception 'CUSTOMER_NOT_AVAILABLE'; end if;

  insert into public.invoices (customer_id, total_amount, invoice_date, notes, request_id)
  values (p_customer_id, p_total, p_date, btrim(coalesce(p_notes, '')), p_request_id)
  returning id into new_id;

  if p_paid > 0 then
    insert into public.payments (invoice_id, amount, method, note, request_id)
    values (new_id, p_paid, btrim(coalesce(p_method, '')), 'دفعة عند إنشاء الفاتورة', p_request_id);
  end if;
  return new_id;
end $$;

-- Customer + first invoice + optional first payment, in one transaction.
create function public.create_customer_with_invoice(
  p_request_id uuid, p_name text, p_phone text, p_category public.customer_category,
  p_total numeric, p_date date, p_notes text default '', p_paid numeric default 0, p_method text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare existing record; new_customer uuid;
begin
  perform public.assert_owner();
  perform public.assert_money(p_total, false);
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select i.id, i.total_amount, c.name into existing
    from public.invoices i join public.customers c on c.id = i.customer_id
   where i.request_id = p_request_id;
  if found then
    if existing.total_amount <> p_total or existing.name <> btrim(p_name) then raise exception 'REQUEST_REUSED'; end if;
    return existing.id;
  end if;

  insert into public.customers (name, phone, category)
  values (btrim(p_name), p_phone, p_category) returning id into new_customer;

  return public.create_invoice(p_request_id, new_customer, p_total, p_date, p_notes, p_paid, p_method);
end $$;

create function public.add_payment(
  p_request_id uuid, p_invoice_id uuid, p_amount numeric, p_method text default '', p_note text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare existing public.payments%rowtype; new_id uuid;
begin
  perform public.assert_owner();
  perform public.assert_money(p_amount, false);
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select * into existing from public.payments where request_id = p_request_id;
  if found then
    if existing.invoice_id <> p_invoice_id or existing.amount <> p_amount then raise exception 'REQUEST_REUSED'; end if;
    return existing.id;
  end if;
  insert into public.payments (invoice_id, amount, method, note, request_id)
  values (p_invoice_id, p_amount, btrim(coalesce(p_method, '')), btrim(coalesce(p_note, '')), p_request_id)
  returning id into new_id;
  return new_id;
end $$;

create function public.update_customer(
  p_id uuid, p_name text, p_phone text, p_category public.customer_category, p_expected_updated_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare cur timestamptz;
begin
  perform public.assert_owner();
  select updated_at into cur from public.customers where id = p_id for update;
  if not found then raise exception 'CUSTOMER_NOT_AVAILABLE'; end if;
  if cur <> p_expected_updated_at then raise exception 'STALE_RECORD'; end if;
  update public.customers set name = btrim(p_name), phone = p_phone, category = p_category where id = p_id;
end $$;

create function public.update_invoice(
  p_id uuid, p_total numeric, p_date date, p_notes text, p_expected_updated_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare cur public.invoices%rowtype;
begin
  perform public.assert_owner();
  perform public.assert_money(p_total, false);
  select * into cur from public.invoices where id = p_id for update;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
  if cur.updated_at <> p_expected_updated_at then raise exception 'STALE_RECORD'; end if;
  if cur.archived_at is not null then raise exception 'INVOICE_ARCHIVED'; end if;
  update public.invoices set total_amount = p_total, invoice_date = p_date, notes = btrim(coalesce(p_notes, '')) where id = p_id;
end $$;

create function public.set_customer_archived(p_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_owner();
  update public.customers set archived_at = case when p_archived then coalesce(archived_at, now()) end where id = p_id;
  if not found then raise exception 'CUSTOMER_NOT_AVAILABLE'; end if;
end $$;

create function public.set_invoice_archived(p_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_owner();
  update public.invoices set archived_at = case when p_archived then coalesce(archived_at, now()) end where id = p_id;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
end $$;

-- Facts for the "system status" screen, read live from the catalog. Owner only.
create function public.system_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_owner();
  return jsonb_build_object(
    'server_time', now(),
    'rls', (select jsonb_object_agg(c.relname, c.relrowsecurity)
              from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind = 'r'
               and c.relname in ('app_owner','customers','invoices','payments','activity_logs'))
  );
end $$;

-- Functions are executable by PUBLIC by default: remove that, then grant the minimum.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_owner(),
  public.normalize_search(text),
  public.create_invoice(uuid, uuid, numeric, date, text, numeric, text),
  public.create_customer_with_invoice(uuid, text, text, public.customer_category, numeric, date, text, numeric, text),
  public.add_payment(uuid, uuid, numeric, text, text),
  public.update_customer(uuid, text, text, public.customer_category, timestamptz),
  public.update_invoice(uuid, numeric, date, text, timestamptz),
  public.set_customer_archived(uuid, boolean),
  public.set_invoice_archived(uuid, boolean),
  public.system_status()
to authenticated;

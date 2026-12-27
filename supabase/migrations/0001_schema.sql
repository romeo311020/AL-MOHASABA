-- AL MOHASABA — schema. Run migrations in order (0001 → 0003) on a fresh Supabase project.

create type public.customer_category as enum
  ('ضريبي 1','ضريبي 2','ضريبي 3','ضريبي 4','حكومي 1','حكومي 2','أورنج');

-- Exactly one row: the only account allowed to use the application.
create table public.app_owner (
  singleton  boolean primary key default true check (singleton),
  user_id    uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 160),
  phone       text not null check (phone ~ '^01[0125][0-9]{8}$'),
  category    public.customer_category not null,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create sequence public.invoice_number_seq;

create table public.invoices (
  id             uuid primary key default gen_random_uuid(),
  invoice_number text not null unique
                 default ('INV-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0')),
  customer_id    uuid not null references public.customers (id) on delete restrict,
  total_amount   numeric(14,2) not null check (total_amount > 0 and total_amount <> 'NaN'),
  invoice_date   date not null check (invoice_date between date '2000-01-01' and date '2100-12-31'),
  notes          text not null default '' check (char_length(notes) <= 2000),
  request_id     uuid not null unique,          -- idempotency key
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.payments (
  id         uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  amount     numeric(14,2) not null check (amount > 0 and amount <> 'NaN'),
  paid_at    timestamptz not null default now(),
  method     text not null default '' check (char_length(method) <= 60),
  note       text not null default '' check (char_length(note) <= 500),
  request_id uuid not null unique               -- idempotency key
);

create table public.activity_logs (
  id          bigint generated always as identity primary key,
  action      text not null check (action in (
                'customer_created','customer_updated','category_changed','customer_archived','customer_restored',
                'invoice_created','invoice_updated','invoice_archived','invoice_restored','payment_added')),
  customer_id uuid references public.customers (id) on delete restrict,
  invoice_id  uuid references public.invoices (id) on delete restrict,
  old_values  jsonb,   -- audit snapshot only; business data lives in the tables above
  new_values  jsonb,
  actor_id    uuid,
  created_at  timestamptz not null default now()
);

create index invoices_customer_idx  on public.invoices (customer_id);
create index invoices_date_idx      on public.invoices (invoice_date desc);
create index payments_invoice_idx   on public.payments (invoice_id);
create index payments_paid_at_idx   on public.payments (paid_at desc);
create index activity_created_idx   on public.activity_logs (created_at desc);

-- ---------- integrity triggers (apply to every write path, including the SQL editor) ----------

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

create trigger customers_touch before update on public.customers
  for each row execute function public.touch_updated_at();
create trigger invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

create function public.guard_payment() returns trigger
language plpgsql set search_path = '' as $$
declare
  inv  public.invoices%rowtype;
  paid numeric(14,2);
begin
  if tg_op <> 'INSERT' then
    raise exception 'PAYMENT_IMMUTABLE';
  end if;
  -- row lock serialises concurrent payments on the same invoice
  select * into inv from public.invoices where id = new.invoice_id for update;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
  if inv.archived_at is not null then raise exception 'INVOICE_ARCHIVED'; end if;
  select coalesce(sum(amount), 0) into paid from public.payments where invoice_id = new.invoice_id;
  if paid + new.amount > inv.total_amount then raise exception 'PAYMENT_EXCEEDS_REMAINING'; end if;
  return new;
end $$;

create trigger payments_guard before insert or update or delete on public.payments
  for each row execute function public.guard_payment();

create function public.guard_invoice_update() returns trigger
language plpgsql set search_path = '' as $$
declare paid numeric(14,2);
begin
  if new.customer_id <> old.customer_id or new.invoice_number <> old.invoice_number then
    raise exception 'FIELD_IMMUTABLE';
  end if;
  select coalesce(sum(amount), 0) into paid from public.payments where invoice_id = old.id;
  if new.total_amount < paid then raise exception 'TOTAL_BELOW_PAID'; end if;
  return new;
end $$;

create trigger invoices_guard before update on public.invoices
  for each row execute function public.guard_invoice_update();

-- ---------- audit log (written only by these triggers) ----------

create function public.log_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.activity_logs (action, customer_id, new_values, actor_id)
    values ('customer_created', new.id,
            jsonb_build_object('name', new.name, 'phone', new.phone, 'category', new.category), auth.uid());
    return new;
  end if;
  if old.category is distinct from new.category then
    insert into public.activity_logs (action, customer_id, old_values, new_values, actor_id)
    values ('category_changed', new.id, jsonb_build_object('category', old.category),
            jsonb_build_object('category', new.category), auth.uid());
  end if;
  if old.name is distinct from new.name or old.phone is distinct from new.phone then
    o := '{}'; n := '{}';
    if old.name <> new.name then o := o || jsonb_build_object('name', old.name); n := n || jsonb_build_object('name', new.name); end if;
    if old.phone <> new.phone then o := o || jsonb_build_object('phone', old.phone); n := n || jsonb_build_object('phone', new.phone); end if;
    insert into public.activity_logs (action, customer_id, old_values, new_values, actor_id)
    values ('customer_updated', new.id, o, n, auth.uid());
  end if;
  if (old.archived_at is null) <> (new.archived_at is null) then
    insert into public.activity_logs (action, customer_id, actor_id)
    values (case when new.archived_at is null then 'customer_restored' else 'customer_archived' end, new.id, auth.uid());
  end if;
  return new;
end $$;

create trigger customers_log after insert or update on public.customers
  for each row execute function public.log_customer();

create function public.log_invoice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := '{}'; n jsonb := '{}';
begin
  if tg_op = 'INSERT' then
    insert into public.activity_logs (action, customer_id, invoice_id, new_values, actor_id)
    values ('invoice_created', new.customer_id, new.id,
            jsonb_build_object('total_amount', new.total_amount, 'invoice_date', new.invoice_date), auth.uid());
    return new;
  end if;
  if old.total_amount <> new.total_amount then o := o || jsonb_build_object('total_amount', old.total_amount); n := n || jsonb_build_object('total_amount', new.total_amount); end if;
  if old.invoice_date <> new.invoice_date then o := o || jsonb_build_object('invoice_date', old.invoice_date); n := n || jsonb_build_object('invoice_date', new.invoice_date); end if;
  if old.notes <> new.notes then o := o || jsonb_build_object('notes', old.notes); n := n || jsonb_build_object('notes', new.notes); end if;
  if n <> '{}' then
    insert into public.activity_logs (action, customer_id, invoice_id, old_values, new_values, actor_id)
    values ('invoice_updated', new.customer_id, new.id, o, n, auth.uid());
  end if;
  if (old.archived_at is null) <> (new.archived_at is null) then
    insert into public.activity_logs (action, customer_id, invoice_id, actor_id)
    values (case when new.archived_at is null then 'invoice_restored' else 'invoice_archived' end, new.customer_id, new.id, auth.uid());
  end if;
  return new;
end $$;

create trigger invoices_log after insert or update on public.invoices
  for each row execute function public.log_invoice();

create function public.log_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_logs (action, customer_id, invoice_id, new_values, actor_id)
  select 'payment_added', i.customer_id, i.id,
         jsonb_build_object('amount', new.amount, 'method', new.method), auth.uid()
  from public.invoices i where i.id = new.invoice_id;
  return new;
end $$;

create trigger payments_log after insert on public.payments
  for each row execute function public.log_payment();

-- Read models. Every figure shown in the app is computed here, in the database.
-- security_invoker = the caller's RLS policies apply to the underlying tables.

-- Arabic-insensitive search: أ/إ/آ→ا, ة→ه, ى→ي, Arabic digits → Latin.
create function public.normalize_search(t text) returns text
language sql immutable set search_path = '' as $$
  select translate(lower(coalesce(t, '')), 'أإآةى٠١٢٣٤٥٦٧٨٩', 'اااهي0123456789')
$$;

create view public.invoice_balances with (security_invoker = true) as
select b.*,
       (b.total_amount - b.paid_amount) as remaining_amount,
       case when b.paid_amount = 0 then 'unpaid'
            when b.paid_amount >= b.total_amount then 'paid'
            else 'partial' end as status,
       public.normalize_search(concat_ws(' ', b.invoice_number, b.customer_name, b.customer_phone, b.category::text)) as search_text
from (
  select i.id, i.invoice_number, i.customer_id, i.total_amount, i.invoice_date, i.notes,
         i.archived_at, i.created_at, i.updated_at,
         c.name as customer_name, c.phone as customer_phone, c.category,
         coalesce(p.paid, 0)::numeric(14,2) as paid_amount,
         coalesce(p.n, 0)::int as payment_count
  from public.invoices i
  join public.customers c on c.id = i.customer_id
  left join lateral (
    select sum(amount) as paid, count(*) as n from public.payments where invoice_id = i.id
  ) p on true
) b;

create view public.customer_balances with (security_invoker = true) as
select c.id, c.name, c.phone, c.category, c.archived_at, c.created_at, c.updated_at,
       coalesce(sum(b.total_amount), 0) as total_amount,
       coalesce(sum(b.paid_amount), 0) as paid_amount,
       coalesce(sum(b.remaining_amount), 0) as remaining_amount,
       count(b.id)::int as invoice_count,
       case when count(b.id) = 0 then 'none'
            when coalesce(sum(b.paid_amount), 0) = 0 then 'unpaid'
            when sum(b.remaining_amount) = 0 then 'paid'
            else 'partial' end as status,
       public.normalize_search(concat_ws(' ', c.name, c.phone, c.category::text)) as search_text
from public.customers c
left join public.invoice_balances b on b.customer_id = c.id and b.archived_at is null
group by c.id;

create view public.payment_details with (security_invoker = true) as
select p.id, p.invoice_id, p.amount, p.paid_at, p.method, p.note,
       i.invoice_number, i.archived_at as invoice_archived_at,
       c.id as customer_id, c.name as customer_name,
       public.normalize_search(concat_ws(' ', i.invoice_number, c.name, c.phone, p.method, p.note)) as search_text
from public.payments p
join public.invoices i on i.id = p.invoice_id
join public.customers c on c.id = i.customer_id;

create view public.activity_details with (security_invoker = true) as
select a.id, a.action, a.customer_id, a.invoice_id, a.old_values, a.new_values, a.created_at,
       c.name as customer_name, i.invoice_number
from public.activity_logs a
left join public.customers c on c.id = a.customer_id
left join public.invoices i on i.id = a.invoice_id;

-- Totals cover every non-archived invoice (archiving a CUSTOMER never hides money owed).
create view public.dashboard_summary with (security_invoker = true) as
select (select count(*) from public.customers where archived_at is null)::int as customer_count,
       count(*)::int as invoice_count,
       coalesce(sum(total_amount), 0) as total_amount,
       coalesce(sum(paid_amount), 0) as paid_amount,
       coalesce(sum(remaining_amount), 0) as remaining_amount,
       (count(*) filter (where status = 'paid'))::int as paid_count,
       (count(*) filter (where status = 'partial'))::int as partial_count,
       (count(*) filter (where status = 'unpaid'))::int as unpaid_count
from public.invoice_balances where archived_at is null;

create view public.category_summary with (security_invoker = true) as
select k.category,
       (select count(*) from public.customers c where c.category = k.category and c.archived_at is null)::int as customer_count,
       count(b.id)::int as invoice_count,
       coalesce(sum(b.total_amount), 0) as total_amount,
       coalesce(sum(b.paid_amount), 0) as paid_amount,
       coalesce(sum(b.remaining_amount), 0) as remaining_amount
from unnest(enum_range(null::public.customer_category)) as k(category)
left join public.invoice_balances b on b.category = k.category and b.archived_at is null
group by k.category
order by k.category;

create view public.monthly_collections with (security_invoker = true) as
select to_char(p.paid_at at time zone 'Africa/Cairo', 'YYYY-MM') as month, sum(p.amount) as amount
from public.payments p
join public.invoices i on i.id = p.invoice_id and i.archived_at is null
group by 1;

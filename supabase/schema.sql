create table if not exists public.workspace_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workspace_state enable row level security;

create policy "Users can read their own accounting workspace"
  on public.workspace_state for select
  using (auth.uid() = user_id);

create policy "Users can create their own accounting workspace"
  on public.workspace_state for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own accounting workspace"
  on public.workspace_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

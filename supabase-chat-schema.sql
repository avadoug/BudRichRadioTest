-- Bud Rich Radio: The Green Room chat schema
-- Run this in the Supabase SQL editor for the project that will power chat.html.
-- Use only the public publishable/anon key in frontend code. Never expose a service role key.

create extension if not exists pgcrypto;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room text not null default 'general',
  display_name text not null,
  role text,
  status text,
  message text not null,
  created_at timestamptz not null default now(),
  user_id uuid null references auth.users(id) on delete set null,
  client_id text null,
  is_deleted boolean not null default false,
  moderation_status text not null default 'visible',
  constraint chat_messages_room_check check (
    room in ('general', 'grow-help', 'strains', 'breeding', 'products', 'industry', 'events', 'off-topic')
  ),
  constraint chat_messages_display_name_check check (
    char_length(trim(display_name)) between 2 and 28
  ),
  constraint chat_messages_role_check check (
    role is null or role in ('Grower', 'Breeder', 'Smoker', 'Industry', 'Product Maker', 'Curious', 'Guest')
  ),
  constraint chat_messages_status_check check (
    status is null or status in ('Just browsing', 'Talking strains', 'Grow help', 'Industry chat', 'Product talk', 'Breeding nerd mode', 'Smoke break')
  ),
  constraint chat_messages_message_check check (
    char_length(trim(message)) between 1 and 600
  ),
  constraint chat_messages_moderation_status_check check (
    moderation_status in ('visible', 'reported', 'hidden', 'deleted')
  )
);

create index if not exists chat_messages_room_created_at_idx
  on public.chat_messages (room, created_at desc);

create index if not exists chat_messages_moderation_idx
  on public.chat_messages (moderation_status, is_deleted);

create table if not exists public.chat_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  emoji text not null,
  client_id text not null,
  created_at timestamptz not null default now(),
  constraint chat_reactions_emoji_check check (
    emoji in ('🔥', '🌱', '🧪', '👀', '💨', '🧬')
  ),
  constraint chat_reactions_unique unique (message_id, client_id, emoji)
);

create index if not exists chat_reactions_message_idx
  on public.chat_reactions (message_id);

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid null references public.chat_messages(id) on delete set null,
  room text not null default 'general',
  reporter_display_name text,
  reason text not null default 'user_reported',
  details text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz null,
  reviewed_by uuid null references auth.users(id) on delete set null,
  moderation_status text not null default 'open',
  constraint chat_reports_room_check check (
    room in ('general', 'grow-help', 'strains', 'breeding', 'products', 'industry', 'events', 'off-topic')
  ),
  constraint chat_reports_status_check check (
    moderation_status in ('open', 'reviewed', 'dismissed', 'actioned')
  )
);

create index if not exists chat_reports_status_created_idx
  on public.chat_reports (moderation_status, created_at desc);

create table if not exists public.chat_presence (
  session_id text primary key,
  display_name text not null,
  role text,
  status text,
  room text not null default 'general',
  last_seen timestamptz not null default now(),
  constraint chat_presence_room_check check (
    room in ('general', 'grow-help', 'strains', 'breeding', 'products', 'industry', 'events', 'off-topic')
  ),
  constraint chat_presence_display_name_check check (
    char_length(trim(display_name)) between 2 and 28
  ),
  constraint chat_presence_role_check check (
    role is null or role in ('Grower', 'Breeder', 'Smoker', 'Industry', 'Product Maker', 'Curious', 'Guest')
  ),
  constraint chat_presence_status_check check (
    status is null or status in ('Just browsing', 'Talking strains', 'Grow help', 'Industry chat', 'Product talk', 'Breeding nerd mode', 'Smoke break')
  )
);

create index if not exists chat_presence_room_seen_idx
  on public.chat_presence (room, last_seen desc);

alter table public.chat_messages enable row level security;
alter table public.chat_reactions enable row level security;
alter table public.chat_reports enable row level security;
alter table public.chat_presence enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert on public.chat_messages to anon, authenticated;
grant select, insert on public.chat_reactions to anon, authenticated;
grant insert on public.chat_reports to anon, authenticated;
grant select, insert, update on public.chat_presence to anon, authenticated;

drop policy if exists "read visible chat messages" on public.chat_messages;
create policy "read visible chat messages"
  on public.chat_messages
  for select
  to anon, authenticated
  using (is_deleted = false and moderation_status = 'visible');

drop policy if exists "insert public chat messages" on public.chat_messages;
create policy "insert public chat messages"
  on public.chat_messages
  for insert
  to anon, authenticated
  with check (
    is_deleted = false
    and moderation_status = 'visible'
    and char_length(trim(display_name)) between 2 and 28
    and char_length(trim(message)) between 1 and 600
  );

drop policy if exists "read chat reactions" on public.chat_reactions;
create policy "read chat reactions"
  on public.chat_reactions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "insert chat reactions" on public.chat_reactions;
create policy "insert chat reactions"
  on public.chat_reactions
  for insert
  to anon, authenticated
  with check (client_id is not null and emoji in ('🔥', '🌱', '🧪', '👀', '💨', '🧬'));

drop policy if exists "insert chat reports" on public.chat_reports;
create policy "insert chat reports"
  on public.chat_reports
  for insert
  to anon, authenticated
  with check (reason in ('user_reported', 'spam', 'harassment', 'illegal_sales', 'medical_claim', 'underage', 'other'));

drop policy if exists "read chat presence" on public.chat_presence;
create policy "read chat presence"
  on public.chat_presence
  for select
  to anon, authenticated
  using (true);

drop policy if exists "insert chat presence" on public.chat_presence;
create policy "insert chat presence"
  on public.chat_presence
  for insert
  to anon, authenticated
  with check (char_length(trim(display_name)) between 2 and 28);

drop policy if exists "update chat presence" on public.chat_presence;
create policy "update chat presence"
  on public.chat_presence
  for update
  to anon, authenticated
  using (true)
  with check (char_length(trim(display_name)) between 2 and 28);

-- Realtime setup:
-- In Supabase Dashboard, go to Database > Publications and enable these tables
-- under the supabase_realtime publication:
--   public.chat_messages
--   public.chat_reactions
--   public.chat_presence
--
-- Or run these manually once if they are not already in the publication:
-- alter publication supabase_realtime add table public.chat_messages;
-- alter publication supabase_realtime add table public.chat_reactions;
-- alter publication supabase_realtime add table public.chat_presence;

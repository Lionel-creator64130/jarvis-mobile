-- JARVIS initial cloud schema (Supabase PostgreSQL)
create extension if not exists pgcrypto;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text, avatar_url text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.conversations (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'Nouvelle conversation', model text,
 archived boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index conversations_user_updated_idx on public.conversations(user_id, updated_at desc);
create table public.messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('user','assistant','system','tool')),
 content text not null, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index messages_user_created_idx on public.messages(user_id, created_at desc);
create table public.memories (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 content text not null, category text not null default 'general',
 importance smallint not null default 3 check (importance between 1 and 5),
 source text not null default 'user',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index memories_user_category_idx on public.memories(user_id, category);
create table public.notes (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'Note sans titre', content text not null default '',
 tags text[] not null default '{}', pinned boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index notes_user_updated_idx on public.notes(user_id, updated_at desc);
create table public.tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null, description text not null default '',
 status text not null default 'todo' check (status in ('todo','in_progress','done','cancelled')),
 priority smallint not null default 3 check (priority between 1 and 5),
 due_at timestamptz, completed_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index tasks_user_status_due_idx on public.tasks(user_id, status, due_at);
create table public.devices (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 device_name text not null,
 platform text not null check (platform in ('ios','android','windows','web','unknown')),
 device_token text, last_seen_at timestamptz not null default now(),
 created_at timestamptz not null default now(), unique(user_id, device_token)
);
create index devices_user_last_seen_idx on public.devices(user_id, last_seen_at desc);
create table public.assistant_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 preferred_name text, language text not null default 'fr-FR',
 voice_enabled boolean not null default true, wake_word_enabled boolean not null default false,
 settings jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.notes enable row level security;
alter table public.tasks enable row level security;
alter table public.devices enable row level security;
alter table public.assistant_settings enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy conversations_select_own on public.conversations for select to authenticated using ((select auth.uid()) = user_id);
create policy conversations_insert_own on public.conversations for insert to authenticated with check ((select auth.uid()) = user_id);
create policy conversations_update_own on public.conversations for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy conversations_delete_own on public.conversations for delete to authenticated using ((select auth.uid()) = user_id);
create policy messages_select_own on public.messages for select to authenticated using ((select auth.uid()) = user_id);
create policy messages_insert_own on public.messages for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));
create policy messages_update_own on public.messages for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy messages_delete_own on public.messages for delete to authenticated using ((select auth.uid()) = user_id);
create policy memories_select_own on public.memories for select to authenticated using ((select auth.uid()) = user_id);
create policy memories_insert_own on public.memories for insert to authenticated with check ((select auth.uid()) = user_id);
create policy memories_update_own on public.memories for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy memories_delete_own on public.memories for delete to authenticated using ((select auth.uid()) = user_id);
create policy notes_select_own on public.notes for select to authenticated using ((select auth.uid()) = user_id);
create policy notes_insert_own on public.notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy notes_update_own on public.notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy notes_delete_own on public.notes for delete to authenticated using ((select auth.uid()) = user_id);
create policy tasks_select_own on public.tasks for select to authenticated using ((select auth.uid()) = user_id);
create policy tasks_insert_own on public.tasks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy tasks_update_own on public.tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy tasks_delete_own on public.tasks for delete to authenticated using ((select auth.uid()) = user_id);
create policy devices_select_own on public.devices for select to authenticated using ((select auth.uid()) = user_id);
create policy devices_insert_own on public.devices for insert to authenticated with check ((select auth.uid()) = user_id);
create policy devices_update_own on public.devices for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy devices_delete_own on public.devices for delete to authenticated using ((select auth.uid()) = user_id);
create policy assistant_settings_select_own on public.assistant_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy assistant_settings_insert_own on public.assistant_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy assistant_settings_update_own on public.assistant_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.conversations, public.messages, public.memories, public.notes, public.tasks, public.devices to authenticated;
grant select, insert, update on public.assistant_settings to authenticated;

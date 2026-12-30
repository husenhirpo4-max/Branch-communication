-- Run this in Supabase SQL Editor for project clywvjgnmurbwlwmrdlh
create extension if not exists pgcrypto;

create table if not exists public.bf_users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password text not null,
  full_name text not null,
  branch_name text not null,
  contact text not null,
  position text not null,
  role text not null default 'user',
  permissions jsonb not null default '["RTGS"]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bf_topics (
  id uuid primary key default gen_random_uuid(),
  title text unique not null,
  description text not null default '',
  created_by text not null default 'hussienh',
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bf_posts (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  rtgs_type text not null default '',
  bank_direction text not null default '',
  bank_name text not null default '',
  amount text not null default '',
  content text not null default '',
  author_id uuid references public.bf_users(id) on delete set null,
  author_username text not null default '',
  author_snapshot jsonb not null default '{}'::jsonb,
  pinned boolean not null default false,
  expires_at timestamptz,
  reactions jsonb not null default '{}'::jsonb,
  replies jsonb not null default '[]'::jsonb,
  created_at text not null default '',
  inserted_at timestamptz not null default now()
);

alter table public.bf_posts add column if not exists expires_at timestamptz;
alter table public.bf_posts add column if not exists reactions jsonb not null default '{}'::jsonb;
alter table public.bf_posts add column if not exists replies jsonb not null default '[]'::jsonb;

insert into public.bf_users (
  username,
  password,
  full_name,
  branch_name,
  contact,
  position,
  role,
  permissions,
  active
)
values (
  'hussienh',
  '4105',
  'Hussien Hirpo Boke',
  'Arsi Negele Branch',
  '+251 960889933',
  'Branch Manager',
  'super_admin',
  '["RTGS","Announcements","Commitments","Others"]'::jsonb,
  true
)
on conflict (username) do update
set
  password = excluded.password,
  role = 'super_admin',
  active = true;

insert into public.bf_topics (title, description, created_by, is_open)
values
  ('RTGS', 'Select Incoming Rtgs or Outgoing Rtgs, bank direction, bank, and amount.', 'hussienh', true),
  ('Announcements', 'Official branch and regional announcements.', 'hussienh', true),
  ('Commitments', 'Daily deposit, mobilization, and team commitments.', 'hussienh', true),
  ('Others', 'General updates and operational notes.', 'hussienh', true)
on conflict (title) do nothing;

-- BCZ YapZ comments and admin roles. Run once in the Supabase SQL editor.
-- The site talks to these tables only from server routes with the service
-- role key, so row level security is on with no public policies: the anon key
-- can read or write nothing.

create table if not exists yapz_users (
  fid          bigint primary key,
  username     text not null,
  display_name text,
  pfp_url      text,
  created_at   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);
create index if not exists yapz_users_username on yapz_users (lower(username));

create table if not exists yapz_roles (
  id           bigint generated always as identity primary key,
  fid          bigint not null references yapz_users (fid) on delete cascade,
  role         text not null check (role in ('admin', 'guest_admin')),
  episode_slug text,
  granted_by   bigint,
  created_at   timestamptz not null default now(),
  check ((role = 'guest_admin') = (episode_slug is not null))
);
create unique index if not exists yapz_roles_unique on yapz_roles (fid, role, coalesce(episode_slug, ''));

create table if not exists yapz_comments (
  id           bigint generated always as identity primary key,
  episode_slug text not null,
  fid          bigint not null references yapz_users (fid) on delete cascade,
  body         text not null check (char_length(body) between 1 and 2000),
  hidden       boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists yapz_comments_episode on yapz_comments (episode_slug, created_at);
create index if not exists yapz_comments_fid on yapz_comments (fid, created_at);

create table if not exists yapz_audit (
  id           bigint generated always as identity primary key,
  fid          bigint not null,
  action       text not null,
  comment_id   bigint,
  episode_slug text,
  created_at   timestamptz not null default now()
);

alter table yapz_users    enable row level security;
alter table yapz_roles    enable row level security;
alter table yapz_comments enable row level security;
alter table yapz_audit    enable row level security;

import type { DbClient } from "@/lib/db";

/**
 * Additive, idempotent member schema. Production may not have run the full
 * migration yet, so member features create their own tables on first use.
 * No existing data is dropped or reset.
 */
const MEMBER_SCHEMA_SQL = `
create table if not exists members (
  id text primary key default (gen_random_uuid()::text),
  email text not null unique,
  password_hash text not null,
  name text not null default '',
  affiliation text,
  interests text not null default '[]',
  bio text,
  orcid text,
  public_profile integer not null default 0,
  status text not null default 'active',
  suspended_at text,
  suspended_reason text,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);
alter table members add column if not exists affiliation text;
alter table members add column if not exists interests text not null default '[]';
alter table members add column if not exists bio text;
alter table members add column if not exists orcid text;
alter table members add column if not exists public_profile integer not null default 0;
alter table members add column if not exists status text not null default 'active';
alter table members add column if not exists suspended_at text;
alter table members add column if not exists city text;
alter table members add column if not exists province text;
alter table members add column if not exists occupation text;
alter table members add column if not exists social_links text not null default '[]';
alter table members add column if not exists avatar_file text;
alter table members add column if not exists suspended_reason text;
alter table members add column if not exists created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'));
alter table members add column if not exists updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'));

create table if not exists member_sessions (
  token text primary key,
  member_id text not null references members (id) on delete cascade,
  expires_at text not null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists member_saved_works (
  id text primary key default (gen_random_uuid()::text),
  member_id text not null references members (id) on delete cascade,
  work_key text not null,
  title text not null,
  authors text not null default '',
  year integer,
  url text,
  metadata text not null default '{}',
  notes text,
  saved_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  unique (member_id, work_key)
);

create table if not exists member_collections (
  id text primary key default (gen_random_uuid()::text),
  member_id text not null references members (id) on delete cascade,
  name text not null,
  description text,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists member_collection_items (
  id text primary key default (gen_random_uuid()::text),
  collection_id text not null references member_collections (id) on delete cascade,
  work_key text not null,
  title text not null,
  authors text not null default '',
  year integer,
  url text,
  metadata text not null default '{}',
  added_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  unique (collection_id, work_key)
);

create table if not exists member_search_history (
  id text primary key default (gen_random_uuid()::text),
  member_id text not null references members (id) on delete cascade,
  query text not null default '',
  result_count integer not null default 0,
  searched_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists member_password_resets (
  token_hash text primary key,
  member_id text not null references members (id) on delete cascade,
  expires_at text not null,
  used_at text,
  created_at text not null default (to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists member_downloads (
  id text primary key default (gen_random_uuid()::text),
  member_id text not null references members (id) on delete cascade,
  slug text not null,
  downloaded_at text not null default (to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS'))
);

create index if not exists member_saved_works_member_idx on member_saved_works (member_id, saved_at desc);
create index if not exists member_collections_member_idx on member_collections (member_id);
create index if not exists member_search_history_member_idx on member_search_history (member_id, searched_at desc);
-- Open files are downloaded without an account: those rows have no member.
alter table member_downloads alter column member_id drop not null;
create index if not exists member_downloads_slug_idx on member_downloads (slug, downloaded_at desc);
create index if not exists member_downloads_member_idx on member_downloads (member_id);
create index if not exists member_sessions_member_idx on member_sessions (member_id);
create index if not exists member_password_resets_member_idx on member_password_resets (member_id);
`;

let schemaReady: Promise<void> | null = null;

export function ensureMemberTables(db: DbClient): Promise<void> {
  schemaReady ??= db.exec(MEMBER_SCHEMA_SQL).then(
    () => undefined,
    (error) => {
      schemaReady = null;
      throw error;
    },
  );
  return schemaReady;
}

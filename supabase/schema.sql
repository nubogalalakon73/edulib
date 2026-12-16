-- EDULIB — PostgreSQL / Supabase schema
-- Prepared architecture for the prototype. The running preview reads bundled
-- sample data through lib/providers/sample.ts and does not require a database.
--
-- Design goals:
--   * one shared database for the Indonesian and English interfaces
--   * normalized works, authors, sources, institutions, repositories, citations
--   * provenance at record level (source_records + provider external id)
--   * sample rows are flagged with is_demo = true

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Provenance
-- ---------------------------------------------------------------------------

create table if not exists public.data_sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('openalex', 'crossref', 'garuda', 'oai-pmh', 'sample', 'other')),
  status text not null default 'prepared' check (status in ('demo', 'prepared', 'connected')),
  base_url text,
  docs_url text,
  created_at timestamptz not null default now()
);

insert into public.data_sources (id, name, kind, status, base_url, docs_url)
values
  ('edulib-sample', 'EDULIB Demonstration Provider', 'sample', 'demo', null, '/about#data-sources'),
  ('openalex', 'OpenAlex', 'openalex', 'prepared', 'https://api.openalex.org', 'https://docs.openalex.org'),
  ('crossref', 'Crossref', 'crossref', 'prepared', 'https://api.crossref.org', 'https://api.crossref.org/swagger-ui/index.html'),
  ('garuda', 'GARUDA', 'garuda', 'prepared', 'https://garuda.kemdikbud.go.id', 'https://garuda.kemdikbud.go.id'),
  ('oai-pmh', 'OAI-PMH repositories', 'oai-pmh', 'prepared', null, 'https://www.openarchives.org/pmh/')
on conflict (id) do nothing;

-- Raw records as received from a provider. External identifiers stay here even
-- when the normalized view changes. `raw` keeps the original payload.
create table if not exists public.source_records (
  id uuid primary key default gen_random_uuid(),
  provider text not null references public.data_sources (id),
  external_id text not null,
  record_type text not null check (record_type in ('work', 'author', 'source', 'institution', 'repository')),
  source_url text,
  license text,
  raw jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now(),
  unique (provider, record_type, external_id)
);

-- ---------------------------------------------------------------------------
-- Core entities
-- ---------------------------------------------------------------------------

create table if not exists public.institutions (
  id text primary key,
  name text not null,
  short_name text not null,
  type text not null check (type in ('university', 'institute', 'polytechnic', 'research', 'government', 'other')),
  country text not null,
  city text not null,
  province text,
  website text not null,
  field_keys text[] not null default '{}',
  founding_year integer,
  description_en text,
  description_id text,
  is_demo boolean not null default true,
  source_record_id uuid references public.source_records (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.authors (
  id text primary key,
  name text not null,
  orcid text unique,
  topics text[] not null default '{}',
  is_demo boolean not null default true,
  source_record_id uuid references public.source_records (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.author_affiliations (
  author_id text not null references public.authors (id) on delete cascade,
  institution_id text not null references public.institutions (id) on delete cascade,
  position integer not null default 0,
  primary key (author_id, institution_id)
);

create table if not exists public.sources (
  id text primary key,
  name text not null,
  issn text,
  eissn text,
  publisher text,
  country text,
  field text not null,
  open_access text not null default 'unknown' check (open_access in ('full', 'hybrid', 'subscription', 'unknown')),
  website text,
  description_en text,
  description_id text,
  is_demo boolean not null default true,
  source_record_id uuid references public.source_records (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.repositories (
  id text primary key,
  slug text not null unique,
  institution_id text not null references public.institutions (id) on delete restrict,
  repository_name text not null,
  description_en text,
  description_id text,
  city text not null,
  province text not null,
  country text not null default 'Indonesia',
  institution_type text not null check (institution_type in ('university', 'institute', 'polytechnic', 'research', 'government', 'other')),
  subjects text[] not null default '{}',
  software text not null,
  publications_count integer not null default 0 check (publications_count >= 0),
  url text not null,
  oai_pmh_status text not null default 'unknown' check (oai_pmh_status in ('available', 'unavailable', 'unknown')),
  oai_pmh_endpoint text,
  oai_last_checked date,
  collection_types text[] not null default '{}',
  last_harvest date,
  directory_updated_at date,
  is_demo boolean not null default true,
  source_record_id uuid references public.source_records (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.works (
  id text primary key,
  title text not null,
  abstract text,
  language text not null check (language in ('id', 'en')),
  type text not null check (type in ('article', 'review', 'conference', 'chapter', 'preprint', 'report', 'thesis')),
  year integer not null,
  publication_date date not null,
  source_id text references public.sources (id) on delete set null,
  field text not null,
  topics text[] not null default '{}',
  doi text,
  oa_status text not null default 'unknown' check (oa_status in ('open', 'closed', 'unknown')),
  oa_verified boolean not null default false,
  license text,
  original_url text,
  repository_id text references public.repositories (id) on delete set null,
  volume text,
  issue text,
  pages text,
  is_demo boolean not null default true,
  source_record_id uuid references public.source_records (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Keep access claims auditable: an open/closed verdict needs a verification flag.
  constraint works_oa_verified_chk check (oa_status = 'unknown' or oa_verified = true),
  constraint works_doi_unique unique (doi)
);

create table if not exists public.work_authors (
  work_id text not null references public.works (id) on delete cascade,
  author_id text not null references public.authors (id) on delete cascade,
  position integer not null default 0,
  primary key (work_id, author_id)
);

create table if not exists public.work_institutions (
  work_id text not null references public.works (id) on delete cascade,
  institution_id text not null references public.institutions (id) on delete cascade,
  position integer not null default 0,
  primary key (work_id, institution_id)
);

-- Citation edges inside the dataset. Provider-reported counts can be stored on
-- source_records.raw and must stay labelled as provider metrics.
create table if not exists public.citations (
  citing_work_id text not null references public.works (id) on delete cascade,
  cited_work_id text not null references public.works (id) on delete cascade,
  primary key (citing_work_id, cited_work_id),
  constraint citations_no_self check (citing_work_id <> cited_work_id)
);

-- Optional mapping table when one normalized work is assembled from several
-- source records. The first record can also be kept in works.source_record_id.
create table if not exists public.work_source_records (
  work_id text not null references public.works (id) on delete cascade,
  source_record_id uuid not null references public.source_records (id) on delete cascade,
  primary key (work_id, source_record_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists works_year_idx on public.works (year desc);
create index if not exists works_field_idx on public.works (field);
create index if not exists works_source_idx on public.works (source_id);
create index if not exists works_repository_idx on public.works (repository_id);
create index if not exists works_oa_idx on public.works (oa_status, oa_verified);
create index if not exists works_title_fts_idx on public.works using gin (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(abstract, '')));
create index if not exists works_topics_idx on public.works using gin (topics);
create index if not exists work_authors_author_idx on public.work_authors (author_id);
create index if not exists work_institutions_institution_idx on public.work_institutions (institution_id);
create index if not exists citations_cited_idx on public.citations (cited_work_id);
create index if not exists repositories_institution_idx on public.repositories (institution_id);
create index if not exists repositories_type_idx on public.repositories (institution_type);
create index if not exists repositories_province_idx on public.repositories (province);
create index if not exists repositories_subjects_idx on public.repositories using gin (subjects);
create index if not exists source_records_provider_idx on public.source_records (provider, record_type);

-- ---------------------------------------------------------------------------
-- Derived citation count view (dataset-local, not a provider metric)
-- ---------------------------------------------------------------------------

create or replace view public.work_citation_counts as
select
  w.id as work_id,
  count(c.citing_work_id)::integer as cited_by_count
from public.works w
left join public.citations c on c.cited_work_id = w.id
group by w.id;

-- ---------------------------------------------------------------------------
-- Row level security: public read for the discovery site, writes via service role
-- ---------------------------------------------------------------------------

alter table public.data_sources enable row level security;
alter table public.source_records enable row level security;
alter table public.institutions enable row level security;
alter table public.authors enable row level security;
alter table public.author_affiliations enable row level security;
alter table public.sources enable row level security;
alter table public.repositories enable row level security;
alter table public.works enable row level security;
alter table public.work_authors enable row level security;
alter table public.work_institutions enable row level security;
alter table public.citations enable row level security;
alter table public.work_source_records enable row level security;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'data_sources', 'institutions', 'authors', 'author_affiliations', 'sources',
    'repositories', 'works', 'work_authors', 'work_institutions', 'citations',
    'work_source_records'
  ]
  loop
    execute format('drop policy if exists "public_read" on public.%I', table_name);
    execute format('create policy "public_read" on public.%I for select using (true)', table_name);
  end loop;
end $$;
-- source_records holds raw provider payloads and has no anonymous read policy.

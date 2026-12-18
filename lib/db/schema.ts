// Generated from db/schema.sql. Keep both files in sync.
export const schemaSql = `-- EDULIB — PostgreSQL schema (Supabase-compatible).
-- Single database for the whole application; applied via /api/db/migrate.

create table if not exists data_sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('openalex', 'crossref', 'doaj', 'semanticscholar', 'pubmed', 'arxiv', 'sinta', 'garuda', 'oai-pmh', 'sample', 'other')),
  status text not null default 'prepared' check (status in ('demo', 'prepared', 'connected')),
  base_url text,
  docs_url text,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

alter table data_sources drop constraint if exists data_sources_kind_check;
alter table data_sources add constraint data_sources_kind_check check (kind in ('openalex', 'crossref', 'doaj', 'semanticscholar', 'pubmed', 'arxiv', 'sinta', 'garuda', 'oai-pmh', 'sample', 'other'));

insert into data_sources (id, name, kind, status, base_url, docs_url) values
  ('edulib-sample', 'EDULIB Demonstration Provider', 'sample', 'demo', null, '/about#data-sources'),
  ('openalex', 'OpenAlex', 'openalex', 'connected', 'https://api.openalex.org', 'https://docs.openalex.org'),
  ('crossref', 'Crossref', 'crossref', 'connected', 'https://api.crossref.org', 'https://api.crossref.org/swagger-ui/index.html'),
  ('doaj', 'DOAJ', 'doaj', 'connected', 'https://doaj.org/api/v4', 'https://doaj.org/api/v4/docs'),
  ('semanticscholar', 'Semantic Scholar', 'semanticscholar', 'connected', 'https://api.semanticscholar.org/graph/v1', 'https://api.semanticscholar.org/api-docs/'),
  ('pubmed', 'PubMed', 'pubmed', 'connected', 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils', 'https://www.ncbi.nlm.nih.gov/books/NBK25501/'),
  ('arxiv', 'arXiv', 'arxiv', 'connected', 'https://export.arxiv.org/api/query', 'https://info.arxiv.org/help/api/user-manual.html'),
  ('sinta', 'Sinta', 'sinta', 'prepared', 'http://apisinta.kemdikbud.go.id', 'https://sinta.kemdikbud.go.id'),
  ('garuda', 'GARUDA', 'garuda', 'prepared', 'https://garuda.kemdikbud.go.id', 'https://garuda.kemdikbud.go.id'),
  ('oai-pmh', 'OAI-PMH repositories', 'oai-pmh', 'connected', null, 'https://www.openarchives.org/pmh/') on conflict do nothing;

create table if not exists source_records (
  id text primary key default (gen_random_uuid()::text),
  provider text not null references data_sources (id),
  external_id text not null,
  record_type text not null check (record_type in ('work', 'author', 'source', 'institution', 'repository')),
  source_url text,
  license text,
  raw text not null default '{}',
  fetched_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  unique (provider, record_type, external_id)
);

create table if not exists institutions (
  id text primary key,
  name text not null,
  short_name text not null,
  type text not null check (type in ('university', 'institute', 'polytechnic', 'research', 'government', 'other')),
  country text not null,
  city text not null,
  province text,
  website text not null,
  field_keys text not null default '[]',
  founding_year integer,
  description_en text,
  description_id text,
  is_demo integer not null default 1,
  source_record_id text references source_records (id) on delete set null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists authors (
  id text primary key,
  name text not null,
  orcid text unique,
  topics text not null default '[]',
  is_demo integer not null default 1,
  source_record_id text references source_records (id) on delete set null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists author_affiliations (
  author_id text not null references authors (id) on delete cascade,
  institution_id text not null references institutions (id) on delete cascade,
  position integer not null default 0,
  primary key (author_id, institution_id)
);

create table if not exists sources (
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
  is_demo integer not null default 1,
  source_record_id text references source_records (id) on delete set null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists repositories (
  id text primary key,
  slug text not null unique,
  institution_id text not null references institutions (id) on delete restrict,
  repository_name text not null,
  description_en text,
  description_id text,
  city text not null,
  province text not null,
  country text not null default 'Indonesia',
  institution_type text not null check (institution_type in ('university', 'institute', 'polytechnic', 'research', 'government', 'other')),
  subjects text not null default '[]',
  software text not null,
  publications_count integer not null default 0 check (publications_count >= 0),
  url text not null,
  oai_pmh_status text not null default 'unknown' check (oai_pmh_status in ('available', 'unavailable', 'unknown')),
  oai_pmh_endpoint text,
  oai_last_checked text,
  collection_types text not null default '[]',
  last_harvest text,
  directory_updated_at text,
  is_demo integer not null default 1,
  source_record_id text references source_records (id) on delete set null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists works (
  id text primary key,
  title text not null,
  abstract text,
  language text not null check (language in ('id', 'en')),
  type text not null check (type in ('article', 'review', 'conference', 'chapter', 'preprint', 'report', 'thesis')),
  year integer not null,
  publication_date text not null,
  source_id text references sources (id) on delete set null,
  field text not null,
  topics text not null default '[]',
  doi text unique,
  oa_status text not null default 'unknown' check (oa_status in ('open', 'closed', 'unknown')),
  oa_verified integer not null default 0,
  license text,
  original_url text,
  repository_id text references repositories (id) on delete set null,
  volume text,
  issue text,
  pages text,
  is_demo integer not null default 1,
  source_record_id text references source_records (id) on delete set null,
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  check (oa_status = 'unknown' or oa_verified = 1)
);

create table if not exists work_authors (
  work_id text not null references works (id) on delete cascade,
  author_id text not null references authors (id) on delete cascade,
  position integer not null default 0,
  primary key (work_id, author_id)
);

create table if not exists work_institutions (
  work_id text not null references works (id) on delete cascade,
  institution_id text not null references institutions (id) on delete cascade,
  position integer not null default 0,
  primary key (work_id, institution_id)
);

create table if not exists citations (
  citing_work_id text not null references works (id) on delete cascade,
  cited_work_id text not null references works (id) on delete cascade,
  primary key (citing_work_id, cited_work_id),
  check (citing_work_id <> cited_work_id)
);

create table if not exists work_source_records (
  work_id text not null references works (id) on delete cascade,
  source_record_id text not null references source_records (id) on delete cascade,
  primary key (work_id, source_record_id)
);

create table if not exists ingestion_runs (
  id integer primary key generated by default as identity,
  provider text not null,
  query text not null default '',
  fetched integer not null default 0,
  inserted integer not null default 0,
  updated integer not null default 0,
  skipped integer not null default 0,
  failures text not null default '[]',
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists harvest_checkpoints (
  endpoint text primary key,
  resumption_token text,
  records_seen integer not null default 0,
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists schema_migrations (
  id text primary key,
  applied_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists sinta_journal_accreditations (
  id text primary key,
  journal_name text not null,
  issn text,
  eissn text,
  rank text not null check (rank in ('S1', 'S2', 'S3', 'S4', 'S5', 'S6')),
  decree_number text,
  decree_year integer,
  source_url text,
  raw text not null default '{}',
  imported_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create table if not exists sinta_import_runs (
  id integer primary key generated by default as identity,
  filename text not null default '',
  total_rows integer not null default 0,
  inserted integer not null default 0,
  updated integer not null default 0,
  skipped integer not null default 0,
  errors text not null default '[]',
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);

create index if not exists sinta_journal_accreditations_issn_idx on sinta_journal_accreditations (issn);
create index if not exists sinta_journal_accreditations_eissn_idx on sinta_journal_accreditations (eissn);
create index if not exists sinta_journal_accreditations_rank_idx on sinta_journal_accreditations (rank);

create index if not exists works_year_idx on works (year desc);
create index if not exists works_field_idx on works (field);
create index if not exists works_source_idx on works (source_id);
create index if not exists works_repository_idx on works (repository_id);
create index if not exists works_oa_idx on works (oa_status, oa_verified);
create index if not exists works_title_idx on works (title);
create index if not exists work_authors_author_idx on work_authors (author_id);
create index if not exists work_institutions_institution_idx on work_institutions (institution_id);
create index if not exists citations_cited_idx on citations (cited_work_id);
create index if not exists repositories_institution_idx on repositories (institution_id);
create index if not exists repositories_type_idx on repositories (institution_type);
create index if not exists repositories_province_idx on repositories (province);
create index if not exists source_records_provider_idx on source_records (provider, record_type);

-- Member accounts and research workspace.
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
  created_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at text not null default (to_char(now(), 'YYYY-MM-DD HH24:MI:SS'))
);
alter table members add column if not exists orcid text;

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
create index if not exists member_password_resets_member_idx on member_password_resets (member_id);

create index if not exists member_saved_works_member_idx on member_saved_works (member_id, saved_at desc);
create index if not exists member_collections_member_idx on member_collections (member_id);
create index if not exists member_search_history_member_idx on member_search_history (member_id, searched_at desc);
create index if not exists member_sessions_member_idx on member_sessions (member_id);

create or replace view work_citation_counts as
select
  w.id as work_id,
  count(c.citing_work_id) as cited_by_count
from works w
left join citations c on c.cited_work_id = w.id
group by w.id;`;

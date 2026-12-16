# EDULIB — Academic Search Engine

**Discover. Explore. Advance Knowledge.**

EDULIB is a bilingual (Bahasa Indonesia / English) academic discovery platform inspired by OpenAlex’s search-first information architecture and Neliti’s Indonesian repository directory. It uses an original black, white, and orange identity.

The prototype is complete enough to use: search, filters, sorting, pagination, repository discovery, entity pages, local library saving, and legal pages all work against a bundled demonstration dataset.

## Important: demonstration data

The bundled dataset is **sample data**. Titles, abstracts, authors, ORCIDs, ISSNs, DOIs, citation links, publication counts, OAI-PMH endpoints, and harvest dates in it are illustrative. They do not describe real scholarly metadata and must not be used for research evaluation.

Demo labeling is data-driven: every record carries `is_demo`, and `/api/search` reports `demo: true` only when **every** returned record is a demonstration record (with the demo notice attached). Records imported through ingestion are stored with `is_demo = 0` and full provenance, so live data is never silently labelled as demo, or the reverse.

## Running

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run start
npm run typecheck
```

No environment variables are required for the demo. Copy `.env.example` if you want to set a public site URL or provider settings.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Search-first homepage with category search, discovery cards, and labelled Cumlaude sponsorship |
| `/search?q=...` | Works search with facets, sorting, pagination; `type=authors`, `type=sources`, `type=institutions` switch categories |
| `/repositories` | Indonesian repository directory with search, filters, sorting, pagination |
| `/repositories/[slug]` | Repository profile, OAI-PMH details, and searchable publications |
| `/works/[id]` | Structured publication record: overview, authors, details, institutions, topics, citations, locations |
| `/authors/[id]` | Author profile with ORCID, affiliations, metrics, topics, publications |
| `/sources/[id]` | Journal profile with ISSNs, publisher, OA information, records |
| `/institutions/[id]` | Institution profile with fields, authors, works, repository link |
| `/about` | Product, data sources, demo notice, independence statement, contact |
| `/privacy`, `/terms` | Bilingual legal pages |
| `/signin` | Honest placeholder: accounts are not enabled in this preview |
| `/api/search`, `/api/repositories` | JSON access through the provider layer |

`/search?type=repositories` redirects to `/repositories` and keeps the query.

## Bilingual behavior

- One shared dataset and one set of routes serve both languages.
- The selected language is stored in the `edulib_lang` first-party cookie; ID is the default.
- Switchers live in the header and footer. All navigation, placeholders, filters, metadata, empty states, and footer text are localized.
- Publication titles and abstracts stay in their original language. The interface shows the metadata language label.
- Hreflang targets use `?lang=id` and `?lang=en`. `proxy.ts` stores the choice and redirects to the clean URL. Page metadata includes canonical and `id-ID`, `en`, `x-default` alternates.

## Data architecture

```
lib/data/         sample records + selectors (works, authors, sources, institutions, repositories, citations)
lib/queries.ts    search, facets, sorting, pagination, related works, entity metrics
lib/providers/    AcademicDataProvider contract: db (primary), sample, live external connectors
lib/ingest.ts     controlled ingestion pipeline (external API -> normalize -> dedupe -> PostgreSQL)
lib/dictionaries  English and Indonesian UI copy
lib/db/           PostgreSQL (Supabase) client, schema, migrations, and idempotent seed helpers
db/              PostgreSQL schema + generated real-data snapshot (real-seed.sql)
```

### Citation graph

Citations are not hard-coded counts. Each work lists reference IDs inside the dataset. “Cited by” counts and lists, author/source/institution metrics, and related works are derived from those relations. There are no invented external citation figures.

### Provider layer

`lib/providers/types.ts` defines `AcademicDataProvider` and `ProviderSearchQuery`. The UI calls `lib/queries.ts`, and API routes call the active provider.

| Provider | Status | Notes |
| --- | --- | --- |
| `db` | Connected (default) | Primary structured search over the PostgreSQL store: works, authors, sources, institutions, repositories with SQL filters and pagination |
| `sample` | Demo | Bundled demonstration records; no network calls |
| `openalex` | Connected | Live search via api.openalex.org (works, authors, sources, institutions) |
| `crossref` | Connected | Live works + DOI metadata via api.crossref.org (one retry on HTTP 429) |
| `doaj` | Connected | Live open-access articles and journals via doaj.org/api/v4 |
| `sinta` | Prepared | Kemdikbud Sinta API; needs `SINTA_API_USERNAME` / `SINTA_API_PASSWORD`, returns 501 until set |
| `garuda` | Prepared | Needs an approved endpoint and key; throws until connected |
| `oai-pmh` | Connected | Live OAI-PMH (`oai_dc`) harvesting from the endpoint in `OAI_PMH_ENDPOINT` |

Set `EDULIB_DATA_PROVIDER` to select a provider. Selecting a credentialed connector without its environment variables returns HTTP 501 with `provider_not_configured` and the missing names. This prevents the UI from presenting fake live results.

**Live search is not ingestion.** The external providers answer queries on request. Separately, `lib/ingest.ts` imports records into PostgreSQL (normalize -> dedupe by DOI and provider external id -> upsert with provenance, `is_demo = 0`). Trigger it as an operator action:

```bash
curl -X POST /api/admin/ingest \
  -H "Authorization: Bearer $EDULIB_INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"provider":"doaj","q":"machine learning","limit":10}'
```

Supported ingestion providers: `openalex`, `crossref`, `doaj`, and `oai-pmh`
(repository harvesting: `{"provider":"oai-pmh","endpoint":"https://repository.example.ac.id/oai/request","limit":100}`).

Ingestion reliability (package: Data Integrity & Ingestion Reliability):

- **Failure audit** — every run is persisted to `ingestion_runs`, including
  per-record failures (external id, title, sanitized error). Transient errors
  (network, HTTP 429/5xx, timeouts) are retried once; re-running an ingestion
  is always safe because all writes are upserts.
- **Identity & provenance** — authors and institutions keep provider identity
  where the API supplies it (OpenAlex author/institution ids, Crossref
  ORCIDs) and every author/institution row links to its own `source_records`
  entry (`record_type = 'author' | 'institution'`). Name-slug identity is
  only the fallback when a provider offers no identifier.
- **Deduplication** — in order: provider external id (`source_records`),
  DOI, work id, then a conservative title + publication year + first-author
  surname match. Records whose DOIs differ are never merged.
- **OAI-PMH harvesting** — `ListRecords` is followed across `resumptionToken`
  pages; the checkpoint (endpoint, token, records seen) is stored in
  `harvest_checkpoints` and resumed automatically on the next run.

### Database (PostgreSQL / Supabase)

EDULIB uses **one database: PostgreSQL** (Supabase in production). There is no
separate edge database. Set `DATABASE_URL` to the Supabase connection pooler
URL (port 6543) in every deployment environment; without it, the app falls
back to the bundled sample dataset explicitly (never silently).

Relevant files:

- `db/schema.sql`: PostgreSQL schema.
- `lib/db/schema.ts`: runtime copy of the same schema.
- `lib/db/index.ts`: `pg` pool + prepared-statement adapter and migration runner.
- `lib/db/seed.ts`: idempotent sample data seed.
- `db/real-seed.sql`: generated snapshot of real ingested records (idempotent;
  load it after migrations, e.g. via the Supabase SQL Editor).
- `app/api/db/migrate/route.ts`: server-side migration endpoint.
- `app/api/db/seed/route.ts`: server-side seed endpoint.
- `app/api/admin/ingest/route.ts`: controlled ingestion endpoint (see above).

Run migration with `POST /api/db/migrate`. In production, set `EDULIB_MIGRATE_TOKEN` and send it as `Authorization: Bearer <token>`. Run sample seeding with `POST /api/db/seed`. Seeding is idempotent and stops if non-demo data exists.

Migrations are recorded in `schema_migrations`. The current schema already
includes the `doaj`/`sinta` source kinds and the `ingestion_runs` /
`harvest_checkpoints` tables; the historical migration ids `0001_initial`,
`0002_data_sources_kinds`, and `0003_ingestion_reliability` are marked as
applied for continuity.


## Cumlaude sponsorship

Cumlaude is a separate product in the same ecosystem. Its banner sits directly below the homepage search interface, is labelled **Sponsored**, carries `rel="sponsored noopener noreferrer"`, and is not part of search, filtering, or ranking. The link target is `https://cumlaude.cc`.

## Design system

- Colors: Deep Black `#151515`, Charcoal `#222222`, Academic Orange `#F47721`, Orange Hover `#DD6415`, Warm White `#FFFFFF`, Soft Gray `#F5F5F5`, Border Gray `#E5E5E5`, Text Gray `#666666`.
- Typeface: Inter Variable (local package, no runtime font request).
- White interface, black typography, orange accents, thin borders, structured grids, restrained radii.
- Filters collapse into a `<details>` panel on small screens; desktop shows a sticky filter column.
- Search buttons and metadata are information-dense and readable at mobile widths; no page-level horizontal scrolling.

## Notes and limits

- Accounts and server-side library storage are not enabled. “Save to Library” stores IDs in browser `localStorage` and syncs across buttons on the page.
- Repository links point to official homepages for orientation. OAI-PMH endpoints, counts, harvest dates, and software versions in the directory are demonstration values and are not harvested.
- Journal and author records are fictional; DOIs use the reserved `10.5555` example prefix. Do not cite them.
- The sponsored banner is the only commercial element, and it never receives search or filter input.

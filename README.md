# EDULIB — Academic Search Engine

**Discover. Explore. Advance Knowledge.**

EDULIB is a bilingual (Bahasa Indonesia / English) academic discovery platform inspired by OpenAlex’s search-first information architecture and Neliti’s Indonesian repository directory. It uses an original black, white, and orange identity.

The prototype is complete enough to use: search, filters, sorting, pagination, repository discovery, entity pages, local library saving, and legal pages all work against a bundled demonstration dataset.

## Important: demonstration data

Every record in this preview is **sample data**. Titles, abstracts, authors, ORCIDs, ISSNs, DOIs, citation links, publication counts, OAI-PMH endpoints, and harvest dates are illustrative. They do not describe real scholarly metadata and must not be used for research evaluation. The UI repeats this notice at the top of every page and in detail views.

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
lib/providers/    AcademicDataProvider contract + sample provider + prepared external connectors
lib/dictionaries  English and Indonesian UI copy
lib/db/           Cloudflare D1 binding, schema, migration, and idempotent seed helpers
d1/              Cloudflare D1 / SQLite schema
```

### Citation graph

Citations are not hard-coded counts. Each work lists reference IDs inside the dataset. “Cited by” counts and lists, author/source/institution metrics, and related works are derived from those relations. There are no invented external citation figures.

### Provider layer

`lib/providers/types.ts` defines `AcademicDataProvider` and `ProviderSearchQuery`. The UI calls `lib/queries.ts`, and API routes call the active provider.

| Provider | Status | Notes |
| --- | --- | --- |
| `sample` | Active | Bundled demonstration records; no network calls |
| `openalex` | Prepared | Endpoint constants and mapping notes; throws until connected |
| `crossref` | Prepared | DOI metadata mapping notes; throws until connected |
| `garuda` | Prepared | Needs an approved endpoint and key; throws until connected |
| `oai-pmh` | Prepared | OAI-PMH URL builder exists; no harvest runs |

Set `EDULIB_DATA_PROVIDER` to select a provider. Selecting a prepared connector returns HTTP 501 with `provider_not_configured` and the missing environment variable names. This prevents the UI from presenting fake live results.

### Database (Cloudflare D1)

The demo does not require a database. Data comes from the bundled sample provider. No Supabase or PostgreSQL setup is needed.

The Cloudflare D1 foundation uses these files:

- `d1/schema.sql`: SQL schema for D1/SQLite.
- `lib/db/schema.ts`: runtime copy of the same schema.
- `lib/db/index.ts`: D1 binding helper and migration runner.
- `lib/db/seed.ts`: idempotent sample data seed.
- `app/api/db/migrate/route.ts`: server-side migration endpoint.
- `app/api/db/seed/route.ts`: server-side seed endpoint.

The D1 binding is named `DB` in `freebuff.wrangler.jsonc`.

Run migration with `POST /api/db/migrate`. In production, set `EDULIB_MIGRATE_TOKEN` and send it as `Authorization: Bearer <token>`. Run sample seeding with `POST /api/db/seed`. Seeding is idempotent and stops if non-demo data exists.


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

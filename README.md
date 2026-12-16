# EDULIB

Bilingual academic discovery website on Next.js / Vercel. Supabase PostgreSQL is the **only persistent application database**. D1 and Cloudflare runtime bindings are not used.

## Public data modes

The site must work even before Supabase credentials have been configured:

- **Supabase mode** is selected only when the database can be queried and contains non-demo publications.
- **Real snapshot mode** uses `lib/data/real-catalog.json`: a read-only, dated cache of metadata imported from OpenAlex, Crossref, DOAJ, and DataCite OAI-PMH. It is NOT a second database and is NOT a fictional demonstration dataset.
- **Live publication search** uses OpenAlex, then DOAJ if the first provider is unavailable or rate-limited. If both fail, filters and search operate on the real snapshot and the result explains that fallback explicitly.

Home page figures describe records in the current catalogue, not global provider totals. The snapshot contains 133 publications, 355 author records, 81 sources, and 25 Indonesian repository records fetched from OpenAlex. These are bounded metadata samples of real publications, not invented demo publications. Metadata is not independently verified full text. Missing identifiers, licences, citation links, OAI endpoints and software versions must not be inferred.

`/api/data-status` exposes the actual release, current data mode, counts, snapshot dates, and source names (no credentials). The header, homepage, search page and API identify their source. Record-level demonstration badges depend on provenance, not the identity of a provider.

The original fictional fixtures remain archived under `lib/data/*.ts` but are no longer imported by the public catalogue. The demo seed endpoint is disabled (HTTP 410). Old fixture IDs such as `w-001` are not public records.

## Development

Install with `npm ci`, then run `npm run dev`. The read-only real catalogue and public live APIs require no database credentials. For stronger OpenAlex rate limits, set server-only `OPENALEX_API_KEY` (optional); no placeholder email address is sent.

Optional Supabase settings:

- `DATABASE_URL` or `POSTGRES_URL`: runtime Postgres pooler connection string.
- `DIRECT_URL`: connection used for maintenance outside the serverless runtime.
- `DATABASE_SSL_CA`: optional root certificate PEM; TLS certificate verification is enabled.
- `EDULIB_MIGRATE_TOKEN`: protects the operator migration endpoint.
- `EDULIB_INGEST_TOKEN`: protects controlled ingestion.

Never commit `.env`, access tokens, database passwords or keys. Public discovery failure does not mean ingestion or Supabase setup has succeeded.

All application database interactions go through Drizzle (`db/index.ts`) and the shared query adapter (`lib/db/index.ts`). Migration creates the schema in a transaction. Apply real ingestion or the portable `db/real-seed.sql` only to a database you control.

## Verification

Run `node --test tests/*.test.mjs`, `npm exec eslint -- .`, `npx next typegen`, `npm exec tsc -- --noEmit`, and `npm run build`. Production smoke checks must inspect rendered text and actual JSON data, not just a successful Vercel build:

- `/api/data-status` identifies `real-catalog-v1` and accurate counts.
- `/search?q=machine+learning` returns real titles with provider provenance.
- `/works/w-001` is 404, never a renamed fixture.
- `/repositories` lists real institution/repository names and does not claim OAI verification.

Sinta still requires confirmed, authorized access and a verified API contract; no Sinta connectivity is claimed by this release. Crossref/DOAJ/OpenAlex ingestion and read-only live search are separate operations.

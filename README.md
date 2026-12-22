# EDULIB

Bilingual academic discovery website on Next.js / Vercel. Supabase PostgreSQL is the **only persistent application database**. D1 and Cloudflare runtime bindings are not used.

## Five-year reference policy

All public publication/reference results are limited to **five publication years, including the current UTC year**: **2022–2026** in 2026, automatically advancing to **2023–2027** on 1 January 2027. This is a calendar-publication-year window, not an exact day-based age calculation. The in-memory catalogue also refreshes on a year boundary without requiring a process restart.

`lib/reference-policy.ts` is shared by provider requests, result guards, SQL before counts/facets/pagination, snapshot views, detail/related-publication lists, repository publications and ingestion. OpenAlex uses `publication_year`, Crossref uses publication dates rather than deposit dates, and DOAJ uses a `bibjson.year` range. Unknown/future years are excluded. OAI-PMH datestamps are not publication dates; its metadata dates are evaluated conservatively instead of using the date of harvest.

The full **133-publication archive is preserved**. Only **26** archived publications meet the 2022–2026 window; linked author/source counts reflect that bounded view. Repository directory entries are metadata about institutions, not references, so the directory is not age-filtered by establishment or harvest dates. The active window is shown in the header and API. An explicit request such as `/api/search?type=works&year=2021` returns HTTP 400 instead of bypassing the policy. Reading an out-of-window publication detail does not expose the archived record.

## Public data modes

The site must work even before Supabase credentials have been configured:

- **Supabase mode** is selected only when the database can be queried and contains non-demo publications.
- **Real snapshot mode** uses `lib/data/real-catalog.json`: a read-only, dated cache of metadata imported from OpenAlex, Crossref, DOAJ, and DataCite OAI-PMH. It is NOT a second database and is NOT a fictional demonstration dataset.
- **Live publication search** uses OpenAlex, then DOAJ if the first provider is unavailable or rate-limited. If both fail, filters and search operate on the real snapshot and the result explains that fallback explicitly.

Homepage figures now describe **OpenAlex source-index coverage**, clearly separated from records stored by EDULIB. Publication coverage follows the active five-year window; author, journal and repository directory totals are explicitly global. `lib/data/discovery-coverage.json` is a dated genuine source-count snapshot, refreshed through `/api/discovery/coverage` with a one-hour server cache. Do not sum overlapping provider totals or replace unavailable counts with invented marketing numbers.

The local raw metadata archive remains 133 publications, 355 author records, 81 sources and 25 Indonesian repository records; its active five-year view is exposed separately through `/api/data-status`. These are real imported metadata, not fictional demo records. Metadata is not independently verified full text. Missing identifiers, licences, citation links, OAI endpoints and software versions must not be inferred.

`/api/data-status` exposes the actual release, current data mode, counts, snapshot dates, and source names (no credentials). The header, homepage, search page and API identify their source. Record-level demonstration badges depend on provenance, not the identity of a provider.

The original fictional fixtures remain archived under `lib/data/*.ts` but are no longer imported by the public catalogue. The demo seed endpoint is disabled (HTTP 410). Old fixture IDs such as `w-001` are not public records.

## Development

Install with `npm ci`, then run `npm run dev`. The read-only real catalogue and public live APIs require no database credentials. For stronger OpenAlex rate limits, set server-only `OPENALEX_API_KEY` (optional); no placeholder email address is sent.

Optional Supabase settings:

- `DATABASE_URL` or `POSTGRES_URL`: runtime Postgres pooler connection string.
- `DIRECT_URL`: connection used for maintenance outside the serverless runtime.
- `DATABASE_SSL_CA`: optional root certificate PEM; TLS certificate verification is enabled.
- `EDULIB_ADMIN_TOKEN`: admin sign-in token for `/signin`, `/dashboard` and the Sinta upload endpoints (`/api/admin/sinta/*`). In production a missing token disables admin access.
- `EDULIB_MIGRATE_TOKEN`: protects the operator migration endpoint.
- `EDULIB_INGEST_TOKEN`: protects controlled ingestion.

Never commit `.env`, access tokens, database passwords or keys. Public discovery failure does not mean ingestion or Supabase setup has succeeded.

All application database interactions go through Drizzle (`db/index.ts`) and the shared query adapter (`lib/db/index.ts`). Migration creates the schema in a transaction. Apply real ingestion or the portable `db/real-seed.sql` only to a database you control.

## Verification

Run `node --test tests/*.test.mjs`, `npm exec eslint -- .`, `npx next typegen`, `npm exec tsc -- --noEmit`, and `npm run build`. Production smoke checks must inspect rendered text and actual JSON data, not just a successful Vercel build:

- `/api/data-status` identifies `recent-references-v1`, the active reference window and accurate bounded counts.
- `/search?q=machine+learning` returns real titles with provider provenance.
- `/works/w-001` is 404, never a renamed fixture.
- `/repositories` lists real institution/repository names and does not claim OAI verification.

SINTA accreditation is imported from uploaded ministry-decree Excel/CSV files (`.xlsx`, `.xls`, `.csv`) through the admin dashboard. No live SINTA API connectivity is claimed. Journal accreditation rows are stored separately and are not added to the public article search. Crossref/DOAJ/OpenAlex ingestion and read-only live search are separate operations.

## Admin backend dashboard (initial version)

The protected `/dashboard` page has four tabs:

1. **Status database & sumber** (`GET /api/admin/status`, optional `?probe=1`): database connectivity, schema migration status, catalog mode, active publication window, demo vs real counts, last sync status, per-source configuration/last-run status, metadata warnings, and freeze-time caveats. Every count includes its scope, source and update time. Source status without `probe=1` is based on configuration and stored run records, not a live check.
2. **Impor Excel SINTA**: upload → preview → review warnings → check confirmation → import. Preview returns a 30-minute HMAC token bound to the file's SHA-256 and filename (`POST /api/admin/sinta/preview`). `POST /api/admin/sinta/import` requires that token and `confirm=1`; otherwise it returns 428/409/400. Rows with missing or suspicious fields are flagged for review, not silently dropped, and conflicting rows are never merged. Limits: 5 MB, 5,000 rows per import, 5 imports/minute per operator channel.
3. **Laporan & provenance** (`GET /api/admin/sinta`): stored accreditations, recent import batches with inserted/updated/skipped/failed counts and failure reasons, batch ID, file hash/size, sheet, actor, duration, plus an audit trail.

4. **Anggota** (`GET /api/admin/members`, `GET/PATCH /api/admin/members/[id]`, `GET /api/admin/members/export?format=xlsx|xml`): total registered accounts with active/suspended split, new accounts for the last 7/30/90/365 days (UTC, shown with scope and time), searchable list by email/name/affiliation with status and registration-period filters, profile detail with saved works/collections/search history/active session counts, and suspend/reactivate. The export endpoint returns every member matching the active `q`/`status`/`period` filters as an Excel workbook (`.xlsx`, email in the first column) or XML (`<members><member><email>…`), records `member.export` in `admin_audit_log`, and is admin-only with rate limiting. Suspending revokes every member session and blocks login (`account_suspended`, HTTP 403); both actions are stored in `admin_audit_log` as `member.suspend` / `member.reactivate` with actor, target and reason. The `status`, `suspended_at` and `suspended_reason` member columns are added on first use by `lib/member-schema.ts`.

Import runs go to `sinta_import_runs`; preview, import and member status actions go to `admin_audit_log` (no passwords, tokens or secrets are stored). `/api/admin/ingest` and `/api/db/migrate` remain authenticated and now also have in-memory rate limits. Catalog correction, duplicate review and OAI-PMH configuration are planned for later phases.

### Optional policy integration checks

`node --test tests/*.test.mjs` checks policy boundaries and snapshot integrity. The following integration entries test the real provider adapters and database query code:

- `tests/integration/marketing-coverage.ts`: genuine source-count scope and fallback dates, ad labelling and privacy-preserving referrals, and planned-domain metadata.
- `tests/integration/reference-providers.ts`: mocked upstream responses (including ignored year filters), OpenAlex/DOAJ fallback, Crossref deposit-date rejection, and OAI-PMH old-record handling.
- `tests/integration/reference-database.ts`: isolated PostgreSQL schema with old/current/future fixtures; tests search totals, pagination facets, entity/repository publication lists, direct detail guards, ingestion bypass prevention, and warm-process New Year rollover. It refuses non-local database hosts and always removes its test schema.

Run either entry by bundling it with the already-installed esbuild, for example:

```bash
./node_modules/.bin/esbuild tests/integration/reference-providers.ts --bundle --platform=node --packages=external --format=cjs --tsconfig=tsconfig.json --outfile=/tmp/edulib-provider-policy.cjs
NODE_PATH="$PWD/node_modules" node /tmp/edulib-provider-policy.cjs
```

Use the same command with `reference-database.ts` for the database check; `.env` must contain a local PostgreSQL connection string. No production migration or data deletion is required by the reference-year policy.

## Repository directory integrity

`lib/data/repository-enrichment.json` stores traceable source/institution metadata, bounded publication counts, retrieval timestamps, and URL evidence. Repository source website links are separate from OpenAlex index profiles; a missing site is never labelled as a repository visit. Addresses are drawn from institution metadata, not guessed. Software and OAI-PMH endpoints are not inferred.

- Cards, sorting and size filters use **only counts matching the active five-year reference window**. Missing/stale-window counts display an em dash, not an all-time total or a fabricated zero.
- In Supabase mode counts are calculated from locally stored works in that window. In snapshot mode counts are dated OpenAlex source-index counts (not harvested full texts).
- Public repository JSON uses `publicationsCount` for the bounded count (nullable) and `allTimePublicationsCount` for the preserved historical provider figure. `referencePublications` records its scope, source and retrieval date.
- Empty facets and unknown software do not become blank filter controls. Country/region labels are localized; missing location components are omitted.
- Repository detail publications are fetched using `locations.source.id`, never an institution-name search. The live list remains five-year bounded and paginated.
- `GET /api/repositories/[slug]/publications` exposes the same list and returns 503 with a nullable total if unavailable; out-of-range year requests return 400.
- `tests/integration/repository-directory.ts` verifies bounded metrics, source/profile URL distinctions, localized metadata, sorting/facets and source-scoped retrieval. The PostgreSQL integration check also covers local directory counts.

## Campus theses (/skripsi)

`/skripsi` lists Indonesian skripsi, tesis and disertasi read live from OpenAlex (metadata CC0): `type:dissertation`, `authorships.institutions.country_code:ID`, inside the active five-year window. On 19 Dec 2026 OpenAlex reported 140,724 such records for 2022–2026; the page shows the live count, never a stored figure.

- Metadata only. Every record links back to the campus repository; full texts are never copied or hosted. EPrints/DSpace file links are turned into their record page only for those fixed URL shapes (`lib/theses.ts`, `recordUrlFromFileUrl`).
- Degree level is shown only when the file name or title says SKRIPSI, TESIS or DISERTASI, with that source named; otherwise "Jenjang belum diketahui".
- Filters: year and campus repository (OpenAlex `group_by`). Paging is capped at OpenAlex's 10,000-result limit. An OpenAlex outage is shown as unavailable, not as zero results. Reads are cached for one hour.
- `/skripsi/[id]` takes an OpenAlex work id, returns 404 outside the Indonesian-thesis filter or the five-year window, and carries schema.org `Thesis` JSON-LD. Only the unfiltered `/skripsi` hub is in the sitemap; filtered views are `noindex`.
- Ads: `theses` sponsor context rotates the skripsi/tesis/disertasi creatives; the query topic picks one. Fixed UTM only.
- Not done yet: storing records in Supabase (needed for per-record sitemap entries) and harvesting campus OAI-PMH directly. Default EPrints `robots.txt` disallows `/cgi/`, which covers `/cgi/oai2`, so direct harvesting needs each campus's permission.
- Test: `tests/integration/campus-theses.ts` (mocked OpenAlex), run like the other integration entries.

## Cumlaude conversion placements

EDULIB is a discovery channel for **https://cumlaude.cc/**. `SponsoredBanner` is visibly labelled as an ad and appears in the shared page header and footer, on the homepage under the search/coverage area, and inline after four organic results (or the last item of a shorter list). Empty searches also have a labelled promotion. Search counts, pagination and ranking exclude advertisements.

`lib/marketing.ts` generates fixed attribution: `utm_source=edulib`, `utm_medium=referral`, `utm_campaign=edulib_discovery`, and `utm_content=<placement>.<creative>`. No search queries, publication titles, PDFs, personal data or auto-redirects are sent. Links use `rel="sponsored noopener noreferrer"` and keep the EDULIB session open.

The site-wide top strip and footer (`components/page-sponsor.tsx`) follow the page too, via `creativeForPage` (journal pages lead with the journal creative, a skripsi search with the skripsi one); the footer leads with that creative's first follow-up. Each slot rotates: the context-matched creative shows first, then its follow-ups from `ROTATION_FOLLOW_UPS` fade in every 7 seconds in the same box (no layout shift; paused on hover/focus and in background tabs; off for reduced motion). Placements are contextual: `pickCreative` chooses a creative per page type (works, authors, sources, institutions, repositories, detail pages, empty results) and, on search results only, from the query topic (skripsi, tesis, disertasi, jurnal, hibah, tinjauan pustaka). Matching runs on the EDULIB server; each creative lands on one fixed Cumlaude page from `SPONSOR_CREATIVES`. Detail pages carry one inline `detail-page` slot.

`components/sponsor-nudge.tsx` is a small labelled corner card (a bottom bar on phones), not a full-screen interstitial. It shows after a third saved reference, after 15 seconds on the first page of a visit (8 seconds on later pages), once 40% of a page has been scrolled, or on desktop exit intent, never sooner than 5 seconds after a page opens and never on /about, /privacy, /terms, /legal, /contact, /help, /faq, /signin, /dashboard or the password reset pages; at most once per visit and twice per week; silent 7 days after a close and 30 days after a click. Only these timestamps are kept, in the browser's local/session storage.

## Email and password reset

Members can reset a forgotten password at `/member/forgot-password`. `lib/password-reset.ts` stores only a SHA-256 hash of each one-time token in `member_password_resets` (created on first use and by `/api/db/migrate`), expires it after 60 minutes, allows one email per account every 2 minutes, and signs out every session after a reset. The request endpoint answers the same way whether or not an account exists.

`lib/member-schema.ts` creates the member tables (`members`, `member_sessions`, `member_saved_works`, `member_collections`, `member_collection_items`, `member_search_history`, `member_password_resets`) and adds missing member columns additively on first member use. This keeps signup, login, profile and password reset working even when the full schema migration has not been run yet. No existing member data is dropped or reset.

`lib/email.ts` sends through the Resend HTTP API with no extra package. Server-only environment variables:

- `RESEND_API_KEY` (required to send; without it the forgot-password page says email is not active yet)
- `EMAIL_FROM` (optional, default `EDULIB <noreply@edulib.cc>`; its domain must be verified in Resend)
- `EDULIB_PUBLIC_URL` (optional, default `https://edulib.cc`; base of the link in the email)
- `NEXT_PUBLIC_CONTACT_EMAIL` (optional, default `hello@edulib.cc`; shown on /contact and used as Reply-To)

Sending needs `edulib.cc` added and verified in Resend (SPF/DKIM DNS records). Receiving mail at the contact address needs separate inbound MX records. Both are DNS changes outside this repository.

## Information pages

`/about`, `/contact`, `/legal`, `/privacy`, `/terms`, `/help` and `/faq` take their bilingual text from `lib/dictionaries.ts`. The footer groups them as About, Legal and Help, and links Cumlaude's own about page with fixed UTM tags (`lib/marketing.ts`, `cumlaudeInfoUrl`).

## Launch domain: edulib.cc

Canonical URLs, Open Graph, hreflang, `robots.txt` and `sitemap.xml` use **https://edulib.cc**. Internal navigation stays relative; the existing Vercel URL is not redirected to a domain that may not yet resolve.

Domain activation is separate from code: in the EDULIB Vercel project, open **Settings → Domains → Add Existing**, add `edulib.cc`, then copy the exact A/CNAME/TXT records Vercel supplies into the domain's DNS provider. Preserve existing mail/verification records. Verify DNS and TLS before marking the custom domain live or enabling a redirect from the Vercel alias. An optional `www.edulib.cc` alias should redirect to the agreed non-www canonical once configured.

## Hosting on Hostinger

Since 22 Dec 2026 edulib.cc is served by a Hostinger Node.js website. On Hostinger's shared build machines the default Turbopack build crashes while PostCSS processes `app/globals.css` (its worker process exits before Turbopack connects). Build there with webpack instead: set the website's build script to `build:hostinger` (`next build --webpack`). `npm run build` stays the default for local work and Vercel.

## Typography

Titles and subtitles use self-hosted **Manrope Bold (700)** through `@fontsource-variable/manrope` and Tailwind token `font-heading`. Body copy, controls, metadata, figures and the EDULIB wordmark retain Inter. Headings have tight tracking and real variable-font weight rather than synthetic bold. Font files are served by the application; no Google Fonts/CDN request is required at runtime.

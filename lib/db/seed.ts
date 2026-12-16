import { authors, institutions, repositories, sources, works } from "@/lib/data";
import { getD1 } from "./index";

type D1 = Awaited<ReturnType<typeof getD1>>;

type SeedResult =
  | { ok: true; counts: Record<string, number> }
  | { ok: false; error: string; message: string };

async function run(db: NonNullable<D1>, sql: string, ...values: unknown[]) {
  await db.prepare(sql).bind(...values).run();
}

export async function seedSampleData(): Promise<SeedResult> {
  const db = await getD1();
  if (!db) {
    throw new Error("D1 binding DB is not available in this environment.");
  }

  const nonDemo = await db
    .prepare(
      `select
        (select count(*) from institutions where is_demo = 0) +
        (select count(*) from authors where is_demo = 0) +
        (select count(*) from sources where is_demo = 0) +
        (select count(*) from repositories where is_demo = 0) +
        (select count(*) from works where is_demo = 0) as non_demo_count`,
    )
    .first() as { non_demo_count: number } | null;

  if ((nonDemo?.non_demo_count ?? 0) > 0) {
    return {
      ok: false,
      error: "non_demo_data_present",
      message: "Database contains non-demo data; seed stopped.",
    };
  }

  const counts = {
    institutions: 0,
    authors: 0,
    sources: 0,
    repositories: 0,
    works: 0,
    citations: 0,
  };

  // Source records + institutions
  for (const item of institutions) {
    const sourceRecordId = item.provenance.sourceRecordId;
    await run(
      db,
      `insert into source_records (id, provider, external_id, record_type, raw, fetched_at)
       values (?, ?, ?, 'institution', '{}', ?)
       on conflict(id) do update set
         provider = excluded.provider,
         external_id = excluded.external_id,
         record_type = excluded.record_type,
         raw = excluded.raw,
         fetched_at = excluded.fetched_at`,
      sourceRecordId,
      item.provenance.provider,
      item.id,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert into institutions
       (id, name, short_name, type, country, city, province, website, field_keys, founding_year,
        description_en, description_id, is_demo, source_record_id, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
       on conflict(id) do update set
         name = excluded.name,
         short_name = excluded.short_name,
         type = excluded.type,
         country = excluded.country,
         city = excluded.city,
         province = excluded.province,
         website = excluded.website,
         field_keys = excluded.field_keys,
         founding_year = excluded.founding_year,
         description_en = excluded.description_en,
         description_id = excluded.description_id,
         is_demo = 1,
         source_record_id = excluded.source_record_id,
         updated_at = excluded.updated_at`,
      item.id,
      item.name,
      item.shortName,
      item.type,
      item.country,
      item.city,
      item.province ?? null,
      item.website,
      JSON.stringify(item.fieldKeys),
      item.foundingYear ?? null,
      item.description.en,
      item.description.id,
      sourceRecordId,
      item.provenance.importedAt,
      item.provenance.importedAt,
    );
    counts.institutions += 1;
  }

  // Source records + authors
  for (const item of authors) {
    const sourceRecordId = item.provenance.sourceRecordId;
    await run(
      db,
      `insert into source_records (id, provider, external_id, record_type, raw, fetched_at)
       values (?, ?, ?, 'author', '{}', ?)
       on conflict(id) do update set
         provider = excluded.provider,
         external_id = excluded.external_id,
         record_type = excluded.record_type,
         raw = excluded.raw,
         fetched_at = excluded.fetched_at`,
      sourceRecordId,
      item.provenance.provider,
      item.id,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert into authors (id, name, orcid, topics, is_demo, source_record_id, created_at, updated_at)
       values (?, ?, ?, ?, 1, ?, ?, ?)
       on conflict(id) do update set
         name = excluded.name,
         orcid = excluded.orcid,
         topics = excluded.topics,
         is_demo = 1,
         source_record_id = excluded.source_record_id,
         updated_at = excluded.updated_at`,
      item.id,
      item.name,
      item.orcid,
      JSON.stringify(item.topics),
      sourceRecordId,
      item.provenance.importedAt,
      item.provenance.importedAt,
    );
    for (const institutionId of item.affiliationIds) {
      await run(
        db,
        `insert or ignore into author_affiliations (author_id, institution_id, position) values (?, ?, 0)`,
        item.id,
        institutionId,
      );
    }
    counts.authors += 1;
  }

  // Source records + sources
  for (const item of sources) {
    const sourceRecordId = item.provenance.sourceRecordId;
    await run(
      db,
      `insert into source_records (id, provider, external_id, record_type, raw, fetched_at)
       values (?, ?, ?, 'source', '{}', ?)
       on conflict(id) do update set
         provider = excluded.provider,
         external_id = excluded.external_id,
         record_type = excluded.record_type,
         raw = excluded.raw,
         fetched_at = excluded.fetched_at`,
      sourceRecordId,
      item.provenance.provider,
      item.id,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert into sources
       (id, name, issn, eissn, publisher, country, field, open_access, website,
        description_en, description_id, is_demo, source_record_id, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
       on conflict(id) do update set
         name = excluded.name,
         issn = excluded.issn,
         eissn = excluded.eissn,
         publisher = excluded.publisher,
         country = excluded.country,
         field = excluded.field,
         open_access = excluded.open_access,
         website = excluded.website,
         description_en = excluded.description_en,
         description_id = excluded.description_id,
         is_demo = 1,
         source_record_id = excluded.source_record_id,
         updated_at = excluded.updated_at`,
      item.id,
      item.name,
      item.issn,
      item.eissn,
      item.publisher,
      item.country,
      item.field,
      item.openAccess,
      item.website,
      item.description.en,
      item.description.id,
      sourceRecordId,
      item.provenance.importedAt,
      item.provenance.importedAt,
    );
    counts.sources += 1;
  }

  // Source records + repositories
  for (const item of repositories) {
    const sourceRecordId = item.provenance.sourceRecordId;
    await run(
      db,
      `insert into source_records (id, provider, external_id, record_type, raw, fetched_at)
       values (?, ?, ?, 'repository', '{}', ?)
       on conflict(id) do update set
         provider = excluded.provider,
         external_id = excluded.external_id,
         record_type = excluded.record_type,
         raw = excluded.raw,
         fetched_at = excluded.fetched_at`,
      sourceRecordId,
      item.provenance.provider,
      item.id,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert into repositories
       (id, slug, institution_id, repository_name, description_en, description_id, city, province,
        country, institution_type, subjects, software, publications_count, url, oai_pmh_status,
        oai_pmh_endpoint, oai_last_checked, collection_types, last_harvest, directory_updated_at,
        is_demo, source_record_id, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
       on conflict(id) do update set
         slug = excluded.slug,
         institution_id = excluded.institution_id,
         repository_name = excluded.repository_name,
         description_en = excluded.description_en,
         description_id = excluded.description_id,
         city = excluded.city,
         province = excluded.province,
         country = excluded.country,
         institution_type = excluded.institution_type,
         subjects = excluded.subjects,
         software = excluded.software,
         publications_count = excluded.publications_count,
         url = excluded.url,
         oai_pmh_status = excluded.oai_pmh_status,
         oai_pmh_endpoint = excluded.oai_pmh_endpoint,
         oai_last_checked = excluded.oai_last_checked,
         collection_types = excluded.collection_types,
         last_harvest = excluded.last_harvest,
         directory_updated_at = excluded.directory_updated_at,
         is_demo = 1,
         source_record_id = excluded.source_record_id,
         updated_at = excluded.updated_at`,
      item.id,
      item.slug,
      item.institutionId,
      item.repositoryName,
      item.description.en,
      item.description.id,
      item.city,
      item.province,
      item.country,
      item.institutionType,
      JSON.stringify(item.subjects),
      item.software,
      item.publicationsCount,
      item.url,
      item.oaiPmh.status,
      item.oaiPmh.endpoint,
      item.oaiPmh.lastChecked,
      JSON.stringify(item.collectionTypes),
      item.lastHarvest,
      item.updatedAt,
      sourceRecordId,
      item.provenance.importedAt,
      item.provenance.importedAt,
    );
    counts.repositories += 1;
  }

  // Source records + works
  for (const item of works) {
    const sourceRecordId = item.provenance.sourceRecordId;
    await run(
      db,
      `insert into source_records (id, provider, external_id, record_type, raw, fetched_at)
       values (?, ?, ?, 'work', '{}', ?)
       on conflict(id) do update set
         provider = excluded.provider,
         external_id = excluded.external_id,
         record_type = excluded.record_type,
         raw = excluded.raw,
         fetched_at = excluded.fetched_at`,
      sourceRecordId,
      item.provenance.provider,
      item.id,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert into works
       (id, title, abstract, language, type, year, publication_date, source_id, field, topics,
        doi, oa_status, oa_verified, license, original_url, repository_id, volume, issue, pages,
        is_demo, source_record_id, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
       on conflict(id) do update set
         title = excluded.title,
         abstract = excluded.abstract,
         language = excluded.language,
         type = excluded.type,
         year = excluded.year,
         publication_date = excluded.publication_date,
         source_id = excluded.source_id,
         field = excluded.field,
         topics = excluded.topics,
         doi = excluded.doi,
         oa_status = excluded.oa_status,
         oa_verified = excluded.oa_verified,
         license = excluded.license,
         original_url = excluded.original_url,
         repository_id = excluded.repository_id,
         volume = excluded.volume,
         issue = excluded.issue,
         pages = excluded.pages,
         is_demo = 1,
         source_record_id = excluded.source_record_id,
         updated_at = excluded.updated_at`,
      item.id,
      item.title,
      item.abstract,
      item.language,
      item.type,
      item.year,
      item.publicationDate,
      item.sourceId,
      item.field,
      JSON.stringify(item.topics),
      item.doi,
      item.oa,
      item.oaVerified ? 1 : 0,
      item.license,
      item.originalUrl,
      item.repositoryId,
      item.volume ?? null,
      item.issue ?? null,
      item.pages ?? null,
      sourceRecordId,
      item.provenance.importedAt,
      item.provenance.importedAt,
    );
    await run(
      db,
      `insert or ignore into work_source_records (work_id, source_record_id) values (?, ?)`,
      item.id,
      sourceRecordId,
    );
    for (const [position, authorId] of item.authorIds.entries()) {
      await run(
        db,
        `insert or ignore into work_authors (work_id, author_id, position) values (?, ?, ?)`,
        item.id,
        authorId,
        position,
      );
    }
    for (const [position, institutionId] of item.institutionIds.entries()) {
      await run(
        db,
        `insert or ignore into work_institutions (work_id, institution_id, position) values (?, ?, ?)`,
        item.id,
        institutionId,
        position,
      );
    }
    for (const citedWorkId of item.references) {
      await run(
        db,
        `insert or ignore into citations (citing_work_id, cited_work_id) values (?, ?)`,
        item.id,
        citedWorkId,
      );
      counts.citations += 1;
    }
    counts.works += 1;
  }

  return { ok: true, counts };
}

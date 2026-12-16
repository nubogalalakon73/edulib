import assert from "node:assert/strict";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { config } from "dotenv";
import { db } from "@/db";
import { schemaSql } from "@/lib/db/schema";
import { getReferenceWindow, isRecentPublication } from "@/lib/reference-policy";
import { getWorkSearchFromDb, getWorkDetailFromDb, getAuthorDetailFromDb, getSourceDetailFromDb, getInstitutionDetailFromDb, getDatasetStatsFromDb, getSearchCountsFromDb } from "@/lib/db/search";
import { getRepositorySearchFromDb, getRepositoryDetailFromDb, getRepositoryWorksFromDb } from "@/lib/db/repositories";
import { dbProvider } from "@/lib/providers/db";
import { INGEST_PROVIDERS, ingestWorks } from "@/lib/ingest";
import { toWork } from "@/lib/providers/normalize";
import { works as snapshotWorks, refreshPublicReferenceWindow } from "@/lib/data";

async function main() {
  config({ path: [".env.local", ".env"], quiet: true });
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname), "Test must never use a production database");
  const pool = new Pool({ connectionString: url.toString(), max: 1 });
  const admin = drizzle(pool);
  const schema = `edulib_policy_test_${Date.now()}`;
  const { fromYear, toYear } = getReferenceWindow();
  try {
    await admin.execute(sql.raw(`CREATE SCHEMA ${schema}`));
    await admin.transaction(async tx => {
      await tx.execute(sql.raw(`SET LOCAL search_path = ${schema}, public`));
      await tx.execute(sql.raw(schemaSql));
    });
    url.searchParams.set("options", `-c search_path=${schema},public`);
    process.env.DATABASE_URL = url.toString();
    await db.execute(sql`INSERT INTO institutions (id, name, short_name, type, country, city, website, is_demo) VALUES ('policy-inst', 'Policy Institution', 'PI', 'university', 'ID', 'Jakarta', 'https://example.org', 0)`);
    await db.execute(sql`INSERT INTO repositories (id, slug, institution_id, repository_name, city, province, country, institution_type, software, url, is_demo) VALUES ('policy-repo','policy-repo','policy-inst','Policy Repository','Jakarta','DKI','ID','university','Unknown','https://example.org',0)`);
    await db.execute(sql`INSERT INTO authors (id,name,is_demo) VALUES ('policy-author','Policy Author',0)`);
    await db.execute(sql`INSERT INTO sources (id,name,field,is_demo) VALUES ('policy-source','Policy Journal','education',0)`);
    for (const year of [fromYear - 1, fromYear, toYear, toYear + 1]) {
      const id = `policy-work-${year}`;
      await db.execute(sql`INSERT INTO works (id,title,abstract,language,type,year,publication_date,source_id,field,repository_id,is_demo) VALUES (${id},${`Window publication ${year}`},'Window policy test','en','article',${year},${`${year}-01-01`},'policy-source','education','policy-repo',0)`);
      await db.execute(sql`INSERT INTO work_authors (work_id,author_id) VALUES (${id},'policy-author')`);
      await db.execute(sql`INSERT INTO work_institutions (work_id,institution_id) VALUES (${id},'policy-inst')`);
    }
    const result = await getWorkSearchFromDb({ q: "Window", sort: "oldest" });
    assert.equal(result?.total, 2);
    assert.deepEqual(result?.items.map(work=>work.year),[fromYear,toYear]);
    assert.deepEqual(result?.facets.years.map(f=>Number(f.value)),[toYear,fromYear]);
    assert.equal((await dbProvider.searchWorks({ query:"Window" })).total,2);
    assert.equal((await getSearchCountsFromDb("Window"))?.works,2);
    assert.equal((await getDatasetStatsFromDb())?.works,2);
    assert.equal((await getAuthorDetailFromDb("policy-author"))?.works.length,2);
    assert.equal((await getSourceDetailFromDb("policy-source"))?.metrics.works.length,2);
    assert.equal((await getInstitutionDetailFromDb("policy-inst"))?.metrics.works.length,2);
    const repo = await getRepositoryWorksFromDb("policy-repo",{});
    assert.equal(repo?.totalAll,2);
    assert.equal(repo?.cards.length,2);
    const directory = await getRepositorySearchFromDb({ q: "Policy", size: "0-2500" });
    assert.equal(directory.total,1);
    assert.equal(directory.items[0].referencePublications?.count,2);
    assert.equal(directory.items[0].referencePublications?.source,"database");
    assert.equal((await getRepositoryDetailFromDb("policy-repo"))?.repository.referencePublications?.count,2);
    const apiDirectory = await dbProvider.searchRepositories!({ query: "Policy" });
    assert.equal(apiDirectory.items[0].referencePublications?.count,2);
    assert.equal(await getWorkDetailFromDb(`policy-work-${fromYear-1}`),null);
    assert.equal(await dbProvider.getWork(`policy-work-${toYear+1}`),null);
    console.log("SQL search/counts/facets/entity lists/repository/detail: only",fromYear,"and",toYear);
    // Bypass the connector deliberately: the ingestion write gate still rejects old records.
    const make = (year:number) => toWork({ provider:"doaj", externalId:`policy-ingest-${year}`, title:`Policy ingestion record ${year}`, year });
    const original = INGEST_PROVIDERS.doaj.searchWorks;
    INGEST_PROVIDERS.doaj.searchWorks = async () => ({ provider:"doaj", demo:false, page:1, perPage:10, total:2, totalPages:1, items:[make(fromYear-1),make(toYear)] });
    try {
      const stats = await ingestWorks({ provider:"doaj", query:"policy-test", limit:2 });
      assert.equal(stats.fetched,2); assert.equal(stats.excludedByYear,1); assert.equal(stats.inserted,1);
      const forbidden = await db.execute(sql`SELECT id FROM works WHERE id = ${make(fromYear-1).id}`);
      assert.equal(forbidden.rows.length,0);
      console.log("Ingestion bypass test: 1 recent inserted, 1 old excluded, old provenance not written");
    } finally { INGEST_PROVIDERS.doaj.searchWorks = original; }
    refreshPublicReferenceWindow(new Date(Date.UTC(toYear+1,0,1)));
    assert.ok(snapshotWorks.every(work=>work.year>=fromYear+1&&work.year<=toYear+1));
    refreshPublicReferenceWindow();
    assert.ok(snapshotWorks.every(work=>isRecentPublication(work.year)));
    console.log("Warm-process New Year catalogue rollover: passed");
  } finally {
    await admin.execute(sql.raw(`DROP SCHEMA IF EXISTS ${schema} CASCADE`));
    await (globalThis as {__edulibPool?:Pool}).__edulibPool?.end();
    await pool.end();
  }
  console.log("POSTGRESQL REFERENCE POLICY E2E: PASSED");
}
main().catch(error=>{console.error(error);process.exit(1)});

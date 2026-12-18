import { getCatalogMode } from "@/lib/catalog-mode";
import { catalogMetadata, datasetStats } from "@/lib/data";
import { getReferenceWindow, referenceYearSql } from "@/lib/reference-policy";
import { getDb, type DbClient } from "@/lib/db";
import { getSintaImportRuns, type SintaImportRun } from "@/lib/db/sinta";
import { listAdminAudit, type AdminAuditRow } from "@/lib/db/audit";

export const EXPECTED_MIGRATIONS = [
  "0001_initial",
  "0002_data_sources_kinds",
  "0003_ingestion_reliability",
  "0004_provider_kinds_sinta_accreditations",
  "0005_admin_dashboard_provenance",
] as const;

export interface StatusWarning {
  code: string;
  severity: "warning" | "info";
  message: string;
  scope?: string;
}

export interface SourceStatus {
  id: string;
  name: string;
  declaredStatus: string;
  configured: boolean;
  status: "connected" | "degraded" | "error" | "not_configured" | "declared" | "import_only";
  lastRunAt: string | null;
  lastRunStatus: string | null;
  httpStatus?: number | null;
  checkedLive: boolean;
  checkedAt: string | null;
  note: string;
}

export interface MetricScope {
  value: number;
  activeValue?: number;
  demo?: number;
  real?: number;
  scope: string;
  updatedAt: string | null;
  source: string;
}

export interface AdminStatus {
  ok: true;
  generatedAt: string;
  database: {
    configured: boolean;
    connected: boolean;
    latencyMs: number | null;
    serverTime: string | null;
    error: string | null;
    schema: {
      status: "ok" | "pending" | "unavailable";
      expected: string[];
      applied: Array<{ id: string; appliedAt: string }>;
      pending: string[];
    };
  };
  catalog: {
    mode: "database" | "real-snapshot";
    referenceWindow: ReturnType<typeof getReferenceWindow>;
    totals: Record<"works" | "authors" | "sources" | "institutions" | "repositories", MetricScope>;
    lastUpdatedAt: string | null;
  };
  lastSync: {
    at: string | null;
    source: string | null;
    status: string;
    note: string;
    ingestion: IngestionRunSummary | null;
    sinta: SintaImportRun | null;
  };
  sources: SourceStatus[];
  warnings: StatusWarning[];
  provenance: {
    recentSintaRuns: SintaImportRun[];
    recentAudit: AdminAuditRow[];
  };
  caveats: string[];
}

interface IngestionRunSummary {
  id: number;
  provider: string;
  query: string;
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  status: "completed" | "completed_with_failures" | "failed";
  createdAt: string;
}

interface IngestionRunRow {
  id?: number | string;
  provider?: string;
  query?: string;
  fetched?: number | string;
  inserted?: number | string;
  updated?: number | string;
  skipped?: number | string;
  failures?: string;
  created_at?: string;
}

function parseJsonArray(value: unknown): unknown[] {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rowToIngestionRun(row: IngestionRunRow): IngestionRunSummary {
  const failures = parseJsonArray(row.failures).length;
  return {
    id: Number(row.id ?? 0),
    provider: String(row.provider ?? ""),
    query: String(row.query ?? ""),
    fetched: Number(row.fetched ?? 0),
    inserted: Number(row.inserted ?? 0),
    updated: Number(row.updated ?? 0),
    skipped: Number(row.skipped ?? 0),
    failed: failures,
    status: failures > 0 ? "completed_with_failures" : "completed",
    createdAt: String(row.created_at ?? ""),
  };
}

async function safeQuery<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch {
    return fallback;
  }
}

function metricFromDbRow(row: Record<string, unknown> | null, scope: string, active: boolean): MetricScope {
  return {
    value: Number(row?.total ?? 0),
    ...(active ? { activeValue: Number(row?.active_real ?? 0) } : {}),
    demo: Number(row?.demo ?? 0),
    real: Number(row?.real ?? 0),
    scope,
    updatedAt: row?.updated_at ? String(row.updated_at) : null,
    source: "database",
  };
}

function snapshotMetric(value: number, scope: string, updatedAt: string | null): MetricScope {
  return { value, demo: 0, real: value, scope, updatedAt, source: "real-snapshot" };
}

function probeConfigured(id: "openalex" | "crossref" | "garuda" | "oai-pmh"): boolean {
  if (id === "openalex") return Boolean(process.env.OPENALEX_API_KEY?.trim());
  if (id === "crossref") return true;
  if (id === "garuda") {
    return Boolean(process.env.GARUDA_API_BASE_URL?.trim() && process.env.GARUDA_API_KEY?.trim());
  }
  return Boolean(process.env.OAI_PMH_ENDPOINT?.trim() || process.env.OAI_PMH_ALLOWLIST?.trim());
}

async function liveProbe(id: string): Promise<{ status: SourceStatus["status"]; httpStatus: number | null; error: string | null }> {
  let url = "";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (id === "openalex") {
    url = "https://api.openalex.org/works?per_page=1&select=id";
    const key = process.env.OPENALEX_API_KEY?.trim();
    if (key) headers.Authorization = `Bearer ${key}`;
  } else if (id === "crossref") {
    url = "https://api.crossref.org/works?rows=0";
  } else if (id === "garuda") {
    if (!probeConfigured("garuda")) return { status: "not_configured", httpStatus: null, error: null };
    url = process.env.GARUDA_API_BASE_URL!.trim();
    headers.Accept = "application/json, text/html;q=0.5";
  } else if (id === "oai-pmh") {
    if (!probeConfigured("oai-pmh")) return { status: "not_configured", httpStatus: null, error: null };
    const endpoint = (process.env.OAI_PMH_ENDPOINT || process.env.OAI_PMH_ALLOWLIST?.split(",")[0] || "").trim();
    url = `${endpoint}${endpoint.includes("?") ? "&" : "?"}verb=Identify`;
    headers.Accept = "application/xml, text/xml";
  } else {
    return { status: "not_configured", httpStatus: null, error: null };
  }
  try {
    const response = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return {
      status: response.ok ? "connected" : "error",
      httpStatus: response.status,
      error: response.ok ? null : `HTTP ${response.status}`,
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "fetch_failed";
    return { status: "error", httpStatus: null, error: name };
  }
}

export async function getAdminStatus(options: { probe?: boolean } = {}): Promise<AdminStatus> {
  const generatedAt = new Date().toISOString();
  const window = getReferenceWindow();
  const db = await getDb();
  const warnings: StatusWarning[] = [];
  const caveats = [
    "Semua angka adalah potret saat halaman ini dimuat, bukan statistik real time.",
    `Cakupan publikasi aktif mengikuti jendela lima tahun ${window.label}; direktori memakai cakupan yang tertulis pada tiap angka.`,
    "Data demo dan data nyata dihitung terpisah. Record demo tidak ditampilkan sebagai data terverifikasi.",
  ];

  let connected = false;
  let latencyMs: number | null = null;
  let serverTime: string | null = null;
  let dbError: string | null = null;
  let schema: AdminStatus["database"]["schema"] = { status: "unavailable", expected: [...EXPECTED_MIGRATIONS], applied: [], pending: [...EXPECTED_MIGRATIONS] };

  let totals: AdminStatus["catalog"]["totals"];
  let lastUpdatedAt: string | null = null;
  let ingestion: IngestionRunSummary | null = null;
  let sintaRuns: SintaImportRun[] = [];
  let recentAudit: AdminAuditRow[] = [];
  let dataSourcesRows: Array<Record<string, unknown>> = [];

  if (!db) {
    warnings.push({
      code: "database_not_configured",
      severity: "warning",
      message: "DATABASE_URL belum diatur. Katalog publik memakai snapshot read-only.",
    });
  } else {
    const started = Date.now();
    try {
      const ping = (await db.prepare("SELECT now() AS db_now").first()) as { db_now?: string | Date } | null;
      connected = true;
      latencyMs = Date.now() - started;
      serverTime = ping?.db_now ? new Date(ping.db_now).toISOString() : null;
    } catch (error) {
      dbError = error instanceof Error ? error.name : "connection_failed";
      warnings.push({
        code: "database_unreachable",
        severity: "warning",
        message: "Database tidak dapat dihubungi. Periksa konfigurasi koneksi dan status layanan.",
      });
    }
  }

  const mode = await getCatalogMode();

  if (db && connected) {
    const appliedRows = await safeQuery(async () => {
      const result = await db
        .prepare("SELECT id, applied_at FROM schema_migrations ORDER BY id ASC")
        .all();
      return ((result.results ?? []) as Array<Record<string, unknown>>).map((row) => ({
        id: String(row.id ?? ""),
        appliedAt: String(row.applied_at ?? ""),
      }));
    }, [] as Array<{ id: string; appliedAt: string }>);
    const appliedIds = new Set(appliedRows.map((item) => item.id));
    const pending = EXPECTED_MIGRATIONS.filter((id) => !appliedIds.has(id));
    schema = {
      status: pending.length === 0 ? "ok" : "pending",
      expected: [...EXPECTED_MIGRATIONS],
      applied: appliedRows,
      pending,
    };
    if (pending.length > 0) {
      warnings.push({
        code: "schema_pending",
        severity: "warning",
        message: `Ada ${pending.length} migrasi skema yang belum tercatat: ${pending.join(", ")}.`,
        scope: "database",
      });
    }

    const windowSql = referenceYearSql("year");
    const worksRow = await safeQuery(async () => {
      const res = await db
        .prepare(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
                  COUNT(*) FILTER (WHERE is_demo = 0)::int AS real,
                  COUNT(*) FILTER (WHERE is_demo = 0 AND ${windowSql})::int AS active_real,
                  MAX(updated_at) AS updated_at
           FROM works`,
        )
        .first();
      return res as Record<string, unknown> | null;
    }, null);
    const authorsRow = await safeQuery(async () => {
      const res = await db
        .prepare(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
                  COUNT(*) FILTER (WHERE is_demo = 0)::int AS real,
                  MAX(updated_at) AS updated_at
           FROM authors`,
        )
        .first();
      return res as Record<string, unknown> | null;
    }, null);
    const sourcesRow = await safeQuery(async () => {
      const res = await db
        .prepare(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
                  COUNT(*) FILTER (WHERE is_demo = 0)::int AS real,
                  MAX(updated_at) AS updated_at
           FROM sources`,
        )
        .first();
      return res as Record<string, unknown> | null;
    }, null);
    const institutionsRow = await safeQuery(async () => {
      const res = await db
        .prepare(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
                  COUNT(*) FILTER (WHERE is_demo = 0)::int AS real,
                  MAX(updated_at) AS updated_at
           FROM institutions`,
        )
        .first();
      return res as Record<string, unknown> | null;
    }, null);
    const repositoriesRow = await safeQuery(async () => {
      const res = await db
        .prepare(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_demo = 1)::int AS demo,
                  COUNT(*) FILTER (WHERE is_demo = 0)::int AS real,
                  MAX(updated_at) AS updated_at
           FROM repositories`,
        )
        .first();
      return res as Record<string, unknown> | null;
    }, null);

    if (!worksRow) {
      warnings.push({
        code: "catalog_query_failed",
        severity: "warning",
        message: "Tabel katalog belum lengkap atau belum dimigrasi.",
        scope: "database",
      });
    }

    totals = {
      works: metricFromDbRow(worksRow, `database; aktif ${window.label}; demo dan nyata terpisah`, true),
      authors: metricFromDbRow(authorsRow, "database; seluruh record penulis", false),
      sources: metricFromDbRow(sourcesRow, "database; seluruh record jurnal/sumber", false),
      institutions: metricFromDbRow(institutionsRow, "database; seluruh record institusi", false),
      repositories: metricFromDbRow(repositoriesRow, "database; seluruh record repositori", false),
    };
    lastUpdatedAt = [worksRow, authorsRow, sourcesRow, institutionsRow, repositoriesRow]
      .map((row) => (row?.updated_at ? String(row.updated_at) : null))
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;

    const ingestionRows = await safeQuery(async () => {
      const result = await db
        .prepare(
          `SELECT id, provider, query, fetched, inserted, updated, skipped, failures, created_at
           FROM ingestion_runs ORDER BY id DESC LIMIT 10`,
        )
        .all();
      return (result.results ?? []) as IngestionRunRow[];
    }, [] as IngestionRunRow[]);
    ingestion = ingestionRows.length > 0 ? rowToIngestionRun(ingestionRows[0]) : null;
    if (ingestion && (ingestion.status === "failed" || ingestion.failed > 0)) {
      warnings.push({
        code: "ingestion_failed_records",
        severity: "warning",
        message: `Impor ${ingestion.provider} terakhir mencatat ${ingestion.failed} kegagalan record.`,
        scope: `batch #${ingestion.id}`,
      });
    }

    sintaRuns = await safeQuery(() => getSintaImportRuns(db, 10), [] as SintaImportRun[]);
    const latestSinta = sintaRuns[0];
    if (latestSinta && (latestSinta.status === "failed" || latestSinta.failed > 0)) {
      warnings.push({
        code: "sinta_import_issue",
        severity: "warning",
        message:
          latestSinta.status === "failed"
            ? "Impor SINTA terakhir berhenti sebelum selesai. Periksa laporan batch."
            : `Impor SINTA terakhir melewati ${latestSinta.failed} baris tidak valid. Periksa laporan batch.`,
        scope: latestSinta.batchId ?? `batch #${latestSinta.id}`,
      });
    }

    recentAudit = await safeQuery(() => listAdminAudit(db, 25), [] as AdminAuditRow[]);

    const quality = await safeQuery(async () => {
      const missingDoi = (await db
        .prepare(
          `SELECT COUNT(*)::int AS count FROM works
           WHERE is_demo = 0 AND ${windowSql} AND (doi IS NULL OR doi = '')`,
        )
        .first()) as { count?: number } | null;
      const missingIssn = (await db
        .prepare(
          `SELECT COUNT(*)::int AS count FROM sources
           WHERE is_demo = 0 AND COALESCE(issn, '') = '' AND COALESCE(eissn, '') = ''`,
        )
        .first()) as { count?: number } | null;
      const oaiUnknown = (await db
        .prepare(
          `SELECT COUNT(*)::int AS count FROM repositories
           WHERE is_demo = 0 AND (oai_pmh_status = 'unknown' OR COALESCE(oai_pmh_endpoint, '') = '')`,
        )
        .first()) as { count?: number } | null;
      return {
        missingDoi: Number(missingDoi?.count ?? 0),
        missingIssn: Number(missingIssn?.count ?? 0),
        oaiUnknown: Number(oaiUnknown?.count ?? 0),
      };
    }, { missingDoi: 0, missingIssn: 0, oaiUnknown: 0 });
    if (quality.missingDoi > 0) {
      warnings.push({
        code: "metadata_missing_doi",
        severity: "info",
        message: `${quality.missingDoi} publikasi nyata pada ${window.label} belum memiliki DOI.`,
        scope: "metadata",
      });
    }
    if (quality.missingIssn > 0) {
      warnings.push({
        code: "metadata_missing_issn",
        severity: "info",
        message: `${quality.missingIssn} jurnal/sumber nyata belum memiliki ISSN atau e-ISSN.`,
        scope: "metadata",
      });
    }
    if (quality.oaiUnknown > 0) {
      warnings.push({
        code: "repository_oai_unverified",
        severity: "info",
        message: `${quality.oaiUnknown} repositori belum memiliki endpoint OAI-PMH terverifikasi.`,
        scope: "repositori",
      });
    }

    dataSourcesRows = await safeQuery(async () => {
      const result = await db
        .prepare("SELECT id, name, kind, status, base_url, docs_url, created_at FROM data_sources ORDER BY id")
        .all();
      return (result.results ?? []) as Array<Record<string, unknown>>;
    }, [] as Array<Record<string, unknown>>);
  } else {
    const snapshotAt = catalogMetadata.worksFetchedAt ?? null;
    totals = {
      works: {
        ...snapshotMetric(datasetStats.works, `snapshot ${window.label}; demo 0`, snapshotAt),
        activeValue: datasetStats.works,
      },
      authors: snapshotMetric(datasetStats.authors, "snapshot; penulis tertaut publikasi aktif", snapshotAt),
      sources: snapshotMetric(datasetStats.sources, "snapshot; jurnal/sumber tertaut publikasi aktif", snapshotAt),
      institutions: snapshotMetric(datasetStats.institutions, "snapshot; institusi tertaut katalog aktif", snapshotAt),
      repositories: snapshotMetric(datasetStats.repositories, "snapshot; direktori repositori", catalogMetadata.repositoriesFetchedAt ?? snapshotAt),
    };
    lastUpdatedAt = snapshotAt;
    if (mode === "real-snapshot") {
      warnings.push({
        code: "catalog_snapshot_mode",
        severity: "info",
        message: "Katalog publik saat ini dilayani dari snapshot read-only, bukan dari tabel database.",
        scope: "katalog",
      });
    }
  }

  if (mode === "real-snapshot" && connected) {
    warnings.push({
      code: "catalog_not_in_database",
      severity: "info",
      message: "Database terhubung, tetapi katalog publik belum memakai data publikasi nyata dari database.",
      scope: "katalog",
    });
  }

  const declared = new Map<string, Record<string, unknown>>();
  for (const row of dataSourcesRows) declared.set(String(row.id), row);

  const sourceDefs: Array<{ id: string; name: string; note: string }> = [
    {
      id: "openalex",
      name: "OpenAlex",
      note: "Pencarian publikasi live. Kunci API opsional; tanpa kunci memakai kuota anonim.",
    },
    { id: "crossref", name: "Crossref", note: "Impor dan pencarian metadata publikasi." },
    {
      id: "garuda",
      name: "GARUDA",
      note: "Konektor belum aktif. Perlu GARUDA_API_BASE_URL dan GARUDA_API_KEY.",
    },
    {
      id: "oai-pmh",
      name: "OAI-PMH",
      note: "Endpoint repositori harus diatur lewat OAI_PMH_ENDPOINT atau OAI_PMH_ALLOWLIST.",
    },
  ];

  const sources: SourceStatus[] = [];
  for (const def of sourceDefs) {
    const row = declared.get(def.id);
    const declaredStatus = row ? String(row.status ?? "prepared") : "prepared";
    const configured = probeConfigured(def.id as "openalex" | "crossref" | "garuda" | "oai-pmh");
    const lastRun = ingestion && ingestion.provider === def.id ? ingestion : null;
    let status: SourceStatus["status"] =
      def.id === "garuda" && !configured
        ? "not_configured"
        : def.id === "oai-pmh" && !configured
          ? "not_configured"
          : lastRun
            ? lastRun.failed > 0
              ? "degraded"
              : "connected"
            : configured
              ? "declared"
              : "not_configured";
    // OpenAlex can use anonymous quota, so it is declared even without a key.
    if (!configured && def.id === "openalex") status = "declared";

    let httpStatus: number | null = null;
    let checkedLive = false;
    let checkedAt: string | null = null;
    let note = def.note;
    if (options.probe) {
      const result = await liveProbe(def.id);
      checkedLive = true;
      checkedAt = new Date().toISOString();
      httpStatus = result.httpStatus;
      if (result.status !== "not_configured") status = result.status;
      if (result.error) {
        note = `${def.note} Pemeriksaan langsung gagal: ${result.error}.`;
        warnings.push({
          code: `source_probe_failed_${def.id}`,
          severity: "warning",
          message: `Pemeriksaan langsung ${def.name} gagal (${result.error}).`,
          scope: "sumber",
        });
      }
    }

    if (status === "not_configured") {
      warnings.push({
        code: `source_not_configured_${def.id}`,
        severity: "info",
        message: `${def.name} belum dikonfigurasi. Status ini bukan klaim koneksi aktif.`,
        scope: "sumber",
      });
    }

    sources.push({
      id: def.id,
      name: def.name,
      declaredStatus,
      configured,
      status,
      lastRunAt: lastRun?.createdAt ?? null,
      lastRunStatus: lastRun?.status ?? null,
      ...(checkedLive ? { httpStatus, checkedLive, checkedAt } : { checkedLive, checkedAt }),
      note,
    });
  }

  const latestSinta = sintaRuns[0] ?? null;
  sources.push({
    id: "sinta",
    name: "SINTA (impor Excel)",
    declaredStatus: String(declared.get("sinta")?.status ?? "prepared"),
    configured: true,
    status: "import_only",
    lastRunAt: latestSinta?.createdAt ?? null,
    lastRunStatus: latestSinta ? latestSinta.status : null,
    checkedLive: false,
    checkedAt: null,
    note: "Akreditasi jurnal diimpor dari berkas Excel/CSV SK Kementerian. Tidak memanggil API SINTA dan tidak menambah daftar artikel pencarian.",
  });

  const latestAt = [ingestion?.createdAt ?? null, latestSinta?.createdAt ?? null]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1) ?? null;
  const latestSource = latestAt
    ? latestAt === latestSinta?.createdAt
      ? "sinta"
      : ingestion?.provider ?? null
    : mode === "real-snapshot"
      ? "real-snapshot"
      : null;
  const latestStatus = latestAt
    ? latestAt === latestSinta?.createdAt
      ? latestSinta?.status ?? "unknown"
      : ingestion?.status ?? "unknown"
    : mode === "real-snapshot"
      ? "snapshot"
      : "no_sync_recorded";
  const lastSync: AdminStatus["lastSync"] = {
    at: latestAt ?? (mode === "real-snapshot" ? catalogMetadata.worksFetchedAt ?? null : null),
    source: latestSource,
    status: latestStatus,
    note:
      mode === "real-snapshot" && !latestAt
        ? "Belum ada catatan sinkronisasi database. Waktu di atas adalah tanggal snapshot read-only."
        : latestAt
          ? "Waktu pembaruan terakhir dari catatan impor yang tersimpan."
          : "Belum ada catatan sinkronisasi.",
    ingestion,
    sinta: latestSinta,
  };

  return {
    ok: true,
    generatedAt,
    database: {
      configured: Boolean(db),
      connected,
      latencyMs,
      serverTime,
      error: dbError,
      schema,
    },
    catalog: {
      mode,
      referenceWindow: window,
      totals,
      lastUpdatedAt,
    },
    lastSync,
    sources,
    warnings,
    provenance: {
      recentSintaRuns: sintaRuns,
      recentAudit,
    },
    caveats,
  };
}

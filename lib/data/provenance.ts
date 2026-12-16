import type { Provenance } from "@/lib/types";

export const DEMO_IMPORT_DATE = "2026-11-30";

export function demoProvenance(id: string, provider = "edulib-sample"): Provenance {
  return {
    provider,
    sourceRecordId: `sample:${id}`,
    importedAt: DEMO_IMPORT_DATE,
    isDemo: true,
  };
}

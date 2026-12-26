import * as XLSX from "xlsx";
import type { MemberListRow } from "@/lib/db/members-admin";

export const MEMBER_EXPORT_FORMATS = ["xlsx", "xml"] as const;
export type MemberExportFormat = (typeof MEMBER_EXPORT_FORMATS)[number];

export interface MemberExportMeta {
  exportedAt: string;
  filters: { q: string; status: string; period: string };
}

function textValue(value: string | null | undefined): string {
  return value ?? "";
}

/** Excel treats these leading characters as formula starts. Keep exported values as text. */
function spreadsheetSafe(value: string | null | undefined): string {
  const text = textValue(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

export function escapeXml(value: string | null | undefined): string {
  return textValue(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildMembersXlsx(rows: MemberListRow[]): Buffer {
  const header = [
    "Email",
    "Nama",
    "Afiliasi",
    "Jabatan/Status",
    "Kota",
    "Provinsi",
    "Status",
    "ORCID",
    "Profil Publik",
    "Terdaftar (UTC)",
    "Diperbarui (UTC)",
    "Ditangguhkan (UTC)",
    "Alasan Penangguhan",
    "ID",
  ];
  const data = rows.map((row) => [
    spreadsheetSafe(row.email),
    spreadsheetSafe(row.name),
    spreadsheetSafe(row.affiliation),
    spreadsheetSafe(row.position),
    spreadsheetSafe(row.city),
    spreadsheetSafe(row.province),
    row.status,
    spreadsheetSafe(row.orcid),
    row.publicProfile ? "Ya" : "Tidak",
    row.createdAt,
    row.updatedAt,
    row.suspendedAt ?? "",
    spreadsheetSafe(row.suspendedReason),
    row.id,
  ]);
  const sheet = XLSX.utils.aoa_to_sheet([header, ...data]);
  sheet["!cols"] = [
    { wch: 32 },
    { wch: 28 },
    { wch: 32 },
    { wch: 22 },
    { wch: 20 },
    { wch: 22 },
    { wch: 12 },
    { wch: 22 },
    { wch: 12 },
    { wch: 21 },
    { wch: 21 },
    { wch: 21 },
    { wch: 36 },
    { wch: 38 },
  ];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Anggota");
  const output = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer | ArrayBuffer;
  return Buffer.isBuffer(output) ? output : Buffer.from(output);
}

export function buildMembersXml(rows: MemberListRow[], meta: MemberExportMeta): string {
  const rootAttrs = [
    `exportedAt="${escapeXml(meta.exportedAt)}"`,
    `total="${rows.length}"`,
    `query="${escapeXml(meta.filters.q)}"`,
    `status="${escapeXml(meta.filters.status)}"`,
    `period="${escapeXml(meta.filters.period)}"`,
  ].join(" ");
  const members = rows
    .map(
      (row) => `  <member>
    <email>${escapeXml(row.email)}</email>
    <name>${escapeXml(row.name)}</name>
    <affiliation>${escapeXml(row.affiliation)}</affiliation>
    <position>${escapeXml(row.position)}</position>
    <city>${escapeXml(row.city)}</city>
    <province>${escapeXml(row.province)}</province>
    <status>${escapeXml(row.status)}</status>
    <orcid>${escapeXml(row.orcid)}</orcid>
    <publicProfile>${row.publicProfile ? "true" : "false"}</publicProfile>
    <createdAt>${escapeXml(row.createdAt)}</createdAt>
    <updatedAt>${escapeXml(row.updatedAt)}</updatedAt>
    <suspendedAt>${escapeXml(row.suspendedAt)}</suspendedAt>
    <suspendedReason>${escapeXml(row.suspendedReason)}</suspendedReason>
    <id>${escapeXml(row.id)}</id>
  </member>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<members ${rootAttrs}>
${members}${members ? "\n" : ""}</members>
`;
}

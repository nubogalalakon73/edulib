import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { biodataComplete, completeBiodataPath, dashboardDownloadPath, getMemberDownload, privateFilesDir } from "@/lib/downloads";
import { getMemberFromRequest } from "@/lib/member-auth";
import { getDb } from "@/lib/db";
import { recordMemberDownload } from "@/lib/db/downloads";

export const dynamic = "force-dynamic";

/**
 * Member-only file download. Visitors who are not signed in go to sign-up
 * first, members without biodata fill it in first; both then land on the
 * member dashboard, where the download button is.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const item = getMemberDownload(slug);
  if (!item) return new NextResponse("Unduhan tidak ditemukan.", { status: 404, headers: { "X-Robots-Tag": "noindex" } });

  const member = await getMemberFromRequest(request).catch(() => null);
  if (!member) {
    // A relative Location: behind the host's proxy request.url can carry an internal host.
    const query = new URLSearchParams({ next: dashboardDownloadPath(item.slug), unduh: item.slug });
    return redirectTo(`/member/signup?${query}`);
  }
  if (!biodataComplete(member)) return redirectTo(completeBiodataPath(dashboardDownloadPath(item.slug)));

  const path = join(privateFilesDir(), basename(item.storedName));
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) {
    return new NextResponse("File belum tersedia. Coba lagi nanti.", { status: 503, headers: { "X-Robots-Tag": "noindex" } });
  }

  // Counted for the admin dashboard; a failed record never blocks the download.
  const db = await getDb().catch(() => null);
  if (db) {
    await recordMemberDownload(db, member.id, item.slug).catch((error: unknown) => {
      console.error("EDULIB download record failed", error instanceof Error ? error.name : "unknown");
    });
  }

  const body = Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      "Content-Type": item.contentType,
      "Content-Length": String(info.size),
      "Content-Disposition": `attachment; filename="${item.downloadName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

function redirectTo(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

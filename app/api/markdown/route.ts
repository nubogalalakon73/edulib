import type { NextRequest } from "next/server";
import { markdownForPath } from "@/lib/agent-markdown";

export const dynamic = "force-dynamic";

/** Markdown version of a page, reached through the proxy when an agent sends Accept: text/markdown. */
export function GET(request: NextRequest): Response {
  // Set by proxy.ts for Accept: text/markdown requests; a direct call may pass ?path=.
  const path = request.headers.get("x-edulib-markdown-path") ?? request.nextUrl.searchParams.get("path") ?? "/";
  const markdown = path.startsWith("/") ? markdownForPath(path) : null;
  if (!markdown) {
    return new Response("Not available as Markdown.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
    });
  }
  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=600",
      Vary: "Accept",
      "X-Robots-Tag": "noindex",
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";

const LOCALE_COOKIE = "edulib_lang";
const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;
const MARKDOWN_PATH_HEADER = "x-edulib-markdown-path";

/**
 * Hreflang targets use ?lang=id or ?lang=en. This proxy stores the
 * requested language in a cookie and redirects to the clean URL, so both
 * languages share one database and one set of routes.
 */
export function proxy(request: NextRequest) {
  const { nextUrl } = request;

  // www.edulib.cc shares the certificate but not the address: send it to the bare domain.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  if (host.startsWith("www.")) {
    const target = new URL(`${nextUrl.pathname}${nextUrl.search}`, `https://${host.slice(4)}`);
    return NextResponse.redirect(target, 301);
  }
  const requested = nextUrl.searchParams.get("lang");

  if (requested === "id" || requested === "en") {
    const cleanUrl = nextUrl.clone();
    cleanUrl.searchParams.delete("lang");
    const response = NextResponse.redirect(cleanUrl);
    response.cookies.set(LOCALE_COOKIE, requested, {
      path: "/",
      maxAge: LOCALE_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
    });
    return response;
  }

  // Agents that ask for Markdown get the Markdown version of the homepage and blog.
  if (wantsMarkdown(request.headers.get("accept")) && hasMarkdownVersion(nextUrl.pathname)) {
    // The page path travels in a request header: a rewrite keeps the original query string.
    const headers = new Headers(request.headers);
    headers.set(MARKDOWN_PATH_HEADER, nextUrl.pathname);
    return NextResponse.rewrite(new URL("/api/markdown", request.url), { request: { headers } });
  }

  const response = NextResponse.next();
  if (hasMarkdownVersion(nextUrl.pathname)) response.headers.set("Vary", "Accept");
  return response;
}

function wantsMarkdown(accept: string | null): boolean {
  return Boolean(accept && /(^|,)\s*text\/markdown/i.test(accept));
}

function hasMarkdownVersion(pathname: string): boolean {
  return pathname === "/" || pathname === "/blog" || /^\/blog\/[a-z0-9-]+\/?$/.test(pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|api/).*)"],
};

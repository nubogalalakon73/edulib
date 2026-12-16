import { NextResponse, type NextRequest } from "next/server";

const LOCALE_COOKIE = "edulib_lang";
const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Hreflang targets use ?lang=id or ?lang=en. This proxy stores the
 * requested language in a cookie and redirects to the clean URL, so both
 * languages share one database and one set of routes.
 */
export function proxy(request: NextRequest) {
  const { nextUrl } = request;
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|api/).*)"],
};

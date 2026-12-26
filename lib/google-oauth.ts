import { SITE_URL } from "@/lib/seo";

/**
 * Google sign-in (OAuth 2.0 authorization code flow, no extra packages).
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the server environment;
 * never commit them. The redirect URI must match the one registered in
 * Google Cloud Console exactly.
 */
export const GOOGLE_STATE_COOKIE = "edulib_google_state";
export const GOOGLE_STATE_MAX_AGE_SECONDS = 10 * 60;

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function googleRedirectUri(): string {
  return process.env.GOOGLE_REDIRECT_URI?.trim() || `${SITE_URL}/api/member/google/callback`;
}

export function googleAuthUrl(state: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID?.trim() ?? "");
  url.searchParams.set("redirect_uri", googleRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export interface GoogleProfile {
  email: string;
  name: string;
}

type Fetcher = typeof fetch;

/** Exchanges the code and reads the profile; returns null unless the email is verified. */
export async function fetchGoogleProfile(code: string, fetcher: Fetcher = fetch): Promise<GoogleProfile | null> {
  const tokenResponse = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return null;
  const token = (await tokenResponse.json().catch(() => null)) as { access_token?: unknown } | null;
  if (!token || typeof token.access_token !== "string") return null;
  const userResponse = await fetcher("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!userResponse.ok) return null;
  const user = (await userResponse.json().catch(() => null)) as { email?: unknown; email_verified?: unknown; name?: unknown } | null;
  if (!user || typeof user.email !== "string" || user.email_verified !== true) return null;
  return { email: user.email, name: typeof user.name === "string" ? user.name : "" };
}

/** State cookie value: random state plus the same-site path to return to. */
export function encodeGoogleState(state: string, next: string): string {
  return `${state}.${Buffer.from(next, "utf8").toString("base64url")}`;
}

export function decodeGoogleState(value: string | undefined): { state: string; next: string } | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  try {
    return { state: value.slice(0, dot), next: Buffer.from(value.slice(dot + 1), "base64url").toString("utf8") };
  } catch {
    return null;
  }
}

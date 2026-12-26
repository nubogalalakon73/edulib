/** Shared by the cookie banner and the corner promotion, so the two never stack. */
export const CONSENT_COOKIE = "edulib_cookie_consent";
export const CONSENT_EVENT = "edulib:cookie-consent";

export function readConsent(): string | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

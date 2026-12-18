/**
 * Public contact address for EDULIB. Shown on /contact, /about, legal pages and
 * used as Reply-To on transactional mail. Override with NEXT_PUBLIC_CONTACT_EMAIL.
 * The mailbox only receives mail once the domain's inbound (MX) records exist.
 */
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "hello@edulib.cc";

/** Default sender for transactional mail (password reset and similar). */
export const DEFAULT_EMAIL_FROM = "EDULIB <noreply@edulib.cc>";

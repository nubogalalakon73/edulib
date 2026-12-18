import { CONTACT_EMAIL, DEFAULT_EMAIL_FROM } from "@/lib/site-contact";

/**
 * Transactional email through the Resend HTTP API (no SDK dependency).
 * Server-only. Needs RESEND_API_KEY; EMAIL_FROM must use a domain verified in
 * Resend (default noreply@edulib.cc). Without a key nothing is sent and the
 * caller gets `email_not_configured`.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Optional idempotency key so a retried request does not send twice. */
  idempotencyKey?: string;
}

export type SendEmailResult =
  | { ok: true; id: string | null }
  | { ok: false; error: "email_not_configured" | "email_send_failed" };

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export function isEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim());
}

export function emailSender(env: NodeJS.ProcessEnv = process.env): string {
  return env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
}

export async function sendEmail(
  message: EmailMessage,
  options: { env?: NodeJS.ProcessEnv; fetchImpl?: FetchLike } = {},
): Promise<SendEmailResult> {
  const env = options.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: "email_not_configured" };
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (message.idempotencyKey) headers["Idempotency-Key"] = message.idempotencyKey;

  try {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: emailSender(env),
        to: [message.to],
        reply_to: CONTACT_EMAIL,
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // Log status only: never the API key or the recipient.
      console.error("EDULIB email send failed", response.status);
      return { ok: false, error: "email_send_failed" };
    }
    const data = (await response.json().catch(() => ({}))) as { id?: unknown };
    return { ok: true, id: typeof data.id === "string" ? data.id : null };
  } catch (error) {
    console.error("EDULIB email send error", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: "email_send_failed" };
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

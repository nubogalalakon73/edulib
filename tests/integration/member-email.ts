import assert from "node:assert/strict";
import type { DbClient } from "@/lib/db";
import { sendEmail, escapeHtml, isEmailConfigured, emailSender } from "@/lib/email";
import {
  buildResetEmail, createResetToken, fromDbTimestamp, hashResetToken, isPlausibleToken,
  requestPasswordReset, resetPassword, resetUrl, toDbTimestamp, RESET_TOKEN_TTL_MINUTES,
} from "@/lib/password-reset";
import { hashPassword, verifyPassword } from "@/lib/member-auth";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import { getDictionary } from "@/lib/dictionaries";
import { cumlaudeInfoUrl } from "@/lib/marketing";
import { footerLinkGroups } from "@/components/site-footer";
import { staticSitemapEntries } from "@/lib/sitemap";

/** In-memory stand-in for the exact SQL statements lib/password-reset.ts issues. */
function fakeDb() {
  const state = {
    members: [{ id: "m1", email: "ani@example.com", name: "Ani <b>", password_hash: hashPassword("lama-sekali") }],
    resets: [] as { token_hash: string; member_id: string; expires_at: string; used_at: string | null; created_at: string }[],
    sessions: [{ token: "s1", member_id: "m1" }, { token: "s2", member_id: "m1" }],
    execs: 0,
  };
  function run(raw: string, v: unknown[]): unknown {
    const q = raw.replace(/\s+/g, " ").trim();
    if (q === "SELECT id, name FROM members WHERE email = ?") return state.members.find(m => m.email === v[0]) ?? null;
    if (q.startsWith("SELECT created_at FROM member_password_resets WHERE member_id = ? AND used_at IS NULL")) {
      const rows = state.resets.filter(r => r.member_id === v[0] && r.used_at === null).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return rows[0] ?? null;
    }
    if (q === "DELETE FROM member_password_resets WHERE member_id = ? AND used_at IS NULL") {
      state.resets = state.resets.filter(r => !(r.member_id === v[0] && r.used_at === null)); return null;
    }
    if (q.startsWith("INSERT INTO member_password_resets")) {
      state.resets.push({ token_hash: String(v[0]), member_id: String(v[1]), expires_at: String(v[2]), used_at: null, created_at: String(v[3]) }); return null;
    }
    if (q === "DELETE FROM member_password_resets WHERE token_hash = ?") { state.resets = state.resets.filter(r => r.token_hash !== v[0]); return null; }
    if (q.startsWith("UPDATE member_password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL")) {
      const row = state.resets.find(r => r.token_hash === v[1] && r.used_at === null);
      if (!row) return null;
      row.used_at = String(v[0]);
      return { member_id: row.member_id, expires_at: row.expires_at };
    }
    if (q === "UPDATE members SET password_hash = ?, updated_at = ? WHERE id = ?") {
      const m = state.members.find(x => x.id === v[2]); if (m) m.password_hash = String(v[0]); return null;
    }
    if (q === "DELETE FROM member_sessions WHERE member_id = ?") { state.sessions = state.sessions.filter(s => s.member_id !== v[0]); return null; }
    if (q === "DELETE FROM member_password_resets WHERE member_id = ? AND token_hash <> ?") {
      state.resets = state.resets.filter(r => !(r.member_id === v[0] && r.token_hash !== v[1])); return null;
    }
    throw new Error(`Unexpected SQL in fake: ${q}`);
  }
  const db: DbClient = {
    prepare(raw: string) {
      const bind = (...values: unknown[]) => ({
        run: async () => run(raw, values),
        first: async () => run(raw, values),
        all: async () => ({ results: [run(raw, values)].filter(Boolean) }),
      });
      return { bind, ...bind() };
    },
    exec: async (query: string) => { assert.match(query, /create table if not exists member_password_resets/); state.execs++; return null; },
    batch: async (statements: unknown[]) => Promise.all((statements as { run: () => Promise<unknown> }[]).map(s => s.run())),
  };
  return { db, state };
}

async function main() {
  // --- Email sender ---
  assert.equal(isEmailConfigured({} as NodeJS.ProcessEnv), false);
  assert.deepEqual(await sendEmail({ to: "a@b.co", subject: "s", text: "t", html: "h" }, { env: {} as NodeJS.ProcessEnv }), { ok: false, error: "email_not_configured" });
  assert.equal(emailSender({} as NodeJS.ProcessEnv), "EDULIB <noreply@edulib.cc>");
  let captured: { url: string; init: RequestInit } | null = null;
  const okFetch = async (url: string, init: RequestInit) => { captured = { url, init }; return new Response(JSON.stringify({ id: "em_1" }), { status: 200 }); };
  const env = { RESEND_API_KEY: "re_test_key", EMAIL_FROM: "EDULIB <noreply@edulib.cc>" } as unknown as NodeJS.ProcessEnv;
  const sent = await sendEmail({ to: "ani@example.com", subject: "Halo", text: "t", html: "<p>h</p>", idempotencyKey: "k1" }, { env, fetchImpl: okFetch });
  assert.deepEqual(sent, { ok: true, id: "em_1" });
  const req = captured as unknown as { url: string; init: RequestInit };
  assert.equal(req.url, "https://api.resend.com/emails");
  const headers = req.init.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer re_test_key");
  assert.equal(headers["Idempotency-Key"], "k1");
  const body = JSON.parse(String(req.init.body));
  assert.deepEqual(body.to, ["ani@example.com"]);
  assert.equal(body.reply_to, CONTACT_EMAIL);
  const failed = await sendEmail({ to: "a@b.co", subject: "s", text: "t", html: "h" }, { env, fetchImpl: async () => new Response("no", { status: 422 }) });
  assert.deepEqual(failed, { ok: false, error: "email_send_failed" });
  const thrown = await sendEmail({ to: "a@b.co", subject: "s", text: "t", html: "h" }, { env, fetchImpl: async () => { throw new Error("offline"); } });
  assert.deepEqual(thrown, { ok: false, error: "email_send_failed" });
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  console.log("Email: Resend request shape, missing key, failure and escaping");

  // --- Token helpers ---
  const { token, tokenHash } = createResetToken();
  assert.ok(isPlausibleToken(token));
  assert.equal(hashResetToken(token), tokenHash);
  assert.notEqual(token, tokenHash);
  assert.equal(isPlausibleToken("abc"), false);
  assert.equal(resetUrl(token, "https://edulib.cc/"), `https://edulib.cc/member/reset-password?token=${token}`);
  const stamp = toDbTimestamp(new Date("2026-12-18T15:00:00Z"));
  assert.equal(stamp, "2026-12-18 15:00:00");
  assert.equal(fromDbTimestamp(stamp), Date.parse("2026-12-18T15:00:00Z"));
  const mail = buildResetEmail("Ani <b>", "https://edulib.cc/member/reset-password?token=x&y=1");
  assert.ok(mail.html.includes("Ani &lt;b&gt;") && !mail.html.includes("Ani <b>"));
  assert.ok(mail.html.includes("token=x&amp;y=1"));
  assert.ok(mail.text.includes(`${RESET_TOKEN_TTL_MINUTES} menit`));

  // --- Request flow ---
  const { db, state } = fakeDb();
  const outbox: { to: string; text: string }[] = [];
  const send = async (m: { to: string; text: string }) => { outbox.push(m); return { ok: true as const, id: "x" }; };
  const t0 = new Date("2026-12-18T15:00:00Z");
  assert.deepEqual(await requestPasswordReset("bukan-email", { db, send, now: () => t0 }), { ok: false, error: "invalid_email" });
  assert.deepEqual(await requestPasswordReset("tidak-ada@example.com", { db, send, now: () => t0 }), { ok: true });
  assert.equal(outbox.length, 0, "unknown address gets the same answer and no email");
  assert.deepEqual(await requestPasswordReset("  ANI@example.com ", { db, send, now: () => t0 }), { ok: true });
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].to, "ani@example.com");
  assert.equal(state.resets.length, 1);
  const link = outbox[0].text.match(/token=([a-f0-9]{64})/);
  assert.ok(link, "email carries the one-time link");
  const firstToken = link![1];
  assert.equal(state.resets[0].token_hash, hashResetToken(firstToken), "only the hash is stored");
  assert.ok(!JSON.stringify(state.resets).includes(firstToken));

  await requestPasswordReset("ani@example.com", { db, send, now: () => new Date(t0.getTime() + 30_000) });
  assert.equal(outbox.length, 1, "cooldown blocks a second email within 2 minutes");
  await requestPasswordReset("ani@example.com", { db, send, now: () => new Date(t0.getTime() + 3 * 60_000) });
  assert.equal(outbox.length, 2, "a new email after the cooldown");
  assert.equal(state.resets.length, 1, "the older unused link is replaced");
  const secondToken = outbox[1].text.match(/token=([a-f0-9]{64})/)![1];

  const notConfigured = await requestPasswordReset("ani@example.com", {
    db, now: () => new Date(t0.getTime() + 10 * 60_000), send: async () => ({ ok: false, error: "email_not_configured" }),
  });
  assert.deepEqual(notConfigured, { ok: false, error: "email_not_configured" });
  assert.equal(state.resets.length, 0, "a token whose email failed is removed");
  console.log("Reset request: no account enumeration, hashed token, cooldown, replaced links, unsent tokens removed");

  // --- Reset flow ---
  await requestPasswordReset("ani@example.com", { db, send, now: () => new Date(t0.getTime() + 20 * 60_000) });
  const live = outbox[outbox.length - 1].text.match(/token=([a-f0-9]{64})/)![1];
  const at = new Date(t0.getTime() + 25 * 60_000);
  assert.deepEqual(await resetPassword(firstToken, "password-baru-1", { db, now: at }), { ok: false, error: "invalid_token" });
  assert.deepEqual(await resetPassword(secondToken, "password-baru-1", { db, now: at }), { ok: false, error: "invalid_token" });
  assert.deepEqual(await resetPassword(live, "pendek", { db, now: at }), { ok: false, error: "weak_password" });
  assert.deepEqual(await resetPassword(live, "password-baru-1", { db, now: at }), { ok: true });
  assert.ok(verifyPassword("password-baru-1", state.members[0].password_hash));
  assert.equal(verifyPassword("lama-sekali", state.members[0].password_hash), false);
  assert.equal(state.sessions.length, 0, "every session is signed out");
  assert.deepEqual(await resetPassword(live, "password-baru-2", { db, now: at }), { ok: false, error: "invalid_token" }, "single use");

  await requestPasswordReset("ani@example.com", { db, send, now: () => new Date(t0.getTime() + 30 * 60_000) });
  const late = outbox[outbox.length - 1].text.match(/token=([a-f0-9]{64})/)![1];
  assert.deepEqual(
    await resetPassword(late, "password-baru-3", { db, now: new Date(t0.getTime() + (30 + RESET_TOKEN_TTL_MINUTES + 1) * 60_000) }),
    { ok: false, error: "invalid_token" },
    "expired after 60 minutes",
  );
  assert.ok(state.execs >= 1);
  console.log("Reset: wrong/old/expired tokens refused, weak password refused, single use, sessions cleared");

  // --- Information pages and footer ---
  for (const locale of ["id", "en"] as const) {
    const t = getDictionary(locale);
    const groups = footerLinkGroups(t);
    assert.deepEqual(groups.map(g => g.title), [t.footer.aboutGroup, t.footer.legal, t.footer.help]);
    const hrefs = groups.flatMap(g => g.links.map(l => l.href));
    for (const href of ["/about", "/contact", "/privacy", "/terms", "/legal", "/help", "/faq"]) {
      assert.ok(hrefs.includes(href), `${locale} footer links ${href}`);
    }
    const external = groups.flatMap(g => g.links).filter(l => l.external);
    assert.deepEqual(external.map(l => l.href), [cumlaudeInfoUrl("home", "site-footer-about")]);
    assert.ok(groups.every(g => g.links.every(l => l.label.trim().length > 0)), `${locale} footer labels present`);
    assert.ok(JSON.stringify(t).includes(CONTACT_EMAIL));
    assert.ok(!JSON.stringify(t).includes("edulib.id"), "no address on a domain EDULIB does not use");
    assert.ok(t.faq.items.length >= 8 && t.help.topics.length >= 4);
  }
  assert.equal(getDictionary("id").terms.title, "Syarat dan Ketentuan");
  assert.equal(new URL(cumlaudeInfoUrl("home", "site-footer-about")).pathname, "/");
  assert.equal(new URL(cumlaudeInfoUrl("about", "site-footer-about")).pathname, "/tentang");
  const urls = staticSitemapEntries().map(entry => new URL(entry.loc).pathname);
  for (const path of ["/contact", "/legal", "/help", "/faq"]) assert.ok(urls.includes(path), `sitemap has ${path}`);
  console.log("Pages: footer groups, contact address, Cumlaude about link and sitemap entries in both languages");
}
main().catch(error => { console.error(error); process.exit(1); });

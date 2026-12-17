import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const ACCESS_COOKIE = "edulib_access";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured.");
  return { url, key };
}

async function requestSupabase(path: string, token: string, method = "GET", body?: unknown) {
  const { url, key } = config();
  return fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });
  const workId = request.nextUrl.searchParams.get("workId");
  const path = workId
    ? `saved_works?select=work_id&work_id=eq.${encodeURIComponent(workId)}&limit=1`
    : "saved_works?select=work_id,created_at,works(id,title,year,original_url,doi)&order=created_at.desc";
  const upstream = await requestSupabase(path, token);
  const data = await upstream.json().catch(() => []);
  if (!upstream.ok) return NextResponse.json({ ok: false, error: "library_read_failed" }, { status: upstream.status });
  return NextResponse.json({ ok: true, items: data });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { workId?: string };
  if (!body.workId) return NextResponse.json({ ok: false, error: "work_id_required" }, { status: 400 });
  const upstream = await requestSupabase("saved_works", token, "POST", { work_id: body.workId });
  if (!upstream.ok && upstream.status !== 409) return NextResponse.json({ ok: false, error: "library_save_failed" }, { status: upstream.status });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });
  const workId = request.nextUrl.searchParams.get("workId");
  if (!workId) return NextResponse.json({ ok: false, error: "work_id_required" }, { status: 400 });
  const upstream = await requestSupabase(`saved_works?work_id=eq.${encodeURIComponent(workId)}`, token, "DELETE");
  if (!upstream.ok) return NextResponse.json({ ok: false, error: "library_remove_failed" }, { status: upstream.status });
  return NextResponse.json({ ok: true });
}

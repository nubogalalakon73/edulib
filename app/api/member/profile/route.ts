import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";
import { PROFILE_LIMITS, PROVINCES, cleanSocialLinks } from "@/lib/member-profile";

export const dynamic = "force-dynamic";

const MAX_NAME = 100;
const MAX_AFFILIATION = 200;
const MAX_BIO = 1000;
const MAX_INTERESTS = 20;
const MAX_INTEREST_LENGTH = 60;

export async function PUT(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: {
    name?: unknown;
    affiliation?: unknown;
    interests?: unknown;
    bio?: unknown;
    city?: unknown;
    province?: unknown;
    position?: unknown;
    socialLinks?: unknown;
    publicProfile?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const name = body.name === undefined ? member.name : typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
  if (name.length > MAX_NAME) {
    return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
  }

  let affiliation: string | null;
  if (body.affiliation === undefined) {
    affiliation = member.affiliation;
  } else if (body.affiliation === null || body.affiliation === "") {
    affiliation = null;
  } else if (typeof body.affiliation === "string") {
    affiliation = body.affiliation.trim() || null;
  } else {
    return NextResponse.json({ ok: false, error: "invalid_affiliation" }, { status: 400 });
  }
  if (affiliation && affiliation.length > MAX_AFFILIATION) {
    return NextResponse.json({ ok: false, error: "invalid_affiliation" }, { status: 400 });
  }

  let interests: string[];
  if (body.interests === undefined) {
    interests = member.interests;
  } else if (Array.isArray(body.interests)) {
    interests = body.interests
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  } else {
    return NextResponse.json({ ok: false, error: "invalid_interests" }, { status: 400 });
  }
  if (interests.length > MAX_INTERESTS || interests.some((item) => item.length > MAX_INTEREST_LENGTH)) {
    return NextResponse.json({ ok: false, error: "invalid_interests" }, { status: 400 });
  }

  let bio: string | null;
  if (body.bio === undefined) {
    bio = member.bio;
  } else if (body.bio === null || body.bio === "") {
    bio = null;
  } else if (typeof body.bio === "string") {
    bio = body.bio.trim() || null;
  } else {
    return NextResponse.json({ ok: false, error: "invalid_bio" }, { status: 400 });
  }
  if (bio && bio.length > MAX_BIO) {
    return NextResponse.json({ ok: false, error: "invalid_bio" }, { status: 400 });
  }

  const city = optionalText(body.city, member.city, PROFILE_LIMITS.city);
  if (city === false) return NextResponse.json({ ok: false, error: "invalid_city" }, { status: 400 });
  const position = optionalText(body.position, member.position, PROFILE_LIMITS.position);
  if (position === false) return NextResponse.json({ ok: false, error: "invalid_position" }, { status: 400 });
  const province = optionalText(body.province, member.province, 60);
  if (province === false || (province && !(PROVINCES as readonly string[]).includes(province))) {
    return NextResponse.json({ ok: false, error: "invalid_province" }, { status: 400 });
  }

  let socialLinks: string[];
  if (body.socialLinks === undefined) {
    socialLinks = member.socialLinks;
  } else if (Array.isArray(body.socialLinks)) {
    const cleaned = cleanSocialLinks(body.socialLinks);
    if (!cleaned) return NextResponse.json({ ok: false, error: "invalid_social_links" }, { status: 400 });
    socialLinks = cleaned;
  } else {
    return NextResponse.json({ ok: false, error: "invalid_social_links" }, { status: 400 });
  }

  let publicProfile: boolean;
  if (body.publicProfile === undefined) {
    publicProfile = member.publicProfile;
  } else if (typeof body.publicProfile === "boolean") {
    publicProfile = body.publicProfile;
  } else {
    return NextResponse.json({ ok: false, error: "invalid_fields" }, { status: 400 });
  }

  try {
    // Email and ORCID are not editable from this form. Email stays private to the account.
    await db
      .prepare(
        "UPDATE members SET name = ?, affiliation = ?, interests = ?, bio = ?, city = ?, province = ?, occupation = ?, social_links = ?, public_profile = ?, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?",
      )
      .bind(name, affiliation, JSON.stringify(interests), bio, city, province, position, JSON.stringify(socialLinks), publicProfile ? 1 : 0, member.id)
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member profile update failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "update_failed" }, { status: 500 });
  }
}

/** A trimmed optional text field: the current value when absent, null when empty, false when invalid. */
function optionalText(value: unknown, current: string | null, max: number): string | null | false {
  if (value === undefined) return current;
  if (value === null) return null;
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (text.length > max) return false;
  return text || null;
}

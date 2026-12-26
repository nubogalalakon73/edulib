import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";

/**
 * Member avatars live on the server, outside the repository (it is public)
 * and outside public_html, so they survive redeploys and are served only
 * through /api/member/avatar.
 */
export const AVATAR_MAX_BYTES = 1024 * 1024;

const TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
} as const;

export type AvatarExt = keyof typeof TYPES;

const FILE_PATTERN = /^[0-9a-f-]{8,64}-\d{10,16}\.(png|jpg|webp)$/;

export function avatarsDir(): string {
  return process.env.EDULIB_UPLOADS_DIR?.trim()
    ? join(process.env.EDULIB_UPLOADS_DIR.trim(), "avatars")
    : join(homedir(), "edulib-uploads", "avatars");
}

/** The image type from the file's own first bytes, never from its name or the browser's claim. */
export function detectAvatarType(bytes: Uint8Array): AvatarExt | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

export function avatarContentType(file: string): string | null {
  const ext = file.split(".").pop() as AvatarExt | undefined;
  return ext && ext in TYPES ? TYPES[ext] : null;
}

/** A stored avatar name, checked so it can never point outside the avatars folder. */
export function avatarPath(file: string | null): string | null {
  if (!file || !FILE_PATTERN.test(file) || basename(file) !== file) return null;
  return join(avatarsDir(), file);
}

export async function saveAvatar(memberId: string, bytes: Uint8Array, ext: AvatarExt): Promise<string> {
  const safeId = memberId.toLowerCase().replace(/[^0-9a-f-]/g, "").slice(0, 64);
  const file = `${safeId}-${Date.now()}.${ext}`;
  if (!FILE_PATTERN.test(file)) throw new Error("invalid avatar name");
  await mkdir(avatarsDir(), { recursive: true, mode: 0o700 });
  await writeFile(join(avatarsDir(), file), bytes, { mode: 0o600 });
  return file;
}

/** Removes a member's avatar files except `keep`. Best effort: a missing folder is fine. */
export async function removeAvatars(memberId: string, keep?: string): Promise<void> {
  const safeId = memberId.toLowerCase().replace(/[^0-9a-f-]/g, "").slice(0, 64);
  const names = await readdir(avatarsDir()).catch(() => [] as string[]);
  await Promise.all(
    names
      .filter(name => name !== keep && FILE_PATTERN.test(name) && name.startsWith(`${safeId}-`))
      .map(name => unlink(join(avatarsDir(), name)).catch(() => undefined)),
  );
}

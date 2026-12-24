import "server-only";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SAFE_MEDIA_FILE = /^[a-f0-9]{16,64}\.(jpg|jpeg|png|webp|gif)$/i;
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\r\n]+)$/i;

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

/** Persistent upload directory shared between the dashboard and storefront processes so deploys
 * to `.next/standalone` never wipe uploaded images and both domains serve `/api/media/<file>`. */
export function getUploadDir(): string {
  if (process.env.UPLOAD_DIR) return process.env.UPLOAD_DIR;
  if (existsSync(/*turbopackIgnore: true*/ "/home/seliteli")) return "/home/seliteli/selite-uploads";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), "..", ".selite-uploads");
}

export function isValidMediaFilename(file: string): boolean {
  return SAFE_MEDIA_FILE.test(file);
}

export function mediaMimeType(file: string): string {
  const ext = path.extname(file).slice(1).toLowerCase();
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export async function readMediaFile(file: string): Promise<Buffer | null> {
  if (!isValidMediaFilename(file)) return null;
  const fullPath = path.join(/*turbopackIgnore: true*/ getUploadDir(), file);
  try {
    return await readFile(/*turbopackIgnore: true*/ fullPath);
  } catch {
    return null;
  }
}

/** Converts an inline `data:image/...;base64,...` string into a deduplicated file inside
 * `getUploadDir()` and returns `/api/media/<sha256>.<ext>`. Non-data URLs pass through unchanged. */
export async function persistDataUrlImage(src: string): Promise<string> {
  if (!src.startsWith("data:image/")) return src;
  const match = src.match(DATA_URL_RE);
  if (!match) return src;

  const rawSubtype = match[1]!.toLowerCase();
  const ext = rawSubtype === "jpeg" ? "jpg" : rawSubtype;
  const buffer = Buffer.from(match[2]!, "base64");
  if (buffer.length === 0) return src;

  const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 32);
  const filename = `${hash}.${ext}`;
  const dir = getUploadDir();
  const destPath = path.join(/*turbopackIgnore: true*/ dir, filename);

  if (!existsSync(/*turbopackIgnore: true*/ destPath)) {
    await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
    const tmpPath = `${destPath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(/*turbopackIgnore: true*/ tmpPath, buffer);
    await rename(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ destPath);
  }

  return `/api/media/${filename}`;
}

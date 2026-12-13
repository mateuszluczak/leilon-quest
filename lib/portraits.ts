import path from "node:path";

export const BUNDLED_PORTRAIT_DIR = path.join(process.cwd(), "public", "sprites", "npcs");

export function getRuntimePortraitDir(): string {
  if (process.env.PORTRAIT_UPLOAD_DIR) return process.env.PORTRAIT_UPLOAD_DIR;
  if (process.env.DATABASE_URL?.startsWith("/data")) return "/data/uploads/npcs";
  return BUNDLED_PORTRAIT_DIR;
}

const SAFE_NAME = /^[a-zA-Z0-9._-]+$/;

export function sanitizePortraitFilename(name: string): string | null {
  const base = path.basename(name).trim();
  if (!base || base.startsWith(".") || base.length > 120) return null;
  if (!SAFE_NAME.test(base)) return null;
  return base;
}

export const ALLOWED_PORTRAIT_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export const PORTRAIT_EXT_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export const MAX_PORTRAIT_BYTES = 4 * 1024 * 1024; // 4 MB

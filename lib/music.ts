import path from "node:path";

export const BUNDLED_MUSIC_DIR = path.join(process.cwd(), "public", "music");

export function getRuntimeMusicDir(): string {
  if (process.env.MUSIC_UPLOAD_DIR) return process.env.MUSIC_UPLOAD_DIR;
  if (process.env.DATABASE_URL?.startsWith("/data")) return "/data/uploads/music";
  return BUNDLED_MUSIC_DIR;
}

const SAFE_NAME = /^[a-zA-Z0-9._-]+$/;

export function sanitizeMusicFilename(name: string): string | null {
  const base = path.basename(name).trim();
  if (!base || base.startsWith(".") || base.length > 160) return null;
  if (!SAFE_NAME.test(base)) return null;
  return base;
}

export const ALLOWED_MUSIC_MIME = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/mp4",
  "audio/aac",
]);

export const MUSIC_MIME_BY_EXT: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
};

export const MUSIC_AUDIO_EXTS = Object.keys(MUSIC_MIME_BY_EXT);

export const MAX_MUSIC_BYTES = 25 * 1024 * 1024; // 25 MB

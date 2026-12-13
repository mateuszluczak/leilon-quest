import { NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  BUNDLED_PORTRAIT_DIR,
  getRuntimePortraitDir,
  sanitizePortraitFilename,
} from "@/lib/portraits";

export const runtime = "nodejs";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ filename: string }> },
) {
  const { filename } = await ctx.params;
  const safe = sanitizePortraitFilename(filename);
  if (!safe) return new NextResponse("Not found", { status: 404 });

  const runtimeDir = getRuntimePortraitDir();
  const candidates = runtimeDir === BUNDLED_PORTRAIT_DIR
    ? [runtimeDir]
    : [runtimeDir, BUNDLED_PORTRAIT_DIR];

  for (const dir of candidates) {
    const full = path.join(dir, safe);
    try {
      const s = await stat(full);
      if (!s.isFile()) continue;
      const buf = await readFile(full);
      const mime = MIME_BY_EXT[path.extname(safe).toLowerCase()] ?? "application/octet-stream";
      return new NextResponse(buf as unknown as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Content-Length": String(s.size),
          "Cache-Control": "public, max-age=60, must-revalidate",
        },
      });
    } catch {
      // try next candidate
    }
  }

  return new NextResponse("Not found", { status: 404 });
}

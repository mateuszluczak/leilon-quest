import { NextResponse } from "next/server";
import { open, stat } from "node:fs/promises";
import path from "node:path";
import {
  BUNDLED_MUSIC_DIR,
  MUSIC_MIME_BY_EXT,
  getRuntimeMusicDir,
  sanitizeMusicFilename,
} from "@/lib/music";

export const runtime = "nodejs";

async function resolveFile(filename: string): Promise<{ full: string; size: number } | null> {
  const runtimeDir = getRuntimeMusicDir();
  const candidates = runtimeDir === BUNDLED_MUSIC_DIR
    ? [runtimeDir]
    : [runtimeDir, BUNDLED_MUSIC_DIR];

  for (const dir of candidates) {
    const full = path.join(dir, filename);
    try {
      const s = await stat(full);
      if (s.isFile()) return { full, size: s.size };
    } catch {
      // try next
    }
  }
  return null;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ filename: string }> },
) {
  const { filename } = await ctx.params;
  const safe = sanitizeMusicFilename(filename);
  if (!safe) return new NextResponse("Not found", { status: 404 });

  const found = await resolveFile(safe);
  if (!found) return new NextResponse("Not found", { status: 404 });

  const mime = MUSIC_MIME_BY_EXT[path.extname(safe).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.get("range");

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) return new NextResponse("Invalid range", { status: 416 });
    const startStr = match[1];
    const endStr = match[2];
    const start = startStr ? parseInt(startStr, 10) : 0;
    const end = endStr ? parseInt(endStr, 10) : found.size - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= found.size) {
      return new NextResponse("Requested range not satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${found.size}` },
      });
    }
    const length = end - start + 1;
    const handle = await open(found.full, "r");
    const stream = handle.createReadStream({ start, end });
    return new NextResponse(stream as unknown as BodyInit, {
      status: 206,
      headers: {
        "Content-Type": mime,
        "Content-Length": String(length),
        "Content-Range": `bytes ${start}-${end}/${found.size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=60, must-revalidate",
      },
    });
  }

  const handle = await open(found.full, "r");
  const stream = handle.createReadStream();
  return new NextResponse(stream as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(found.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=60, must-revalidate",
    },
  });
}

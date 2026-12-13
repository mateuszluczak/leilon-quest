import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import {
  ALLOWED_MUSIC_MIME,
  BUNDLED_MUSIC_DIR,
  MAX_MUSIC_BYTES,
  MUSIC_AUDIO_EXTS,
  getRuntimeMusicDir,
  sanitizeMusicFilename,
} from "@/lib/music";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field." }, { status: 400 });
  }

  if (file.type && !ALLOWED_MUSIC_MIME.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported audio type (${file.type}). Use MP3, OGG, WAV, M4A, AAC, or WebM.` },
      { status: 400 },
    );
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "File is empty." }, { status: 400 });
  }
  if (file.size > MAX_MUSIC_BYTES) {
    return NextResponse.json(
      { error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_MUSIC_BYTES / 1024 / 1024} MB.` },
      { status: 400 },
    );
  }

  const requestedName = (form.get("filename") as string | null)?.trim() || file.name;
  const ext = path.extname(requestedName).toLowerCase();
  if (!MUSIC_AUDIO_EXTS.includes(ext)) {
    return NextResponse.json(
      { error: `Unsupported file extension. Use one of: ${MUSIC_AUDIO_EXTS.join(", ")}.` },
      { status: 400 },
    );
  }
  const safe = sanitizeMusicFilename(requestedName);
  if (!safe) {
    return NextResponse.json(
      { error: "Invalid filename. Use letters, numbers, dots, dashes, or underscores only." },
      { status: 400 },
    );
  }

  const dir = getRuntimeMusicDir();
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, safe);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(target, buf);

  return NextResponse.json({ filename: safe });
}

export async function GET() {
  const seen = new Set<string>();
  for (const dir of [getRuntimeMusicDir(), BUNDLED_MUSIC_DIR]) {
    try {
      const entries = await readdir(dir);
      for (const name of entries) {
        if (!sanitizeMusicFilename(name)) continue;
        const ext = path.extname(name).toLowerCase();
        if (MUSIC_AUDIO_EXTS.includes(ext)) seen.add(name);
      }
    } catch {
      // dir may not exist yet — skip
    }
  }
  return NextResponse.json({ tracks: Array.from(seen).sort() });
}

import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import {
  ALLOWED_PORTRAIT_MIME,
  BUNDLED_PORTRAIT_DIR,
  MAX_PORTRAIT_BYTES,
  PORTRAIT_EXT_BY_MIME,
  getRuntimePortraitDir,
  sanitizePortraitFilename,
} from "@/lib/portraits";
import { emitPortraitUpdate } from "@/lib/sse";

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

  if (!ALLOWED_PORTRAIT_MIME.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type (${file.type || "unknown"}). Use PNG, JPG, WEBP, GIF, or SVG.` },
      { status: 400 },
    );
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "File is empty." }, { status: 400 });
  }
  if (file.size > MAX_PORTRAIT_BYTES) {
    return NextResponse.json(
      { error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_PORTRAIT_BYTES / 1024 / 1024} MB.` },
      { status: 400 },
    );
  }

  const requestedName = (form.get("filename") as string | null)?.trim() || file.name;
  const ext = PORTRAIT_EXT_BY_MIME[file.type] ?? path.extname(requestedName).replace(/^\./, "").toLowerCase();
  const baseStem = path.basename(requestedName, path.extname(requestedName));
  const candidateRaw = `${baseStem}.${ext}`;
  const safe = sanitizePortraitFilename(candidateRaw);
  if (!safe) {
    return NextResponse.json(
      { error: "Invalid filename. Use letters, numbers, dots, dashes, or underscores only." },
      { status: 400 },
    );
  }

  const dir = getRuntimePortraitDir();
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, safe);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(target, buf);

  emitPortraitUpdate();
  return NextResponse.json({ filename: safe });
}

export async function GET() {
  const seen = new Set<string>();
  for (const dir of [getRuntimePortraitDir(), BUNDLED_PORTRAIT_DIR]) {
    try {
      const entries = await readdir(dir);
      for (const name of entries) {
        if (sanitizePortraitFilename(name)) seen.add(name);
      }
    } catch {
      // dir may not exist yet — skip
    }
  }
  return NextResponse.json({ portraits: Array.from(seen).sort() });
}

import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { readLocalSettings, writeLocalSettings } from '@/lib/local-settings';

export const dynamic = 'force-dynamic';

const types: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;

  const form = await req.formData();
  const file = form.get('logo');
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: 'Choose a logo image.' }, { status: 400 });
  const ext = types[file.type];
  if (!ext) return NextResponse.json({ ok: false, error: 'Use a PNG, JPG, WEBP, or GIF logo.' }, { status: 400 });
  if (file.size > 2_000_000) return NextResponse.json({ ok: false, error: 'Logo must be 2 MB or smaller.' }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  let logoUrl = '';
  try {
    const dir = path.join(process.cwd(), 'public', 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    const filename = `portal-logo${ext}`;
    fs.writeFileSync(path.join(dir, filename), bytes);
    logoUrl = `/uploads/${filename}?v=${Date.now()}`;
  } catch {
    if (bytes.length > 350000) return NextResponse.json({ ok: false, error: 'On Vercel, use a smaller logo or paste a logo URL.' }, { status: 400 });
    logoUrl = `data:${file.type};base64,${bytes.toString('base64')}`;
  }

  const current = await readLocalSettings();
  await writeLocalSettings({
    ...current,
    branding: { ...current.branding, logoUrl },
  });
  return NextResponse.json({ ok: true, data: { logoUrl } });
}

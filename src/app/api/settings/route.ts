import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { readLocalSettings, writeLocalSettings } from '@/lib/local-settings';

export const dynamic = 'force-dynamic';

const schema = z.object({
  businessName: z.string().min(1),
  wifiName: z.string().min(1),
  supportPhone: z.string().optional().default(''),
  whatsappRequestNumber: z.string().optional().default(''),
  whatsappGroupLink: z.string().optional().default(''),
  helpText: z.string().optional().default(''),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  const saved = await readLocalSettings();
  return NextResponse.json({
    ok: true,
    data: {
      businessName: saved.businessName || saved.branding?.businessName || '',
      wifiName: saved.wifiName || saved.branding?.ssid || '',
      supportPhone: saved.branding?.supportPhone || '',
      whatsappRequestNumber: saved.whatsappRequestNumber || '255614818024',
      whatsappGroupLink: saved.whatsappGroupLink || '',
      helpText: saved.branding?.helpText || '',
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Business name and Wi-Fi name are required.' }, { status: 400 });
  const current = await readLocalSettings();
  await writeLocalSettings({
    ...current,
    businessName: parsed.data.businessName,
    wifiName: parsed.data.wifiName,
    whatsappRequestNumber: parsed.data.whatsappRequestNumber,
    whatsappGroupLink: parsed.data.whatsappGroupLink,
    branding: {
      ...current.branding,
      businessName: parsed.data.businessName,
      ssid: parsed.data.wifiName,
      supportPhone: parsed.data.supportPhone,
      helpText: parsed.data.helpText,
    },
  });
  return NextResponse.json({ ok: true, message: 'Settings saved.' });
}

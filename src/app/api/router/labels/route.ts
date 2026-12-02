import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { getConnectionState, ros } from '@/lib/mikrotik/client';
import { readLocalSettings, writeLocalSettings } from '@/lib/local-settings';

export const dynamic = 'force-dynamic';

const schema = z.object({
  businessName: z.string().min(1),
  wifiName: z.string().min(1),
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
    },
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Business name and Wi-Fi name are required.' }, { status: 400 });

  const current = await readLocalSettings();
  const next = {
    ...current,
    businessName: parsed.data.businessName,
    wifiName: parsed.data.wifiName,
    branding: {
      ...current.branding,
      businessName: parsed.data.businessName,
      ssid: parsed.data.wifiName,
    },
  };
  await writeLocalSettings(next);

  let routerUpdated = false;
  let routerNote = 'Names are saved on this server. The router was not changed because it is not linked.';
  if (getConnectionState().status === 'connected') {
    try {
      await ros('/system/identity/set', { name: parsed.data.businessName });
      routerUpdated = true;
      routerNote = 'Business name was set on the linked router. Wi-Fi name is saved here and was not pushed, because the wireless interface is not guessed.';
    } catch (error: any) {
      routerNote = error?.message || 'Names are saved on this server. The router rejected the identity update.';
    }
  }

  return NextResponse.json({ ok: true, data: parsed.data, routerUpdated, message: routerNote });
}

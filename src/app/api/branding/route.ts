import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { config } from '@/lib/config';
import { brandingSchema } from '@/lib/validation/schemas';
import { readLocalSettings, writeLocalSettings } from '@/lib/local-settings';

export const dynamic = 'force-dynamic';

async function mergedBranding() {
  const saved = await readLocalSettings();
  return {
    ...config.branding,
    ...saved.branding,
    businessName: saved.businessName || saved.branding?.businessName || config.branding.businessName,
    ssid: saved.wifiName || saved.branding?.ssid || config.branding.ssid,
    look: saved.branding?.look || 'classic',
    announcement: saved.announcement?.message || '',
    announcementDays: saved.announcement?.days || 0,
  };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  return NextResponse.json({
    ok: true,
    data: {
      branding: await mergedBranding(),
      whatsapp: config.whatsapp,
      note: 'Logo, colors, and look are saved in Supabase.',
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => null);
  const parsed = brandingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input' }, { status: 400 });

  const current = await readLocalSettings();
  const keep = (value: string | undefined, fallback: string) => (value && value.trim() ? value.trim() : fallback);
  const branding = {
    ...current.branding,
    businessName: keep(parsed.data.businessName, current.branding?.businessName || current.businessName || ''),
    portalHeading: keep(parsed.data.portalHeading, current.branding?.portalHeading || ''),
    welcomeMessage: keep(parsed.data.welcomeMessage, current.branding?.welcomeMessage || ''),
    logoUrl: parsed.data.logoUrl || current.branding?.logoUrl || '',
    primaryColor: parsed.data.primaryColor || current.branding?.primaryColor || '#1D78FF',
    secondaryColor: parsed.data.secondaryColor || current.branding?.secondaryColor || '#10243A',
    ssid: keep(parsed.data.ssid, current.branding?.ssid || current.wifiName || ''),
    helpText: parsed.data.helpText ?? current.branding?.helpText ?? '',
    terms: parsed.data.terms ?? current.branding?.terms ?? '',
    supportPhone: keep(parsed.data.supportPhone, current.branding?.supportPhone || ''),
    look: parsed.data.look || current.branding?.look || 'classic',
  };
  await writeLocalSettings({
    ...current,
    businessName: branding.businessName || current.businessName,
    wifiName: branding.ssid || current.wifiName,
    branding,
    announcement: {
      message: parsed.data.announcement ?? current.announcement?.message ?? '',
      days: parsed.data.announcementDays ?? current.announcement?.days ?? 0,
      savedAt: new Date().toISOString(),
    },
  });
  return NextResponse.json({ ok: true, data: { branding: { ...config.branding, ...branding } } });
}

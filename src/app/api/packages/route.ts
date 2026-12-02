import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { createPackage, readPackages } from '@/lib/packages';

export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().min(1).max(40),
  duration: z.number().positive(),
  durationUnit: z.enum(['minute', 'hour', 'day', 'week', 'month']),
  price: z.number().min(0),
  speedMbps: z.number().positive().nullable().optional(),
  dataGb: z.number().positive().nullable().optional(),
  devices: z.number().int().min(0).max(20),
  showOnPortal: z.boolean(),
  trialLimit: z.enum(['once', 'day', 'week', 'month']).nullable().optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  const packages = await readPackages();
  return NextResponse.json({
    ok: true,
    data: packages,
    counts: {
      total: packages.length,
      portal: packages.filter(item => item.showOnPortal).length,
      private: packages.filter(item => !item.showOnPortal).length,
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
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Check the package name, time, price, and device count.' }, { status: 400 });
  const item = await createPackage({
    name: parsed.data.name,
    duration: parsed.data.duration,
    durationUnit: parsed.data.durationUnit,
    price: parsed.data.price,
    speedMbps: parsed.data.speedMbps ?? null,
    dataGb: parsed.data.dataGb ?? null,
    devices: parsed.data.devices,
    showOnPortal: parsed.data.showOnPortal,
    trialLimit: parsed.data.trialLimit ?? null,
  });
  return NextResponse.json({ ok: true, data: item }, { status: 201 });
}

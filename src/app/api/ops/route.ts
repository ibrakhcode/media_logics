import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { readOpsSettings, writeOpsSettings } from '@/lib/ops-settings';
import { config } from '@/lib/config';

export const dynamic = 'force-dynamic';

const schema = z.object({
  portalWaitMax: z.number().int().min(5).max(200),
  nightSpeedPercent: z.number().int().min(10).max(100),
  paymentCallbackSecret: z.string().optional().default(''),
});

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const ops = readOpsSettings();
  const origin = (process.env.APP_URL || config.appUrl || new URL(req.url).origin).replace(/\/$/, '');
  return NextResponse.json({
    ok: true,
    data: {
      portalWaitMax: ops.portalWaitMax,
      nightSpeedPercent: ops.nightSpeedPercent,
      paymentCallbackSecret: ops.paymentCallbackSecret,
      callbackUrl: `${origin}/api/payments/callback`,
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Wait limit and night speed percent are required.' }, { status: 400 });
  const saved = writeOpsSettings(parsed.data);
  return NextResponse.json({ ok: true, message: 'Ops settings saved.', data: saved });
}

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { deviceReportRouterLines } from '@/lib/device-report-script';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const url = new URL(req.url);
  const proto = req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host;
  return NextResponse.json({ ok: true, script: deviceReportRouterLines(`${proto}://${host}`) });
}

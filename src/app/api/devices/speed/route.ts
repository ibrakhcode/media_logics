import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => ({}));
  const mac = String(body.mac || '').trim();
  const mbps = Number(body.mbps);
  const ip = String(body.ip || '').trim();
  if (!mac) return NextResponse.json({ ok: false, error: 'MAC is required.' }, { status: 400 });
  if (!ip || ip === '-') return NextResponse.json({ ok: false, error: 'IP is required to expand Mbps.' }, { status: 400 });
  if (!Number.isFinite(mbps) || mbps < 1 || mbps > 1000) return NextResponse.json({ ok: false, error: 'Enter Mbps between 1 and 1000.' }, { status: 400 });
  await addRouterCommand({ kind: 'speed', mac, ip: `${ip}|${Math.round(mbps)}`, user: body.user });
  return NextResponse.json({ ok: true, message: `Speed ${Math.round(mbps)} Mbps queued for this device.` });
}

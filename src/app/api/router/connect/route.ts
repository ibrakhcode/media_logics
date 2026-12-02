import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { getActiveConfig, getConnectionState, setConnectionState } from '@/lib/mikrotik/client';
import { latestRouterCheckIn } from '@/lib/router-setup-store';

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  await req.json().catch(() => ({}));
  const checkIn = await latestRouterCheckIn();
  if (!checkIn) {
    return NextResponse.json({ ok: false, error: 'The router has not downloaded the setup yet. Paste the command and wait until the terminal finishes.' }, { status: 503 });
  }
  const cfg = getActiveConfig();
  setConnectionState({
    status: 'connected',
    message: 'Router downloaded the setup.',
    lastSuccessAt: checkIn.setup.fetchedAt,
    config: cfg ? { host: cfg.host, port: cfg.port, user: cfg.user, tls: cfg.tls, name: cfg.name, timeout: cfg.timeout } : undefined,
  });
  return NextResponse.json({ ok: true, message: 'The router downloaded the setup. No username or password is used.', data: { ok: true, state: getConnectionState() } });
}

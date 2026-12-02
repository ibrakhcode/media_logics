import { NextResponse } from 'next/server';
import { getConnectionState, routerConfigured, getActiveConfig, probeRouterReachable } from '@/lib/mikrotik/client';
import { latestRouterCheckIn } from '@/lib/router-setup-store';

export const dynamic = 'force-dynamic';
export async function GET() {
  const cfg = getActiveConfig();
  const state = getConnectionState();
  const checkIn = await latestRouterCheckIn();
  if (checkIn?.setup.fetchedAt) {
    state.status = 'connected';
    state.message = 'Router downloaded the setup.';
    state.lastSuccessAt = checkIn.setup.fetchedAt;
  }
  const online = cfg ? await probeRouterReachable(cfg.host, cfg.port) : false;
  return NextResponse.json({ ok: true, data: { ...state, online, report: checkIn?.setup.report || null, configured: routerConfigured(), config: cfg ? { host: cfg.host, port: cfg.port, user: cfg.user, tls: cfg.tls, name: cfg.name } : null } });
}

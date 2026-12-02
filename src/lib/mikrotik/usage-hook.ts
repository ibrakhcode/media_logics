import type { RouterOSAPI } from 'node-routeros';
import { withRouter } from './client';
import { latestRouterCheckIn } from '@/lib/router-setup-store';

export async function usageCallbackOrigin() {
  const portal = (await latestRouterCheckIn())?.setup.portalUrl || '';
  try {
    const url = new URL(portal);
    if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return url.origin;
  } catch {}
  return '';
}

export function usageOnLoginScript(origin: string) {
  return `:do { /tool fetch url=("${origin}/api/portal/used?user=" . $user . "&mac=" . $"mac-address" . "&ip=" . $address) mode=http keep-result=no } on-error={}`;
}

export async function ensureUsageHook(conn: RouterOSAPI) {
  const origin = await usageCallbackOrigin();
  if (!origin) return;
  const printed = await conn.write('/ip/hotspot/profile/print');
  const profiles = Array.isArray(printed) ? printed : [];
  const profile = profiles.find((item: any) => item?.name === 'logics-hs');
  if (!profile?.['.id']) return;
  const current = String(profile['on-login'] || '');
  if (current.includes('/api/portal/used')) return;
  await conn.write([
    '/ip/hotspot/profile/set',
    `=.id=${profile['.id']}`,
    `=on-login=${usageOnLoginScript(origin)}`,
  ]);
}

export async function applyUsageHook() {
  await withRouter(conn => ensureUsageHook(conn));
}

export async function readActiveSessions() {
  return withRouter(async conn => {
    const printed = await conn.write('/ip/hotspot/active/print');
    try { await ensureUsageHook(conn); } catch {}
    return Array.isArray(printed) ? printed : [];
  });
}

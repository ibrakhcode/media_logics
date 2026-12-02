import { getActiveConfig, probeRouterReachable } from '@/lib/mikrotik/client';
import { readActiveSessions } from '@/lib/mikrotik/usage-hook';
import { latestSavedRouter } from '@/lib/router-setup-store';
import { markActiveVouchers, readVouchers } from '@/lib/voucher-store';

export async function loadDashboardData() {
  const saved = await latestSavedRouter();
  const cfg = getActiveConfig();
  const vouchers = await readVouchers();
  const device = {
    name: saved?.setup.report?.identity || '',
    version: saved?.setup.report?.version || '',
    board: saved?.setup.report?.board || '',
    host: cfg?.host ? `${cfg.host}:${cfg.port}` : '',
    linked: Boolean(saved?.setup.fetchedAt || saved?.setup.report),
    online: false,
  };
  const onlinePromise = probeRouterReachable();
  const data = {
    device,
    routerStatus: {
      status: device.linked ? 'connected' as const : (cfg ? 'disconnected' as const : 'unconfigured' as const),
      message: device.linked ? 'Router downloaded the setup.' : 'Add MikroTik to link the router',
      lastSuccessAt: saved?.setup.fetchedAt,
    },
    totalTokens: vouchers.length,
    usedTokens: vouchers.filter(item => item.status === 'USED').length,
    connectedCustomers: null as number | null,
    active: [] as any[],
    warning: '',
  };
  if (!cfg) return { ok: true, data: { ...data, device: { ...device, online: await onlinePromise } } };
  try {
    const active = await readActiveSessions();
    await markActiveVouchers(active);
    const usedTokens = (await readVouchers()).filter(item => item.status === 'USED').length;
    return { ok: true, data: { ...data, device: { ...device, online: await onlinePromise }, usedTokens, connectedCustomers: active.length, active } };
  } catch (error: any) {
    return { ok: true, data: { ...data, device: { ...device, online: await onlinePromise }, warning: error?.message || 'Router connection error' } };
  }
}

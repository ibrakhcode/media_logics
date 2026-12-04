import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { loadDashboardData } from '@/lib/dashboard';
import { deviceHasInternet, readDeviceSnapshot } from '@/lib/device-store';
import { readLocalSettings } from '@/lib/local-settings';
import { readVouchers } from '@/lib/voucher-store';
import { blockedMacSet, listBlockedSessions } from '@/lib/blocked-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  const loaded = await loadDashboardData();
  const snapshot = await readDeviceSnapshot();
  const settings = await readLocalSettings();
  const vouchers = await readVouchers();
  const blockedMacs = blockedMacSet(await listBlockedSessions());
  const device = loaded.data?.device || {};
  const reported = snapshot.reportedAt ? Date.parse(snapshot.reportedAt) : NaN;
  const ageMs = Number.isFinite(reported) ? Date.now() - reported : null;
  const phones = snapshot.devices.map(item => {
    const voucher = vouchers.find(row =>
      (item.user && row.token.toUpperCase() === item.user.toUpperCase())
      || (item.mac && row.usedMac && row.usedMac.toUpperCase() === item.mac.toUpperCase())
    );
    return { ...item, internet: deviceHasInternet(item, voucher, blockedMacs) };
  });
  return NextResponse.json({
    ok: true,
    data: {
      online: Boolean(device.online),
      name: device.name || settings.businessName || '',
      wifiName: settings.wifiName || '',
      version: device.version || '',
      board: device.board || '',
      host: device.host || '',
      reportedAt: device.reportedAt || snapshot.reportedAt || '',
      ageMs,
      cpu: loaded.data?.device?.cpu || '',
      ram: loaded.data?.device?.ram || '',
      ramTotal: loaded.data?.device?.ramTotal || '',
      temp: loaded.data?.device?.temp || '',
      silentMs: 120000,
      whatsapp: settings.whatsappRequestNumber || settings.branding?.supportPhone || '255614818024',
      phones,
      vouchers: vouchers.length,
      used: vouchers.filter(item => item.status === 'USED').length,
      internet: phones.filter(item => item.internet).length,
    },
  });
}

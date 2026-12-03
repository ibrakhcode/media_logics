import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { loadDashboardData } from '@/lib/dashboard';
import { readDeviceSnapshot } from '@/lib/device-store';
import { readLocalSettings } from '@/lib/local-settings';
import { readVouchers } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  const loaded = await loadDashboardData();
  const snapshot = await readDeviceSnapshot();
  const settings = await readLocalSettings();
  const vouchers = await readVouchers();
  const device = loaded.data?.device || {};
  const reported = snapshot.reportedAt ? Date.parse(snapshot.reportedAt) : NaN;
  const ageMs = Number.isFinite(reported) ? Date.now() - reported : null;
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
      phones: snapshot.devices,
      vouchers: vouchers.length,
      used: vouchers.filter(item => item.status === 'USED').length,
      internet: snapshot.devices.filter(item => item.internet).length,
    },
  });
}

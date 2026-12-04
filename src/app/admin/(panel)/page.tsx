import Link from 'next/link';
import { loadDashboardData } from '@/lib/dashboard';
import { deviceHasInternet, readDeviceSnapshot } from '@/lib/device-store';
import { readPackages } from '@/lib/packages';
import { readLocalSettings } from '@/lib/local-settings';
import { readVouchers } from '@/lib/voucher-store';
import { blockedMacSet, listBlockedSessions } from '@/lib/blocked-store';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const loaded = await loadDashboardData();
  const data = loaded.data || {};
  const device = data.device || {};
  const packages = await readPackages();
  const settings = await readLocalSettings();
  const vouchers = await readVouchers();
  const phones = (await readDeviceSnapshot()).devices;
  const blockedMacs = blockedMacSet(await listBlockedSessions());
  const used = vouchers.filter(item => item.status === 'USED');
  const salesTotal = used.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const onlinePhones = phones.filter(item => deviceHasInternet(item, used.find(row =>
    (row.usedMac && row.usedMac.toUpperCase() === item.mac.toUpperCase())
    || (item.user && row.token.toUpperCase() === item.user.toUpperCase())
  ), blockedMacs)).length;

  return (
    <div className="space-y-4 text-slate-100">
      <section>
        <h1 className="text-lg font-semibold">Dashboard</h1>
        <p className="text-sm text-slate-400">{settings.businessName || 'LOGICS MEDIA'} · {settings.wifiName || 'Wi-Fi hotspot'}</p>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card href="/admin/status" label="Router" value={device.online ? 'Online' : 'Offline'} detail={device.online ? 'Ping in the last 2 minutes' : 'No router ping — internet on the MikroTik is down'} tone={device.online ? 'online' : 'offline'} />
        <Card href="/admin/packages" label="Packages" value={String(packages.length)} detail={`${packages.filter(item => item.showOnPortal).length} on the portal`} />
        <Card href="/admin/tokens" label="Vouchers" value={String(vouchers.length)} detail={`${data.usedTokens ?? used.length} used`} />
        <Card href="/admin/devices" label="Phones" value={String(phones.length)} detail={`${onlinePhones} with internet`} />
        <Card href="/admin/devices" label="Sales" value={salesTotal ? `TZS ${salesTotal}` : 'TZS 0'} detail={`${used.length} used vouchers`} />
      </section>

      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Router</h2>
        <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
          <div>Name: {device.name || settings.businessName || 'Unavailable until heartbeat'}</div>
          <div>RouterOS: {device.version || 'Unavailable until heartbeat'}</div>
          <div>Board: {device.board || 'Unavailable until heartbeat'}</div>
          <div>Host: {device.host || 'Unavailable'}</div>
          <div>Last ping: {device.reportedAt ? new Date(device.reportedAt).toLocaleString() : 'none'}</div>
          <div>CPU: {device.cpu ? `${device.cpu}%` : '-'}</div>
          <div>RAM: {device.ram ? `${Math.round(Number(device.ram) / 1024 / 1024)} MB free` : '-'}</div>
          <div>Temperature: {device.temp || '-'}</div>
          <div className="md:col-span-2 text-slate-400">The router still pings every 5 seconds for CPU/RAM and phones. Online/Offline only changes if ping is missing for 2 minutes. Watchdog no longer reboots when WAN blips.</div>
        </div>
      </section>
    </div>
  );
}

function Card({ href, label, value, detail, tone = 'default' }: { href: string; label: string; value: string; detail: string; tone?: 'online' | 'offline' | 'default' }) {
  const hover = tone === 'online'
    ? 'hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-950/40'
    : tone === 'offline'
      ? 'hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-lg hover:shadow-amber-950/40'
      : 'hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-lg hover:shadow-slate-950/40';
  return (
    <Link href={href} className={`rounded-2xl border border-slate-700 bg-[#0f1c33] p-4 transition ${hover}`}>
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone === 'online' ? 'text-emerald-300' : tone === 'offline' ? 'text-amber-200' : ''}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{detail}</div>
    </Link>
  );
}

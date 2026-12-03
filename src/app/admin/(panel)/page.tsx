import Link from 'next/link';
import { loadDashboardData } from '@/lib/dashboard';
import { readDeviceSnapshot } from '@/lib/device-store';
import { readPackages } from '@/lib/packages';
import { readLocalSettings } from '@/lib/local-settings';
import { readVouchers } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const loaded = await loadDashboardData();
  const data = loaded.data || {};
  const device = data.device || {};
  const sessionsKnown = data.connectedCustomers !== null && data.connectedCustomers !== undefined;
  const packages = await readPackages();
  const settings = await readLocalSettings();
  const vouchers = await readVouchers();
  const phones = (await readDeviceSnapshot()).devices;
  const used = vouchers.filter(item => item.status === 'USED');
  const salesTotal = used.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const active = Array.isArray(data.active) ? data.active : [];

  return (
    <div className="space-y-4 text-slate-100">
      <section>
        <h1 className="text-lg font-semibold">Dashboard</h1>
        <p className="text-sm text-slate-400">{settings.businessName || 'LOGICS MEDIA'} · {settings.wifiName || 'Wi-Fi hotspot'}</p>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card href="/admin/status" label="Router" value={device.online ? 'Online' : 'Offline'} detail={device.online ? 'Ping in the last 20 seconds' : 'No router ping — internet on the MikroTik is down'} tone={device.online ? 'online' : 'offline'} />
        <Card href="/admin/packages" label="Packages" value={String(packages.length)} detail={`${packages.filter(item => item.showOnPortal).length} on the portal`} />
        <Card href="/admin/tokens" label="Vouchers" value={String(vouchers.length)} detail={`${data.usedTokens ?? used.length} used`} />
        <Card href="/admin/devices" label="Phones" value={String(phones.length)} detail={`${phones.filter(item => item.internet).length} with internet`} />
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
          <div className="md:col-span-2 text-slate-400">Online means the router reached this site in the last 20 seconds. Unplug WAN and wait about 20 seconds — it must go Offline.</div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Active sessions</h2>
          <Link href="/admin/sessions" className="text-sm text-blue-300">Open sessions</Link>
        </div>
        {!sessionsKnown ? <p className="mt-3 text-sm text-slate-400">Live sessions appear when the router accepts the API user.</p> : active.length === 0 ? <p className="px-2 py-8 text-center text-sm text-slate-400">No active sessions.</p> : (
          <div className="mt-3 divide-y divide-slate-800 text-sm">
            {active.slice(0, 8).map((item: any) => (
              <div key={item['.id']} className="grid grid-cols-4 py-2">
                <span>{item.user}</span>
                <span>{item.address}</span>
                <span>{item.uptime}</span>
                <span>{item['user-profile'] || '-'}</span>
              </div>
            ))}
          </div>
        )}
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

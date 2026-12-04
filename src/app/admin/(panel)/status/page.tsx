'use client';
import { useEffect, useState } from 'react';
import { showConfirm, showErr, showOk } from '@/lib/admin-dialog';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

function ramMb(bytes: string) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '-';
  return `${Math.round(n / 1024 / 1024)} MB`;
}

function ago(ageMs: number | null, reportedAt: string) {
  if (!reportedAt) return 'No ping yet';
  if (ageMs === null) return reportedAt;
  const seconds = Math.max(0, Math.round(ageMs / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.round(seconds / 60)} min ago`;
}

export default function StatusPage() {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('Loading...');

  async function load() {
    const response = await fetch('/api/status', { cache: 'no-store' });
    const body = await response.json().catch(() => ({}));
    if (!body.ok) { setMsg(body.error || 'Could not load status'); return; }
    setData(body.data);
    setMsg('');
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, []);

  async function control(action: string, title: string, message: string) {
    const ok = await showConfirm(message, title, 'Continue', 'Cancel');
    if (!ok) return;
    const response = await fetch('/api/router/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ action }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.ok === false) { showErr(body.error || 'Command failed'); return; }
    showOk(body.message || 'Queued.', 'Router');
  }

  const online = data?.online === true;
  const phones = Array.isArray(data?.phones) ? data.phones : [];
  const silent = Number(data?.ageMs || 0) > Number(data?.silentMs || 120000);
  const wa = String(data?.whatsapp || '255614818024').replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${wa}?text=${encodeURIComponent('ibrah logics router ping is dead. Check power and WAN.')}`;

  return (
    <div className="space-y-4 text-slate-100">
      <section>
        <h1 className="text-lg font-semibold">Router status</h1>
        <p className="text-sm text-slate-400">Live update from the router ping. Identity lives here, not on Add MikroTik.</p>
      </section>
      {msg ? <p className="text-sm text-amber-200">{msg}</p> : null}
      {silent ? (
        <section className="rounded-2xl border border-amber-700 bg-amber-950/40 p-4 text-sm text-amber-100">
          <p>Router ping has been silent for more than 2 minutes. This cloud site cannot push SMS by itself. Open WhatsApp to alert the operator.</p>
          <a className="mt-2 inline-block rounded-lg bg-emerald-700 px-3 py-1.5 text-white" href={waHref} target="_blank" rel="noreferrer">WhatsApp alert</a>
        </section>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
          <div className="text-xs text-slate-400">Status</div>
          <div className={`mt-1 text-2xl font-semibold ${online ? 'text-emerald-300' : 'text-amber-200'}`}>{online ? 'Online' : 'Offline'}</div>
          <div className="mt-1 text-xs text-slate-400">{ago(data?.ageMs ?? null, data?.reportedAt || '')}</div>
        </div>
        <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
          <div className="text-xs text-slate-400">Phones</div>
          <div className="mt-1 text-2xl font-semibold">{phones.length}</div>
          <div className="mt-1 text-xs text-slate-400">{data?.internet || 0} with internet</div>
        </div>
        <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
          <div className="text-xs text-slate-400">Vouchers</div>
          <div className="mt-1 text-2xl font-semibold">{data?.vouchers ?? 0}</div>
          <div className="mt-1 text-xs text-slate-400">{data?.used || 0} used</div>
        </div>
        <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
          <div className="text-xs text-slate-400">Wi-Fi</div>
          <div className="mt-1 text-lg font-semibold">{data?.wifiName || '-'}</div>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5 text-sm">
        <h2 className="text-lg font-semibold">Router</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          <div>Name: {data?.name || '-'}</div>
          <div>RouterOS: {data?.version || '-'}</div>
          <div>Board: {data?.board || '-'}</div>
          <div>Host: {data?.host || '-'}</div>
          <div>Last ping: {data?.reportedAt ? new Date(data.reportedAt).toLocaleString() : '-'}</div>
          <div>CPU: {data?.cpu !== '' && data?.cpu != null ? `${data.cpu}%` : '-'}</div>
          <div>Free RAM: {ramMb(data?.ram || '')}</div>
          <div>Total RAM: {ramMb(data?.ramTotal || '')}</div>
          <div>Temperature: {data?.temp || '-'}</div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => control('reboot', 'Reboot router', 'Reboot the MikroTik? Wi-Fi will drop for about one minute, then it comes back. This is not a power-off.')} className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold">Reboot</button>
          <button type="button" onClick={() => control('ssid-off', 'Turn hotspot Wi-Fi off', 'Customers lose Wi-Fi. The router stays on so you can turn it back from here.')} className="rounded-lg border border-slate-600 px-3 py-2 text-sm">Hotspot off</button>
          <button type="button" onClick={() => control('ssid-on', 'Turn hotspot Wi-Fi on', 'Enable hotspot radios and the hotspot server?')} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold">Hotspot on</button>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Devices</h2>
        {phones.length === 0 ? <p className="mt-3 text-sm text-slate-400">No phones in the last ping. Connect a client on the hotspot, then wait for the next update.</p> : (
          <table className="mt-3 w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400">
                <th className="py-2">Name</th>
                <th>MAC</th>
                <th>IP</th>
                <th>Voucher</th>
                <th>Package</th>
                <th>Internet</th>
              </tr>
            </thead>
            <tbody>
              {phones.map((item: any) => (
                <tr key={item.mac} className="border-t border-slate-800">
                  <td className="py-2">{item.name || '-'}</td>
                  <td className="font-mono">{item.mac}</td>
                  <td>{item.ip || '-'}</td>
                  <td>{item.user || '-'}</td>
                  <td>{item.packageName || '-'}</td>
                  <td>{item.internet ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

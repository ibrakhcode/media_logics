'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';
import { showConfirm, showErr, showOk } from '@/lib/admin-dialog';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

function when(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
}

function priceLabel(price: number) {
  if (!price) return '-';
  return `TZS ${price}`;
}

function voucherLabel(status: string) {
  if (status === 'NO_TOKEN') return 'No token';
  if (status === 'NOT_ON_ROUTER') return 'Not on router';
  if (status === 'UNUSED') return 'Unused';
  if (status === 'USED') return 'Used';
  if (status === 'DISABLED') return 'Expired';
  return status;
}

export default function DevicesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ devices: 0, internet: 0, waiting: 0, used: 0 });
  const [packages, setPackages] = useState<any[]>([]);
  const [reportedAt, setReportedAt] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [allowFor, setAllowFor] = useState<any>(null);
  const [packageId, setPackageId] = useState('');
  const [copied, setCopied] = useState(false);

  async function load(query = q) {
    const response = await fetch(`/api/devices?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
    const body = await response.json();
    if (body.ok) {
      setRows(body.data || []);
      setCounts(body.counts || { devices: 0, internet: 0, waiting: 0, used: 0 });
      setReportedAt(body.reportedAt || '');
      setMsg(body.warning || '');
    } else setMsg(body.error || 'Could not load devices');
  }

  useEffect(() => {
    load('');
    fetch('/api/packages', { cache: 'no-store' }).then(r => r.json()).then(body => {
      if (body.ok) setPackages(body.data || []);
    }).catch(() => {});
    const timer = setInterval(() => load(q), 2000);
    return () => clearInterval(timer);
  }, []);

  async function disconnect(row: any) {
    const ok = await showConfirm(`Disconnect ${row.mac}? Internet will stop until they Unganisha or you Allow access.`, 'Disconnect', 'Disconnect', 'Cancel');
    if (!ok) return;
    const response = await fetch('/api/devices/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ mac: row.mac, ip: row.ip, user: row.token }),
    });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Disconnect failed'); return; }
    showOk(body.message || 'Disconnect queued.', 'Devices');
  }

  async function allow() {
    if (!allowFor) return;
    const ok = await showConfirm(packageId ? 'Allow this device and attach the selected package?' : 'Allow this device without a token (bypass)?', 'Allow access', 'Allow', 'Cancel');
    if (!ok) return;
    const response = await fetch('/api/devices/allow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ mac: allowFor.mac, ip: allowFor.ip, user: allowFor.token, packageId: packageId || undefined }),
    });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Allow failed'); return; }
    showOk(body.warning ? `${body.message} ${body.warning}` : (body.message || 'Access queued.'), 'Devices');
    setAllowFor(null);
    setPackageId('');
  }

  async function copyHostScript() {
    const response = await fetch('/api/devices/script', { cache: 'no-store' });
    const body = await response.json();
    if (!body.ok || !body.script) { showErr('Could not load the host script'); return; }
    try {
      await navigator.clipboard.writeText(body.script);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showOk('Paste this in New Terminal. Do not use Winbox ?.', 'Customers');
    } catch {
      showErr('Copy failed');
    }
  }

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'On Wi-Fi', value: String(counts.devices) },
        { label: 'Internet', value: String(counts.internet) },
        { label: 'No internet', value: String(counts.waiting) },
        { label: 'Tokens used', value: String(counts.used) },
      ]} />
      <button type="button" onClick={copyHostScript} className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-100">{copied ? 'Copied' : 'Copy phone script'}</button>
      <ListPanel
        title="Customers"
        description={`Every phone on the hotspot, with or without internet. Last report: ${when(reportedAt)}. Disconnect and Allow wait for the router command pull.`}
        query={q}
        onQuery={setQ}
        onSearch={() => load(q)}
        onRefresh={() => { setQ(''); load(''); }}
        placeholder="Search name, MAC, IP, token, or package"
        notice={msg}
        empty={rows.length === 0 ? 'No phones on the hotspot yet.' : ''}
      >
        <table className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="px-2 py-2">Device</th>
              <th>MAC</th>
              <th>IP</th>
              <th>Token</th>
              <th>Package</th>
              <th>Price</th>
              <th>Internet</th>
              <th>Mbps</th>
              <th>Used MB</th>
              <th>Time left</th>
              <th>Voucher</th>
              <th>Used at</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-slate-800">
                <td className="px-2 py-2">{row.name}</td>
                <td className="font-mono">{row.mac}</td>
                <td>{row.ip}</td>
                <td className="font-mono">{row.token || '-'}</td>
                <td>{row.package || '-'}</td>
                <td>{priceLabel(Number(row.price) || 0)}</td>
                <td><span className={`rounded-full px-2 py-1 text-xs ${row.internet === 'Yes' ? 'bg-emerald-900 text-emerald-200' : 'bg-amber-900 text-amber-100'}`}>{row.internet}</span></td>
                <td>{row.mbps ? `${row.mbps}` : '-'}</td>
                <td>{row.usedMb || 0}</td>
                <td>{row.remainingMs == null ? '-' : row.remainingMs <= 0 ? 'Ended' : `${Math.max(0, Math.floor(row.remainingMs / 60000))} min`}</td>
                <td>{voucherLabel(row.voucherStatus)}</td>
                <td>{when(row.usedAt)}</td>
                <td className="space-x-2 whitespace-nowrap">
                  {row.internet !== 'Yes' ? (
                    <button type="button" onClick={() => { setAllowFor(row); setPackageId(''); }} className="rounded bg-emerald-700 px-2 py-1 text-xs">Allow</button>
                  ) : null}
                  <button type="button" onClick={() => disconnect(row)} className="rounded bg-slate-700 px-2 py-1 text-xs">Disconnect</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>

      {allowFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f1c33] p-4 text-slate-100 shadow-2xl">
            <h2 className="text-base font-semibold">Allow access</h2>
            <p className="mt-2 text-xs text-slate-400">{allowFor.mac} · {allowFor.ip}</p>
            <label className="mt-3 block text-sm">Package (optional)
              <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={packageId} onChange={event => setPackageId(event.target.value)}>
                <option value="">No package · bypass only</option>
                {packages.map((item: any) => (
                  <option key={item.id} value={item.id}>{item.name} · TZS {item.price}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={allow} className="mt-4 w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold">Allow</button>
            <button type="button" onClick={() => setAllowFor(null)} className="mt-2 w-full rounded-lg border border-slate-600 px-3 py-2 text-sm">Cancel</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

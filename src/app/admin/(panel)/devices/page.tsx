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
  const [manageFor, setManageFor] = useState<any>(null);
  const [expandMbps, setExpandMbps] = useState('');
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

  useEffect(() => {
    if (!manageFor) return;
    const next = rows.find(item => item.mac === manageFor.mac);
    if (next) setManageFor(next);
  }, [rows]);

  function timeLeft(ms: number | null | undefined) {
    if (ms == null) return '-';
    if (ms <= 0) return 'Ended';
    return `${Math.max(0, Math.floor(ms / 60000))} min`;
  }

  async function disconnect(row: any) {
    const ok = await showConfirm(`Kick ${row.mac} off this Wi-Fi and expire token ${row.token || ''}? The code stays on the voucher list as Expired.`, 'Force disconnect', 'Disconnect', 'Cancel');
    if (!ok) return;
    const response = await fetch('/api/devices/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ mac: row.mac, ip: row.ip, user: row.token }),
    });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Disconnect failed'); return; }
    showOk(body.message || 'Disconnect queued.', 'Customers');
    setManageFor(null);
  }

  async function expandSpeed() {
    if (!manageFor) return;
    const mbps = Number(expandMbps);
    const ok = await showConfirm(`Set this device to ${mbps} Mbps?`, 'Expand Mbps', 'Apply', 'Cancel');
    if (!ok) return;
    const response = await fetch('/api/devices/speed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ mac: manageFor.mac, ip: manageFor.ip, user: manageFor.token, mbps }),
    });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Speed change failed'); return; }
    showOk(body.message || 'Speed queued.', 'Customers');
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
                <td>{Number(row.mbps || 0).toFixed(2)}</td>
                <td>{row.usedMb || 0}</td>
                <td>{timeLeft(row.remainingMs)}</td>
                <td>{voucherLabel(row.voucherStatus)}</td>
                <td>{when(row.usedAt)}</td>
                <td className="space-x-2 whitespace-nowrap">
                  {row.internet !== 'Yes' ? (
                    <button type="button" onClick={() => { setAllowFor(row); setPackageId(''); }} className="rounded bg-emerald-700 px-2 py-1 text-xs">Allow</button>
                  ) : null}
                  <button type="button" onClick={() => { setManageFor(row); setExpandMbps(String(row.capMbps || 5)); }} className="rounded bg-slate-700 px-2 py-1 text-xs">Manage device</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>

      {manageFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f1c33] p-4 text-slate-100 shadow-2xl">
            <h2 className="text-base font-semibold">Manage device</h2>
            <p className="mt-2 text-xs text-slate-400">{manageFor.mac} · {manageFor.ip} · {manageFor.token || 'no token'}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg border border-slate-700 p-2">Mbps used<br /><span className="text-lg font-semibold">{Number(manageFor.mbps || 0).toFixed(2)}</span></div>
              <div className="rounded-lg border border-slate-700 p-2">Mbps remain<br /><span className="text-lg font-semibold">{Number(manageFor.remainMbps || 0).toFixed(2)}</span></div>
              <div className="rounded-lg border border-slate-700 p-2">Package Mbps<br /><span className="text-lg font-semibold">{manageFor.capMbps || '-'}</span></div>
              <div className="rounded-lg border border-slate-700 p-2">Used MB<br /><span className="text-lg font-semibold">{manageFor.usedMb || 0}</span></div>
            </div>
            <p className="mt-2 text-xs text-slate-400">Time left: {timeLeft(manageFor.remainingMs)}</p>
            <label className="mt-3 block text-sm">Expand Mbps
              <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={expandMbps} onChange={event => setExpandMbps(event.target.value)} />
            </label>
            <button type="button" onClick={expandSpeed} className="mt-3 w-full rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold">Expand Mbps</button>
            <button type="button" onClick={() => disconnect(manageFor)} className="mt-2 w-full rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold">Force disconnect</button>
            <button type="button" onClick={() => setManageFor(null)} className="mt-2 w-full rounded-lg border border-slate-600 px-3 py-2 text-sm">Close</button>
          </div>
        </div>
      ) : null}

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

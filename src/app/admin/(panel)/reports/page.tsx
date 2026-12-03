'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';

export default function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('');
  const [packageId, setPackageId] = useState('');
  const [packages, setPackages] = useState<any[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ sessions: 0, used: 0, expired: 0, tzs: 0, phones: 0 });
  const [msg, setMsg] = useState('');

  async function load() {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (status) params.set('status', status);
    if (packageId) params.set('package', packageId);
    const response = await fetch(`/api/reports?${params.toString()}`, { cache: 'no-store' });
    const body = await response.json();
    if (!body.ok) { setMsg(body.error || 'Could not load reports'); return; }
    setRows(body.data || []);
    setCounts(body.counts || { sessions: 0, used: 0, expired: 0, tzs: 0, phones: 0 });
    setPackages(body.packages || []);
    setMsg('');
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'Sessions', value: String(counts.sessions) },
        { label: 'Active used', value: String(counts.used) },
        { label: 'Expired', value: String(counts.expired) },
        { label: 'Phones', value: String(counts.phones) },
        { label: 'TZS', value: String(counts.tzs) },
      ]} />
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-700 bg-[#0f1c33] p-4 text-sm text-slate-100">
        <label>From
          <input type="date" className="ml-2 rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={from} onChange={event => setFrom(event.target.value)} />
        </label>
        <label>To
          <input type="date" className="ml-2 rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={to} onChange={event => setTo(event.target.value)} />
        </label>
        <select className="rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All status</option>
          <option value="USED">Used</option>
          <option value="DISABLED">Expired</option>
        </select>
        <select className="rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={packageId} onChange={event => setPackageId(event.target.value)}>
          <option value="">All packages</option>
          {packages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" onClick={load} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold">Search</button>
      </div>
      <ListPanel title="Reports" description="Used and expired tokens. Filters run on the server." query="" onQuery={() => {}} onSearch={load} onRefresh={load} placeholder="" notice={msg} empty={rows.length === 0 ? 'No sessions in this range.' : ''}>
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="px-2 py-2">Token</th>
              <th>Package</th>
              <th>Days</th>
              <th>Mbps</th>
              <th>TZS</th>
              <th>MAC</th>
              <th>Status</th>
              <th>Used</th>
              <th>Ends</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.token + row.usedAt} className="border-t border-slate-800">
                <td className="px-2 py-2 font-mono">{row.token}</td>
                <td>{row.package}</td>
                <td>{row.duration || '-'}</td>
                <td>{row.speedMbps || '-'}</td>
                <td>{row.price || 0}</td>
                <td className="font-mono">{row.mac || '-'}</td>
                <td>{row.status}</td>
                <td>{row.usedAt ? new Date(row.usedAt).toLocaleString() : '-'}</td>
                <td>{row.expiresAt ? new Date(row.expiresAt).toLocaleString() : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
    </div>
  );
}

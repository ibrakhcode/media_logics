'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';

const TYPES = [
  { id: 'sessions', label: 'Sessions' },
  { id: 'used', label: 'Used tokens' },
  { id: 'expired', label: 'Expired tokens' },
  { id: 'unused', label: 'Unused tokens' },
  { id: 'revenue', label: 'Revenue by package' },
  { id: 'packages', label: 'Packages' },
  { id: 'devices', label: 'Devices on Wi-Fi' },
];

export default function ReportsPage() {
  const [type, setType] = useState('sessions');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('');
  const [packageId, setPackageId] = useState('');
  const [packages, setPackages] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ sessions: 0, used: 0, expired: 0, tzs: 0, phones: 0 });
  const [msg, setMsg] = useState('');

  function query() {
    const params = new URLSearchParams();
    params.set('type', type);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (status) params.set('status', status);
    if (packageId) params.set('package', packageId);
    return `/api/reports?${params.toString()}`;
  }

  async function load() {
    const response = await fetch(query(), { cache: 'no-store' });
    const body = await response.json();
    if (!body.ok) { setMsg(body.error || 'Could not load reports'); return; }
    setRows(body.data || []);
    setColumns(body.columns || []);
    setCounts(body.counts || { sessions: 0, used: 0, expired: 0, tzs: 0, phones: 0 });
    setPackages(body.packages || []);
    setMsg('');
  }

  useEffect(() => { load(); }, []);

  function cell(row: any, key: string) {
    const value = row[key];
    if (key === 'usedAt' || key === 'expiresAt') return value ? new Date(value).toLocaleString() : '-';
    return value === 0 || value ? String(value) : '-';
  }

  function exportExcel() {
    const head = columns.join(',');
    const body = rows.map(row => columns.map(key => `"${String(cell(row, key)).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${head}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `logics-${type}.csv`;
    a.click();
  }

  function exportPdf() {
    const html = `<html><head><title>LOGICS report</title><style>body{font-family:sans-serif;padding:16px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:4px;text-align:left}</style></head><body><h1>${TYPES.find(item => item.id === type)?.label || 'Report'}</h1><table><thead><tr>${columns.map(key => `<th>${key}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${columns.map(key => `<td>${cell(row, key)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'Rows', value: String(counts.sessions) },
        { label: 'Active used', value: String(counts.used) },
        { label: 'Expired', value: String(counts.expired) },
        { label: 'Phones', value: String(counts.phones) },
        { label: 'TZS', value: String(counts.tzs) },
      ]} />
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-700 bg-[#0f1c33] p-4 text-sm text-slate-100">
        <select className="rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={type} onChange={event => setType(event.target.value)}>
          {TYPES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <label>From
          <input type="date" className="ml-2 rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={from} onChange={event => setFrom(event.target.value)} />
        </label>
        <label>To
          <input type="date" className="ml-2 rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={to} onChange={event => setTo(event.target.value)} />
        </label>
        {type === 'sessions' ? (
          <select className="rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All status</option>
            <option value="USED">Used</option>
            <option value="DISABLED">Expired</option>
          </select>
        ) : null}
        <select className="rounded border border-slate-600 bg-[#0b1628] px-2 py-1" value={packageId} onChange={event => setPackageId(event.target.value)}>
          <option value="">All packages</option>
          {packages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" onClick={load} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold">Search</button>
        <button type="button" onClick={exportExcel} className="rounded-lg border border-slate-600 px-3 py-1.5">Export Excel</button>
        <button type="button" onClick={exportPdf} className="rounded-lg border border-slate-600 px-3 py-1.5">Export PDF</button>
      </div>
      <ListPanel title="Reports" description="Choose a report type. Filters run on the server. Excel is CSV. PDF opens the print dialog." query="" onQuery={() => {}} onSearch={load} onRefresh={load} placeholder="" notice={msg} empty={rows.length === 0 ? 'No rows in this range.' : ''}>
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              {columns.map(key => <th key={key} className="px-2 py-2">{key}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-t border-slate-800">
                {columns.map(key => <td key={key} className="px-2 py-2">{cell(row, key)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
    </div>
  );
}

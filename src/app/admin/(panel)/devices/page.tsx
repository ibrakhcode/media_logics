'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';

function when(value: string) {
  if (!value) return 'Not yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not yet';
  return date.toLocaleString();
}

export default function DevicesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ devices: 0, internet: 0, offline: 0 });
  const [reportedAt, setReportedAt] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  async function load(query = q) {
    const response = await fetch(`/api/devices?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
    const body = await response.json();
    if (body.ok) {
      setRows(body.data || []);
      setCounts(body.counts || { devices: 0, internet: 0, offline: 0 });
      setReportedAt(body.reportedAt || '');
      setMsg(body.warning || '');
    } else setMsg(body.error || 'Could not load devices');
  }

  useEffect(() => { load(''); }, []);

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'Connected', value: String(counts.devices) },
        { label: 'Internet', value: String(counts.internet) },
        { label: 'No internet', value: String(counts.offline) },
      ]} />
      <ListPanel
        title="Customers & devices"
        description={`Every phone on the Wi-Fi. Last report: ${when(reportedAt)}.`}
        query={q}
        onQuery={setQ}
        onSearch={() => load(q)}
        onRefresh={() => { setQ(''); load(''); }}
        placeholder="Search name, MAC, IP, or package"
        notice={msg}
        empty={rows.length === 0 ? 'No devices are connected.' : ''}
      >
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="px-2 py-2">Device name</th>
              <th>Model</th>
              <th>MAC</th>
              <th>IP</th>
              <th>Status</th>
              <th>Package</th>
              <th>Internet</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-slate-800">
                <td className="px-2 py-2">{row.name}</td>
                <td>{row.model}</td>
                <td className="font-mono">{row.mac}</td>
                <td>{row.ip}</td>
                <td><span className="rounded-full bg-emerald-900 px-2 py-1 text-xs text-emerald-200">{row.status}</span></td>
                <td>{row.package}</td>
                <td><span className={`rounded-full px-2 py-1 text-xs ${row.internet === 'Yes' ? 'bg-emerald-900 text-emerald-200' : 'bg-amber-900 text-amber-100'}`}>{row.internet}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
    </div>
  );
}

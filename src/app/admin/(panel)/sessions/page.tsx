'use client';
import { useEffect, useState } from 'react';
import { ListPanel } from '@/components/admin/list-panel';
import { showConfirm, showErr } from '@/lib/admin-dialog';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function SessionsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  async function load(query = q) {
    const response = await fetch(`/api/sessions?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
    const body = await response.json();
    if (body.ok) { setRows(body.data || []); setMsg(body.warning || ''); }
    else setMsg(body.error || 'Could not load sessions');
  }

  useEffect(() => { load(''); }, []);

  async function disconnect(id: string) {
    const ok = await showConfirm('Disconnect this session?', 'Disconnect', 'Disconnect', 'Cancel');
    if (!ok) return;
    const response = await fetch(`/api/sessions/${id}/disconnect`, { method: 'POST', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json();
    if (!response.ok || body.ok === false) showErr(body.error || 'Failed');
    load();
  }

  return (
    <ListPanel
      title="Active sessions"
      description="Phones online on the router right now."
      query={q}
      onQuery={setQ}
      onSearch={() => load(q)}
      onRefresh={() => { setQ(''); load(''); }}
      placeholder="Search code, IP, MAC, or package"
      notice={msg}
      empty={rows.length === 0 ? 'No active sessions.' : ''}
    >
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th className="px-2 py-2">Code</th>
            <th>IP</th>
            <th>MAC</th>
            <th>Uptime</th>
            <th>Download</th>
            <th>Upload</th>
            <th>Package</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row: any) => (
            <tr key={row['.id']} className="border-t border-slate-800">
              <td className="px-2 py-2 font-mono">{row.user}</td>
              <td>{row.address}</td>
              <td>{row['mac-address']}</td>
              <td>{row.uptime}</td>
              <td>{row['bytes-in']}</td>
              <td>{row['bytes-out']}</td>
              <td>{row['user-profile'] || row.server || '-'}</td>
              <td><button type="button" onClick={() => disconnect(row['.id'])} className="text-xs text-rose-300">Disconnect</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </ListPanel>
  );
}

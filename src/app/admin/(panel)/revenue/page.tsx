'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';
import { showConfirm, showErr, showOk } from '@/lib/admin-dialog';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

function when(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
}

export default function RevenuePage() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ pending: 0, confirmed: 0, rejected: 0 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('pending');
  const [msg, setMsg] = useState('');

  async function load(query = q, filter = status) {
    const response = await fetch(`/api/revenue?status=${encodeURIComponent(filter)}&q=${encodeURIComponent(query)}`, { cache: 'no-store' });
    const body = await response.json();
    if (body.ok) {
      setRows(body.data || []);
      setCounts(body.counts || { pending: 0, confirmed: 0, rejected: 0 });
      setMsg('');
    } else setMsg(body.error || 'Could not load revenue');
  }

  useEffect(() => { load('', 'pending'); }, []);

  async function confirm(id: string) {
    const ok = await showConfirm('Confirm HaloPesa money received for this customer? A voucher will be created.', 'Confirm payment', 'Confirm', 'Cancel');
    if (!ok) return;
    const response = await fetch(`/api/revenue/${id}/confirm`, { method: 'POST', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Confirm failed'); return; }
    showOk(body.warning ? `${body.message} ${body.warning}` : (body.message || 'Payment confirmed.'), 'Revenue');
    load();
  }

  async function reject(id: string) {
    const ok = await showConfirm('Reject this payment? No voucher will be created.', 'Reject', 'Reject', 'Cancel');
    if (!ok) return;
    const response = await fetch(`/api/revenue/${id}/reject`, { method: 'POST', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json();
    if (!response.ok || body.ok === false) { showErr(body.error || 'Reject failed'); return; }
    load();
  }

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'Waiting', value: String(counts.pending) },
        { label: 'Confirmed', value: String(counts.confirmed) },
        { label: 'Rejected', value: String(counts.rejected) },
      ]} />
      <div className="flex gap-2">
        {['pending', 'confirmed', 'rejected', 'all'].map(item => (
          <button key={item} type="button" onClick={() => { setStatus(item); load(q, item); }} className={`rounded-lg px-3 py-1.5 text-xs ${status === item ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}>{item}</button>
        ))}
      </div>
      <ListPanel
        title="Revenue"
        description="HaloPesa to Ibrahim Msambwe +255614818024. Confirm only after you see the money. Confirm creates a voucher. Access is Unganisha on the portal, not PIN."
        query={q}
        onQuery={setQ}
        onSearch={() => load(q, status)}
        onRefresh={() => { setQ(''); load('', status); }}
        placeholder="Search phone, package, or voucher"
        notice={msg}
        empty={rows.length === 0 ? 'No payments in this list.' : ''}
      >
        <table className="w-full min-w-[920px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="px-2 py-2">Phone</th>
              <th>Package</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Voucher</th>
              <th>When</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-slate-800">
                <td className="px-2 py-2">+{row.phone}</td>
                <td>{row.packageName}</td>
                <td>{row.amount > 0 ? `TZS ${row.amount}` : 'Bure'}</td>
                <td>{row.status}</td>
                <td className="font-mono">{row.voucherToken || '-'}</td>
                <td>{when(row.createdAt)}</td>
                <td className="space-x-2">
                  {row.status === 'pending' ? (
                    <>
                      <button type="button" onClick={() => confirm(row.id)} className="rounded bg-emerald-700 px-2 py-1 text-xs">Confirm</button>
                      <button type="button" onClick={() => reject(row.id)} className="rounded bg-slate-700 px-2 py-1 text-xs">Reject</button>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { ListPanel, StatGrid } from '@/components/admin/list-panel';

function priceLabel(price: number) {
  if (!price) return 'Free';
  return `TZS ${price}`;
}

function statusLabel(status: string) {
  if (status === 'NOT_ON_ROUTER') return 'Not on router';
  if (status === 'UNUSED') return 'Unused';
  if (status === 'USED') return 'Used';
  if (status === 'DISABLED') return 'Cleared';
  return status;
}

function when(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
}

export default function SalesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ vouchers: 0, used: 0, unused: 0 });
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  async function load(query = q) {
    const response = await fetch(`/api/sales?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
    const body = await response.json();
    if (body.ok) {
      setRows(body.data || []);
      setCounts(body.counts || { vouchers: 0, used: 0, unused: 0 });
      setMsg('');
    } else setMsg(body.error || 'Could not load sales');
  }

  useEffect(() => { load(''); }, []);

  return (
    <div className="space-y-4">
      <StatGrid items={[
        { label: 'Vouchers', value: String(counts.vouchers) },
        { label: 'Used', value: String(counts.used) },
        { label: 'Not used yet', value: String(counts.unused) },
      ]} />
      <ListPanel
        title="Sales"
        description="Vouchers and the phone that used each code. Payment comes later with Logics Lipa."
        query={q}
        onQuery={setQ}
        onSearch={() => load(q)}
        onRefresh={() => { setQ(''); load(''); }}
        placeholder="Search code, package, or MAC"
        notice={msg}
        empty={rows.length === 0 ? 'No vouchers in this list.' : ''}
      >
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400">
              <th className="px-2 py-2">Code</th>
              <th>Package</th>
              <th>Price</th>
              <th>Status</th>
              <th>MAC</th>
              <th>IP</th>
              <th>Used at</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-slate-800">
                <td className="px-2 py-2 font-mono">{row.token}</td>
                <td>{row.package}</td>
                <td>{priceLabel(Number(row.price) || 0)}</td>
                <td>{statusLabel(row.status)}</td>
                <td>{row.mac || '-'}</td>
                <td>{row.ip || '-'}</td>
                <td>{when(row.usedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';

export default function PrintVouchersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState('Loading unused codes...');

  useEffect(() => {
    fetch('/api/tokens?status=unused', { cache: 'no-store' }).then(r => r.json()).then(body => {
      if (!body.ok) { setMsg(body.error || 'Could not load codes'); return; }
      setRows(body.data || []);
      setMsg('');
    }).catch(error => setMsg(error.message));
  }, []);

  return (
    <main className="min-h-screen bg-white p-8 text-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Unused voucher codes</h1>
        <button type="button" onClick={() => window.print()} className="rounded bg-blue-600 px-3 py-2 text-sm text-white print:hidden">Print or save as PDF</button>
      </div>
      {msg && <p>{msg}</p>}
      <table className="w-full border-collapse text-sm">
        <thead><tr><th className="border px-2 py-1 text-left">Code</th><th className="border px-2 py-1 text-left">Package</th><th className="border px-2 py-1 text-left">Status</th></tr></thead>
        <tbody>
          {rows.map(item => (
            <tr key={item.id}><td className="border px-2 py-1 font-mono">{item.token}</td><td className="border px-2 py-1">{item.profile}</td><td className="border px-2 py-1">{item.status === 'NOT_ON_ROUTER' ? 'Not on router' : 'Unused'}</td></tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

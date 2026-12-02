'use client';
import { useEffect, useState } from 'react';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function SettingsPage() {
  const [logs, setLogs] = useState<any>(null);
  const [status, setStatus] = useState<any>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    const [logBody, statusBody] = await Promise.all([
      fetch('/api/logs', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/router/status', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
    ]);
    setLogs(logBody);
    setStatus(statusBody);
  }

  useEffect(() => { load(); }, []);

  async function backup() {
    const response = await fetch('/api/router/backup', { method: 'POST', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json();
    setMsg(body.ok ? `Backup created: ${body.data?.name || 'ok'}` : (body.error || 'Backup failed'));
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  }

  const routerStatus = status?.data?.status || status?.status || 'Unknown';

  return (
    <div className="space-y-4 text-slate-100">
      <section>
        <h1 className="text-lg font-semibold">Settings</h1>
        <p className="text-sm text-slate-400">Router status, backup, and the administrator session.</p>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <h2 className="text-lg font-semibold">Router</h2>
          <div className="mt-3 space-y-1 text-sm text-slate-300">
            <div>Status: {routerStatus}</div>
            <div>API port: {process.env.NEXT_PUBLIC_MIKROTIK_PORT || 'Configured on the server'}</div>
            <div>Message: {status?.data?.message || status?.error || '-'}</div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={load} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Refresh</button>
            <button type="button" onClick={backup} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold">Create router backup</button>
          </div>
          {msg && <p className="mt-3 text-sm text-slate-300">{msg}</p>}
          <p className="mt-3 text-xs text-slate-400">Create a backup before changing the router. Credentials stay on the server.</p>
        </section>
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <h2 className="text-lg font-semibold">Administrator</h2>
          <p className="mt-3 text-sm text-slate-300">The admin login uses the server password hash and an HTTP-only session cookie.</p>
          <p className="mt-2 text-sm text-slate-400">To change the server admin password, replace ADMIN_PASSWORD_HASH and restart the server.</p>
          <button type="button" onClick={logout} className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold">Logout</button>
        </section>
      </div>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Router logs</h2>
          <button type="button" onClick={load} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Refresh</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">{logs?.data?.note || 'Router logs appear here when MikroTik answers.'}</p>
        {!logs?.ok ? <p className="mt-3 text-sm text-amber-200">{logs?.error || 'Logs unavailable until the router is linked.'}</p> : (
          <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-[#0b1628] p-3 text-xs text-slate-200">{JSON.stringify(logs.data?.routerLogs?.slice?.(0, 200) || logs.data?.routerLogs || [], null, 2)}</pre>
        )}
      </section>
    </div>
  );
}

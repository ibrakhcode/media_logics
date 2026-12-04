'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function SettingsPage() {
  const [form, setForm] = useState({
    businessName: '',
    wifiName: '',
    supportPhone: '',
    whatsappRequestNumber: '',
    whatsappGroupLink: '',
    helpText: '',
  });
  const [logs, setLogs] = useState<any>(null);
  const [status, setStatus] = useState<any>(null);
  const [ops, setOps] = useState({ portalWaitMax: 40, nightSpeedPercent: 50, paymentCallbackSecret: '', callbackUrl: '' });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const [settingsBody, logBody, statusBody, opsBody] = await Promise.all([
      fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/logs', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/router/status', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/ops', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
    ]);
    if (settingsBody?.ok) setForm({
      businessName: settingsBody.data.businessName || '',
      wifiName: settingsBody.data.wifiName || '',
      supportPhone: settingsBody.data.supportPhone || '',
      whatsappRequestNumber: settingsBody.data.whatsappRequestNumber || '',
      whatsappGroupLink: settingsBody.data.whatsappGroupLink || '',
      helpText: settingsBody.data.helpText || '',
    });
    setLogs(logBody);
    setStatus(statusBody);
    if (opsBody?.ok) setOps({
      portalWaitMax: Number(opsBody.data.portalWaitMax) || 40,
      nightSpeedPercent: Number(opsBody.data.nightSpeedPercent) || 50,
      paymentCallbackSecret: opsBody.data.paymentCallbackSecret || '',
      callbackUrl: opsBody.data.callbackUrl || '',
    });
  }

  useEffect(() => { load(); }, []);

  async function save() {
    setSaving(true);
    setMsg('');
    const response = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify(form),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setSaving(false);
    setMsg(body.ok ? 'Settings saved.' : (body.error || 'Save failed'));
  }

  async function saveOps() {
    setSaving(true);
    const response = await fetch('/api/ops', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({
        portalWaitMax: Number(ops.portalWaitMax),
        nightSpeedPercent: Number(ops.nightSpeedPercent),
        paymentCallbackSecret: ops.paymentCallbackSecret,
      }),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setSaving(false);
    setMsg(body.ok ? 'Ops settings saved.' : (body.error || 'Save failed'));
  }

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
        <h1 className="text-lg font-semibold">System configuration</h1>
        <p className="text-sm text-slate-400">Business, Wi-Fi, WhatsApp, branding, reports, backup, and admin session.</p>
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Business</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Business name
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.businessName} onChange={event => setForm({ ...form, businessName: event.target.value })} />
          </label>
          <label className="text-sm">Wi-Fi name (SSID)
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.wifiName} onChange={event => setForm({ ...form, wifiName: event.target.value })} />
          </label>
          <label className="text-sm">Support phone
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.supportPhone} onChange={event => setForm({ ...form, supportPhone: event.target.value })} />
          </label>
          <label className="text-sm">WhatsApp request number
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.whatsappRequestNumber} onChange={event => setForm({ ...form, whatsappRequestNumber: event.target.value })} />
          </label>
          <label className="text-sm md:col-span-2">WhatsApp group link
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.whatsappGroupLink} onChange={event => setForm({ ...form, whatsappGroupLink: event.target.value })} />
          </label>
          <label className="text-sm md:col-span-2">Help text
            <textarea className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" rows={3} value={form.helpText} onChange={event => setForm({ ...form, helpText: event.target.value })} />
          </label>
        </div>
        <button type="button" onClick={save} disabled={saving || !form.businessName || !form.wifiName} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save settings'}</button>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link href="/admin/branding" className="rounded-lg border border-slate-600 px-3 py-1.5">Portal branding</Link>
          <Link href="/admin/reports" className="rounded-lg border border-slate-600 px-3 py-1.5">Reports</Link>
        </div>
        {msg ? <p className="mt-3 text-sm text-slate-300">{msg}</p> : null}
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Hotspot ops</h2>
        <p className="mt-1 text-sm text-slate-400">Night speed 23:00-06:00 Africa/Dar es Salaam. HaloPesa PIN is never collected here. When you get a merchant API, they POST to the callback URL with the secret.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Portal wait limit
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={ops.portalWaitMax} onChange={event => setOps({ ...ops, portalWaitMax: Number(event.target.value) || 40 })} />
          </label>
          <label className="text-sm">Night speed percent
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={ops.nightSpeedPercent} onChange={event => setOps({ ...ops, nightSpeedPercent: Number(event.target.value) || 50 })} />
          </label>
          <label className="text-sm md:col-span-2">Payment callback secret
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={ops.paymentCallbackSecret} onChange={event => setOps({ ...ops, paymentCallbackSecret: event.target.value })} />
          </label>
        </div>
        <p className="mt-2 break-all text-xs text-slate-400">Callback URL: {ops.callbackUrl || '-'}</p>
        <button type="button" onClick={saveOps} disabled={saving} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">Save ops</button>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <h2 className="text-lg font-semibold">Router</h2>
          <div className="mt-3 space-y-1 text-sm text-slate-300">
            <div>Status: {routerStatus}</div>
            <div>Message: {status?.data?.message || status?.error || '-'}</div>
            <div className="text-slate-400">Vercel cannot log in to 192.168.1.1. Tokens and commands are pulled by MikroTik scripts.</div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={load} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Refresh</button>
            <button type="button" onClick={backup} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold">Create router backup</button>
            <a href="/api/backups/vouchers" className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Download vouchers CSV</a>
          </div>
          <p className="mt-3 text-xs text-slate-400">The MikroTik also saves logics-daily.backup every night at 03:00 on the router disk.</p>
        </section>
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <h2 className="text-lg font-semibold">Administrator</h2>
          <p className="mt-3 text-sm text-slate-300">Session cookie is HTTP-only. Portal look and logo are under Portal branding.</p>
          <button type="button" onClick={logout} className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold">Logout</button>
        </section>
      </div>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Router logs</h2>
          <button type="button" onClick={load} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Refresh</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">{logs?.data?.note || 'Router logs appear here when MikroTik answers.'}</p>
        {!logs?.ok ? <p className="mt-3 text-sm text-amber-200">{logs?.error || 'Logs unavailable from the cloud site.'}</p> : (
          <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-[#0b1628] p-3 text-xs text-slate-200">{JSON.stringify(logs.data?.routerLogs?.slice?.(0, 200) || logs.data?.routerLogs || [], null, 2)}</pre>
        )}
      </section>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function RouterConfigPage() {
  const [preview, setPreview] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessName, setBusinessName] = useState('LOGICS_MEDIA ENTERPRISES');
  const [wifiName, setWifiName] = useState('LOGICS_MEDIA_FREE_WIFI');
  const [nameMsg, setNameMsg] = useState('');

  useEffect(() => {
    fetch('/api/router/labels', { cache: 'no-store' }).then(r => r.json()).then(body => {
      if (body.ok) {
        if (body.data.businessName) setBusinessName(body.data.businessName);
        if (body.data.wifiName) setWifiName(body.data.wifiName);
      }
    }).catch(() => {});
  }, []);

  async function saveNames() {
    setNameMsg('');
    const response = await fetch('/api/router/labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ businessName, wifiName }),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setNameMsg(body.message || body.error || 'Saved');
  }

  async function post(path: string) {
    setLoading(true);
    setMsg('');
    try {
      const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() }, body: '{}' });
      const body = await response.json();
      if (!response.ok || body.ok === false) throw new Error(body.error || 'Failed');
      setPreview(body.data || body);
      setMsg(body.ok ? 'Completed. Review the output below.' : 'Review required');
    } catch (error: any) {
      setMsg(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function load() {
    setLoading(true);
    setMsg('');
    try {
      const response = await fetch('/api/router/configuration', { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok || body.ok === false) throw new Error(body.error || 'Failed');
      setPreview(body.data || body);
      setMsg('Configuration snapshot retrieved.');
    } catch (error: any) {
      setMsg(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 text-slate-100">
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h1 className="text-lg font-semibold">Business and Wi-Fi name</h1>
        <p className="mt-1 text-sm text-slate-400">These names are saved on this server and used by the portal.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Business name
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={businessName} onChange={event => setBusinessName(event.target.value)} />
          </label>
          <label className="text-sm">Wi-Fi name
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={wifiName} onChange={event => setWifiName(event.target.value)} />
          </label>
        </div>
        <button type="button" onClick={saveNames} disabled={!businessName || !wifiName} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">Save names</button>
        {nameMsg && <p className="mt-3 text-sm text-slate-300">{nameMsg}</p>}
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Router snapshot</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>Reads identity, interfaces, addresses, DHCP, bridges, hotspot, firewall, and DNS.</li>
          <li>Create a backup and review the output before applying a change.</li>
          <li>The WAN port is the one you choose in Add MikroTik. The hotspot is not bound to that port.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={load} disabled={loading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">Retrieve snapshot</button>
          <button type="button" onClick={() => post('/api/router/setup/preview')} disabled={loading} className="rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-50">Preview checklist</button>
          <button type="button" onClick={() => post('/api/router/backup')} disabled={loading} className="rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-50">Create backup</button>
          <button type="button" onClick={() => post('/api/router/setup/apply')} disabled={loading} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold disabled:opacity-50">Apply</button>
        </div>
        {msg && <p className="mt-3 text-sm text-amber-200">{msg}</p>}
        {preview && <pre className="mt-3 max-h-[500px] overflow-auto rounded-xl bg-[#0b1628] p-3 text-xs text-slate-200">{JSON.stringify(preview, null, 2)}</pre>}
      </section>
    </div>
  );
}

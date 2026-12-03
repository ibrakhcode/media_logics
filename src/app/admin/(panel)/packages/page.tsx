'use client';
import { useEffect, useState } from 'react';
import { showConfirm } from '@/lib/admin-dialog';
function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

const units = [
  { id: 'minute', label: 'Dakika' },
  { id: 'hour', label: 'Saa' },
  { id: 'day', label: 'Siku' },
  { id: 'week', label: 'Wiki' },
  { id: 'month', label: 'Mwezi' },
];

export default function PackagesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, portal: 0, private: 0 });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [trialLimit, setTrialLimit] = useState('once');
  const [form, setForm] = useState({
    name: 'Siku 1',
    duration: '1',
    durationUnit: 'day',
    price: '1500',
    speedMbps: '',
    dataGb: '',
    devices: '1',
    showOnPortal: true,
  });

  async function load() {
    const response = await fetch('/api/packages', { cache: 'no-store' });
    const body = await response.json();
    if (!body.ok) { setMsg(body.error || 'Could not load packages'); return; }
    setRows(body.data || []);
    setCounts(body.counts || { total: 0, portal: 0, private: 0 });
  }

  useEffect(() => { load(); }, []);

  async function createPackage() {
    setSaving(true);
    setMsg('');
    const response = await fetch('/api/packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({
        name: form.name,
        duration: Number(form.duration),
        durationUnit: form.durationUnit,
        price: Number(form.price),
        speedMbps: form.speedMbps ? Number(form.speedMbps) : null,
        dataGb: form.dataGb ? Number(form.dataGb) : null,
        devices: Number(form.devices),
        showOnPortal: form.showOnPortal,
        trialLimit: null,
      }),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setSaving(false);
    if (!body.ok) { setMsg(body.error || 'Save failed'); return; }
    setMsg('Package saved.');
    load();
  }

  async function createTrial() {
    setSaving(true);
    setMsg('');
    const response = await fetch('/api/packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({
        name: 'Majaribio',
        duration: 1,
        durationUnit: 'hour',
        price: 0,
        speedMbps: null,
        dataGb: null,
        devices: 1,
        showOnPortal: true,
        trialLimit,
      }),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setSaving(false);
    if (!body.ok) { setMsg(body.error || 'Save failed'); return; }
    setMsg('Trial package saved.');
    load();
  }

  async function remove(id: string) {
    const ok = await showConfirm('Delete this package?', 'Delete package', 'Delete', 'Cancel');
    if (!ok) return;
    const response = await fetch(`/api/packages/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json().catch(() => ({ ok: false }));
    if (!body.ok) { setMsg(body.error || 'Could not delete package'); return; }
    load();
  }

  async function togglePortal(item: any) {
    const response = await fetch(`/api/packages/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ showOnPortal: !item.showOnPortal }),
    });
    const body = await response.json().catch(() => ({ ok: false }));
    if (!body.ok) { setMsg(body.error || 'Could not update package'); return; }
    load();
  }

  const unitLabel = units.find(item => item.id === form.durationUnit)?.label || 'Siku';

  return (
    <div className="space-y-4 text-slate-100">
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Packages</h2>
        <p className="text-sm text-slate-400">{counts.total} package · {counts.portal} on portal · {counts.private} private</p>
        {rows.length === 0 ? <p className="mt-4 text-sm text-slate-400">No packages yet.</p> : (
          <div className="mt-4 overflow-x-auto">
            <div className="grid min-w-[720px] grid-cols-7 gap-2 px-2 text-xs text-slate-400"><span>Name</span><span>Kiasi</span><span>Mda</span><span>Mbps</span><span>GB</span><span>Portal</span><span>Actions</span></div>
            {rows.map(item => (
              <div key={item.id} className="grid min-w-[720px] grid-cols-7 items-center gap-2 border-t border-slate-800 px-2 py-3 text-sm">
                <span>{item.name}</span>
                <span>{item.price > 0 ? `TZS ${item.price}` : 'Bure'}</span>
                <span>{item.duration} {item.durationUnit === 'minute' ? 'dakika' : item.durationUnit === 'hour' ? 'saa' : item.durationUnit === 'day' ? 'siku' : item.durationUnit === 'week' ? 'wiki' : item.durationUnit === 'month' ? 'mwezi' : item.durationUnit}</span>
                <span>{item.speedMbps ? `${item.speedMbps} Mbps` : 'Bila kikomo'}</span>
                <span>{item.dataGb ? `${item.dataGb} GB` : 'Bila kikomo'}</span>
                <span>{item.showOnPortal ? <span className="rounded-full bg-emerald-900 px-2 py-1 text-xs text-emerald-200">On portal</span> : <span className="text-xs text-slate-400">Private</span>}</span>
                <span className="flex gap-2 text-xs">
                  <button type="button" onClick={() => togglePortal(item)} className="text-blue-300">{item.showOnPortal ? 'Make private' : 'On portal'}</button>
                  <button type="button" onClick={() => remove(item.id)} className="text-rose-300">Delete</button>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Kifurushi kipya</h2>
        <p className="text-sm text-slate-400">Weka jina, muda, bei na vikomo vya kifurushi.</p>
        <label className="mt-4 block text-sm">Jina</label>
        <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div>
            <label className="text-sm">Muda</label>
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} />
          </div>
          <div>
            <label className="text-sm">Kipimo</label>
            <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.durationUnit} onChange={e => setForm({ ...form, durationUnit: e.target.value })}>
              {units.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm">Bei</label>
            <div className="mt-1 flex overflow-hidden rounded-lg border border-slate-600">
              <span className="bg-[#13233d] px-3 py-2 text-sm">TZS</span>
              <input className="w-full bg-[#0b1628] px-3 py-2" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-blue-300">= {form.duration || '0'} {unitLabel}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div>
            <label className="text-sm">Kikomo cha kasi · si lazima</label>
            <div className="mt-1 flex overflow-hidden rounded-lg border border-slate-600">
              <input className="w-full bg-[#0b1628] px-3 py-2" placeholder="Acha wazi kwa bila kikomo" value={form.speedMbps} onChange={e => setForm({ ...form, speedMbps: e.target.value })} />
              <span className="bg-[#13233d] px-3 py-2 text-sm">Mbps</span>
            </div>
          </div>
          <div>
            <label className="text-sm">Kikomo cha data · si lazima</label>
            <div className="mt-1 flex overflow-hidden rounded-lg border border-slate-600">
              <input className="w-full bg-[#0b1628] px-3 py-2" placeholder="Acha wazi kwa bila kikomo" value={form.dataGb} onChange={e => setForm({ ...form, dataGb: e.target.value })} />
              <span className="bg-[#13233d] px-3 py-2 text-sm">GB</span>
            </div>
          </div>
          <div>
            <label className="text-sm">Vifaa kwa kodi moja</label>
            <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.devices} onChange={e => setForm({ ...form, devices: e.target.value })}>
              <option value="1">Kifaa 1</option>
              <option value="2">Vifaa 2</option>
              <option value="3">Vifaa 3</option>
              <option value="5">Vifaa 5</option>
              <option value="0">Bila kikomo</option>
            </select>
          </div>
        </div>
        <label className="mt-4 flex items-start gap-2 rounded-lg border border-slate-600 bg-[#0b1628] p-3 text-sm">
          <input type="checkbox" checked={form.showOnPortal} onChange={e => setForm({ ...form, showOnPortal: e.target.checked })} />
          <span>
            <span className="block font-medium">Onyesha kwenye ukurasa wa mteja</span>
            <span className="text-slate-400">Ondoa alama kwa kifurushi cha siri, kwa wateja maalum tu, hakitaonekana kwenye ukurasa wako wa malipo.</span>
          </span>
        </label>
        {msg && <p className="mt-3 text-sm text-slate-300">{msg}</p>}
        <button type="button" onClick={createPackage} disabled={saving || !form.name} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? 'Inahifadhi...' : '+ Unda kifurushi'}</button>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h2 className="text-lg font-semibold">Kifurushi cha majaribio · si lazima</h2>
        <p className="text-sm text-slate-400">Wateja wanaingia bila kulipa, mara moja kwa kila namba.</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#0b1628] p-4">
          <p className="max-w-xl text-sm text-slate-300">Unajaribu? Kifurushi cha majaribio kinamruhusu mteja kuingia bila kulipa, mara moja kwa kila namba ya simu.</p>
          <button type="button" onClick={createTrial} disabled={saving} className="rounded-lg border border-slate-600 px-4 py-2">Jaza haraka: kifurushi cha bure</button>
        </div>
        <label className="mt-4 block text-sm">Majaribio ya bure: mara ngapi</label>
        <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={trialLimit} onChange={e => setTrialLimit(e.target.value)}>
          <option value="once">Mara moja tu</option>
          <option value="day">Kila siku mara moja</option>
          <option value="week">Kila wiki mara moja</option>
          <option value="month">Kila mwezi mara moja</option>
        </select>
      </section>
    </div>
  );
}

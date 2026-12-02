'use client';
import { useEffect, useState } from 'react';
import { portalLooks } from '@/lib/portal-looks';

function csrf(){ return document.cookie.split('; ').find(c=>c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

const colors = ['#1D78FF', '#22C55E', '#F97316', '#A855F7', '#EC4899', '#111827'];

const empty = {
  businessName: '',
  portalHeading: '',
  welcomeMessage: '',
  ssid: '',
  logoUrl: '',
  primaryColor: '#1D78FF',
  secondaryColor: '#10243A',
  helpText: '',
  terms: '',
  supportPhone: '',
  look: 'classic',
  announcement: '',
  announcementDays: '7',
};

export default function BrandingPage(){
  const [form, setForm] = useState(empty);
  const [savedForm, setSavedForm] = useState(empty);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    fetch('/api/branding', { cache: 'no-store' }).then(r => r.json()).then(d => {
      if (!d.ok) { setMsg(d.error || 'Could not load branding'); return; }
      const b = d.data?.branding || {};
      const next = {
        businessName: b.businessName || '',
        portalHeading: b.portalHeading || '',
        welcomeMessage: b.welcomeMessage || '',
        ssid: b.ssid || '',
        logoUrl: b.logoUrl || '',
        primaryColor: b.primaryColor || '#1D78FF',
        secondaryColor: b.secondaryColor || '#10243A',
        helpText: b.helpText || '',
        terms: b.terms || '',
        supportPhone: b.supportPhone || '',
        look: b.look || 'classic',
        announcement: b.announcement || '',
        announcementDays: String(b.announcementDays ?? 7),
      };
      setForm(next);
      setSavedForm(next);
    }).catch(e => setMsg(e.message));
  }, []);

  function set(key: string, value: string) { setForm(prev => ({ ...prev, [key]: value })); }

  async function save() {
    setSaving(true); setMsg('');
    const r = await fetch('/api/branding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ ...form, announcementDays: Number(form.announcementDays) || 0 }),
    });
    const d = await r.json().catch(() => ({ ok: false, error: 'Save failed' }));
    setSaving(false);
    if (d.ok) {
      setSavedForm(form);
      setPreviewKey(key => key + 1);
    }
    setMsg(d.ok ? 'Branding saved on this server.' : (d.error || 'Save failed'));
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setMsg('');
    const body = new FormData();
    body.set('logo', file);
    const r = await fetch('/api/branding/logo', { method: 'POST', headers: { 'x-csrf-token': csrf() }, body });
    const d = await r.json().catch(() => ({ ok: false, error: 'Upload failed' }));
    if (!d.ok) { setMsg(d.error || 'Upload failed'); return; }
    set('logoUrl', d.data.logoUrl);
    setMsg('Logo saved.');
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const previewSrc = `/portal?preview=1&look=${encodeURIComponent(form.look)}&color=${encodeURIComponent(form.primaryColor)}&phone=${encodeURIComponent(form.supportPhone)}&name=${encodeURIComponent(form.businessName)}&logo=${encodeURIComponent(form.logoUrl)}&note=${encodeURIComponent(form.announcement)}&v=${previewKey}`;

  return (
    <div className="space-y-4 text-slate-100">
      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold">Muonekano wa ukurasa wa mteja</h1>
              <p className="text-sm text-slate-400">Hiki ndicho wateja wako wanaona kwenye ukurasa wa malipo.</p>
            </div>
            <span className={`rounded-full px-2 py-1 text-xs ${dirty ? 'bg-amber-500 text-slate-950' : 'bg-emerald-900 text-emerald-200'}`}>{dirty ? 'Haijahifadhiwa' : 'Imehifadhiwa'}</span>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <label className="text-sm">Jina la biashara
              <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.businessName} onChange={e => set('businessName', e.target.value)} />
            </label>
            <label className="text-sm">SSID / Wi-Fi
              <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.ssid} onChange={e => set('ssid', e.target.value)} />
            </label>
          </div>
          <div className="mt-5">
            <div className="text-sm font-medium">1. Mtindo wa ukurasa wa mteja <span className="font-normal text-slate-400">· huduma ni zile zile, muonekano tu ndio tofauti</span></div>
            <select className="mt-2 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.look} onChange={e => set('look', e.target.value)}>
              {portalLooks.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
          <div className="mt-5">
            <div className="text-sm font-medium">2. Nembo</div>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              <label className="rounded-lg border border-slate-700 bg-[#0b1628] p-3 text-sm">
                Pakia nembo
                <span className="mt-1 block text-xs text-slate-400">PNG au JPG, mraba, hadi 2MB</span>
                <input className="mt-2 block w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => uploadLogo(e.target.files?.[0])} />
              </label>
              <label className="text-sm">Au bandika kiungo cha nembo
                <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" placeholder="https://" value={form.logoUrl} onChange={e => set('logoUrl', e.target.value)} />
              </label>
            </div>
          </div>
          <div className="mt-5">
            <div className="text-sm font-medium">3. Rangi yako</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input className="h-10 w-14 rounded border border-slate-600 bg-transparent" type="color" value={form.primaryColor} onChange={e => set('primaryColor', e.target.value)} />
              <span className="rounded-lg border border-slate-600 px-2 py-1 font-mono text-xs">{form.primaryColor}</span>
              {colors.map(color => (
                <button key={color} type="button" aria-label={color} onClick={() => set('primaryColor', color)} className={`h-7 w-7 rounded-full border-2 ${form.primaryColor.toLowerCase() === color.toLowerCase() ? 'border-white' : 'border-transparent'}`} style={{ background: color }} />
              ))}
            </div>
          </div>
          <div className="mt-5">
            <div className="text-sm font-medium">4. Simu ya msaada <span className="font-normal text-slate-400">· wateja wataiona</span></div>
            <input className="mt-2 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" placeholder="07XX XXX XXX" value={form.supportPhone} onChange={e => set('supportPhone', e.target.value)} />
          </div>
          <label className="mt-5 block text-sm">Maelezo ya msaada
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.helpText} onChange={e => set('helpText', e.target.value)} />
          </label>
          <label className="mt-3 block text-sm">Masharti
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.terms} onChange={e => set('terms', e.target.value)} />
          </label>
          {msg && <p className="mt-4 text-sm text-slate-300">{msg}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50">{saving ? 'Inahifadhi...' : 'Hifadhi muonekano'}</button>
            <button type="button" onClick={() => { setForm(savedForm); setMsg(''); }} className="rounded-lg border border-slate-600 px-4 py-2">Rudisha</button>
            <span className="text-xs text-slate-400">Mabadiliko yanaonekana kwa wateja mara tu ukihifadhi.</span>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Hakiki ya ukurasa wa mteja</h2>
            <span className="text-xs text-emerald-300">Moja kwa moja</span>
          </div>
          <div className="mx-auto mt-4 h-[560px] w-[280px] overflow-hidden rounded-[28px] border border-slate-600 bg-white">
            <iframe key={previewSrc} title="Customer portal preview" src={previewSrc} className="h-full w-full" />
          </div>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => setPreviewKey(key => key + 1)} className="rounded-lg border border-slate-600 px-3 py-2 text-sm">Onyesha upya</button>
            <a href="/portal" className="rounded-lg border border-slate-600 px-3 py-2 text-sm">Fungua ukurasa</a>
          </div>
        </section>
      </div>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Tangazo kwa wateja</h2>
            <p className="text-sm text-slate-400">Ujumbe mfupi juu ya ukurasa wa malipo: ofa, matengenezo au namba ya msaada.</p>
          </div>
          <span className="text-xs text-slate-400">{form.announcement ? 'Tangazo limeandikwa' : 'Hakuna tangazo'}</span>
        </div>
        <label className="mt-4 block text-sm">Ujumbe
          <textarea className="mt-1 h-20 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.announcement} onChange={e => set('announcement', e.target.value)} />
        </label>
        <label className="mt-3 block max-w-xs text-sm">Muda (siku)
          <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={form.announcementDays} onChange={e => set('announcementDays', e.target.value)} />
        </label>
        <button type="button" onClick={save} disabled={saving} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50">{saving ? 'Inahifadhi...' : 'Hifadhi tangazo'}</button>
      </section>
    </div>
  );
}

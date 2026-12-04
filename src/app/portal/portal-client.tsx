'use client';
import { useEffect, useState } from 'react';
import { Wifi } from 'lucide-react';
import { Great_Vibes } from 'next/font/google';
import { portalIsLight, portalTheme } from '@/lib/portal-looks';
import { hexMD5 } from '@/lib/md5';

const script = Great_Vibes({ subsets: ['latin'], weight: '400' });
const HALO = '255614818024';

function chapPassword(token: string, chapId: string, chapChallenge: string) {
  return hexMD5(`${chapId}${token}${chapChallenge}`);
}

function mdaLabel(item: any) {
  const unit = String(item?.durationUnit || '');
  const label = unit === 'minute' ? 'dakika' : unit === 'hour' ? 'saa' : unit === 'day' ? 'siku' : unit === 'week' ? 'wiki' : unit === 'month' ? 'mwezi' : unit;
  return `${item?.duration || 0} ${label}`;
}

function packageLines(item: any) {
  return {
    mda: mdaLabel(item),
    amount: item?.price > 0 ? `TZS ${item.price}` : 'Bure',
    gb: item?.dataGb ? `${item.dataGb} GB` : 'Bila kikomo',
    mbps: item?.speedMbps ? `${item.speedMbps} Mbps` : 'Bila kikomo',
  };
}

export default function PortalClient({ params, branding, whatsapp, packages = [], preview = false, look }: any) {
  const theme = portalTheme(look);
  const [token, setToken] = useState(params.username || '');
  const [pickOpen, setPickOpen] = useState(false);
  const [payItem, setPayItem] = useState<any>(null);
  const [phone, setPhone] = useState('');
  const [payId, setPayId] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const [msg, setMsg] = useState(params.error ? `Router error: ${params.error}` : '');
  const [loading, setLoading] = useState(false);
  const waNumber = String(whatsapp.requestNumber || HALO).replace(/[^0-9]/g, '');

  function waText(item: any) {
    const lines = item ? packageLines(item) : null;
    return item
      ? `Hello, I need a Wi-Fi token.\nPackage: ${item.name}\nMda: ${lines.mda}\nKiasi: ${lines.amount}\nGB: ${lines.gb}\nMbps: ${lines.mbps}`
      : 'Hello, I need a Wi-Fi token.';
  }

  function waHref(item: any) {
    return `whatsapp://send?phone=${waNumber}&text=${encodeURIComponent(waText(item))}`;
  }

  function openWhatsApp(event: React.MouseEvent<HTMLAnchorElement>, item: any) {
    event.preventDefault();
    const app = waHref(item);
    const web = `https://wa.me/${waNumber}?text=${encodeURIComponent(waText(item))}`;
    window.location.href = app;
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') window.location.href = web;
    }, 1200);
  }

  useEffect(() => {
    if (!params.mac) return;
    fetch('/api/portal/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mac: params.mac, ip: params.ip || '', name: params.host || '' }),
    }).catch(() => {});
  }, [params.mac, params.ip, params.host]);

  useEffect(() => {
    if (!payId || !phone || payStatus === 'confirmed' || payStatus === 'rejected') return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/payments?id=${encodeURIComponent(payId)}&phone=${encodeURIComponent(phone)}`, { cache: 'no-store' });
      const body = await response.json().catch(() => ({}));
      if (!body.ok) return;
      setPayStatus(body.data.status);
      if (body.data.status === 'confirmed' && body.data.voucherToken) {
        setToken(body.data.voucherToken);
        setMsg(`Vocha: ${body.data.voucherToken}. Bonyeza Unganisha.`);
      }
      if (body.data.status === 'rejected') setMsg('Malipo hayajakubaliwa. Omba token kwa WhatsApp au jaribu tena.');
    }, 5000);
    return () => clearInterval(timer);
  }, [payId, phone, payStatus]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg('Validating token...'); setLoading(true);
    try {
      const vr = await fetch('/api/tokens/validate-public', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ token, mac: params.mac || '', ip: params.ip || '' }) });
      const vd = await vr.json().catch(()=>({ ok: false, error: 'Could not check the code' }));
      if (vd.ok === false) { setMsg(vd.error || 'Invalid token'); return; }

      const loginUrl = params.linkLoginOnly || params.linkLogin;
      if (!loginUrl) { setMsg('Open this page from the Wi-Fi login screen so the router can connect this phone.'); return; }

      const code = String(vd.token || token).trim();
      const form = document.createElement('form');
      form.method = 'post'; form.action = loginUrl; form.style.display='none';
      const add = (name:string, value:string) => { const i=document.createElement('input'); i.name=name; i.value=value; form.appendChild(i); };

      add('username', code);
      if (params.chapId && params.chapChallenge && !String(params.chapId).includes('$(')) add('password', chapPassword(code, params.chapId, params.chapChallenge));
      else add('password', code);
      add('dst', params.linkOrig || '');
      add('popup', 'true');
      document.body.appendChild(form);
      setMsg('Submitting to MikroTik for authentication...');
      form.submit();
    } catch (e:any) { setMsg(e.message || 'Failed'); }
    finally { setLoading(false); }
  }

  async function paid() {
    setMsg('');
    const response = await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: payItem.id, phone, mac: params.mac || '', ip: params.ip || '' }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.ok === false) { setMsg(body.error || 'Could not record payment'); return; }
    setPayId(body.data.id);
    setPayStatus('pending');
    setMsg('Subiri. Admin ataona pesa kwenye Revenue kisha vocha itaonekana hapa. Usitie PIN hapa.');
  }

  function closePay() {
    setPayItem(null);
    setPickOpen(false);
    setPayId('');
    setPayStatus('');
  }

  return (
    <div className="overflow-hidden rounded-[28px] border-4 border-white/80 bg-white text-slate-900 shadow-2xl">
      <div className="px-4 pb-3 pt-3 text-center" style={{ background: `linear-gradient(180deg, ${theme.header} 0%, ${theme.headerDeep} 100%)`, color: theme.ink }}>
        <div className="mx-auto mb-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-yellow-300 bg-[#0a2260]">
          {branding.logoUrl ? <img src={branding.logoUrl} alt={branding.businessName} className="h-6 w-6 object-contain" /> : <Wifi size={16} className="text-yellow-300" />}
        </div>
        <div className={`${script.className} text-3xl leading-none`}>Karibu</div>
        <h1 className="mt-0.5 text-2xl font-semibold lowercase leading-tight tracking-tight" style={{ color: theme.name }}>{branding.businessName}</h1>
        <div className="mx-auto mt-1.5 h-0.5 w-24 bg-yellow-400" />
        <p className="mt-1 text-[11px]" style={{ color: theme.ink, opacity: 0.9 }}>Tumia vocha baada ya kulipa kwa mkono</p>
      </div>
      <div className="px-3 pb-3 pt-2.5">
        <form onSubmit={submit} className="space-y-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium text-slate-600">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white"><Wifi size={12} /></span>
              Tumia vocha
            </div>
            <input className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900" value={token} onChange={event => setToken(event.target.value)} placeholder="Namba ya vocha" required />
          </div>
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2f6bff] px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            <Wifi size={14} />
            {loading ? 'Inaunganisha...' : 'Unganisha'}
          </button>
        </form>
        <div className="my-2 text-center text-[10px] tracking-[0.35em] text-slate-400">AU</div>
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] leading-snug text-amber-950">Kwa sasa hatuna integration ya kununua kifurushi moja kwa moja kwenye system. Lipia kwa mkono, kisha utapata access.</p>
        <button type="button" onClick={() => { setPickOpen(true); setPayItem(null); setPayId(''); setPayStatus(''); }} className="mt-2 w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white">Tazama vifurushi</button>
        {msg && <div className="mt-2 text-center text-xs text-slate-700">{msg}</div>}
        <div className="mt-3 border-t-4 border-yellow-400 pt-2 text-center text-[10px] text-slate-500">LOGICS MEDIA</div>
        {branding.supportPhone ? <div className="mt-1 text-center text-[11px] text-slate-500">Simu ya msaada: {branding.supportPhone}</div> : null}
        {!preview && (
          <div className="mt-1.5 space-y-1 text-center text-[10px] text-slate-500">
            <div>MAC: {params.mac || 'Unavailable'} · IP: {params.ip || 'Unavailable'}</div>
            {branding.helpText ? <div>Connection help: {branding.helpText}</div> : null}
            {branding.terms ? <div>Terms: {branding.terms}</div> : null}
          </div>
        )}
        <a className="mt-3 block text-center text-[11px] text-slate-500 underline" href={waHref(null)} onClick={event => openWhatsApp(event, null)}>Request token · WhatsApp +{waNumber}</a>
      </div>

      {pickOpen && !payItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 text-slate-900 shadow-2xl">
            <h2 className="text-center text-base font-semibold">Chagua kifurushi</h2>
            <p className="mt-2 text-center text-[11px] text-amber-900">Kwa sasa hatuna integration ya kununua kifurushi moja kwa moja kwenye system. Lipia kwa mkono, kisha utapata access.</p>
            <div className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto">
              {packages.length === 0 ? <p className="col-span-2 text-center text-xs text-slate-500">Hakuna kifurushi</p> : packages.map((item: any) => {
                const lines = packageLines(item);
                return (
                <button key={item.id} type="button" onClick={() => setPayItem(item)} className="rounded-xl px-2 py-3 text-left shadow-md" style={{ background: `linear-gradient(180deg, ${theme.tile} 0%, ${theme.tileDeep} 100%)`, color: portalIsLight(theme.tile) ? '#0f172a' : '#ffffff' }}>
                  <div className="truncate text-sm font-semibold">{item.name}</div>
                  <div className="mt-1 space-y-0.5 text-[10px] opacity-90">
                    <div>Mda: {lines.mda}</div>
                    <div>Kiasi: {lines.amount}</div>
                    <div>GB: {lines.gb}</div>
                    <div>Mbps: {lines.mbps}</div>
                  </div>
                </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setPickOpen(false)} className="mt-3 w-full rounded-lg border border-slate-200 py-2 text-sm">Funga</button>
            <a className="mt-2 block text-center text-[11px] text-slate-500 underline" href={waHref(null)} onClick={event => openWhatsApp(event, null)}>Request token</a>
          </div>
        </div>
      ) : null}

      {payItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 text-center text-slate-900 shadow-2xl">
            <h2 className="text-base font-semibold">Kifurushi</h2>
            <p className="mt-2 text-sm font-medium">{payItem.name}</p>
            <div className="mt-2 space-y-1 text-left text-sm text-slate-700">
              <div>Mda: {packageLines(payItem).mda}</div>
              <div>Kiasi: {packageLines(payItem).amount}</div>
              <div>GB: {packageLines(payItem).gb}</div>
              <div>Mbps: {packageLines(payItem).mbps}</div>
            </div>
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-left text-xs text-amber-950">Kwa sasa hatuna integration ya kununua kifurushi moja kwa moja kwenye system. Lipia kwa mkono (HaloPesa +{HALO}), kisha utapata access / vocha ya Unganisha.</p>
            <p className="mt-2 text-sm font-semibold">Ibrahim Msambwe</p>
            <p className="mt-1 text-xs text-slate-600">Tuma pesa kwa mkono kwa <strong>Ibrahim Msambwe</strong> namba <strong>+{HALO}</strong>. PIN ni kwenye simu yako, si hapa. Baada ya kulipa utapata vocha kisha Unganisha.</p>
            {payStatus === 'pending' ? <p className="mt-2 text-xs text-amber-700">Inasubiri admin ahakikishe malipo...</p> : null}
            {payStatus === 'confirmed' ? <p className="mt-2 text-xs text-emerald-700">Malipo yamepokelewa. Vocha imejaa. Unganisha.</p> : null}
            <a href={waHref(payItem)} onClick={event => openWhatsApp(event, payItem)} className="mt-3 block w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white">WhatsApp · lipia kwa mkono</a>
            <button type="button" onClick={() => payStatus ? closePay() : setPayItem(null)} className="mt-2 w-full rounded-lg border border-slate-200 py-2 text-sm">Rudi</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

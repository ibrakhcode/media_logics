'use client';
import { useState } from 'react';
import { Wifi } from 'lucide-react';
import { Great_Vibes } from 'next/font/google';
import { portalIsLight, portalTheme } from '@/lib/portal-looks';

const script = Great_Vibes({ subsets: ['latin'], weight: '400' });

function hexToBytes(hex: string) { const bytes = new Uint8Array(hex.length/2); for(let i=0;i<bytes.length;i++) bytes[i]=parseInt(hex.substr(i*2,2),16); return bytes; }
function bytesToHex(buf: ArrayBuffer) { return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join(''); }
async function md5Hex(msg: Uint8Array) { const hash = await crypto.subtle.digest('MD5' as any, msg as any).catch(()=>null); return hash ? bytesToHex(hash) : null; }

export default function PortalClient({ params, branding, whatsapp, packages = [], preview = false, look }: any) {
  const theme = portalTheme(look);
  const [token, setToken] = useState(params.username || '');
  const [packageId, setPackageId] = useState('');
  const [msg, setMsg] = useState(params.error ? `Router error: ${params.error}` : '');
  const [loading, setLoading] = useState(false);
  const waNumber = String(whatsapp.requestNumber || '255614818024').replace(/[^0-9]/g, '');
  const waGroup = whatsapp.groupLink || '#';
  const selected = packages.find((item: any) => item.id === packageId);

  function requestToken() {
    if (!selected) { setMsg('Choose a package first.'); return; }
    const price = selected.price > 0 ? `TZS ${selected.price}` : 'Bure';
    const text = `Hello, I need a Wi-Fi token.\nPackage: ${selected.name}\nPrice: ${price}\nDuration: ${selected.duration} ${selected.durationUnit}`;
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg('Validating token...'); setLoading(true);
    try {
      // Server-side validation (rate-limited) - informational only; MikroTik enforces access
      const vr = await fetch('/api/tokens/validate-public', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ token }) });
      const vd = await vr.json().catch(()=>({ ok: false, error: 'Could not check the code' }));
      if (vd.ok === false) { setMsg(vd.error || 'Invalid token'); return; }

      const loginUrl = params.linkLoginOnly || params.linkLogin;
      if (!vd.onRouter) { setMsg('This code is saved, but the router has not accepted it yet. The phone cannot connect until MikroTik is linked.'); return; }
      if (!loginUrl) { setMsg('Open this page from the Wi-Fi login screen so the router can connect this phone.'); return; }

      // Build form submission to MikroTik hotspot login
      const form = document.createElement('form');
      form.method = 'post'; form.action = loginUrl; form.style.display='none';
      const add = (name:string, value:string) => { const i=document.createElement('input'); i.name=name; i.value=value; form.appendChild(i); };

      let password = token;
      if (params.chapId && params.chapChallenge) {
        // HTTP-CHAP: response = MD5(chapId + password + chapChallenge)
        const id = hexToBytes(params.chapId);
        const chal = hexToBytes(params.chapChallenge);
        const pw = new TextEncoder().encode(token);
        const merged = new Uint8Array(id.length + pw.length + chal.length);
        merged.set(id,0); merged.set(pw,id.length); merged.set(chal,id.length+pw.length);
        const hash = await md5Hex(merged);
        if (hash) { password = hash; add('username', token); add('password', password); }
        else { setMsg('Browser cannot compute CHAP (MD5 unavailable). Enable PAP/plain password on hotspot login or use a compatible browser.'); return; }
      } else {
        add('username', token); add('password', token);
      }
      add('dst', params.linkOrig || '');
      add('popup', 'true');
      document.body.appendChild(form);
      setMsg('Submitting to MikroTik for authentication...');
      form.submit();
    } catch (e:any) { setMsg(e.message || 'Failed'); }
    finally { setLoading(false); }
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
        <p className="mt-1 text-[11px]" style={{ color: theme.ink, opacity: 0.9 }}>Chagua muda, lipa, unganishwa</p>
      </div>
      <div className="px-3 pb-3 pt-2.5">
        <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-800">
          <Wifi size={12} style={{ color: theme.tile }} />
          Chagua Kifurushi Chako
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {packages.length === 0 ? <span className="col-span-4 text-center text-xs text-slate-500">Hakuna kifurushi</span> : packages.map((item: any, index: number) => (
            <button key={item.id} type="button" onClick={() => setPackageId(item.id)} className={`min-w-0 rounded-xl px-1 py-1.5 shadow-md ${packageId === item.id ? 'ring-2 ring-yellow-300' : ''}`} style={{ background: `linear-gradient(180deg, ${theme.tile} 0%, ${theme.tileDeep} 100%)`, color: portalIsLight(theme.tile) ? '#0f172a' : '#ffffff' }}>
              <div className="text-xl font-bold leading-none">{index + 1}</div>
              <div className="mt-0.5 truncate text-[10px] leading-tight">{item.name}</div>
              <span className="mt-1 inline-block max-w-full truncate rounded-full bg-yellow-400 px-1.5 py-0.5 text-[9px] font-bold text-slate-900">{item.price > 0 ? `TZS ${item.price}` : 'FREE'}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={requestToken} className="mt-2 w-full rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Omba token kwa WhatsApp +{waNumber}</button>
        <div className="my-1.5 text-center text-[10px] tracking-[0.35em] text-slate-400">AU</div>
        <form onSubmit={submit} className="space-y-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium text-slate-600">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white"><Wifi size={12} /></span>
              Namba ya simu au vocha
            </div>
            <input className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900" value={token} onChange={event => setToken(event.target.value)} placeholder="Vocha au namba ya simu" required />
          </div>
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2f6bff] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            <Wifi size={14} />
            {loading ? 'Inaunganisha...' : 'Unganisha'}
          </button>
        </form>
        {msg && <div className="mt-2 text-center text-xs text-slate-700">{msg}</div>}
        <div className="mt-2 border-t-4 border-yellow-400 pt-1 text-center text-[10px] text-slate-500">LOGICS MEDIA</div>
        {branding.supportPhone ? <div className="mt-1 text-center text-[11px] text-slate-500">Simu ya msaada: {branding.supportPhone}</div> : null}
        {!preview && (
          <div className="mt-1.5 space-y-1 text-center text-[10px] text-slate-500">
            <div>MAC: {params.mac || 'Unavailable'} · IP: {params.ip || 'Unavailable'}</div>
            <div className="flex gap-1.5">
              <a className={`block flex-1 rounded-md px-2 py-1 text-center font-medium text-white ${waGroup === '#' ? 'pointer-events-none bg-slate-400' : 'bg-green-600'}`} href={waGroup} target="_blank" rel="noreferrer">Join WhatsApp Group</a>
              <button type="button" onClick={requestToken} className="block flex-1 rounded-md border border-slate-300 px-2 py-1 text-center font-medium text-slate-700">Request Wi-Fi Token</button>
            </div>
            {branding.helpText ? <div>Connection help: {branding.helpText}</div> : null}
            {branding.terms ? <div>Terms: {branding.terms}</div> : null}
          </div>
        )}
      </div>
    </div>
  );
}

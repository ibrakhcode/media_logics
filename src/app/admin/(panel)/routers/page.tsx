'use client';
import { useEffect, useState } from 'react';
import { Wifi } from 'lucide-react';
import { ROUTER_MODELS } from '@/lib/mikrotik/models';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function RoutersPage() {
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState('');
  const [wifiName, setWifiName] = useState('');
  const [namesReady, setNamesReady] = useState(false);
  const [wanPort, setWanPort] = useState(1);
  const [model, setModel] = useState('hap-wlan');
  const [portalUrl, setPortalUrl] = useState('');
  const [script, setScript] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') setPortalUrl(window.location.origin);
    fetchStatus();
    fetch('/api/router/labels', { cache: 'no-store' }).then(r => r.json()).then(body => {
      if (body.ok) {
        setBusinessName(body.data?.businessName || 'LOGICS_MEDIA ENTERPRISES');
        setWifiName(body.data?.wifiName || 'LOGICS_MEDIA_FREE_WIFI');
      }
      setNamesReady(true);
    }).catch(() => setNamesReady(true));
    function onCancel() {
      setStep(1);
      setScript('');
      setMsg('');
      setError('');
      setCopied(false);
    }
    window.addEventListener('lm-cancel-order', onCancel);
    return () => window.removeEventListener('lm-cancel-order', onCancel);
  }, []);

  async function fetchStatus() {
    try {
      const response = await fetch('/api/router/status', { cache: 'no-store' });
      const body = await response.json();
      const next = body.data || body;
      setStatus(next);
      if (next?.status === 'connected') setStep(current => current === 1 ? 4 : current);
    } catch {}
  }

  async function saveNames() {
    setError('');
    const response = await fetch('/api/router/labels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
      body: JSON.stringify({ businessName, wifiName }),
    });
    const body = await response.json().catch(() => ({ ok: false, error: 'Could not save the names' }));
    if (!response.ok || !body.ok) { setError(body.error || 'Could not save the names'); return; }
    setStep(2);
  }

  async function generate() {
    setGenLoading(true); setError(''); setMsg(''); setCopied(false);
    try {
      const response = await fetch('/api/router/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
        body: JSON.stringify({ businessName, wifiName, routerIp: status?.config?.host || '', portalUrl, apiPort: Number(status?.config?.port) || 8728, wanPort, model }),
      });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error || 'Failed to generate command');
      setScript(body.data.command || body.data.script);
      setMsg('Command generated. Paste this one line in Winbox, New Terminal. The router downloads the full setup from this app.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGenLoading(false);
    }
  }

  async function connectFromEnv() {
    setConnecting(true); setError(''); setMsg('');
    try {
      const response = await fetch('/api/router/connect', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() }, body: JSON.stringify({}) });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error || 'Router did not accept the connection.');
      setMsg(body.message || 'Router accepted the connection.');
      await fetchStatus();
      setStep(4);
    } catch (err: any) {
      setError(err.message || 'Connection failed');
      await fetchStatus();
      setStep(4);
    } finally {
      setConnecting(false);
    }
  }

  async function copyScript() {
    if (!script) return;
    try { await navigator.clipboard.writeText(script); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  const connected = status?.status === 'connected';
  const online = status?.online === true;
  const steps = [
    { n: 1, title: 'Identity', sub: step === 1 ? 'Hatua ya sasa' : 'Saved' },
    { n: 2, title: 'Provision', sub: script ? 'Command ready' : 'Inafuata' },
    { n: 3, title: 'Services', sub: 'Voucher access' },
    { n: 4, title: 'Done', sub: online ? 'Online' : connected ? 'Offline' : 'Imesajiliwa' },
  ];

  return (
    <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5 text-slate-100">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-600/20 p-2 text-blue-300"><Wifi size={18} /></div>
          <div>
            <h1 className="text-lg font-semibold">Link a MikroTik</h1>
            <p className="text-sm text-slate-400">Register the router, paste the one-line command, then verify the link.</p>
          </div>
        </div>
        <button type="button" onClick={() => { setStep(1); setScript(''); setMsg(''); setError(''); }} className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm">Cancel</button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-4">
        {steps.map(item => (
          <button key={item.n} type="button" onClick={() => setStep(item.n)} className="flex items-center gap-2 text-left">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${step === item.n ? 'bg-blue-600' : item.n < step ? 'bg-emerald-600' : 'bg-slate-700'}`}>{item.n}</span>
            <span>
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="block text-xs text-slate-400">{item.sub}</span>
            </span>
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Jina la mahali · Location name</label>
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={businessName} onChange={e => setBusinessName(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium">Jina la WiFi · WiFi name (SSID)</label>
            <input className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={wifiName} onChange={e => setWifiName(e.target.value)} />
            <p className="mt-1 text-xs text-slate-400">Hili ndilo jina wateja wanaloliona kwenye simu zao.</p>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Hatua 1 kati ya 4</span>
            <button type="button" onClick={saveNames} disabled={!namesReady || !businessName || !wifiName} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50">Endelea · Continue</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Waya wa intaneti umeingia mlango upi? · Which port is the internet cable in?</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map(port => (
                <button key={port} type="button" onClick={() => setWanPort(port)} className={`rounded-lg px-3 py-1.5 text-sm ${wanPort === port ? 'bg-blue-600' : 'bg-slate-800'}`}>Port {port}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Aina ya router yako · Your router model</label>
            <select className="mt-1 w-full max-w-md rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={model} onChange={e => setModel(e.target.value)}>
              {ROUTER_MODELS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
            <p className="mt-1 text-xs text-slate-400">The command uses this model for the Wi-Fi interface and keeps the internet cable on ether{wanPort}.</p>
          </div>
          <textarea readOnly className="h-36 w-full rounded-xl bg-[#07111f] p-3 font-mono text-xs text-emerald-300" value={script} placeholder="Generate the command after you choose the port and model." />
          {script && (
            <div className="rounded-xl border border-slate-700 bg-[#0b1628] p-4 text-sm text-slate-300">
              <div className="font-semibold text-slate-100">Maelekezo</div>
              <p className="mt-2">1. Plug the internet cable into port {wanPort}.</p>
              <p>2. Open Winbox, New Terminal. Log in as admin and press Enter for a blank password. A new router may use the password printed on its sticker. This page does not ask for a username or password.</p>
              <p>3. Paste the command once and press Enter. The terminal prints LOGICS: inaanza, downloads the setup, and creates the API user, Wi-Fi, and hotspot.</p>
              <p className="mt-2 text-xs text-slate-400">Keep this server running until the import finishes. If the terminal says LOGICS E1, the internet cable is not in port {wanPort}. If nothing happens on a new RouterOS 7 router, paste /system/device-mode/update fetch=yes scheduler=yes hotspot=yes, power the router off and on within 5 minutes, then paste the command again.</p>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => setStep(1)} className="rounded-lg border border-slate-600 px-4 py-2">Nyuma · Back</button>
            <div className="flex gap-2">
              <button type="button" onClick={generate} disabled={genLoading} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50">{genLoading ? 'Inatengeneza...' : 'Tengeneza amri · Generate script'}</button>
              <button type="button" onClick={copyScript} disabled={!script} className="rounded-lg border border-slate-600 px-4 py-2 disabled:opacity-50">{copied ? 'Copied' : 'Copy'}</button>
              <button type="button" onClick={() => setStep(3)} disabled={!script} className="rounded-lg bg-slate-700 px-4 py-2 disabled:opacity-50">Endelea</button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="mt-6 space-y-3">
          <Service title="Vocha / lipa-kisha-tumia" detail="Customers connect with a code from Packages and Vouchers." state="ON" />
          <p className="text-sm text-slate-400">After the terminal finishes the import, click verify. You do not type a router username or password. The downloaded script already created the API user.</p>
          <div className="flex justify-between">
            <button type="button" onClick={() => setStep(2)} className="rounded-lg border border-slate-600 px-4 py-2">Nyuma · Back</button>
            <button type="button" onClick={connectFromEnv} disabled={connecting} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50">{connecting ? 'Verifying...' : 'Verify link · Endelea'}</button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="mt-6 text-center">
          <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${online ? 'bg-emerald-900 text-emerald-300' : 'bg-amber-950 text-amber-200'}`}>{online ? '✓' : '…'}</div>
          <h2 className="mt-3 text-lg font-semibold">{businessName || status?.report?.identity || 'Router'} {online ? 'is online' : 'is offline'}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            {online
              ? 'The router answers on the network. Customers can open the portal.'
              : 'The router does not answer right now. The saved details stay on this page.'}
          </p>
          <div className="mx-auto mt-4 grid max-w-lg gap-1 text-left text-sm">
            <div>Status: <span className={online ? 'text-emerald-300' : 'text-amber-200'}>{online ? 'Online' : 'Offline'}</span></div>
            <div>Identity: {status?.report?.identity || status?.identity?.name || businessName || 'Unavailable'}</div>
            <div>RouterOS: {status?.report?.version || status?.resource?.version || 'Unavailable'}</div>
            <div>Board: {status?.report?.board || 'Unavailable'}</div>
            <div>Host: {status?.config?.host ? `${status.config.host}:${status.config.port}` : 'Unavailable'}</div>
          </div>
          <div className="mt-4 flex justify-center gap-2">
            <a href="/admin" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold">Nenda kwenye dashibodi</a>
            <button type="button" onClick={connectFromEnv} disabled={connecting} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">{connecting ? 'Verifying...' : 'Verify again'}</button>
          </div>
        </div>
      )}

      {msg && <p className="mt-4 text-sm text-emerald-300">{msg}</p>}
      {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}
    </div>
  );
}

function Service({ title, detail, state }: { title: string; detail: string; state: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#0b1628] px-4 py-3">
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-sm text-slate-400">{detail}</div>
      </div>
      <span className="rounded-full bg-emerald-900 px-2 py-1 text-xs text-emerald-200">{state}</span>
    </div>
  );
}

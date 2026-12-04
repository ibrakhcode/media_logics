'use client';
import { useEffect, useState } from 'react';
import { showConfirm } from '@/lib/admin-dialog';

function csrf() { return document.cookie.split('; ').find(c => c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

const formats = [
  { id: 'CODE6', label: 'Herufi na namba · RYCSVD' },
  { id: 'PIN6', label: 'Namba tu · 244175' },
  { id: 'LOG-XXXX-XXXX', label: 'LOG-XXXX-XXXX' },
];

const sizes = [
  { id: 'small', label: 'Ndogo · 54x27mm', perPage: 27 },
  { id: 'ticket', label: 'Tiketi · 56x34mm', perPage: 24 },
  { id: 'card', label: 'Kadi · 86x54mm', perPage: 10 },
  { id: 'large', label: 'Kubwa · 105x65mm', perPage: 8 },
];

const styles = [
  { id: 'kawaida', label: 'Kawaida' },
  { id: 'kadi', label: 'Kadi' },
  { id: 'rahisi', label: 'Rahisi' },
  { id: 'nembo', label: 'Nembo' },
  { id: 'tiketi', label: 'Tiketi' },
  { id: 'usiku', label: 'Usiku' },
  { id: 'maelekezo', label: 'Maelekezo' },
  { id: 'freshi', label: 'Freshi' },
  { id: 'visanduku', label: 'Visanduku' },
  { id: 'okoa', label: 'Okoa wino (nyeusi tu)' },
];

export default function TokensPage() {
  const [packages, setPackages] = useState<any[]>([]);
  const [tokens, setTokens] = useState<any[]>([]);
  const [counts, setCounts] = useState({ generated: 0, used: 0, active: 0, cleared: 0 });
  const [filter, setFilter] = useState('all');
  const [packageId, setPackageId] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [format, setFormat] = useState('CODE6');
  const [size, setSize] = useState('small');
  const [style, setStyle] = useState('kawaida');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<any[]>([]);
  const [shown, setShown] = useState(12);

  async function loadPackages() {
    const packageRes = await fetch('/api/packages', { cache: 'no-store' }).then(r => r.json());
    if (!packageRes.ok) return;
    setPackages(packageRes.data || []);
    setPackageId(current => current || packageRes.data?.[0]?.id || '');
  }

  async function load(nextFilter = filter) {
    const tokenRes = await fetch(`/api/tokens?status=${nextFilter}`, { cache: 'no-store' }).then(r => r.json());
    if (tokenRes.ok) {
      setTokens(tokenRes.data || []);
      if (tokenRes.counts) setCounts(tokenRes.counts);
      if (tokenRes.warning) setMsg(current => current.includes('not on the router') ? current : tokenRes.warning);
    } else setMsg(tokenRes.error || 'Could not load vouchers');
  }

  useEffect(() => { loadPackages(); load('all'); }, []);

  const selected = packages.find(item => item.id === packageId);
  const perPage = sizes.find(item => item.id === size)?.perPage || 27;
  const pages = Math.max(1, Math.ceil(quantity / perPage));
  const previewCode = created[0]?.token || (format === 'PIN6' ? '482913' : format === 'LOG-XXXX-XXXX' ? 'LOG-AB12-CD34' : 'RYCSVD');

  async function generate() {
    setLoading(true);
    setMsg('');
    try {
      const response = await fetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf() },
        body: JSON.stringify({ packageId, quantity, format }),
      });
      const body = await response.json().catch(() => ({ ok: false, error: 'Voucher creation failed' }));
      if (!body.ok) { setMsg(body.error || 'Voucher creation failed'); return; }
      setCreated(body.data || []);
      setMsg(body.warning || `Saved ${body.data?.length || 0} voucher code(s) in the list above.`);
      load(filter);
    } catch {
      setMsg('Voucher creation failed');
    } finally {
      setLoading(false);
    }
  }

  async function action(id: string, name: string) {
    if (name === 'delete') {
      const ok = await showConfirm('Delete this voucher?', 'Delete voucher', 'Delete', 'Cancel');
      if (!ok) return;
    }
    const url = name === 'delete' ? `/api/tokens/${id}` : `/api/tokens/${id}/${name}`;
    const response = await fetch(url, { method: name === 'delete' ? 'DELETE' : 'POST', headers: { 'x-csrf-token': csrf() } });
    const body = await response.json().catch(() => ({ ok: false, error: 'Failed' }));
    if (!body.ok) { setMsg(body.error || 'Failed'); return; }
    load(filter);
  }

  async function shareVoucher(item: { token?: string; profile?: string; price?: number }) {
    const token = String(item.token || '');
    if (!token) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b1628';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, canvas.width, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('LOGICS_MEDIA', 32, 48);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(String(item.profile || 'Hotspot'), 32, 130);
    ctx.fillText(`TZS ${item.price ?? 0}`, 32, 160);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px monospace';
    ctx.fillText(token, 32, 240);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText('ibrah_logics Free Wifi  ·  pay then Unganisha', 32, 310);
    const blob: Blob = await new Promise(resolve => canvas.toBlob(file => resolve(file as Blob), 'image/png'));
    const file = new File([blob], `vocha-${token}.png`, { type: 'image/png' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Vocha', text: token });
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `vocha-${token}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
    window.open(`https://wa.me/255614818024?text=${encodeURIComponent(`Vocha ${token}`)}`, '_blank');
  }

  function downloadFile() {
    const lines = ['code\tpackage\tprice', ...created.map((item: any) => `${item.token}\t${item.profile}\t${item.price || 0}`)];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'logics-vouchers.txt';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const total = counts.generated || 0;
  const activeShare = total ? Math.round((counts.active / total) * 100) : 0;
  const usedShare = total ? Math.round((counts.used / total) * 100) : 0;
  const visible = tokens.slice(0, shown);

  return (
    <div className="space-y-4 text-slate-100">
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Stat label="Generated" value={counts.generated} />
          <Stat label="Used" value={counts.used} />
          <Stat label="Active" value={counts.active} />
          <Stat label="Cleared" value={counts.cleared} />
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="flex h-full">
            <div className="bg-emerald-500" style={{ width: `${activeShare}%` }} />
            <div className="bg-amber-500" style={{ width: `${usedShare}%` }} />
          </div>
        </div>
        <p className="mt-1 text-right text-xs text-slate-400">of {total} generated</p>
      </section>
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-2 font-semibold">Vouchers</h2>
          {['all', 'active', 'used', 'cleared'].map(item => (
            <button key={item} type="button" onClick={() => { setFilter(item); setShown(12); load(item); }} className={`rounded-full px-3 py-1 text-xs ${filter === item ? 'bg-blue-600' : 'bg-slate-800'}`}>
              {item === 'all' ? `All ${counts.generated}` : item === 'active' ? `Active ${counts.active}` : item === 'used' ? `Used ${counts.used}` : `Cleared ${counts.cleared}`}
            </button>
          ))}
          <button type="button" onClick={() => window.open('/admin/tokens/print', '_blank')} className="ml-auto rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold">Download unused ({counts.active}) as PDF</button>
        </div>
        <div className="grid grid-cols-4 px-2 text-xs text-slate-400"><span>Code</span><span>Package</span><span>Status</span><span>Created</span></div>
        {visible.length === 0 ? <p className="px-2 py-6 text-sm text-slate-400">No vouchers in this list.</p> : visible.map(item => (
          <div key={item.id} className="grid grid-cols-4 items-center border-t border-slate-800 px-2 py-2 text-sm">
            <span className="font-mono">{item.token}</span>
            <span>{item.profile}</span>
            <span><StatusPill status={item.status} /></span>
            <span className="flex items-center justify-between gap-2">{item.meta?.createdAt ? new Date(item.meta.createdAt).toLocaleDateString() : '-'}
              <span className="space-x-2 text-xs text-blue-300">
                <button type="button" onClick={() => shareVoucher(item)}>Share</button>
                <button type="button" onClick={() => action(item.id, 'disable')}>Disable</button>
                <button type="button" onClick={() => action(item.id, 'enable')}>Enable</button>
                <button type="button" onClick={() => action(item.id, 'delete')}>Delete</button>
              </span>
            </span>
          </div>
        ))}
        {tokens.length > shown && <button type="button" onClick={() => setShown(tokens.length)} className="mt-3 w-full text-center text-sm text-blue-300">Read more ({tokens.length - shown} more)</button>}
        {msg && <p className="mt-3 text-sm text-amber-200">{msg}</p>}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold">Tengeneza vocha</h2>
              <p className="text-sm text-slate-400">Chagua kifurushi, idadi na muundo wa kuchapisha.</p>
            </div>
            {created.length > 0 && (
              <div className="flex gap-2">
                <button type="button" onClick={() => shareVoucher(created[0])} className="rounded-full border border-slate-500 px-3 py-1 text-xs">Share image</button>
                <button type="button" onClick={downloadFile} className="rounded-full bg-emerald-700 px-3 py-1 text-xs">Vocha mpya</button>
              </div>
            )}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-sm">Kifurushi</label>
              <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={packageId} onChange={e => setPackageId(e.target.value)}>
                <option value="">Chagua kifurushi</option>
                {packages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm">Idadi</label>
              <div className="mt-1 flex overflow-hidden rounded-lg border border-slate-600">
                <button type="button" className="px-3" onClick={() => setQuantity(q => Math.max(1, q - 1))}>-</button>
                <input className="w-full bg-[#0b1628] text-center" value={quantity} onChange={e => setQuantity(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} />
                <button type="button" className="px-3" onClick={() => setQuantity(q => Math.min(100, q + 1))}>+</button>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="text-slate-400">Haraka:</span>
            {[10, 25, 50, 100].map(n => (
              <button key={n} type="button" onClick={() => setQuantity(n)} className={`rounded-full px-3 py-1 ${quantity === n ? 'bg-white text-slate-900' : 'bg-slate-800'}`}>{n}</button>
            ))}
          </div>
          <label className="mt-4 block text-sm">Muundo wa kodi</label>
          <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={format} onChange={e => setFormat(e.target.value)}>
            {formats.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <p className="mt-1 text-xs text-slate-400">Inahusu vocha mpya tu, kodi zilizokwisha tolewa hazibadiliki.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-sm">Ukubwa wa kuchapisha</label>
              <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={size} onChange={e => setSize(e.target.value)}>
                {sizes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm">Mtindo</label>
              <select className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2" value={style} onChange={e => setStyle(e.target.value)}>
                {styles.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
          </div>
          <button type="button" onClick={generate} disabled={loading || !packageId} className="mt-5 w-full rounded-lg bg-blue-600 py-3 font-semibold disabled:opacity-50">{loading ? 'Inatengeneza...' : `+ Tengeneza vocha ${quantity}`}</button>
        </section>
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
            <div className="flex items-center justify-between text-sm"><h2 className="font-semibold">Hakiki ya vocha</h2><span className="text-slate-400">{sizes.find(item => item.id === size)?.label}</span></div>
            <div className={`mx-auto mt-4 w-64 border p-4 text-center ${style === 'usiku' ? 'border-slate-600 bg-slate-950 text-white' : style === 'okoa' ? 'border-black bg-white text-black' : style === 'kadi' ? 'rounded-2xl border-blue-300 bg-blue-50 text-slate-900' : 'rounded-xl border-dashed border-slate-500 bg-white text-slate-900'}`}>
              {style !== 'rahisi' && <div className={`rounded py-1 text-sm font-semibold ${style === 'okoa' ? 'bg-black text-white' : 'bg-blue-600 text-white'}`}>LOGICS_MEDIA</div>}
              <div className="mt-3 text-xs opacity-70">TZS {selected?.price ?? 0}</div>
              <div className={`mt-1 font-bold ${style === 'visanduku' ? 'border border-current px-2 py-2 text-xl tracking-[0.2em]' : 'text-2xl tracking-[0.25em]'}`}>{previewCode}</div>
              {style !== 'rahisi' && <div className="mt-3 text-[10px] opacity-60">LOGICS_MEDIA hotspot voucher</div>}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
            <h2 className="font-semibold">Muhtasari</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <Row label="Idadi ya vocha" value={String(quantity)} />
              <Row label="Kifurushi" value={selected?.name || '—'} />
              <Row label="Kurasa za A4" value={String(pages)} />
              <Row label="Kwa ukurasa" value={String(perPage)} />
              <Row label="Thamani jumla" value={`TZS ${(selected?.price || 0) * quantity}`} />
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between"><dt className="text-slate-400">{label}</dt><dd>{value}</dd></div>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-[#0b1628] px-3 py-2"><div className="text-xs text-slate-400">{label}</div><div className="text-2xl font-semibold">{value}</div></div>;
}

function StatusPill({ status }: { status: string }) {
  const label = status === 'NOT_ON_ROUTER' ? 'Not on router' : status === 'UNUSED' || status === 'ACTIVE' ? 'Unused' : status === 'USED' ? 'Used' : status === 'DISABLED' ? 'Cleared' : status;
  const tone = status === 'USED' ? 'bg-amber-900 text-amber-100' : status === 'DISABLED' ? 'bg-slate-700 text-slate-200' : status === 'NOT_ON_ROUTER' ? 'bg-rose-950 text-rose-200' : 'bg-emerald-900 text-emerald-200';
  return <span className={`rounded-full px-2 py-1 text-xs ${tone}`}>{label}</span>;
}

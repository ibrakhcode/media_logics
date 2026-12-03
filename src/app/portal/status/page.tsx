'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function StatusBody() {
  const search = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('Loading...');

  async function load() {
    const mac = search.get('mac') || '';
    const user = search.get('user') || search.get('username') || '';
    const response = await fetch(`/api/portal/usage?mac=${encodeURIComponent(mac)}&user=${encodeURIComponent(user)}`, { cache: 'no-store' });
    const body = await response.json().catch(() => ({}));
    if (!body.ok) { setMsg(body.error || 'Could not load usage'); return; }
    setData(body.data);
    setMsg('');
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [search]);

  const left = Number(data?.remainingMs);
  const leftLabel = !Number.isFinite(left)
    ? '-'
    : left <= 0
      ? 'Ended'
      : left >= 86400000
        ? `${Math.floor(left / 86400000)}d ${Math.floor((left % 86400000) / 3600000)}h left`
        : left >= 3600000
          ? `${Math.floor(left / 3600000)}h ${Math.floor((left % 3600000) / 60000)}m left`
          : `${Math.max(0, Math.floor(left / 60000))}m left`;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0b1628] px-4 text-slate-100">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0f1c33] p-5">
        <h1 className="text-lg font-semibold">Your Wi-Fi</h1>
        {msg ? <p className="mt-3 text-sm text-amber-200">{msg}</p> : (
          <div className="mt-4 space-y-2 text-sm">
            <div>Package: {data.package || '-'}</div>
            <div>Token: {data.token || '-'}</div>
            <div>Status: {data.status}</div>
            <div>Time left: {leftLabel}</div>
            <div>Used: {data.usedMb || 0} MB</div>
            <div>Live speed: {data.liveMbps || 0} Mbps</div>
            <div>Package speed: {data.speedMbps ? `${data.speedMbps} Mbps` : '-'}</div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function PortalStatusPage() {
  return (
    <Suspense fallback={<main className="flex min-h-dvh items-center justify-center bg-[#0b1628] text-slate-100">Loading...</main>}>
      <StatusBody />
    </Suspense>
  );
}

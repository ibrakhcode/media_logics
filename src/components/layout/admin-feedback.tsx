'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function AdminFeedback() {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: 'ok' | 'err' }[]>([]);

  useEffect(() => {
    setBusy(true);
    const t = window.setTimeout(() => setBusy(false), 800);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const orig = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const res = await orig(input, init);
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const body = await res.clone().json().catch(() => ({} as { ok?: boolean; error?: string; message?: string }));
        const failed = !res.ok || body.ok === false;
        const message = failed
          ? (body.error || body.message || 'Request failed')
          : (body.message || 'Saved');
        const id = Date.now() + Math.random();
        setToasts(cur => [...cur.slice(-4), { id, message, kind: failed ? 'err' : 'ok' }]);
        window.setTimeout(() => setToasts(cur => cur.filter(item => item.id !== id)), 4500);
      }
      return res;
    };
    return () => {
      window.fetch = orig;
    };
  }, []);

  return (
    <>
      {busy ? (
        <div className="fixed inset-x-0 top-0 z-[90] h-1 bg-blue-500">
          <div className="sr-only">Loading</div>
        </div>
      ) : null}
      {busy ? (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-[#0d1726] px-4 py-2 text-xs text-slate-200 shadow-lg ring-1 ring-slate-700">
          Loading&hellip;
        </div>
      ) : null}
      <div className="fixed right-4 top-16 z-[90] space-y-2">
        {toasts.map(item => (
          <div key={item.id} className={`max-w-sm rounded-lg px-4 py-3 text-sm text-white shadow-lg ${item.kind === 'err' ? 'bg-red-600' : 'bg-emerald-600'}`}>
            {item.message}
          </div>
        ))}
      </div>
    </>
  );
}

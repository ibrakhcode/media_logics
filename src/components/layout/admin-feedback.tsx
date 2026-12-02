'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { closeAdminDialog, showErr, showOk, subscribeAdminDialog, type AdminDialog } from '@/lib/admin-dialog';

function titleFor(url: string, method: string, message: string) {
  if (method === 'DELETE') return 'Deleted';
  if (url.includes('/api/vouchers')) return 'Vouchers generated';
  if (url.includes('/api/packages')) return 'Package saved';
  if (url.includes('/api/branding')) return 'Branding saved';
  if (url.includes('/api/router/generate')) return 'Command generated';
  return message || 'Success';
}

export function AdminFeedback() {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<AdminDialog | null>(null);

  useEffect(() => subscribeAdminDialog(setDialog), []);

  useEffect(() => {
    setBusy(true);
    const t = window.setTimeout(() => setBusy(false), 700);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const orig = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const res = await orig(input, init);
      if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS' || url.includes('/api/auth/logout')) return res;
      const body = await res.clone().json().catch(() => null as { ok?: boolean; error?: string; message?: string } | null);
      if (!body) return res;
      if (body.ok === false && body.error) showErr(body.error);
      else if (res.ok && body.ok === true) showOk(body.message || titleFor(url, method, 'Saved'), titleFor(url, method, 'Success'));
      return res;
    };
    return () => {
      window.fetch = orig;
    };
  }, []);

  function finish(ok: boolean) {
    dialog?.resolve?.(ok);
    closeAdminDialog();
  }

  return (
    <>
      {busy ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40">
          <div className="rounded-2xl border border-slate-700 bg-[#0f1c33] px-8 py-6 text-center text-slate-100 shadow-2xl">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-blue-500" />
            <p className="mt-3 text-sm">Loading&hellip;</p>
          </div>
        </div>
      ) : null}
      {dialog ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0f1c33] p-6 text-center text-slate-100 shadow-2xl">
            <h2 className={`text-lg font-semibold ${dialog.kind === 'err' ? 'text-rose-300' : dialog.kind === 'ok' ? 'text-emerald-300' : 'text-white'}`}>{dialog.title}</h2>
            <p className="mt-3 text-sm text-slate-300">{dialog.message}</p>
            <div className="mt-6 flex justify-center gap-3">
              {dialog.kind === 'confirm' ? (
                <>
                  <button type="button" onClick={() => finish(false)} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">{dialog.no || 'Cancel'}</button>
                  <button type="button" onClick={() => finish(true)} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white">{dialog.yes || 'Yes'}</button>
                </>
              ) : (
                <button type="button" onClick={() => finish(true)} className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white">{dialog.yes || 'OK'}</button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

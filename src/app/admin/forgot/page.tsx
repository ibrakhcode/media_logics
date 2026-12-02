'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AuthFrame } from '@/components/auth/auth-frame';

export default function ForgotPage() {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password, confirm }),
      });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error || 'Could not update the password');
      setDone(true);
    } catch (err: any) {
      setError(err.message || 'Could not update the password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame title="Set a new password" subtitle="This updates an account saved on this server. The original admin username is unchanged.">
      {done ? (
        <div className="space-y-4 text-sm">
          <p>Password saved. Log in with the email or phone and the new password.</p>
          <Link href="/admin/login" className="block rounded-lg bg-blue-600 py-2.5 text-center font-semibold text-white">Log in</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-slate-300">Email or phone</label>
            <input className="w-full rounded-lg border border-slate-600 bg-[#0d1b2e] px-3 py-2.5 outline-none" value={login} onChange={e => setLogin(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-300">New password</label>
            <div className="flex overflow-hidden rounded-lg border border-slate-600 bg-[#0d1b2e]">
              <input type={show ? 'text' : 'password'} className="w-full bg-transparent px-3 py-2.5 outline-none" value={password} onChange={e => setPassword(e.target.value)} required />
              <button type="button" className="px-3 text-sm text-slate-300" onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-300">Confirm password</label>
            <input type={show ? 'text' : 'password'} className="w-full rounded-lg border border-slate-600 bg-[#0d1b2e] px-3 py-2.5 outline-none" value={confirm} onChange={e => setConfirm(e.target.value)} required />
          </div>
          {error && <div className="rounded-md bg-rose-950 px-3 py-2 text-sm text-rose-200">{error}</div>}
          <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 py-2.5 font-semibold text-white disabled:opacity-50">{loading ? 'Saving...' : 'Save password'}</button>
        </form>
      )}
      <p className="mt-5 text-center text-sm"><Link href="/admin/login" className="text-blue-300">Back to log in</Link></p>
    </AuthFrame>
  );
}

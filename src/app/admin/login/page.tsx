'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AuthFrame } from '@/components/auth/auth-frame';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error || 'Invalid email, phone, or password');
      window.location.assign('/admin');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame title="Log in to your dashboard" subtitle="Email, phone, or the saved admin username.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm text-slate-300">Email or phone</label>
          <input className="w-full rounded-lg border border-slate-600 bg-[#0d1b2e] px-3 py-2.5 outline-none" value={username} onChange={e => setUsername(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300">Password</label>
          <div className="flex overflow-hidden rounded-lg border border-slate-600 bg-[#0d1b2e]">
            <input type={show ? 'text' : 'password'} className="w-full bg-transparent px-3 py-2.5 outline-none" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="px-3 text-sm text-slate-300" onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        {error && <div className="rounded-md bg-rose-950 px-3 py-2 text-sm text-rose-200">{error}</div>}
        <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 py-2.5 font-semibold text-white disabled:opacity-50">{loading ? 'Signing in...' : 'Log in'}</button>
      </form>
      <div className="mt-5 space-y-2 text-center text-sm">
        <div><Link href="/admin/forgot" className="text-blue-300">Forgot password?</Link></div>
        <div className="text-slate-400">New here? <Link href="/admin/register" className="text-blue-300">Create an account</Link></div>
        <div><Link href="/portal" className="text-slate-400">Customer portal</Link></div>
      </div>
    </AuthFrame>
  );
}

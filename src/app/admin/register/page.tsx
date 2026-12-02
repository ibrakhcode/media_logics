'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AuthFrame } from '@/components/auth/auth-frame';

const empty = { businessName: '', contactName: '', email: '', phone: '', password: '', confirm: '' };

export default function RegisterPage() {
  const [form, setForm] = useState(empty);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  function set(key: keyof typeof empty, value: string) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error || 'Could not create the account');
      window.location.assign('/admin');
    } catch (err: any) {
      setError(err.message || 'Could not create the account');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame title="Create your account" subtitle="Run your own Wi-Fi business. Your packages and vouchers stay on this server.">
      <form onSubmit={onSubmit} className="space-y-3">
        <Field label="Business name" value={form.businessName} onChange={value => set('businessName', value)} placeholder="Sunrise Hostel" />
        <Field label="Your name" value={form.contactName} onChange={value => set('contactName', value)} placeholder="Fatma Juma" />
        <Field label="Email" value={form.email} onChange={value => set('email', value)} placeholder="fatma@sunrisehostel.co.tz" type="email" />
        <Field label="Phone" value={form.phone} onChange={value => set('phone', value)} placeholder="0712 345 678" />
        <div>
          <label className="mb-1 block text-sm text-slate-300">Password</label>
          <div className="flex overflow-hidden rounded-lg border border-slate-600 bg-[#0d1b2e]">
            <input type={show ? 'text' : 'password'} className="w-full bg-transparent px-3 py-2.5 outline-none" placeholder="At least 8 characters" value={form.password} onChange={e => set('password', e.target.value)} required />
            <button type="button" className="px-3 text-sm text-slate-300" onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        <Field label="Confirm password" value={form.confirm} onChange={value => set('confirm', value)} placeholder="Type it again" type={show ? 'text' : 'password'} />
        {error && <div className="rounded-md bg-rose-950 px-3 py-2 text-sm text-rose-200">{error}</div>}
        <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 py-2.5 font-semibold text-white disabled:opacity-50">{loading ? 'Creating...' : 'Create account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">Already registered? <Link href="/admin/login" className="text-blue-300">Log in</Link></p>
    </AuthFrame>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string }) {
  return (
    <div>
      <label className="mb-1 block text-sm text-slate-300">{label}</label>
      <input type={type} className="w-full rounded-lg border border-slate-600 bg-[#0d1b2e] px-3 py-2.5 outline-none" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} required />
    </div>
  );
}

import Link from 'next/link';
import { ArrowRight, Router, Ticket, Wifi } from 'lucide-react';
import { LiveClock } from '@/components/landing/live-clock';
import { readLocalSettings } from '@/lib/local-settings';

const cards = [
  { icon: Ticket, title: 'Vouchers', text: 'Create codes, attach a package, and print the ones that are still unused.' },
  { icon: Wifi, title: 'Customer portal', text: 'Guests choose a package, request a token on WhatsApp, then press Unganisha.' },
  { icon: Router, title: 'Linked router', text: 'Identity, RouterOS, board, and host stay on the dashboard.' },
];

export default async function Home() {
  const saved = await readLocalSettings();
  const businessName = saved.businessName || 'ibrah logics';

  return (
    <main className="flex min-h-screen flex-col bg-[#07111f] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1726] px-4 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563eb] text-white">
            <Wifi size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">LOGICS MEDIA</div>
            <div className="text-xs text-slate-400">{businessName}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/portal" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-100 hover:bg-white/[0.06]">Customer Portal</Link>
          <Link href="/admin/login" className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500">Admin Panel <ArrowRight size={14} /></Link>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">Wi-Fi hotspot</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">{businessName}</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">Create vouchers, open the customer portal, and keep the linked MikroTik in view.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/admin/login" className="inline-flex items-center gap-2 rounded-lg bg-[#2563eb] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500">Admin Panel <ArrowRight size={16} /></Link>
              <Link href="/portal" className="rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-white/[0.06]">Customer Portal</Link>
            </div>
          </div>
          <LiveClock />
        </div>
        <div className="mt-12 grid gap-3 sm:grid-cols-3">
          {cards.map(card => (
            <div key={card.title} className="rounded-xl border border-slate-800 bg-[#0f1c33] p-4">
              <card.icon size={18} className="text-slate-300" />
              <div className="mt-3 text-sm font-semibold text-white">{card.title}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{card.text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

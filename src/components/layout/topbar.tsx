'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ExternalLink, Menu, PanelLeftClose } from 'lucide-react';

const titles: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/status': 'Router status',
  '/admin/routers': 'Add MikroTik',
  '/admin/routers/configuration': 'Router Configuration',
  '/admin/devices': 'Customers & devices',
  '/admin/sessions': 'Active sessions',
  '/admin/packages': 'Packages',
  '/admin/tokens': 'Vouchers',
  '/admin/revenue': 'Revenue',
  '/admin/sales': 'Sales',
  '/admin/profiles': 'Token Profiles',
  '/admin/branding': 'Portal Branding',
  '/admin/settings': 'Settings',
};

export function Topbar({ businessName, contactName, role, routerStatus, open, onToggle }: { businessName: string; contactName: string; role: string; routerStatus?: string; open: boolean; onToggle: () => void }) {
  const pathname = usePathname();
  const title = titles[pathname] || 'LOGICS MEDIA';
  return (
    <header className={`sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1726]/95 px-3 py-3 transition-[margin] sm:px-6 ${open ? 'lg:ml-60' : 'lg:ml-0'}`}>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onToggle} aria-label={open ? 'Collapse menu' : 'Expand menu'} className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-white/[0.06]">
          {open ? <PanelLeftClose size={18} /> : <Menu size={18} />}
        </button>
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-white sm:text-lg">{businessName}</div>
          <div className="truncate text-xs text-slate-400">{title} · {contactName}</div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/portal" className="inline-flex items-center gap-1 rounded-full border border-slate-600 px-2.5 py-1.5 text-sm text-slate-100 hover:bg-white/[0.06] sm:px-3">
          <span className="hidden sm:inline">View Portal</span>
          <ExternalLink size={14} />
        </Link>
        {pathname === '/admin/routers' ? (
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('lm-cancel-order'))} className="rounded-full border border-rose-400/40 px-3 py-1.5 text-sm text-rose-200">
            Cancel
          </button>
        ) : null}
        <div className="relative rounded-full border border-slate-600 p-2">
          <Bell size={16} />
          <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ${routerStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        </div>
        <div className="hidden rounded-full bg-slate-800 px-3 py-1.5 text-sm text-slate-100 sm:block">{role}</div>
      </div>
    </header>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Router, Settings, Ticket, Activity, Palette, Wrench, Package, Receipt, Smartphone, Banknote } from 'lucide-react';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard };

const groups: { title: string; items: NavItem[] }[] = [
  { title: 'OVERVIEW', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard }] },
  { title: 'MIKROTIK', items: [
    { href: '/admin/status', label: 'Router status', icon: Activity },
    { href: '/admin/routers', label: 'Add MikroTik', icon: Router },
    { href: '/admin/routers/configuration', label: 'Router Configuration', icon: Wrench },
  ]},
  { title: 'HOTSPOT', items: [
    { href: '/admin/devices', label: 'Customers & devices', icon: Smartphone },
    { href: '/admin/packages', label: 'Packages', icon: Package },
    { href: '/admin/tokens', label: 'Vouchers', icon: Ticket },
    { href: '/admin/revenue', label: 'Revenue', icon: Banknote },
    { href: '/admin/sales', label: 'Sales', icon: Receipt },
    { href: '/admin/sessions', label: 'Active Sessions', icon: Activity },
    { href: '/admin/branding', label: 'Portal Branding', icon: Palette },
  ]},
  { title: 'SYSTEM', items: [{ href: '/admin/settings', label: 'Settings', icon: Settings }] },
];

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  return (
    <aside className={`fixed left-0 top-0 z-40 h-screen w-60 border-r border-slate-800 bg-[#0d1726] text-slate-200 transition-transform ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="px-4 py-5">
        <div className="text-lg font-semibold tracking-tight text-white">LOGICS MEDIA</div>
        <div className="text-[11px] text-slate-400">Wi-Fi hotspot</div>
      </div>
      <nav className="h-[calc(100vh-84px)] overflow-y-auto px-3 pb-4">
        {groups.map(group => (
          <div key={group.title} className="mb-4">
            <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-slate-500">{group.title}</div>
            <div className="space-y-1">
              {group.items.map(item => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={cn('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.06] hover:text-white', active && 'bg-white/[0.08] font-medium text-white')}>
                    <Icon size={16} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}

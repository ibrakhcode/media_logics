'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { AdminFeedback } from './admin-feedback';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export function AdminFrame({
  children,
  businessName,
  contactName,
  role,
  routerStatus,
}: {
  children: ReactNode;
  businessName: string;
  contactName: string;
  role: string;
  routerStatus?: string;
}) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setOpen(window.matchMedia('(min-width: 1024px)').matches);
  }, []);

  function closeOnSmall() {
    if (window.matchMedia('(max-width: 1023px)').matches) setOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#07111f] text-slate-100">
      <Sidebar open={open} onNavigate={closeOnSmall} />
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} /> : null}
      <Topbar businessName={businessName} contactName={contactName} role={role} routerStatus={routerStatus} open={open} onToggle={() => setOpen(value => !value)} />
      <AdminFeedback />
      <main className={`p-4 transition-[margin] sm:p-6 ${open ? 'lg:ml-60' : 'lg:ml-0'}`}>{children}</main>
    </div>
  );
}

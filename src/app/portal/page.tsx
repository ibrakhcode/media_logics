import { config } from '@/lib/config';
import { readLocalSettings } from '@/lib/local-settings';
import { readPackages } from '@/lib/packages';
import { portalLook } from '@/lib/portal-looks';
import PortalClient from './portal-client';

export const dynamic = 'force-dynamic';

type SP = Record<string, string | string[] | undefined>;
function g(sp: SP, k: string) { const v = sp[k]; return Array.isArray(v) ? v[0] || '' : v || ''; }

export default async function PortalPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const preview = g(sp, 'preview') === '1';
  const params = {
    linkLogin: g(sp, 'link-login'),
    linkLoginOnly: g(sp, 'link-login-only'),
    linkOrig: g(sp, 'link-orig'),
    mac: g(sp, 'mac'),
    ip: g(sp, 'ip'),
    chapId: g(sp, 'chap-id'),
    chapChallenge: g(sp, 'chap-challenge'),
    error: g(sp, 'error'),
    username: g(sp, 'username'),
  };
  const saved = await readLocalSettings();
  const b = {
    ...config.branding,
    ...saved.branding,
    businessName: g(sp, 'name') || saved.businessName || saved.branding?.businessName || config.branding.businessName,
    ssid: saved.wifiName || saved.branding?.ssid || config.branding.ssid,
    look: g(sp, 'look') || saved.branding?.look || 'classic',
    supportPhone: g(sp, 'phone') || saved.branding?.supportPhone || '',
    primaryColor: g(sp, 'color') || saved.branding?.primaryColor || config.branding.primaryColor,
    logoUrl: g(sp, 'logo') || saved.branding?.logoUrl || '',
  };
  const note = g(sp, 'note');
  const announcement = note || saved.announcement?.message || '';
  const days = saved.announcement?.days || 0;
  const savedAt = Date.parse(saved.announcement?.savedAt || '');
  const announcementOn = Boolean(announcement) && (preview || !days || Number.isNaN(savedAt) || Date.now() < savedAt + days * 86400000);
  const w = { ...config.whatsapp, requestNumber: '255614818024' };
  const publicPackages = (await readPackages()).filter(item => item.showOnPortal);
  const look = portalLook(b.look);
  const beach = look.id === 'ufukwe';
  return (
    <main className="relative flex h-dvh items-center justify-center overflow-hidden px-3">
      <div className="pointer-events-none absolute inset-0" style={{ background: beach ? 'linear-gradient(180deg, #8fd4ff 0%, #5eb8f5 22%, #2aa0dc 42%, #1688c6 56%, #f2d7a4 74%, #f7e6c0 100%)' : look.background }} />
      {beach ? (
        <>
          <div className="pointer-events-none absolute right-[12%] top-6 h-14 w-14 rounded-full bg-yellow-300 shadow-[0_0_40px_12px_rgba(253,224,71,0.65)]" />
          <div className="pointer-events-none absolute left-[8%] top-8 h-4 w-14 rounded-full bg-white/85" />
          <div className="pointer-events-none absolute left-[18%] top-12 h-3 w-9 rounded-full bg-white/70" />
          <div className="pointer-events-none absolute right-[28%] top-14 h-3 w-12 rounded-full bg-white/75" />
        </>
      ) : null}
      <div className="relative w-[min(92vw,380px)]">
        {announcementOn ? <div className="mb-3 rounded-xl px-3 py-2 text-sm" style={{ background: b.primaryColor, color: '#fff' }}>{announcement}</div> : null}
        <PortalClient params={params} branding={b} whatsapp={w} packages={publicPackages} preview={preview} look={look} />
      </div>
    </main>
  );
}

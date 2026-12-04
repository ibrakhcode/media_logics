import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '');
  if (action === 'reboot') {
    await addRouterCommand({ kind: 'reboot', mac: '-' });
    return NextResponse.json({ ok: true, message: 'Reboot queued. Wi-Fi will drop for about one minute, then the router comes back.' });
  }
  if (action === 'ssid-on' || action === 'ssid-off') {
    await addRouterCommand({ kind: 'ssid', mac: '-', user: action === 'ssid-on' ? 'on' : 'off' });
    return NextResponse.json({ ok: true, message: action === 'ssid-on' ? 'Hotspot Wi-Fi will turn on on the next pull.' : 'Hotspot Wi-Fi will turn off on the next pull. The router stays on.' });
  }
  return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
}

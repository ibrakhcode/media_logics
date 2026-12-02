import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { listUserProfiles, addUserProfile, setUserProfile, removeUserProfile } from '@/lib/mikrotik/hotspot';
import { profileSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  try { return NextResponse.json({ ok: true, data: await listUserProfiles() }); }
  catch (e:any) { return NextResponse.json({ ok:false, error: e.message || 'Failed to load profiles' }, { status: 503 }); }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const body = await req.json().catch(()=>null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok:false, error:'Invalid input' }, { status: 400 });
  const p = parsed.data;
  try {
    const params: any = { name: p.name };
    if (p.rateLimit) params['rate-limit'] = p.rateLimit;
    if (p.sharedUsers) params['shared-users'] = String(p.sharedUsers);
    if (p.sessionTimeout) params['session-timeout'] = p.sessionTimeout;
    if (p.idleTimeout) params['idle-timeout'] = p.idleTimeout;
    if (p.onLogin) params['on-login'] = p.onLogin;
    if (p.onLogout) params['on-logout'] = p.onLogout;
    await addUserProfile(params);
    const list = await listUserProfiles();
    const created = list.find((x:any)=>x.name===p.name);
    if (!created) return NextResponse.json({ ok:false, error:'MikroTik did not confirm profile creation' }, { status: 500 });
    return NextResponse.json({ ok:true, data: created }, { status: 201 });
  } catch (e:any) { return NextResponse.json({ ok:false, error:e.message||'Profile creation failed' }, { status: 500 }); }
}

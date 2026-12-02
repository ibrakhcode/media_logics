import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { listUserProfiles, removeUserProfile, setUserProfile } from '@/lib/mikrotik/hotspot';
import { profileSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

async function find(id: string) {
  const list = await listUserProfiles();
  return list.find((p:any)=>p['.id']===id);
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const { id } = await ctx.params;
  try { const p = await find(id); if(!p) return NextResponse.json({ok:false,error:'Not found'},{status:404}); return NextResponse.json({ok:true,data:p}); }
  catch(e:any){ return NextResponse.json({ok:false,error:e.message},{status:503}); }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  const body = await req.json().catch(()=>({}));
  const parsed = profileSchema.partial().safeParse(body);
  if (!parsed.success) return NextResponse.json({ok:false,error:'Invalid input'},{status:400});
  const p = parsed.data as any;
  try {
    const params: any = { '.id': id };
    if (p.name) params.name = p.name;
    if (p.rateLimit !== undefined) params['rate-limit'] = p.rateLimit;
    if (p.sharedUsers !== undefined) params['shared-users'] = String(p.sharedUsers);
    if (p.sessionTimeout !== undefined) params['session-timeout'] = p.sessionTimeout;
    if (p.idleTimeout !== undefined) params['idle-timeout'] = p.idleTimeout;
    if (p.onLogin !== undefined) params['on-login'] = p.onLogin;
    if (p.onLogout !== undefined) params['on-logout'] = p.onLogout;
    await setUserProfile(params);
    return NextResponse.json({ ok:true, data: await find(id) });
  } catch(e:any){ return NextResponse.json({ok:false,error:e.message||'Update failed'},{status:500}); }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  try { await removeUserProfile(id); return NextResponse.json({ok:true}); }
  catch(e:any){ return NextResponse.json({ok:false,error:e.message||'Delete failed'},{status:500}); }
}
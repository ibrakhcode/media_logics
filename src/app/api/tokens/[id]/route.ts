import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { listHotspotUsers, removeHotspotUser, setHotspotUser } from '@/lib/mikrotik/hotspot';
import { listActiveSessions } from '@/lib/mikrotik/sessions';
import { parseTokenMeta, tokenStatus } from '@/lib/mikrotik/tokens';
import { deleteStoredVoucher, findStoredVoucher } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';

async function findById(id: string) {
  const users = await listHotspotUsers();
  return users.find((u:any)=>u['.id']===id);
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const { id } = await ctx.params;
  try {
    const [u, active] = await Promise.all([findById(id), listActiveSessions().catch(()=>[])]);
    if (!u) return NextResponse.json({ ok:false, error:'Token not found' }, { status: 404 });
    const activeSet = new Set(active.map((a:any)=>String(a.user)));
    return NextResponse.json({ ok:true, data:{ id:u['.id'], token:u.name, profile:u.profile, disabled:u.disabled, comment:u.comment, meta:parseTokenMeta(u.comment), status:tokenStatus(u,activeSet), uptime:u.uptime, bytesIn:u['bytes-in'], bytesOut:u['bytes-out'] } });
  } catch(e:any){ return NextResponse.json({ ok:false, error:e.message }, { status: 503 }); }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  const body = await req.json().catch(()=>({}));
  try {
    if (body.profile) await setHotspotUser({ '.id': id, profile: String(body.profile) });
    if (body.action === 'disable') await setHotspotUser({ '.id': id, disabled: 'yes' });
    if (body.action === 'enable') await setHotspotUser({ '.id': id, disabled: 'no' });
    const u = await findById(id);
    return NextResponse.json({ ok:true, data:u });
  } catch(e:any){ return NextResponse.json({ ok:false, error:e.message||'Update failed' }, { status: 500 }); }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  const local = await findStoredVoucher(id);
  if (local) await deleteStoredVoucher(local.id);
  if (!local?.mikrotikId && local) return NextResponse.json({ ok: true });
  try { await removeHotspotUser(local?.mikrotikId || id); return NextResponse.json({ ok: true }); }
  catch (error: any) {
    if (local) return NextResponse.json({ ok: true, warning: error?.message || 'Removed from this list. The router did not update.' });
    return NextResponse.json({ ok: false, error: error?.message || 'Delete failed' }, { status: 500 });
  }
}
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { disconnectSession } from '@/lib/mikrotik/sessions';

export async function POST(req: Request, ctx:{params:Promise<{id:string}>}) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  try { await disconnectSession(id); return NextResponse.json({ok:true}); }
  catch(e:any){ return NextResponse.json({ ok:false, error:e.message||'Disconnect failed' }, { status: 500 }); }
}
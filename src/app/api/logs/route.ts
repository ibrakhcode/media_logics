import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { getLogs } from '@/lib/mikrotik/router-info';

export const dynamic = 'force-dynamic';
export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  try {
    const routerLogs = await getLogs();
    return NextResponse.json({ ok:true, data: { routerLogs, appLogs: [], note: 'Router logs are fetched from MikroTik when supported. No persistent application audit history is stored in this version.' } });
  } catch(e:any){ return NextResponse.json({ ok:false, error:e.message||'Failed to load logs' }, { status: 503 }); }
}
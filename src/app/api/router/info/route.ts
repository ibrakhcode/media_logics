import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { getRouterInfo } from '@/lib/mikrotik/router-info';

export const dynamic = 'force-dynamic';
export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  try {
    const data = await getRouterInfo();
    return NextResponse.json({ ok: true, data });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message || 'Router unavailable' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { getInterfaces } from '@/lib/mikrotik/router-info';

export const dynamic = 'force-dynamic';
export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  try { return NextResponse.json({ ok: true, data: await getInterfaces() }); }
  catch (e: any) { return NextResponse.json({ ok: false, error: e.message || 'Unavailable' }, { status: 503 }); }
}

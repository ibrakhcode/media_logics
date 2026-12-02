import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readActiveSessions } from '@/lib/mikrotik/usage-hook';
import { markActiveVouchers } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const query = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() || '';
  try {
    let data = await readActiveSessions();
    await markActiveVouchers(data);
    if (query) {
      data = data.filter((item: any) => [item.user, item.address, item['mac-address'], item['user-profile'], item.server].join(' ').toLowerCase().includes(query));
    }
    return NextResponse.json({ ok: true, data });
  }
  catch (e: any) { return NextResponse.json({ ok: true, data: [], warning: e.message || 'Router unavailable' }); }
}
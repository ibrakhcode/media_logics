import { NextResponse } from 'next/server';
import { markVoucherUsed } from '@/lib/voucher-store';
import { touchSeenDevice } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

async function record(req: Request, user: string) {
  const limited = rateLimit(`portal-used:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;
  const token = decodeURIComponent(user || '').trim();
  if (!token) return new NextResponse('user required', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const text = req.method === 'POST' ? await req.text() : '';
  const fields: Record<string, string> = {};
  for (const part of text.split('&')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    fields[decodeURIComponent(part.slice(0, index)).trim()] = decodeURIComponent(part.slice(index + 1).replace(/\+/g, ' ')).trim();
  }
  const mac = fields.mac || '';
  const ip = fields.ip || fields.address || '';
  await markVoucherUsed(token, { mac, ip });
  try { await touchSeenDevice({ mac, ip, user: token, internet: true }); } catch {}
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(req: Request, ctx: { params: Promise<{ user: string }> }) {
  const { user } = await ctx.params;
  return record(req, user);
}

export async function POST(req: Request, ctx: { params: Promise<{ user: string }> }) {
  const { user } = await ctx.params;
  return record(req, user);
}

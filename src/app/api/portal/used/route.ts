import { NextResponse } from 'next/server';
import { markVoucherUsed } from '@/lib/voucher-store';
import { touchSeenDevice } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

function fieldsFromText(text: string) {
  const fields: Record<string, string> = {};
  for (const part of text.split('&')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    fields[decodeURIComponent(part.slice(0, index)).trim()] = decodeURIComponent(part.slice(index + 1).replace(/\+/g, ' ')).trim();
  }
  return fields;
}

async function record(req: Request, text: string) {
  const limited = rateLimit(`portal-used:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const fields = fieldsFromText(text);
  url.searchParams.forEach((item, key) => { fields[key] = item; });
  const token = fields.user || fields.username || fields.token || '';
  if (!token) return new NextResponse('user required', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const mac = fields.mac || '';
  const ip = fields.ip || fields.address || '';
  await markVoucherUsed(token, { mac, ip });
  try { await touchSeenDevice({ mac, ip, user: token, internet: true }); } catch {}
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(req: Request) {
  return record(req, '');
}

export async function POST(req: Request) {
  return record(req, await req.text());
}

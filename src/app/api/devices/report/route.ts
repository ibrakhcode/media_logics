import { NextResponse } from 'next/server';
import { parseDeviceReport, saveDeviceSnapshot } from '@/lib/device-store';
import { saveRouterHeartbeat } from '@/lib/router-setup-store';
import { markVoucherUsed } from '@/lib/voucher-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

async function record(req: Request, text: string) {
  const limited = rateLimit(`devices-report:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const query = url.searchParams.get('data') || '';
  const ping = url.searchParams.get('ping') === '1';
  const devices = parseDeviceReport(text || query) || (ping || !(text || query).trim() ? [] : null);
  if (!devices) return new NextResponse('report required', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  await saveDeviceSnapshot(devices);
  for (const item of devices) {
    if (!item.user) continue;
    try { await markVoucherUsed(item.user, { mac: item.mac, ip: item.ip }); } catch {}
  }
  const identity = url.searchParams.get('name') || '';
  const version = url.searchParams.get('version') || '';
  const board = url.searchParams.get('board') || '';
  if (identity || version || board) {
    try { await saveRouterHeartbeat({ identity, version, board }); } catch {}
  }
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET() {
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  return record(req, await req.text());
}

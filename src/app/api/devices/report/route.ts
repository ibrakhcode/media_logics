import { NextResponse } from 'next/server';
import { parseDeviceReport, saveDeviceSnapshot } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

async function record(req: Request, text: string) {
  const limited = rateLimit(`devices-report:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const query = url.searchParams.get('data') || '';
  const devices = parseDeviceReport(text || query);
  if (!devices) return new NextResponse('report required', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  await saveDeviceSnapshot(devices);
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(req: Request) {
  return record(req, '');
}

export async function POST(req: Request) {
  return record(req, await req.text());
}

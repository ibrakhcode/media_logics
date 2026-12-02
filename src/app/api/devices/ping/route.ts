import { NextResponse } from 'next/server';
import { saveDeviceSnapshot } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

async function ping(req: Request) {
  const limited = rateLimit(`devices-ping:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  await saveDeviceSnapshot([]);
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(req: Request) {
  return ping(req);
}

export async function POST(req: Request) {
  return ping(req);
}

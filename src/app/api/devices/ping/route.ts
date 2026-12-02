import { NextResponse } from 'next/server';
import { saveDeviceSnapshot } from '@/lib/device-store';
import { saveRouterHeartbeat } from '@/lib/router-setup-store';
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

async function ping(req: Request) {
  const limited = rateLimit(`devices-ping:${clientIp(req)}`, 180, 60_000);
  if (limited) return limited;
  const text = req.method === 'POST' ? await req.text() : '';
  const fields = fieldsFromText(text);
  await saveDeviceSnapshot([], true);
  if (fields.name || fields.version || fields.board) {
    try { await saveRouterHeartbeat({ identity: fields.name, version: fields.version, board: fields.board }); } catch {}
  }
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function GET(req: Request) {
  return ping(req);
}

export async function POST(req: Request) {
  return ping(req);
}

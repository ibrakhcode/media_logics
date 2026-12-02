import { NextResponse } from 'next/server';
import { saveDeviceSnapshot } from '@/lib/device-store';
import { saveRouterHeartbeat } from '@/lib/router-setup-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const HEARTBEAT_MS = 20_000;

function fieldsFromText(text: string) {
  const fields: Record<string, string> = {};
  for (const part of text.split('&')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    fields[decodeURIComponent(part.slice(0, index)).trim()] = decodeURIComponent(part.slice(index + 1).replace(/\+/g, ' ')).trim();
  }
  return fields;
}

export function heartbeatFresh(reportedAt?: string) {
  const reported = Date.parse(String(reportedAt || ''));
  return Number.isFinite(reported) && Date.now() - reported < HEARTBEAT_MS;
}

export async function devicePingResponse(req: Request, key: string) {
  const limited = rateLimit(`devices-ping:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  const expected = process.env.ROUTER_SYNC_KEY || '';
  if (!expected || key !== expected) {
    return new NextResponse('forbidden', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const text = req.method === 'POST' ? await req.text() : '';
  const fields = fieldsFromText(text);
  await saveDeviceSnapshot([], true);
  if (fields.name || fields.version || fields.board) {
    try { await saveRouterHeartbeat({ identity: fields.name, version: fields.version, board: fields.board }); } catch {}
  }
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

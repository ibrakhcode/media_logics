import { NextResponse } from 'next/server';
import { saveRouterReport } from '@/lib/router-setup-store';

export const dynamic = 'force-dynamic';

function fieldsFromText(text: string) {
  const out: Record<string, string> = {};
  for (const part of text.split('&')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    out[decodeURIComponent(part.slice(0, index)).trim()] = decodeURIComponent(part.slice(index + 1).replace(/\+/g, ' ')).trim();
  }
  return out;
}

async function save(token: string, text: string) {
  const fields = fieldsFromText(text);
  const saved = await saveRouterReport(token, {
    identity: fields.name || fields.identity || '',
    version: fields.version || '',
    board: fields.board || '',
  });
  if (!saved) return new NextResponse('Setup was not found.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new NextResponse('ok', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  return save(token, await req.text());
}

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const url = new URL(req.url);
  const text = url.search ? url.search.slice(1) : '';
  return save(token, text);
}

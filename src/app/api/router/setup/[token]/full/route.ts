import { NextResponse } from 'next/server';
import { markRouterSetupFetched, readRouterSetup } from '@/lib/router-setup-store';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const setup = await readRouterSetup(token);
  if (!setup?.script) return new NextResponse('Setup command was not found.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  await markRouterSetupFetched(token);
  return new NextResponse(setup.script, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

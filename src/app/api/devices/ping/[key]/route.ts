import { devicePingResponse } from '@/lib/device-ping';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  return devicePingResponse(req, key || '');
}

export async function POST(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  return devicePingResponse(req, key || '');
}

import { voucherPullResponse } from '@/lib/voucher-pull';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  return voucherPullResponse(req, key || '');
}

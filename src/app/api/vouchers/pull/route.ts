import { voucherPullResponse } from '@/lib/voucher-pull';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key') || '';
  return voucherPullResponse(req, key);
}

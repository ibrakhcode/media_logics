import { NextResponse } from 'next/server';
import { z } from 'zod';
import { findPackage } from '@/lib/packages';
import { createPayment, findPayment, normalizeTzPhone } from '@/lib/payment-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  packageId: z.string().min(1),
  phone: z.string().min(9),
  mac: z.string().optional(),
  ip: z.string().optional(),
});

export async function POST(req: Request) {
  const limited = rateLimit(`pay:${clientIp(req)}`, 12, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Enter your phone number and choose a package.' }, { status: 400 });
  const phone = normalizeTzPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ ok: false, error: 'Enter a valid Tanzania phone number.' }, { status: 400 });
  const pkg = await findPackage(parsed.data.packageId);
  if (!pkg) return NextResponse.json({ ok: false, error: 'Package was not found.' }, { status: 404 });
  const item = await createPayment({
    phone,
    packageId: pkg.id,
    packageName: pkg.name,
    amount: pkg.price,
    mac: parsed.data.mac || '',
    ip: parsed.data.ip || '',
  });
  return NextResponse.json({
    ok: true,
    data: {
      id: item.id,
      phone: item.phone,
      amount: item.amount,
      packageName: item.packageName,
      status: item.status,
      payTo: '255614818024',
    },
  }, { status: 201 });
}

export async function GET(req: Request) {
  const limited = rateLimit(`pay-get:${clientIp(req)}`, 40, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const id = url.searchParams.get('id') || '';
  const phone = normalizeTzPhone(url.searchParams.get('phone') || '');
  if (!id || !phone) return NextResponse.json({ ok: false, error: 'Payment id and phone are required.' }, { status: 400 });
  const item = await findPayment(id);
  if (!item || item.phone !== phone) return NextResponse.json({ ok: false, error: 'Payment was not found.' }, { status: 404 });
  return NextResponse.json({
    ok: true,
    data: {
      id: item.id,
      status: item.status,
      amount: item.amount,
      packageName: item.packageName,
      voucherToken: item.status === 'confirmed' ? item.voucherToken || '' : '',
    },
  });
}

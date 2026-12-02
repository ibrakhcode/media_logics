import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addHotspotUser, addUserProfile, findHotspotUserByName, listUserProfiles } from '@/lib/mikrotik/hotspot';
import { makeTokenName } from '@/lib/mikrotik/tokens';
import { expiryHoursFor, findPackage, sessionTimeoutFor } from '@/lib/packages';
import { applyUsageHook } from '@/lib/mikrotik/usage-hook';
import { readVouchers, saveVoucherBatch, updateStoredVoucher } from '@/lib/voucher-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  packageId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  format: z.enum(['CODE6', 'LOG-XXXX-XXXX', 'PIN6']),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const limited = rateLimit(`voucher:${clientIp(req)}`, 30, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Choose a package and a quantity from 1 to 100.' }, { status: 400 });

  const pkg = await findPackage(parsed.data.packageId);
  if (!pkg) return NextResponse.json({ ok: false, error: 'Package was not found.' }, { status: 404 });

  const expiryHours = expiryHoursFor(pkg);
  const existing = new Set((await readVouchers()).map(item => item.token.toUpperCase()));
  const drafts: { token: string; profile: string; packageId: string; price: number; createdAt: string; expiresAt: string }[] = [];
  for (let i = 0; i < parsed.data.quantity; i++) {
    let name = makeTokenName('LOG', parsed.data.format);
    let attempts = 0;
    while (existing.has(name.toUpperCase())) {
      name = makeTokenName('LOG', parsed.data.format);
      if (++attempts > 10) return NextResponse.json({ ok: false, error: 'Could not generate a unique voucher code' }, { status: 500 });
    }
    existing.add(name.toUpperCase());
    drafts.push({
      token: name,
      profile: pkg.name,
      packageId: pkg.id,
      price: pkg.price,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiryHours * 3600000).toISOString(),
    });
  }
  const savedBatch = await saveVoucherBatch(drafts);

  try {
    const profiles = await listUserProfiles();
    const exists = profiles.some((item: any) => item.name === pkg.name);
    if (!exists) {
      const params: Record<string, string> = {
        name: pkg.name,
        'session-timeout': sessionTimeoutFor(pkg),
      };
      if (pkg.devices > 0) params['shared-users'] = String(pkg.devices);
      if (pkg.speedMbps) params['rate-limit'] = `${pkg.speedMbps}M/${pkg.speedMbps}M`;
      await addUserProfile(params);
    }

    for (const item of savedBatch) {
      const user: Record<string, string> = {
        name: item.token,
        password: item.token,
        profile: pkg.name,
        comment: JSON.stringify({ createdAt: item.createdAt, expiresAt: item.expiresAt, packageProfile: pkg.name, price: pkg.price }),
        disabled: 'no',
      };
      if (pkg.dataGb) user['limit-bytes-total'] = String(Math.round(pkg.dataGb * 1024 * 1024 * 1024));
      await addHotspotUser(user);
      const saved = await findHotspotUserByName(item.token);
      if (!saved) throw new Error(`MikroTik did not confirm voucher ${item.token}`);
      await updateStoredVoucher(item.id, { status: 'UNUSED', mikrotikId: saved['.id'] });
    }
    try { await applyUsageHook(); } catch {}
    return NextResponse.json({ ok: true, data: savedBatch }, { status: 201 });
  } catch (error: any) {
    const message = error?.message || 'Router connection error';
    return NextResponse.json({
      ok: true,
      data: savedBatch,
      warning: `${message}. The codes are in the Vouchers table and are not on the router yet.`,
    }, { status: 201 });
  }
}

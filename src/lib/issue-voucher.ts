import { addHotspotUser, addUserProfile, findHotspotUserByName, listUserProfiles } from '@/lib/mikrotik/hotspot';
import { makeTokenName } from '@/lib/mikrotik/tokens';
import { expiryHoursFor, findPackage, sessionTimeoutFor, type WifiPackage } from '@/lib/packages';
import { applyUsageHook } from '@/lib/mikrotik/usage-hook';
import { readVouchers, saveVoucherBatch, updateStoredVoucher, type StoredVoucher } from '@/lib/voucher-store';

export async function issueVouchers(packageId: string, quantity: number, format: 'CODE6' | 'LOG-XXXX-XXXX' | 'PIN6' = 'CODE6'): Promise<{ data: StoredVoucher[]; warning: string; pkg: WifiPackage }> {
  const pkg = await findPackage(packageId);
  if (!pkg) throw new Error('Package was not found.');
  const expiryHours = expiryHoursFor(pkg);
  const existing = new Set((await readVouchers()).map(item => item.token.toUpperCase()));
  const drafts: { token: string; profile: string; packageId: string; price: number; createdAt: string; expiresAt: string }[] = [];
  for (let i = 0; i < quantity; i++) {
    let name = makeTokenName('LOG', format);
    let attempts = 0;
    while (existing.has(name.toUpperCase())) {
      name = makeTokenName('LOG', format);
      if (++attempts > 10) throw new Error('Could not generate a unique voucher code');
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
    return { data: savedBatch, warning: '', pkg };
  } catch (error: any) {
    const message = error?.message || 'Router connection error';
    return {
      data: savedBatch,
      warning: `${message}. The codes are in Vouchers and are not on the router yet. Run logics-vouchers.`,
      pkg,
    };
  }
}

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { listHotspotUsers, addHotspotUser, setHotspotUser, removeHotspotUser, findHotspotUserByName } from '@/lib/mikrotik/hotspot';
import { listActiveSessions } from '@/lib/mikrotik/sessions';
import { tokenCreateSchema, tokenPatchSchema } from '@/lib/validation/schemas';
import { makeTokenName, parseTokenMeta, tokenStatus } from '@/lib/mikrotik/tokens';
import { markActiveVouchers, readVouchers } from '@/lib/voucher-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const statusFilter = new URL(req.url).searchParams.get('status') || 'all';
  let warning = '';
  const routerByName = new Map<string, any>();
  try {
    const [users, active] = await Promise.all([listHotspotUsers(), listActiveSessions().catch(() => [])]);
    await markActiveVouchers(active);
    const activeSet = new Set(active.map((item: any) => String(item.user)));
    users.forEach((user: any) => {
      const name = String(user.name || '');
      const meta = parseTokenMeta(user.comment);
      const known = name.startsWith('LOG-') || /^\d{6}$/.test(name) || /^[A-Z0-9]{6}$/.test(name) || meta?.createdAt || meta?.packageProfile;
      if (!known) return;
      routerByName.set(name.toUpperCase(), {
        id: user['.id'],
        token: name,
        profile: user.profile,
        status: tokenStatus(user, activeSet),
        meta,
        createdAt: meta?.createdAt,
      });
    });
  } catch (error: any) {
    warning = error?.message || 'Router connection error';
  }

  const local = await readVouchers();
  const seen = new Set<string>();
  const tokens = local.map(item => {
    seen.add(item.token.toUpperCase());
    const remote = routerByName.get(item.token.toUpperCase());
    const status = item.status === 'DISABLED'
      ? 'DISABLED'
      : remote?.status === 'ACTIVE'
        ? 'ACTIVE'
        : remote?.status === 'EXPIRED'
          ? 'EXPIRED'
          : item.status === 'USED' || remote?.status === 'USED'
            ? 'USED'
            : remote?.status || (item.mikrotikId || item.status === 'UNUSED' ? 'UNUSED' : 'NOT_ON_ROUTER');
    return {
      id: item.id,
      token: item.token,
      profile: item.profile,
      status,
      meta: { createdAt: item.createdAt, expiresAt: item.expiresAt, packageProfile: item.profile, price: item.price },
    };
  });
  routerByName.forEach(remote => {
    if (seen.has(remote.token.toUpperCase())) return;
    tokens.push(remote);
  });

  const usable = (status: string) => status === 'ACTIVE' || status === 'UNUSED' || status === 'NOT_ON_ROUTER';
  const counts = {
    generated: tokens.length,
    used: tokens.filter(item => item.status === 'USED').length,
    active: tokens.filter(item => usable(item.status)).length,
    cleared: tokens.filter(item => item.status === 'DISABLED').length,
  };
  const data = statusFilter === 'active' || statusFilter === 'unused'
    ? tokens.filter(item => usable(item.status))
    : statusFilter === 'used'
      ? tokens.filter(item => item.status === 'USED')
      : statusFilter === 'cleared'
        ? tokens.filter(item => item.status === 'DISABLED')
        : tokens;
  return NextResponse.json({ ok: true, data, counts, warning });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const limited = rateLimit(`tokengen:${clientIp(req)}`, 30, 60_000); if (limited) return limited;
  const body = await req.json().catch(()=>null);
  const parsed = tokenCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input', details: parsed.error.flatten() }, { status: 400 });
  const { quantity, profile, prefix, format, expiryHours } = parsed.data;
  try {
    const created:any[] = [];
    for (let i=0;i<quantity;i++) {
      let name = makeTokenName(prefix, format);
      let attempts = 0;
      while (await findHotspotUserByName(name)) { name = makeTokenName(prefix, format); if (++attempts>10) throw new Error('Failed to generate unique token'); }
      const meta = { createdAt: new Date().toISOString(), expiresAt: expiryHours ? new Date(Date.now()+expiryHours*3600000).toISOString() : undefined, packageProfile: profile };
      await addHotspotUser({ name, password: name, profile, comment: JSON.stringify(meta), disabled: 'no' });
      const exists = await findHotspotUserByName(name);
      if (!exists) throw new Error(`MikroTik did not confirm token creation for ${name}`);
      created.push({ token: name, profile, id: exists['.id'], ...meta });
    }
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (e:any) { return NextResponse.json({ ok: false, error: e.message || 'Token creation failed' }, { status: 500 }); }
}


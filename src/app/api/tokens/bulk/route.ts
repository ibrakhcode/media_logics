import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addHotspotUser, findHotspotUserByName } from '@/lib/mikrotik/hotspot';
import { tokenCreateSchema } from '@/lib/validation/schemas';
import { makeTokenName } from '@/lib/mikrotik/tokens';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const limited = rateLimit(`tokengen:${clientIp(req)}`, 30, 60_000); if (limited) return limited;
  const body = await req.json().catch(()=>null);
  const parsed = tokenCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input' }, { status: 400 });
  const { quantity, profile, prefix, format, expiryHours } = parsed.data;
  try {
    const created:any[] = [];
    for (let i=0;i<quantity;i++) {
      let name = makeTokenName(prefix, format); let attempts=0;
      while (await findHotspotUserByName(name)) { name = makeTokenName(prefix, format); if(++attempts>10) throw new Error('Unique generation failed'); }
      const meta = { createdAt: new Date().toISOString(), expiresAt: expiryHours ? new Date(Date.now()+expiryHours*3600000).toISOString() : undefined, packageProfile: profile };
      await addHotspotUser({ name, password: name, profile, comment: JSON.stringify(meta), disabled: 'no' });
      const exists = await findHotspotUserByName(name);
      if (!exists) throw new Error('MikroTik did not confirm creation');
      created.push({ token: name, profile, id: exists['.id'], ...meta });
    }
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (e:any) { return NextResponse.json({ ok: false, error: e.message || 'Bulk token creation failed' }, { status: 500 }); }
}


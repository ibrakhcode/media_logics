import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { z } from 'zod';
import { deletePackage, updatePackage } from '@/lib/packages';

export const dynamic = 'force-dynamic';

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const { id } = await ctx.params;
  await deletePackage(id);
  return NextResponse.json({ ok: true });
}

const patchSchema = z.object({ showOnPortal: z.boolean() });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid package update' }, { status: 400 });
  const { id } = await ctx.params;
  const item = await updatePackage(id, { showOnPortal: parsed.data.showOnPortal });
  if (!item) return NextResponse.json({ ok: false, error: 'Package was not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, data: item });
}

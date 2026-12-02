import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { createBackup } from '@/lib/mikrotik/backup';

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  try { return NextResponse.json({ ok: true, data: await createBackup() }); }
  catch (e: any) { return NextResponse.json({ ok: false, error: e.message || 'Backup failed' }, { status: 500 }); }
}

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  return NextResponse.json({ ok: false, error: 'Automatic setup apply is disabled for safety. Review preview/backup and apply approved RouterOS commands manually via terminal after confirmation.' }, { status: 400 });
}

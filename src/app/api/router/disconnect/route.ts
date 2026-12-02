import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { setConnectionState, setActiveConfig } from '@/lib/mikrotik/client';

export async function POST(req: Request) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  setActiveConfig(null);
  setConnectionState({ status: 'disconnected', message: 'Disconnected by administrator' });
  return NextResponse.json({ ok: true });
}

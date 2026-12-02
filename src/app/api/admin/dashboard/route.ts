import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { getConnectionState } from '@/lib/mikrotik/client';
import { loadDashboardData } from '@/lib/dashboard';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  const result = await loadDashboardData();
  if (!result.ok) return NextResponse.json(result, { status: 503 });
  return NextResponse.json(result);
}

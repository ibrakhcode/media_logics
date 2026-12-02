import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { getConfigurationSnapshot } from '@/lib/mikrotik/router-info';

export async function POST() {
  const auth = await requireAdmin(); if (auth) return auth;
  try {
    const snap = await getConfigurationSnapshot();
    const checklist = [
      'Inspect existing settings (retrieved).',
      'Identify WAN and customer-facing interfaces (manual confirmation required).',
      'Identify bridge and customer IP subnet.',
      'Check DHCP client/server and existing hotspot configuration.',
      'Check device-mode requirements on target RouterOS version.',
      'Create router backup before applying changes.',
      'Present proposed changes and require explicit administrator confirmation.',
      'Never assume ether1, never overwrite existing rules without approval.',
    ];
    return NextResponse.json({ ok: true, data: { snapshot: snap, checklist, proposedChanges: [], warning: 'No automatic apply is performed without explicit, reviewed RouterOS commands approved by administrator.' } });
  } catch (e: any) { return NextResponse.json({ ok: false, error: e.message || 'Preview failed' }, { status: 503 }); }
}

import { getConnectionState } from '@/lib/mikrotik/client';
import { getSessionProfile } from '@/lib/auth/session';
import { AdminFrame } from './admin-frame';

export async function AdminShell({ children }: { children: React.ReactNode; routerStatus?: string }) {
  const profile = await getSessionProfile();
  const routerStatus = getConnectionState().status;
  return (
    <AdminFrame businessName={profile.businessName} contactName={profile.contactName} role={profile.role} routerStatus={routerStatus}>
      {children}
    </AdminFrame>
  );
}

import { ros } from './client';
export const listActiveSessions = () => ros('/ip/hotspot/active/print');
export const disconnectSession = (id: string) => ros('/ip/hotspot/active/remove', { '.id': id });

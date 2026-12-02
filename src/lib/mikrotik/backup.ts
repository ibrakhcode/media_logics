import { ros } from './client';
export async function createBackup(name = `logics_media_backup_${Date.now()}`) {
  const r = await ros('/system/backup/save', { name });
  return { ok: true, name, result: r };
}

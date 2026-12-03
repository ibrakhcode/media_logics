import fs from 'fs';
import path from 'path';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type BlockedSession = { mac: string; user: string };

const filePath = path.join(process.cwd(), 'data', 'blocked-sessions.json');
let memory: BlockedSession[] | null = null;

function readJson(): BlockedSession[] {
  if (memory) return memory;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    memory = Array.isArray(parsed) ? parsed : [];
  } catch {
    memory = [];
  }
  return memory;
}

function writeJson(items: BlockedSession[]) {
  memory = items;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2));
  } catch {
    return;
  }
}

function keyOf(item: BlockedSession) {
  return `${item.mac}|${item.user}`.toUpperCase();
}

export async function addBlockedSession(mac: string, user = '') {
  const item: BlockedSession = { mac: String(mac || '').toUpperCase(), user: String(user || '').trim() };
  if (!item.mac && !item.user) return item;
  const list = readJson();
  if (!list.some(row => keyOf(row) === keyOf(item))) {
    list.push(item);
    writeJson(list);
  }
  const sb = supabaseAdmin();
  if (sb) {
    try {
      await sb.from('blocked_sessions').upsert({ mac: item.mac || '-', hotspot_user: item.user || '', blocked: true }, { onConflict: 'mac' });
    } catch {}
  }
  return item;
}

export async function removeBlockedSession(mac: string) {
  const target = String(mac || '').toUpperCase();
  writeJson(readJson().filter(item => item.mac !== target));
  const sb = supabaseAdmin();
  if (sb) {
    try { await sb.from('blocked_sessions').delete().eq('mac', target); } catch {}
  }
}

export function blockedMacSet(rows: BlockedSession[]) {
  return new Set(rows.map(item => item.mac).filter(mac => mac && mac !== '-'));
}

export async function listBlockedSessions(): Promise<BlockedSession[]> {
  const sb = supabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from('blocked_sessions').select('mac, hotspot_user').eq('blocked', true);
      if (!error && data) {
        return data.map(row => ({ mac: String(row.mac || '').toUpperCase(), user: String(row.hotspot_user || '') }));
      }
    } catch {}
  }
  return readJson();
}

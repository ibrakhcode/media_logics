import fs from 'fs';
import path from 'path';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type AllowedSession = { mac: string; user: string; ip: string };

const filePath = path.join(process.cwd(), 'data', 'allowed-sessions.json');
let memory: AllowedSession[] | null = null;

function readJson(): AllowedSession[] {
  if (memory) return memory;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    memory = Array.isArray(parsed) ? parsed : [];
  } catch {
    memory = [];
  }
  return memory;
}

function writeJson(items: AllowedSession[]) {
  memory = items;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2));
  } catch {
    return;
  }
}

export async function addAllowedSession(mac: string, user = '', ip = '') {
  const item: AllowedSession = {
    mac: String(mac || '').replace(/-/g, ':').toUpperCase(),
    user: String(user || '').trim(),
    ip: /^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(ip || '').trim()) ? String(ip).trim() : '',
  };
  if (!item.mac) return item;
  const list = readJson().filter(row => row.mac !== item.mac);
  list.push(item);
  writeJson(list);
  const sb = supabaseAdmin();
  if (sb) {
    try {
      await sb.from('blocked_sessions').upsert({ mac: item.mac, hotspot_user: item.user || '', blocked: false }, { onConflict: 'mac' });
    } catch {}
    try {
      await sb.from('allowed_sessions').upsert({ mac: item.mac, hotspot_user: item.user || '', ip: item.ip || null }, { onConflict: 'mac' });
    } catch {}
  }
  return item;
}

export async function removeAllowedSession(mac: string) {
  const target = String(mac || '').replace(/-/g, ':').toUpperCase();
  writeJson(readJson().filter(item => item.mac !== target));
  const sb = supabaseAdmin();
  if (sb) {
    try { await sb.from('allowed_sessions').delete().eq('mac', target); } catch {}
  }
}

export function allowedMacSet(rows: AllowedSession[]) {
  return new Set(rows.map(item => item.mac).filter(Boolean));
}

export async function listAllowedSessions(): Promise<AllowedSession[]> {
  const sb = supabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from('blocked_sessions').select('mac, hotspot_user').eq('blocked', false);
      if (!error && data) {
        const fromBlock = data.map(row => ({
          mac: String(row.mac || '').toUpperCase(),
          user: String(row.hotspot_user || ''),
          ip: '',
        })).filter(item => item.mac);
        const extra = readJson();
        const map = new Map(fromBlock.map(item => [item.mac, item]));
        for (const item of extra) {
          const prev = map.get(item.mac);
          map.set(item.mac, { ...prev, ...item, mac: item.mac });
        }
        return Array.from(map.values());
      }
    } catch {}
    try {
      const { data, error } = await sb.from('allowed_sessions').select('mac, hotspot_user, ip');
      if (!error && data) {
        return data.map(row => ({
          mac: String(row.mac || '').toUpperCase(),
          user: String(row.hotspot_user || ''),
          ip: String(row.ip || ''),
        })).filter(item => item.mac);
      }
    } catch {}
  }
  return readJson();
}

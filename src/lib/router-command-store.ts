import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type RouterCommand = {
  id: string;
  kind: 'disconnect' | 'allow' | 'speed' | 'reboot' | 'ssid';
  mac: string;
  ip?: string;
  user?: string;
  done: boolean;
  createdAt: string;
};

const filePath = path.join(process.cwd(), 'data', 'router-commands.json');
let memory: RouterCommand[] | null = null;

function readJson(): RouterCommand[] {
  if (memory) return memory;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    memory = Array.isArray(parsed) ? parsed : [];
  } catch {
    memory = [];
  }
  return memory;
}

function writeJson(items: RouterCommand[]) {
  memory = items;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2));
  } catch {
    return;
  }
}

function mapRow(row: any): RouterCommand {
  return {
    id: row.id,
    kind: row.kind,
    mac: row.mac,
    ip: row.ip || '',
    user: row.hotspot_user || row.user || '',
    done: Boolean(row.done),
    createdAt: row.created_at || row.createdAt,
  };
}

export async function addRouterCommand(input: { kind: RouterCommand['kind']; mac: string; ip?: string; user?: string }) {
  const item: RouterCommand = {
    id: crypto.randomUUID(),
    kind: input.kind,
    mac: String(input.mac || '').toUpperCase(),
    ip: input.ip || '',
    user: input.user || '',
    done: false,
    createdAt: new Date().toISOString(),
  };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('router_commands').insert({
      id: item.id,
      kind: item.kind,
      mac: item.mac,
      ip: item.ip || null,
      hotspot_user: item.user || null,
      done: false,
      created_at: item.createdAt,
    });
    if (error) {
      const list = readJson();
      list.push(item);
      writeJson(list);
      return item;
    }
  } else {
    const list = readJson();
    list.push(item);
    writeJson(list);
  }
  return item;
}

export async function pendingRouterCommands(): Promise<RouterCommand[]> {
  const sb = supabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from('router_commands').select('*').eq('done', false).order('created_at', { ascending: true });
    if (!error) return (data || []).map(mapRow);
  }
  return readJson().filter(item => !item.done);
}

export async function markCommandsDone(ids: string[]) {
  if (!ids.length) return;
  const sb = supabaseAdmin();
  if (sb) {
    await sb.from('router_commands').update({ done: true }).in('id', ids);
  }
  writeJson(readJson().map(item => ids.includes(item.id) ? { ...item, done: true } : item));
}

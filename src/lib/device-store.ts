import fs from 'fs';
import path from 'path';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type StoredDevice = {
  mac: string;
  ip: string;
  name: string;
  model: string;
  user: string;
  packageName: string;
  internet: boolean;
};

export type DeviceSnapshot = {
  reportedAt: string;
  devices: StoredDevice[];
};

const filePath = path.join(process.cwd(), 'data', 'devices.json');
let memory: DeviceSnapshot | null = null;

function readDeviceJson(): DeviceSnapshot {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const devices = Array.isArray(parsed?.devices) ? parsed.devices : [];
    return { reportedAt: String(parsed?.reportedAt || ''), devices };
  } catch {
    return { reportedAt: '', devices: [] };
  }
}

function writeDeviceJson(snapshot: DeviceSnapshot) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2));
  } catch {
    return;
  }
}

export async function readDeviceSnapshot(): Promise<DeviceSnapshot> {
  const sb = supabaseAdmin();
  if (!sb) return memory || readDeviceJson();
  try {
    const [{ data: devices, error: deviceError }, { data: snaps, error: snapError }] = await Promise.all([
      sb.from('devices').select('*').order('reported_at', { ascending: false }),
      sb.from('device_snapshots').select('reported_at').order('reported_at', { ascending: false }).limit(1),
    ]);
    if (deviceError || snapError) return memory || readDeviceJson();
    const reportedAt = snaps?.[0]?.reported_at || memory?.reportedAt || '';
    const latest = reportedAt ? new Date(reportedAt).getTime() : 0;
    return {
      reportedAt,
      devices: (devices || []).filter(row => {
        if (!latest) return false;
        const at = row.reported_at ? new Date(row.reported_at).getTime() : 0;
        return Number.isFinite(at) && Math.abs(at - latest) < 30_000;
      }).map(row => ({
        mac: row.mac,
        ip: row.ip || '',
        name: row.name || 'Unknown',
        model: row.model || 'Unavailable',
        user: row.hotspot_user || '',
        packageName: row.package_name || 'none',
        internet: Boolean(row.internet),
      })),
    };
  } catch {
    return memory || readDeviceJson();
  }
}

export async function saveDeviceSnapshot(devices: StoredDevice[], keepIfEmpty = false) {
  if (keepIfEmpty && devices.length === 0) {
    const prev = await readDeviceSnapshot();
    devices = prev.devices;
  }
  const snapshot: DeviceSnapshot = { reportedAt: new Date().toISOString(), devices };
  memory = snapshot;
  writeDeviceJson(snapshot);
  const sb = supabaseAdmin();
  if (!sb) return snapshot;
  try {
    await sb.from('device_snapshots').insert({
      reported_at: snapshot.reportedAt,
      payload: devices,
    });
    await sb.from('devices').delete().not('mac', 'is', null);
    if (devices.length) {
      await sb.from('devices').insert(devices.map(item => ({
        mac: item.mac,
        ip: item.ip,
        name: item.name,
        model: item.model,
        hotspot_user: item.user,
        package_name: item.packageName,
        internet: item.internet,
        reported_at: snapshot.reportedAt,
      })));
    }
  } catch {
    return snapshot;
  }
  return snapshot;
}

function fieldValue(chunk: string, key: string) {
  const part = chunk.split('|').find(item => item.startsWith(`${key}=`));
  return part ? part.slice(key.length + 1).trim() : '';
}

function clean(value: string, max = 80) {
  return value.replace(/[\r\n\t]/g, ' ').trim().slice(0, max);
}

export function parseDeviceReport(text: string): StoredDevice[] | null {
  const raw = text.trim();
  if (!raw || raw === 'none=1' || raw.startsWith('none=1;') || raw.startsWith('none=1\n') || raw === 'ping=1') return [];
  const devices: StoredDevice[] = [];
  const seen = new Set<string>();
  for (const chunk of raw.split(/[;\n\r]+/)) {
    const row = chunk.trim();
    if (!row || row === 'none=1') continue;
    const mac = clean(fieldValue(row, 'mac'), 32).toUpperCase();
    if (!/^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/.test(mac) || seen.has(mac)) continue;
    seen.add(mac);
    const auth = clean(fieldValue(row, 'auth'), 8).toLowerCase();
    devices.push({
      mac,
      ip: clean(fieldValue(row, 'ip').split('/')[0], 45),
      name: clean(fieldValue(row, 'name')) || 'Unknown',
      model: clean(fieldValue(row, 'model')) || 'Unavailable',
      user: clean(fieldValue(row, 'user'), 64),
      packageName: clean(fieldValue(row, 'profile')) || 'none',
      internet: auth === 'true' || auth === 'yes' || auth === '1',
    });
    if (devices.length >= 500) break;
  }
  return devices;
}

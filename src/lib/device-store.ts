import fs from 'fs';
import path from 'path';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { blockedMacSet, listBlockedSessions } from '@/lib/blocked-store';

export type StoredDevice = {
  mac: string;
  ip: string;
  name: string;
  model: string;
  user: string;
  packageName: string;
  internet: boolean;
  bytesIn?: number;
  bytesOut?: number;
  uptime?: string;
  mbps?: number;
};

export type DeviceSnapshot = {
  reportedAt: string;
  devices: StoredDevice[];
};

const filePath = path.join(process.cwd(), 'data', 'devices.json');
let memory: DeviceSnapshot | null = null;
export const DEVICE_FRESH_MS = 180_000;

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
      sb.from('device_snapshots').select('reported_at, payload').order('reported_at', { ascending: false }).limit(1),
    ]);
    if (deviceError || snapError) return memory || readDeviceJson();
    const now = Date.now();
    const payload = Array.isArray(snaps?.[0]?.payload) ? snaps[0].payload as StoredDevice[] : [];
    const snapAt = snaps?.[0]?.reported_at || '';
    const snapFresh = Boolean(snapAt) && Number.isFinite(new Date(snapAt).getTime()) && now - new Date(snapAt).getTime() < DEVICE_FRESH_MS;
    const live = (devices || []).filter(row => {
      const at = row.reported_at ? new Date(row.reported_at).getTime() : 0;
      return Number.isFinite(at) && now - at < DEVICE_FRESH_MS;
    });
    const map = new Map<string, StoredDevice>();
    for (const row of live) {
      const mac = String(row.mac || '').toUpperCase();
      if (!mac) continue;
      map.set(mac, {
        mac,
        ip: row.ip || '',
        name: row.name || 'Unknown',
        model: row.model || 'Unavailable',
        user: row.hotspot_user || '',
        packageName: row.package_name || 'none',
        internet: Boolean(row.internet),
        bytesIn: Number(row.bytes_in || 0),
        bytesOut: Number(row.bytes_out || 0),
        uptime: row.uptime || '',
        mbps: Number(row.mbps || 0),
      });
    }
    if (snapFresh) {
      for (const item of payload) {
        const mac = String(item.mac || '').toUpperCase();
        if (!mac) continue;
        const prev = map.get(mac);
        map.set(mac, { ...prev, ...item, mac });
      }
    }
    const reportedAt = (snapFresh && snapAt) || live[0]?.reported_at || snapAt || memory?.reportedAt || '';
    return { reportedAt, devices: Array.from(map.values()) };
  } catch {
    return memory || readDeviceJson();
  }
}

function rowFromDevice(item: StoredDevice, reportedAt: string) {
  return {
    mac: item.mac,
    ip: item.ip,
    name: item.name,
    model: item.model,
    hotspot_user: item.user,
    package_name: item.packageName,
    internet: item.internet,
    reported_at: reportedAt,
  };
}

export async function upsertDevices(devices: StoredDevice[]) {
  const incoming = devices.filter(item => item.mac);
  if (!incoming.length) return readDeviceSnapshot();
  const reportedAt = new Date().toISOString();
  const prev = memory || readDeviceJson();
  const prevAt = prev.reportedAt ? Date.parse(prev.reportedAt) : NaN;
  const dt = Number.isFinite(prevAt) ? Math.max(1, (Date.parse(reportedAt) - prevAt) / 1000) : 0;
  const map = new Map(prev.devices.map(item => [item.mac, item]));
  const blockedMacs = blockedMacSet(await listBlockedSessions());
  for (const item of incoming) {
    const old = map.get(item.mac);
    const bytesIn = Number(item.bytesIn || 0);
    const bytesOut = Number(item.bytesOut || 0);
    const prevBytes = Number(old?.bytesIn || 0) + Number(old?.bytesOut || 0);
    const nowBytes = bytesIn + bytesOut;
    const mbps = dt && nowBytes >= prevBytes ? Number((((nowBytes - prevBytes) * 8) / dt / 1_000_000).toFixed(2)) : (old?.mbps || 0);
    const kicked = blockedMacs.has(item.mac.toUpperCase());
    map.set(item.mac, {
      ...old,
      ...item,
      mac: item.mac,
      bytesIn,
      bytesOut,
      mbps,
      user: kicked ? '' : item.user,
      internet: kicked ? false : item.internet,
    });
  }
  const snapshot: DeviceSnapshot = { reportedAt, devices: Array.from(map.values()) };
  memory = snapshot;
  writeDeviceJson(snapshot);
  const sb = supabaseAdmin();
  if (!sb) return snapshot;
  try {
    await sb.from('device_snapshots').insert({ reported_at: reportedAt, payload: incoming });
    await sb.from('devices').upsert(incoming.map(item => rowFromDevice(item, reportedAt)), { onConflict: 'mac' });
    const stale = new Date(Date.now() - 5 * 60_000).toISOString();
    await sb.from('devices').delete().lt('reported_at', stale);
  } catch {
    return snapshot;
  }
  return readDeviceSnapshot();
}

export async function saveDeviceSnapshot(devices: StoredDevice[], keepIfEmpty = false) {
  if (keepIfEmpty && devices.length === 0) return readDeviceSnapshot();
  if (!devices.length) {
    const snapshot: DeviceSnapshot = { reportedAt: new Date().toISOString(), devices: memory?.devices || readDeviceJson().devices };
    memory = { ...snapshot };
    writeDeviceJson(snapshot);
    return snapshot;
  }
  return upsertDevices(devices);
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
    const auth = clean(fieldValue(row, 'auth'), 16).toLowerCase();
    const user = clean(fieldValue(row, 'user'), 64);
    const online = Boolean(user) || auth === 'true' || auth === 'yes' || auth === '1' || auth === 't';
    devices.push({
      mac,
      ip: clean(fieldValue(row, 'ip').split('/')[0], 45),
      name: clean(fieldValue(row, 'name')) || 'Unknown',
      model: clean(fieldValue(row, 'model')) || 'Unavailable',
      user,
      packageName: clean(fieldValue(row, 'profile')) || 'none',
      internet: online,
      bytesIn: Number(fieldValue(row, 'bin') || 0),
      bytesOut: Number(fieldValue(row, 'bout') || 0),
      uptime: clean(fieldValue(row, 'up'), 32),
    });
    if (devices.length >= 500) break;
  }
  return devices;
}

export function deviceHasInternet(item: { internet?: boolean; user?: string; mac?: string }, voucher?: { status?: string; expiresAt?: string } | null, blockedMacs?: Set<string>) {
  const mac = String(item.mac || '').toUpperCase();
  if (mac && blockedMacs?.has(mac)) return false;
  if (voucher?.status === 'DISABLED') return false;
  const left = voucher?.expiresAt ? Date.parse(voucher.expiresAt) - Date.now() : null;
  if (left !== null && Number.isFinite(left) && left <= 0) return false;
  if (item.internet) return true;
  if (item.user) return true;
  if (voucher?.status === 'USED') return true;
  return false;
}

export async function removeSeenDevice(mac: string) {
  const target = clean(String(mac || '').replace(/-/g, ':').toUpperCase(), 32);
  if (!target) return readDeviceSnapshot();
  const prev = memory || readDeviceJson();
  const snapshot: DeviceSnapshot = {
    reportedAt: new Date().toISOString(),
    devices: prev.devices.filter(item => item.mac !== target),
  };
  memory = snapshot;
  writeDeviceJson(snapshot);
  const sb = supabaseAdmin();
  if (sb) {
    try { await sb.from('devices').delete().eq('mac', target); } catch {}
  }
  return snapshot;
}

export async function touchSeenDevice(input: { mac?: string; ip?: string; user?: string; name?: string; internet?: boolean; packageName?: string; keepInternet?: boolean; clearSession?: boolean }) {
  const mac = clean(String(input.mac || '').replace(/-/g, ':').toUpperCase(), 32);
  if (!/^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/.test(mac)) return null;
  const prev = (memory || readDeviceJson()).devices.find(item => item.mac === mac);
  const user = input.clearSession ? '' : (clean(String(input.user || ''), 64) || prev?.user || '');
  const internet = input.clearSession ? false : (Boolean(input.internet) || Boolean(user) || (input.keepInternet !== false && Boolean(prev?.internet)));
  return upsertDevices([{
    mac,
    ip: clean(String(input.ip || '').split('/')[0], 45) || prev?.ip || '',
    name: clean(String(input.name || '')) || prev?.name || 'Unknown',
    model: prev?.model || 'Phone',
    user,
    packageName: input.packageName || prev?.packageName || 'none',
    internet,
  }]);
}

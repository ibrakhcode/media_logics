import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isUuid, supabaseAdmin } from '@/lib/supabase/admin';

export type DurationUnit = 'minute' | 'hour' | 'day' | 'week' | 'month';

export type WifiPackage = {
  id: string;
  name: string;
  duration: number;
  durationUnit: DurationUnit;
  price: number;
  speedMbps: number | null;
  dataGb: number | null;
  devices: number;
  showOnPortal: boolean;
  trialLimit?: 'once' | 'day' | 'week' | 'month' | null;
  createdAt: string;
};

const filePath = path.join(process.cwd(), 'data', 'packages.json');

function readPackagesJson(): WifiPackage[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePackagesJson(packages: WifiPackage[]) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(packages, null, 2));
}

function mapPackage(row: any): WifiPackage {
  return {
    id: row.id,
    name: row.name,
    duration: Number(row.duration),
    durationUnit: row.duration_unit,
    price: Number(row.price) || 0,
    speedMbps: row.speed_mbps == null ? null : Number(row.speed_mbps),
    dataGb: row.data_gb == null ? null : Number(row.data_gb),
    devices: Number(row.devices) || 0,
    showOnPortal: Boolean(row.show_on_portal),
    trialLimit: row.trial_limit ?? null,
    createdAt: row.created_at,
  };
}

function packageRow(item: WifiPackage) {
  return {
    id: isUuid(item.id) ? item.id : crypto.randomUUID(),
    name: item.name,
    duration: item.duration,
    duration_unit: item.durationUnit,
    price: item.price,
    speed_mbps: item.speedMbps,
    data_gb: item.dataGb,
    devices: item.devices,
    show_on_portal: item.showOnPortal,
    trial_limit: item.trialLimit ?? null,
    created_at: item.createdAt,
  };
}

export async function readPackages(): Promise<WifiPackage[]> {
  const sb = supabaseAdmin();
  if (!sb) return readPackagesJson();
  const { data, error } = await sb.from('packages').select('*').order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map(mapPackage);
}

export async function createPackage(input: Omit<WifiPackage, 'id' | 'createdAt'>): Promise<WifiPackage> {
  const item: WifiPackage = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('packages').insert(packageRow(item));
    if (error) throw new Error(error.message);
  }
  const packages = readPackagesJson();
  packages.push(item);
  writePackagesJson(packages);
  return item;
}

export async function deletePackage(id: string) {
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('packages').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
  writePackagesJson(readPackagesJson().filter(item => item.id !== id));
}

export async function updatePackage(id: string, patch: Partial<WifiPackage>) {
  const current = (await readPackages()).find(item => item.id === id);
  if (!current) return null;
  const next = { ...current, ...patch, id: current.id, createdAt: current.createdAt };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('packages').update(packageRow(next)).eq('id', id);
    if (error) throw new Error(error.message);
  }
  writePackagesJson(readPackagesJson().map(item => item.id === id ? next : item));
  return next;
}

export async function findPackage(id: string) {
  return (await readPackages()).find(item => item.id === id) || null;
}

export function sessionTimeoutFor(pkg: WifiPackage) {
  if (pkg.durationUnit === 'minute') return `${pkg.duration}m`;
  if (pkg.durationUnit === 'hour') return `${pkg.duration}h`;
  if (pkg.durationUnit === 'day') return `${pkg.duration}d`;
  if (pkg.durationUnit === 'week') return `${pkg.duration * 7}d`;
  return `${pkg.duration * 30}d`;
}

export function expiryHoursFor(pkg: WifiPackage) {
  if (pkg.durationUnit === 'minute') return pkg.duration / 60;
  if (pkg.durationUnit === 'hour') return pkg.duration;
  if (pkg.durationUnit === 'day') return pkg.duration * 24;
  if (pkg.durationUnit === 'week') return pkg.duration * 24 * 7;
  return pkg.duration * 24 * 30;
}

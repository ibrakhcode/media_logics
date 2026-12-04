import fs from 'fs';
import path from 'path';

export type OpsSettings = {
  portalWaitMax: number;
  nightSpeedPercent: number;
  paymentCallbackSecret: string;
  lastRouterAlertAt: string;
};

const filePath = path.join(process.cwd(), 'data', 'ops-settings.json');
const defaults: OpsSettings = {
  portalWaitMax: 40,
  nightSpeedPercent: 50,
  paymentCallbackSecret: '',
  lastRouterAlertAt: '',
};

export function readOpsSettings(): OpsSettings {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { ...defaults, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...defaults };
  }
}

export function writeOpsSettings(next: Partial<OpsSettings>) {
  const merged = { ...readOpsSettings(), ...next };
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(merged, null, 2));
  } catch {
    return merged;
  }
  return merged;
}

export function darEsSalaamHour() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Dar_es_Salaam', hour: '2-digit', hour12: false }).format(new Date()));
  return Number.isFinite(hour) ? hour : new Date().getHours();
}

export function isNightHours() {
  const hour = darEsSalaamHour();
  return hour >= 23 || hour < 6;
}

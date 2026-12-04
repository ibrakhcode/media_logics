import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';

type StoredSetup = {
  script: string;
  createdAt: string;
  portalUrl: string;
  fetchedAt?: string;
  report?: { identity?: string; version?: string; board?: string; reportedAt?: string; cpu?: string; ram?: string; ramTotal?: string; temp?: string };
};

const filePath = path.join(process.cwd(), 'data', 'router-setups.json');

function readAllJson(): Record<string, StoredSetup> {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllJson(all: Record<string, StoredSetup>) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
  } catch {
    return;
  }
}

function keepText(next: string | undefined, prev = '') {
  return next != null && String(next) !== '' ? String(next) : prev;
}

function healthFromScript(script?: string) {
  try {
    const parsed = JSON.parse(String(script || ''));
    if (!parsed || parsed.kind !== 'heartbeat') return { cpu: '', ram: '', ramTotal: '', temp: '' };
    return {
      cpu: String(parsed.cpu ?? ''),
      ram: String(parsed.ram ?? ''),
      ramTotal: String(parsed.ramTotal ?? ''),
      temp: String(parsed.temp ?? ''),
    };
  } catch {
    return { cpu: '', ram: '', ramTotal: '', temp: '' };
  }
}

function mapSetup(row: any): StoredSetup {
  const health = healthFromScript(row.script);
  return {
    script: row.script || '',
    createdAt: row.created_at,
    portalUrl: row.portal_url,
    fetchedAt: row.fetched_at || undefined,
    report: row.identity || row.routeros || row.board || row.reported_at || health.cpu || health.ram
      ? {
          identity: row.identity || '',
          version: row.routeros || '',
          board: row.board || '',
          reportedAt: row.reported_at || '',
          cpu: health.cpu,
          ram: health.ram,
          ramTotal: health.ramTotal,
          temp: health.temp,
        }
      : undefined,
  };
}

export async function saveRouterSetup(script: string, portalUrl: string, token = crypto.randomBytes(16).toString('hex')) {
  const all = readAllJson();
  all[token] = { script, portalUrl, createdAt: new Date().toISOString() };
  writeAllJson(all);
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('routers').upsert({
      setup_token: token,
      portal_url: portalUrl,
      script,
      created_at: all[token].createdAt,
    }, { onConflict: 'setup_token' });
    if (error) throw new Error(error.message);
  }
  return token;
}

export async function readRouterSetup(token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const sb = supabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from('routers').select('*').eq('setup_token', token).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return mapSetup(data);
  }
  return readAllJson()[token] || null;
}

export async function markRouterSetupFetched(token: string) {
  if (!/^[a-f0-9]{32}$/.test(token)) return;
  const all = readAllJson();
  if (all[token]) {
    all[token].fetchedAt = new Date().toISOString();
    writeAllJson(all);
  }
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('routers').update({ fetched_at: new Date().toISOString() }).eq('setup_token', token);
    if (error) throw new Error(error.message);
  }
}

export async function saveRouterReport(token: string, report: { identity?: string; version?: string; board?: string }) {
  if (!/^[a-f0-9]{32}$/.test(token)) return false;
  const all = readAllJson();
  const now = new Date().toISOString();
  if (all[token]) {
    all[token].report = {
      identity: report.identity || all[token].report?.identity || '',
      version: report.version || all[token].report?.version || '',
      board: report.board || all[token].report?.board || '',
      reportedAt: now,
    };
    all[token].fetchedAt = all[token].fetchedAt || now;
    writeAllJson(all);
  }
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('routers').update({
      identity: report.identity || '',
      routeros: report.version || '',
      board: report.board || '',
      reported_at: now,
      fetched_at: now,
    }).eq('setup_token', token);
    if (error) throw new Error(error.message);
    return true;
  }
  return Boolean(all[token]);
}

const HEARTBEAT_TOKEN = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

export async function saveRouterHeartbeat(report: { identity?: string; version?: string; board?: string; cpu?: string; ram?: string; ramTotal?: string; temp?: string }) {
  const now = new Date().toISOString();
  const all = readAllJson();
  const prev = all[HEARTBEAT_TOKEN]?.report;
  const health = {
    cpu: keepText(report.cpu, prev?.cpu),
    ram: keepText(report.ram, prev?.ram),
    ramTotal: keepText(report.ramTotal, prev?.ramTotal),
    temp: keepText(report.temp, prev?.temp),
  };
  const heartbeatScript = JSON.stringify({ kind: 'heartbeat', ...health });
  all[HEARTBEAT_TOKEN] = {
    script: heartbeatScript,
    portalUrl: all[HEARTBEAT_TOKEN]?.portalUrl || '',
    createdAt: all[HEARTBEAT_TOKEN]?.createdAt || now,
    fetchedAt: now,
    report: {
      identity: keepText(report.identity, prev?.identity),
      version: keepText(report.version, prev?.version),
      board: keepText(report.board, prev?.board),
      ...health,
      reportedAt: now,
    },
  };
  try { writeAllJson(all); } catch {}
  const sb = supabaseAdmin();
  if (!sb) return true;
  const { error } = await sb.from('routers').upsert({
    setup_token: HEARTBEAT_TOKEN,
    portal_url: all[HEARTBEAT_TOKEN].portalUrl || 'https://media-logics-ibrakhcode.vercel.app',
    script: heartbeatScript,
    created_at: all[HEARTBEAT_TOKEN].createdAt,
    fetched_at: now,
    identity: all[HEARTBEAT_TOKEN].report?.identity || '',
    routeros: all[HEARTBEAT_TOKEN].report?.version || '',
    board: all[HEARTBEAT_TOKEN].report?.board || '',
    reported_at: now,
  }, { onConflict: 'setup_token' });
  if (error) return false;
  return true;
}

async function readHeartbeatHealth() {
  const local = readAllJson()[HEARTBEAT_TOKEN];
  const fromLocal = {
    cpu: local?.report?.cpu || '',
    ram: local?.report?.ram || '',
    ramTotal: local?.report?.ramTotal || '',
    temp: local?.report?.temp || '',
    ...healthFromScript(local?.script),
  };
  const sb = supabaseAdmin();
  if (!sb) return fromLocal;
  const { data, error } = await sb.from('routers').select('script').eq('setup_token', HEARTBEAT_TOKEN).maybeSingle();
  if (error || !data) return fromLocal;
  const fromDb = healthFromScript(data.script);
  return {
    cpu: fromDb.cpu || fromLocal.cpu,
    ram: fromDb.ram || fromLocal.ram,
    ramTotal: fromDb.ramTotal || fromLocal.ramTotal,
    temp: fromDb.temp || fromLocal.temp,
  };
}

export async function latestSavedRouter() {
  const linked = await latestRouterCheckIn();
  const health = await readHeartbeatHealth();
  const sb = supabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from('routers').select('*').not('identity', 'is', null).order('reported_at', { ascending: false }).limit(1);
    if (error) return linked;
    const row = data?.[0];
    if (row) {
      const setup = mapSetup(row);
      const base = setup.report || linked?.setup.report || {};
      const report = {
        ...base,
        cpu: health.cpu || base.cpu || '',
        ram: health.ram || base.ram || '',
        ramTotal: health.ramTotal || base.ramTotal || '',
        temp: health.temp || base.temp || '',
      };
      if (!linked) return { token: row.setup_token, setup: { ...setup, report } };
      return { token: linked.token, setup: { ...linked.setup, report, portalUrl: setup.portalUrl || linked.setup.portalUrl } };
    }
  }
  if (!linked) return linked;
  const base = linked.setup.report || {};
  return {
    token: linked.token,
    setup: {
      ...linked.setup,
      report: {
        ...base,
        cpu: health.cpu || base.cpu || '',
        ram: health.ram || base.ram || '',
        ramTotal: health.ramTotal || base.ramTotal || '',
        temp: health.temp || base.temp || '',
      },
    },
  };
}

export async function latestRouterCheckIn() {
  const sb = supabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from('routers').select('*').not('fetched_at', 'is', null).order('fetched_at', { ascending: false }).limit(1);
    if (!error && data?.[0]) return { token: data[0].setup_token, setup: mapSetup(data[0]) };
  }
  let best: { token: string; setup: StoredSetup } | null = null;
  for (const [token, setup] of Object.entries(readAllJson())) {
    if (!setup?.fetchedAt) continue;
    if (!best || setup.fetchedAt > (best.setup.fetchedAt ?? '')) best = { token, setup };
  }
  return best;
}

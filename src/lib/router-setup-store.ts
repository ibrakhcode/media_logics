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

function mapSetup(row: any): StoredSetup {
  return {
    script: row.script || '',
    createdAt: row.created_at,
    portalUrl: row.portal_url,
    fetchedAt: row.fetched_at || undefined,
    report: row.identity || row.routeros || row.board || row.reported_at
      ? {
          identity: row.identity || '',
          version: row.routeros || '',
          board: row.board || '',
          reportedAt: row.reported_at || '',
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
  all[HEARTBEAT_TOKEN] = {
    script: 'heartbeat',
    portalUrl: all[HEARTBEAT_TOKEN]?.portalUrl || '',
    createdAt: all[HEARTBEAT_TOKEN]?.createdAt || now,
    fetchedAt: now,
    report: {
      identity: report.identity || all[HEARTBEAT_TOKEN]?.report?.identity || '',
      version: report.version || all[HEARTBEAT_TOKEN]?.report?.version || '',
      board: report.board || all[HEARTBEAT_TOKEN]?.report?.board || '',
      cpu: report.cpu || all[HEARTBEAT_TOKEN]?.report?.cpu || '',
      ram: report.ram || all[HEARTBEAT_TOKEN]?.report?.ram || '',
      ramTotal: report.ramTotal || all[HEARTBEAT_TOKEN]?.report?.ramTotal || '',
      temp: report.temp || all[HEARTBEAT_TOKEN]?.report?.temp || '',
      reportedAt: now,
    },
  };
  try { writeAllJson(all); } catch {}
  const sb = supabaseAdmin();
  if (!sb) return true;
  const { error } = await sb.from('routers').upsert({
    setup_token: HEARTBEAT_TOKEN,
    portal_url: all[HEARTBEAT_TOKEN].portalUrl || 'https://media-logics-ibrakhcode.vercel.app',
    script: 'heartbeat',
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

export async function latestSavedRouter() {
  const linked = await latestRouterCheckIn();
  const sb = supabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from('routers').select('*').not('identity', 'is', null).order('reported_at', { ascending: false }).limit(1);
    if (error) return linked;
    const row = data?.[0];
    if (row) {
      const setup = mapSetup(row);
      if (!linked) return { token: row.setup_token, setup };
      return { token: linked.token, setup: { ...linked.setup, report: setup.report, portalUrl: setup.portalUrl || linked.setup.portalUrl } };
    }
  }
  return linked;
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

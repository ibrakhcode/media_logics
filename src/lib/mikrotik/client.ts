import crypto from 'crypto';
import net from 'net';
import { RouterOSAPI } from 'node-routeros';

export type RouterConnConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  tls: boolean;
  timeout: number;
  name?: string;
};

type ConnState = {
  status: 'connected' | 'disconnected' | 'error' | 'unconfigured';
  lastSuccessAt?: string;
  message?: string;
  identity?: any;
  resource?: any;
  config?: { host?: string; port?: number; user?: string; tls?: boolean; name?: string; timeout?: number };
};

let activeConfig: RouterConnConfig | null = null;
let state: ConnState = { status: 'unconfigured', message: 'Router not configured. Generate command and connect.' };

function timeoutSeconds(value: number) {
  if (!value || value <= 0) return 7;
  return value > 120 ? Math.max(1, Math.round(value / 1000)) : value;
}

export function isPrivateLanHost(host?: string) {
  return Boolean(host && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|localhost)/i.test(host));
}

function envConfig(): RouterConnConfig | null {
  const host = process.env.MIKROTIK_HOST || '';
  const user = process.env.MIKROTIK_USER || '';
  if (!host || !user) return null;
  return {
    host,
    port: parseInt(process.env.MIKROTIK_PORT || '8728', 10),
    user,
    password: process.env.MIKROTIK_PASSWORD || '',
    tls: (process.env.MIKROTIK_USE_TLS || 'false') === 'true',
    timeout: timeoutSeconds(parseInt(process.env.MIKROTIK_TIMEOUT || '7000', 10)),
    name: process.env.MIKROTIK_NAME || 'MikroTik Router',
  };
}

export function getActiveConfig(): RouterConnConfig | null {
  return activeConfig || envConfig();
}

export function probeRouterReachable(host?: string, port?: number, timeoutMs = 2000): Promise<boolean> {
  const cfg = getActiveConfig();
  const targetHost = host || cfg?.host;
  const targetPort = port || cfg?.port || 8728;
  if (!targetHost) return Promise.resolve(false);
  if (process.env.VERCEL && isPrivateLanHost(targetHost)) return Promise.resolve(false);
  return new Promise(resolve => {
    const socket = net.connect({ host: targetHost, port: targetPort });
    const done = (ok: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

export function setActiveConfig(cfg: RouterConnConfig | null) {
  activeConfig = cfg;
  if (!cfg) setConnectionState({ status: 'unconfigured', message: 'Router disconnected/unconfigured.' });
}

export function getConnectionState(): ConnState { return { ...state }; }
export function setConnectionState(next: Partial<ConnState>) { state = { ...state, ...next }; }

export function routerConfigured(): boolean {
  return !!getActiveConfig();
}

function useLegacyLogin(conn: RouterOSAPI) {
  const api = conn as any;
  api.login = async function legacyLogin(this: any) {
    this.connecting = true;
    const data = await this.write('/login');
    const challenge = Array.isArray(data) && data[0] ? String(data[0].ret || '') : '';
    if (!challenge) throw new Error('Router did not send the old login challenge.');
    const password = String(this.password || '');
    const buffer = Buffer.alloc(password.length + 17);
    buffer.write(`\u0000${password}`);
    buffer.write(challenge, password.length + 1, Math.floor(challenge.length / 2), 'hex');
    const response = `00${crypto.createHash('md5').update(buffer).digest('hex')}`;
    await this.write('/login', [`=name=${this.user}`, `=response=${response}`]);
    return this;
  };
}

export async function withRouter<T>(fn: (conn: RouterOSAPI) => Promise<T>, override?: RouterConnConfig): Promise<T> {
  const cfg = override || getActiveConfig();
  if (!cfg || !cfg.host || !cfg.user) {
    setConnectionState({ status: 'unconfigured', message: 'Router not configured' });
    throw new Error('Router not configured');
  }
  if (process.env.VERCEL && isPrivateLanHost(cfg.host)) {
    throw new Error('This cloud site cannot log in to a LAN router. Tokens are pulled by the MikroTik script.');
  }
  const conn = new RouterOSAPI({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    tls: cfg.tls ? {} : undefined,
    timeout: timeoutSeconds(cfg.timeout || 7),
  });
  useLegacyLogin(conn);
  try {
    await conn.connect();
    const res = await fn(conn);
    setConnectionState({ status: 'connected', lastSuccessAt: new Date().toISOString(), message: 'Connected to MikroTik router' });
    return res;
  } catch (e: any) {
    const msg = e?.message ? String(e.message) : 'Router connection error';
    setConnectionState({ status: 'error', message: msg });
    if (e instanceof Error && e.message) throw e;
    throw new Error(msg);
  } finally {
    try { conn.close(); } catch {}
  }
}

export async function ros(command: string, params: Record<string, string | number | boolean> = {}): Promise<any[]> {
  return withRouter(async (conn) => {
    const words = Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== null && String(value) !== '')
      .map(([key, value]) => `=${key}=${String(value)}`);
    const res = await conn.write(words.length ? [command, ...words] : command);
    return Array.isArray(res) ? res : [];
  });
}

export async function testConnection(override?: RouterConnConfig) {
  const cfg = override || getActiveConfig();
  if (!cfg) return { ok: false, error: 'Router not configured', state: getConnectionState() };
  try {
    const [identity, resource] = await withRouter(async (conn) => {
      const i = await conn.write('/system/identity/print');
      const r = await conn.write('/system/resource/print');
      return [Array.isArray(i) ? i[0] : i, Array.isArray(r) ? r[0] : r];
    }, cfg);
    const safeCfg = { host: cfg.host, port: cfg.port, user: cfg.user, tls: cfg.tls, name: cfg.name, timeout: cfg.timeout };
    setConnectionState({ status: 'connected', identity, resource, config: safeCfg, message: 'Connected to MikroTik router', lastSuccessAt: new Date().toISOString() });
    return { ok: true, identity, resource, state: getConnectionState() };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Connection failed', state: getConnectionState() };
  }
}

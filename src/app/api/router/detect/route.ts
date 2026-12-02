import { NextResponse } from 'next/server';
import net from 'net';
import { exec } from 'child_process';
import { promisify } from 'util';
import { requireAdmin } from '@/lib/auth/session';

const execAsync = promisify(exec);

function checkPort(host: string, port: number, timeout = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok: boolean) => { if (done) return; done = true; try { socket.destroy(); } catch {} resolve(ok); };
    socket.setTimeout(timeout);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try { socket.connect(port, host); } catch { finish(false); }
  });
}

async function getGateways(): Promise<string[]> {
  const ips = new Set<string>();
  try {
    const { stdout } = await execAsync('route print -4', { windowsHide: true, timeout: 3000 });
    for (const line of stdout.split(/\r?\n/)) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 5 && parts[0] === '0.0.0.0' && parts[1] === '0.0.0.0') {
        const gw = parts[2];
        if (/^\d+\.\d+\.\d+\.\d+$/.test(gw) && !gw.startsWith('127.') && gw !== '0.0.0.0') ips.add(gw);
      }
    }
  } catch {}
  try {
    const { stdout } = await execAsync('ipconfig', { windowsHide: true, timeout: 3000 });
    const matches = stdout.match(/Default Gateway[ .:]*([0-9.]+)/g) || [];
    for (const m of matches) {
      const ip = (m.match(/([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/) || [])[1];
      if (ip && !ip.startsWith('127.')) ips.add(ip);
    }
  } catch {}
  return Array.from(ips);
}

function parseSignal(quality: string) {
  const n = parseInt(quality.replace(/[^0-9]/g, ''), 10);
  if (isNaN(n)) return { percent: 0, bars: 0 };
  const bars = n >= 80 ? 4 : n >= 60 ? 3 : n >= 40 ? 2 : n > 0 ? 1 : 0;
  return { percent: n, bars };
}

async function scanWifi() {
  const networks: any[] = [];
  let connectedSsid = '';
  let connectedBssid = '';
  let interfaceType = 'unknown';
  try {
    const { stdout } = await execAsync('netsh wlan show interfaces', { windowsHide: true, timeout: 5000 });
    const ssidM = stdout.match(/^\s*SSID\s*:\s*(.+)$/m);
    const bssidM = stdout.match(/^\s*BSSID\s*:\s*(.+)$/m);
    const stateM = stdout.match(/^\s*State\s*:\s*(.+)$/m);
    const radioM = stdout.match(/^\s*Radio type\s*:\s*(.+)$/m);
    if (stateM && /connected/i.test(stateM[1])) {
      connectedSsid = ssidM ? ssidM[1].trim() : '';
      connectedBssid = bssidM ? bssidM[1].trim().toLowerCase() : '';
    }
    if (radioM) interfaceType = 'wireless';
  } catch { interfaceType = 'no-wifi-adapter-or-unavailable'; }

  try {
    const { stdout } = await execAsync('netsh wlan show networks mode=bssid', { windowsHide: true, timeout: 12000 });
    const blocks = stdout.split(/\r?\nSSID \d+ :/).slice(1);
    for (const block of blocks) {
      const lines = block.split(/\r?\n/);
      const ssid = (lines[0] || '').trim() || '(Hidden Network)';
      let auth = ''; let signal = ''; let bssid = ''; let radio = '';
      for (const line of lines) {
        const mAuth = line.match(/Authentication\s*:\s*(.+)/i);
        const mSignal = line.match(/Signal\s*:\s*(.+)/i);
        const mBssid = line.match(/BSSID 1\s*:\s*(.+)/i);
        const mRadio = line.match(/Radio type\s*:\s*(.+)/i);
        if (mAuth) auth = mAuth[1].trim();
        if (mSignal) signal = mSignal[1].trim();
        if (mBssid) bssid = mBssid[1].trim().toLowerCase();
        if (mRadio) radio = mRadio[1].trim();
      }
      const sig = parseSignal(signal);
      const isConnected = !!(connectedSsid && ssid === connectedSsid) || !!(connectedBssid && bssid && connectedBssid === bssid);
      const lower = ssid.toLowerCase();
      const mikrotikHint = lower.includes('mikrotik') || lower.includes('routeros') || lower.includes('routerboard') || /^mt[-_]/i.test(ssid);
      networks.push({ ssid, auth, signal, signalPercent: sig.percent, bars: sig.bars, bssid, radio, isConnected, mikrotikHint });
    }
  } catch {}

  const seen = new Set<string>();
  const unique = networks.filter(n => { const k = n.ssid + '|' + n.bssid; if (seen.has(k)) return false; seen.add(k); return true; });
  unique.sort((a,b)=> (b.isConnected?1:0)-(a.isConnected?1:0) || b.signalPercent - a.signalPercent);
  return { networks: unique, connectedSsid, connectedBssid, interfaceType };
}

export const dynamic = 'force-dynamic';
export async function GET() {
  const auth = await requireAdmin(); if (auth) return auth;
  try {
    const [wifi, gateways] = await Promise.all([scanWifi(), getGateways()]);
    const common = ['192.168.88.1', '192.168.0.1', '192.168.1.1', '10.0.0.1'];
    const candidates = Array.from(new Set([...gateways, ...common]));
    const results: any[] = [];
    for (const ip of candidates) {
      const [api, apiSsl] = await Promise.all([checkPort(ip, 8728), checkPort(ip, 8729)]);
      const ready = api || apiSsl;
      let confidence: 'high'|'medium'|'low' = 'low';
      let hint = 'No RouterOS API response detected on 8728/8729.';
      if (ready) { confidence = gateways.includes(ip) ? 'high' : 'medium'; hint = `MikroTik RouterOS API detected (${api?'8728':''}${api&&apiSsl?', ':''}${apiSsl?'8729':''}). Device is ready to configure/connect.`; }
      else if (gateways.includes(ip)) { confidence = 'medium'; hint = 'Gateway detected on your current network. If this is MikroTik, generate and run command to enable API, then connect.'; }
      results.push({ ip, isGateway: gateways.includes(ip), api8728: api, apiSsl, confidence, hint, ready, manageable: ready, type: ready ? 'mikrotik-ready' : gateways.includes(ip) ? 'gateway-unknown' : 'unknown' });
    }
    results.sort((a,b)=> (b.ready?1:0)-(a.ready?1:0) || (b.isGateway?1:0)-(a.isGateway?1:0));

    const hasReadyMikrotik = results.some(r => r.ready);
    const connectedIsGatewayMikrotik = hasReadyMikrotik && results.some(r => r.ready && r.isGateway);
    const enrichedWifi = wifi.networks.map(n => {
      let status = 'unmanaged';
      let label = 'This network/device is unmanaged with this system';
      let manageable = false;
      if (n.isConnected && connectedIsGatewayMikrotik) {
        status = 'ready'; label = 'Connected MikroTik device detected — ready to configure'; manageable = true;
      } else if (n.isConnected && results.some(r=>r.isGateway && !r.ready)) {
        status = 'gateway'; label = 'Connected network gateway detected. If MikroTik, enable API via generated command to manage it.'; manageable = false;
      } else if (n.mikrotikHint) {
        status = n.isConnected ? 'possible-ready' : 'possible-mikrotik';
        label = n.isConnected ? 'Possible MikroTik network (connected). Verify by connecting system to router API.' : 'Possible MikroTik network (SSID hint). Connect to it and scan to verify.';
        manageable = false;
      }
      return { ...n, status, label, manageable };
    });

    return NextResponse.json({ ok: true, data: {
      wifi: { ...wifi, networks: enrichedWifi },
      gateways,
      results,
      best: results.find(r=>r.ready) || results.find(r=>r.isGateway) || null,
      summary: {
        connected: wifi.connectedSsid || null,
        interfaceType: wifi.interfaceType,
        ethernetGateway: gateways[0] || null,
        mikrotikReady: hasReadyMikrotik,
        message: hasReadyMikrotik ? 'MikroTik router detected and ready to configure/connect.' : gateways.length ? 'Network detected. If connected device is MikroTik, generate and run command to enable management.' : 'No router detected. Connect via Ethernet/WiFi to a MikroTik router and scan again.'
      }
    }});
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message || 'Detection failed' }, { status: 500 });
  }
}

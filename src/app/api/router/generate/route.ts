import crypto from 'crypto';
import os from 'os';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { modelWifiInterface } from '@/lib/mikrotik/models';
import { deviceReportRouterLines, voucherPullRouterLines } from '@/lib/device-report-script';
import { saveRouterSetup } from '@/lib/router-setup-store';

const schema = z.object({
  businessName: z.string().min(1),
  wifiName: z.string().min(1),
  routerIp: z.string().optional().default(''),
  portalUrl: z.string().min(1),
  hotspotInterface: z.string().optional().default('bridge'),
  apiPort: z.coerce.number().optional().default(8728),
  wanPort: z.coerce.number().int().min(1).max(5).optional().default(1),
  model: z.string().optional().default('hap-wlan'),
});

function esc(s: string) { return s.replace(/"/g, '\\"'); }

function lanIpv4(routerIp = '') {
  const nets = os.networkInterfaces();
  const found: string[] = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      const family = String(net.family);
      if ((family === 'IPv4' || family === '4') && !net.internal) found.push(net.address);
    }
  }
  const prefix = /^\d+\.\d+\.\d+\.\d+$/.test(routerIp) ? `${routerIp.split('.').slice(0, 3).join('.')}.` : '';
  if (prefix) {
    const same = found.find(ip => ip.startsWith(prefix));
    if (same) return same;
  }
  return found.find(ip => ip.startsWith('192.168.')) || found.find(ip => ip.startsWith('10.')) || found[0] || '';
}

function reachableOrigin(portalUrl: string, routerIp = '') {
  try {
    const url = new URL(portalUrl);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (!local) return url.origin;
    const ip = lanIpv4(routerIp);
    if (!ip) return url.origin;
    return `http://${ip}:${url.port || '3000'}`;
  } catch {
    return portalUrl.replace(/\/$/, '');
  }
}

function bootstrapCommand(wanPort: number, fetchUrl: string) {
  const iface = `ether${wanPort}`;
  let host = '';
  let mode = 'http';
  try {
    const url = new URL(fetchUrl);
    host = url.hostname;
    mode = url.protocol === 'https:' ? 'https' : 'http';
  } catch {
    host = '';
  }
  const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(host);
  const reach = isIp
    ? ':local n 1;'
    : `:local n 0; :for t from=1 to=20 do={:if ($n = 0) do={:do {:resolve "${host}"; :set n 1} on-error={:delay 3s}}};`;
  return `:put "LOGICS: inaanza kwenye ${iface}."; :do {/ip dhcp-client remove [find interface=${iface}]; /ip dhcp-client add interface=${iface} use-peer-dns=yes add-default-route=yes disabled=no} on-error={}; ${reach} :if ($n = 0) do={:put "LOGICS E1: hakuna intaneti kwenye ${iface}. Chomeka waya, bandika tena."} else={:local g 0; :for t from=1 to=3 do={:if ($g = 0) do={:do {/file remove [find name="logics.rsc"]; /tool fetch url="${fetchUrl}" mode=${mode} check-certificate=no output=file dst-path=logics.rsc; :set g 1} on-error={:delay 5s}}}; :if ($g = 1) do={/import file-name=logics.rsc} else={:local d ""; :do {:set d [:tostr [[:parse ":return [/system device-mode get fetch]"]]]} on-error={}; :if ($d = "false") do={:put "LOGICS E2: bandika /system/device-mode/update fetch=yes scheduler=yes hotspot=yes kisha zima umeme sek 10 ndani ya dak 5, bandika tena."} else={:put "LOGICS E3: imeshindwa kupakua. Subiri dak 1, bandika tena."}}}}`;
}

export async function POST(req: Request) {
  try {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Business name, WiFi name and portal URL are required.' }, { status: 400 });
  const { businessName, wifiName, routerIp, portalUrl, hotspotInterface, apiPort, wanPort, model } = parsed.data;
  const wifiInterface = modelWifiInterface(model);
  const wireless = wifiInterface
    ? `:do { /interface wireless security-profiles add name=logics-open mode=none; } on-error={ /interface wireless security-profiles set [find name=logics-open] mode=none; };
/interface wireless security-profiles set [find name=logics-open] mode=none;
:do { /interface bridge port remove [find interface=wlan1]; } on-error={};
:do { /interface bridge port remove [find interface=wlan2]; } on-error={};
:do { /interface bridge port remove [find interface=${wifiInterface}]; } on-error={};
:do { /interface wireless set [find default-name=wlan1] mode=ap-bridge ssid="logics-master" security-profile=default hide-ssid=yes default-authentication=no disabled=no; } on-error={};
:do { /interface wireless set [find default-name=wlan2] mode=ap-bridge ssid="logics-master" security-profile=default hide-ssid=yes default-authentication=no disabled=no; } on-error={};
:do { /interface wireless set [find default-name=${wifiInterface}] mode=ap-bridge ssid="logics-master" security-profile=default hide-ssid=yes default-authentication=no disabled=no; } on-error={};
:do { /interface wireless add name=logics-2g master-interface=wlan1 ssid="${esc(wifiName)}" security-profile=logics-open default-authentication=yes disabled=no; } on-error={ /interface wireless set [find name=logics-2g] ssid="${esc(wifiName)}" security-profile=logics-open default-authentication=yes disabled=no; };
:do { /interface wireless add name=logics-5g master-interface=wlan2 ssid="${esc(wifiName)}" security-profile=logics-open default-authentication=yes disabled=no; } on-error={ /interface wireless set [find name=logics-5g] ssid="${esc(wifiName)}" security-profile=logics-open default-authentication=yes disabled=no; };
:do { /interface wireless set [find name=logics-2g] security-profile=logics-open default-authentication=yes disabled=no; } on-error={};
:do { /interface wireless set [find name=logics-5g] security-profile=logics-open default-authentication=yes disabled=no; } on-error={};`
    : `:log warning "LOGICS_MEDIA: selected model has no wireless card - set the SSID on your access point";`;
  const host = (() => { try { return new URL(portalUrl).host; } catch { return portalUrl.replace(/^https?:\/\//,'').split('/')[0]; } })();
  const portal = portalUrl.replace(/\/$/, '');
  const origin = reachableOrigin(portal, routerIp);
  const gardenHost = (() => { try { return new URL(origin).hostname; } catch { return host.split(':')[0]; } })();
  const token = crypto.randomBytes(16).toString('hex');
  const loginUrl = `${origin}/api/router/setup/${token}/login`;
  const statusUrl = `${origin}/api/router/setup/${token}/status`;
  const fetchMode = loginUrl.startsWith('https') ? 'https' : 'http';
  const loginHook = `on-login={:do { /tool fetch url="${origin}/api/portal/used" mode=${fetchMode} check-certificate=no http-method=post http-data=("user=" . $user . "&mac=" . $"mac-address" . "&ip=" . $address) keep-result=no } on-error={}}`;
  const captiveDns = ['connectivitycheck.gstatic.com', 'connectivitycheck.android.com', 'clients3.google.com', 'captive.apple.com', 'www.msftconnecttest.com', 'detectportal.firefox.com', 'neverssl.com', 'logics.wifi']
    .map(name => `:do { /ip dns static remove [find name="${name}"]; } on-error={};\n:do { /ip dns static add name="${name}" address=10.10.10.1; } on-error={};`)
    .join('\n');
  const portalForward = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(gardenHost)
    ? `:do { /ip firewall nat remove [find comment="LOGICS portal"]; } on-error={};
/ip firewall nat add chain=dstnat action=dst-nat protocol=tcp dst-address=${gardenHost} dst-port=80 to-addresses=${gardenHost} to-ports=3000 comment="LOGICS portal";
/ip firewall nat add chain=srcnat action=masquerade protocol=tcp src-address=10.10.10.0/24 dst-address=${gardenHost} dst-port=3000 comment="LOGICS portal";
:do { /ip firewall filter remove [find comment="LOGICS portal"]; } on-error={};
/ip firewall filter add chain=forward action=accept src-address=10.10.10.0/24 dst-address=${gardenHost} comment="LOGICS portal" place-before=0;`
    : '';
  const hotspot = wifiInterface
    ? `# 8) Customer hotspot. Both radios join logics-hs-br. The internet cable stays on ether${wanPort}.
:do { /interface bridge add name=logics-hs-br protocol-mode=none; } on-error={ /interface bridge set [find name=logics-hs-br] protocol-mode=none; };
:do { /interface bridge port remove [find interface=logics-2g]; } on-error={};
:do { /interface bridge port remove [find interface=logics-5g]; } on-error={};
:do { /interface bridge port add bridge=logics-hs-br interface=logics-2g edge=yes; } on-error={};
:do { /interface bridge port add bridge=logics-hs-br interface=logics-5g edge=yes; } on-error={};
:do { /interface bridge port set [find interface=logics-2g] edge=yes; } on-error={};
:do { /interface bridge port set [find interface=logics-5g] edge=yes; } on-error={};
:do { /ip pool add name=logics-pool ranges=10.10.10.2-10.10.10.254; } on-error={};
:do { /ip address remove [find address="10.10.10.1/24"]; } on-error={};
/ip address add address=10.10.10.1/24 interface=logics-hs-br comment="LOGICS_MEDIA";
:do { /ip dhcp-server network add address=10.10.10.0/24 gateway=10.10.10.1 dns-server=10.10.10.1; } on-error={};
:do { /ip dhcp-server remove [find name=logics-dhcp]; } on-error={};
/ip dhcp-server add name=logics-dhcp interface=logics-hs-br address-pool=logics-pool lease-time=1h disabled=no;
/ip dns set allow-remote-requests=yes servers=8.8.8.8,1.1.1.1;
:do { /ip dhcp-server option add name=logics-capport code=114 value="'http://10.10.10.1/'"; } on-error={ /ip dhcp-server option set [find name=logics-capport] value="'http://10.10.10.1/'"; };
:do { /ip dhcp-server network set [find address=10.10.10.0/24] gateway=10.10.10.1 dns-server=10.10.10.1 dhcp-option=logics-capport; } on-error={};
:do { /ip firewall filter remove [find comment="LOGICS dns"]; } on-error={};
/ip firewall filter add chain=input action=accept protocol=udp dst-port=53 src-address=10.10.10.0/24 comment="LOGICS dns" place-before=0;
/ip firewall filter add chain=input action=accept protocol=tcp dst-port=53 src-address=10.10.10.0/24 comment="LOGICS dns" place-before=0;
${captiveDns}
${portalForward}
/ip hotspot profile set [find name=logics-hs] hotspot-address=10.10.10.1
/ip hotspot profile set [find name=logics-hs] html-directory=hotspot
/ip hotspot profile set [find name=logics-hs] login-by=http-chap,http-pap idle-timeout=30s keepalive-timeout=30s
:do { /tool fetch url="${origin}/hotspot-login.html" mode=${fetchMode} check-certificate=no dst-path=hotspot/login.html; } on-error={ :do { /tool fetch url="${loginUrl}" mode=${fetchMode} check-certificate=no dst-path=hotspot/login.html; } on-error={ :log warning "LOGICS_MEDIA: could not download the login page"; }; };
:do { /tool fetch url="${statusUrl}" mode=${fetchMode} check-certificate=no dst-path=hotspot/status.html; } on-error={};
:do { /ip hotspot remove [find name=logics]; } on-error={};
:do { /ip hotspot add name=logics interface=logics-hs-br address-pool=logics-pool profile=logics-hs idle-timeout=1m keepalive-timeout=30s disabled=no; } on-error={ /ip hotspot set [find name=logics] interface=logics-hs-br address-pool=logics-pool profile=logics-hs idle-timeout=1m keepalive-timeout=30s disabled=no; };
${deviceReportRouterLines(origin)}
${voucherPullRouterLines(origin)}`
    : `:log warning "LOGICS_MEDIA: this model has no wireless card, so the customer hotspot was not created";`;
  const script = `# LOGICS_MEDIA Hotspot Setup Command (review before running on MikroTik terminal)
# Router: ${routerIp || 'any MikroTik router'} | Business: ${businessName} | WiFi SSID: ${wifiName}
# Model: ${model} | WAN cable is on ether${wanPort}. Do not bind the hotspot to ether${wanPort}.
# Paste in WinBox > New Terminal (or SSH). Adjust interface names for your router.

:log info "LOGICS_MEDIA setup start";
/system backup save name=("logics_backup_" . [:tostr [/system clock get time]]);

# 1) Identity/business label
/system identity set name="${esc(businessName)}";

# 2) Enable RouterOS API and create the API user. The person pasting the command does not type this password.
:do { /ip service set [find name=api] disabled=no port=${apiPort || 8728}; } on-error={ :log warning "LOGICS_MEDIA: could not enable API"; };
:do { /user add name="${esc(process.env.MIKROTIK_USER || 'logics_admin')}" group=full password="${esc(process.env.MIKROTIK_PASSWORD || '')}"; } on-error={ /user set [find name="${esc(process.env.MIKROTIK_USER || 'logics_admin')}"] group=full password="${esc(process.env.MIKROTIK_PASSWORD || '')}"; };

# 3) Open WiFi SSID on the selected model interface. WAN stays on ether${wanPort}.
${wireless}

# 4) Hotspot profile for HTTP login/redirect. The phone is sent to the package portal before internet.
:do { /ip hotspot profile add name=logics-hs login-by=http-chap,http-pap idle-timeout=30s keepalive-timeout=30s html-directory=flash/hotspot hotspot-address=10.10.10.1 open-status-page=always ${loginHook}; } on-error={ /ip hotspot profile set [find name=logics-hs] login-by=http-chap,http-pap idle-timeout=30s keepalive-timeout=30s html-directory=flash/hotspot hotspot-address=10.10.10.1 open-status-page=always ${loginHook}; };

# 5) Walled garden to allow portal and WhatsApp before authentication
:do { /ip hotspot walled-garden add dst-host="${esc(gardenHost)}" comment="LOGICS portal" place-before=0; } on-error={};
:do { /ip hotspot walled-garden add dst-host="*.vercel.app" comment="LOGICS portal" place-before=0; } on-error={};
:do { /ip hotspot walled-garden add dst-host="wa.me" comment="LOGICS whatsapp" place-before=0; } on-error={};
:do { /ip hotspot walled-garden add dst-host="api.whatsapp.com" comment="LOGICS whatsapp" place-before=0; } on-error={};
:do { /ip hotspot walled-garden add dst-host="whatsapp.com" comment="LOGICS whatsapp" place-before=0; } on-error={};
:do { /ip hotspot walled-garden add dst-host="*.whatsapp.com" comment="LOGICS whatsapp" place-before=0; } on-error={};
${/^\d{1,3}(?:\.\d{1,3}){3}$/.test(gardenHost) ? `:do { /ip hotspot walled-garden ip add action=accept dst-address=${gardenHost}/32 comment="LOGICS portal"; } on-error={};` : ''}

# 6) Captive portal redirect. The router downloads login.html and sends the phone to ${origin}/portal.

# 7) Default token/profile example (edit rates/limits)
:do { /ip hotspot user profile add name="LOGICS_DEFAULT" shared-users=1 rate-limit="5M/2M"; } on-error={}; 
:do { /ip hotspot user profile set [find name="LOGICS_DEFAULT"] shared-users=1 rate-limit="5M/2M"; } on-error={};

${hotspot}

:do { :local ver [/system resource get version]; :local brd [/system resource get board-name]; :local idn [/system identity get name]; /tool fetch url="${origin}/api/router/setup/${token}/report" mode=${fetchMode} check-certificate=no http-method=post http-data=("name=" . $idn . "&version=" . $ver . "&board=" . $brd) keep-result=no; } on-error={ :log warning "LOGICS_MEDIA: could not report the board"; };
:log info "LOGICS_MEDIA setup script completed.";
:put "LOGICS_MEDIA: Script finished. Verify hotspot server is bound to customer interface (${hotspotInterface}), API is reachable, and portal redirect works.";
/system identity print;
/ip service print where name~"api";`;

  await saveRouterSetup(script, `${origin}/portal`, token);
  const fetchUrl = `${origin}/api/router/setup/${token}/full`;
  const command = bootstrapCommand(wanPort, fetchUrl);
  return NextResponse.json({ ok: true, data: { command, fetchUrl, portal, host, note: 'Paste the one-line command in New Terminal. The router downloads ping, phones, used tokens, voucher pull, and disconnect/allow.' } });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || 'Could not generate the command.' }, { status: 500 });
  }
}

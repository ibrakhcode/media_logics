export function routerHealthPingSource(origin: string, pingUrl: string) {
  const mode = origin.startsWith('https') ? 'https' : 'http';
  return `:local idn [/system identity get name]; :local ver [/system resource get version]; :local brd [/system resource get board-name]; :local cpu [/system resource get cpu-load]; :local ram [/system resource get free-memory]; :local ramtot [/system resource get total-memory]; :local tmp ""; :do { :set tmp [/system health get temperature] } on-error={}; :if ([:len [:tostr $tmp]] = 0) do={ :do { :set tmp [/system health get [find where name=temperature] value] } on-error={} }; :if ([:len [:tostr $tmp]] = 0) do={ :do { :set tmp [/system health get [find where name="cpu-temperature"] value] } on-error={} }; :do { /tool fetch url="${pingUrl}" mode=${mode} check-certificate=no http-method=post http-data=("name=" . $idn . "&version=" . $ver . "&board=" . $brd . "&cpu=" . $cpu . "&ram=" . $ram . "&ramtotal=" . $ramtot . "&temp=" . $tmp) keep-result=no } on-error={}`;
}

export function hotspotClientsReportSource(origin: string) {
  const mode = origin.startsWith('https') ? 'https' : 'http';
  const report = `${origin}/api/devices/report`;
  return `:local out ""; :do { :foreach i in=[/ip hotspot active find] do={ :local mac [/ip hotspot active get $i mac-address]; :local ip [/ip hotspot active get $i address]; :local user [/ip hotspot active get $i user]; :local bin [/ip hotspot active get $i bytes-in]; :local bout [/ip hotspot active get $i bytes-out]; :local upt [/ip hotspot active get $i uptime]; :local hname ""; :local profile ""; :local lease [/ip dhcp-server lease find mac-address=$mac]; :if ([:len $lease] > 0) do={ :set hname [/ip dhcp-server lease get [:pick $lease 0] host-name] }; :if ([:len $user] > 0) do={ :local usr [/ip hotspot user find name=$user]; :if ([:len $usr] > 0) do={ :set profile [/ip hotspot user get [:pick $usr 0] profile] } }; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=" . $user . "|profile=" . $profile . "|auth=true|bin=" . $bin . "|bout=" . $bout . "|up=" . $upt . ";") } } on-error={}; :do { :foreach i in=[/ip hotspot host find] do={ :local mac [/ip hotspot host get $i mac-address]; :if ([:find $out $mac] < 0) do={ :local ip [/ip hotspot host get $i address]; :local auth [/ip hotspot host get $i authorized]; :local hname ""; :local lease [/ip dhcp-server lease find mac-address=$mac]; :if ([:len $lease] > 0) do={ :if ([:len $ip] = 0) do={ :set ip [/ip dhcp-server lease get [:pick $lease 0] address] }; :set hname [/ip dhcp-server lease get [:pick $lease 0] host-name] }; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=|profile=none|auth=" . $auth . "|bin=0|bout=0|up=;") } } } on-error={}; :do { :foreach i in=[/ip dhcp-server lease find] do={ :local mac [/ip dhcp-server lease get $i mac-address]; :if ([:find $out $mac] < 0) do={ :local ip [/ip dhcp-server lease get $i address]; :local hname [/ip dhcp-server lease get $i host-name]; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=|profile=none|auth=false|bin=0|bout=0|up=;") } } } on-error={}; :do { :foreach i in=[/interface wifi registration-table find] do={ :local mac [/interface wifi registration-table get $i mac-address]; :if ([:find $out $mac] < 0) do={ :local ip ""; :local hname ""; :local lease [/ip dhcp-server lease find mac-address=$mac]; :if ([:len $lease] > 0) do={ :set ip [/ip dhcp-server lease get [:pick $lease 0] address]; :set hname [/ip dhcp-server lease get [:pick $lease 0] host-name] }; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=|profile=none|auth=false|bin=0|bout=0|up=;") } } } on-error={}; :do { :foreach i in=[/interface wireless registration-table find] do={ :local mac [/interface wireless registration-table get $i mac-address]; :if ([:find $out $mac] < 0) do={ :local ip ""; :local hname ""; :local lease [/ip dhcp-server lease find mac-address=$mac]; :if ([:len $lease] > 0) do={ :set ip [/ip dhcp-server lease get [:pick $lease 0] address]; :set hname [/ip dhcp-server lease get [:pick $lease 0] host-name] }; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=|profile=none|auth=false|bin=0|bout=0|up=;") } } } on-error={}; :if ([:len $out] = 0) do={ :set out "none=1" }; :do { /tool fetch url="${report}" mode=${mode} check-certificate=no http-method=post http-data=$out keep-result=no } on-error={}`;
}

export function voucherPullRouterLines(origin: string) {
  const key = process.env.ROUTER_SYNC_KEY || '';
  if (!key) return '';
  const mode = origin.startsWith('https') ? 'https' : 'http';
  const url = `${origin}/api/vouchers/pull/${key}`;
  return `:do { /system script remove [find name=logics-vouchers]; } on-error={};
/system script add name=logics-vouchers policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon source={:do { /tool fetch url="${url}" mode=${mode} check-certificate=no dst-path=logics-vouchers.rsc; :do { /import file-name=logics-vouchers.rsc } on-error={} } on-error={}};
:do { /system scheduler remove [find name=logics-vouchers]; } on-error={};
/system scheduler add name=logics-vouchers interval=1m on-event="/system script run logics-vouchers" policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon start-time=startup;
/system script run logics-vouchers`;
}

export function deviceReportRouterLines(origin: string) {
  const mode = origin.startsWith('https') ? 'https' : 'http';
  const key = process.env.ROUTER_SYNC_KEY || '';
  const ping = key ? `${origin}/api/devices/ping/${key}` : `${origin}/api/devices/ping`;
  const commands = key ? `/tool fetch url="${origin}/api/devices/commands/${key}" mode=${mode} check-certificate=no dst-path=logics-cmd.rsc; :do { /import file-name=logics-cmd.rsc } on-error={}` : '';
  const report = hotspotClientsReportSource(origin);
  return `:do { /system script remove [find name=logics-devices]; } on-error={};
/system script add name=logics-devices policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon source={${routerHealthPingSource(origin, ping)}; ${report}; ${commands}};
:do { /system scheduler remove [find name=logics-devices]; } on-error={};
/system scheduler add name=logics-devices interval=5s on-event="/system script run logics-devices" policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon start-time=startup;
/system script run logics-devices`;
}

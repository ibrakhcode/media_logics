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
  return `:do { /system script remove [find name=logics-devices]; } on-error={};
/system script add name=logics-devices policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon source={:local idn [/system identity get name]; :local ver [/system resource get version]; :local brd [/system resource get board-name]; :do { /tool fetch url="${ping}" mode=${mode} check-certificate=no http-method=post http-data=("name=" . $idn . "&version=" . $ver . "&board=" . $brd) keep-result=no } on-error={}; :local out ""; :do { :foreach i in=[/interface wireless registration-table find] do={ :local mac [/interface wireless registration-table get $i mac-address]; :local ip ""; :local hname ""; :local user ""; :local profile ""; :local auth "false"; :local lease [/ip dhcp-server lease find mac-address=$mac]; :if ([:len $lease] > 0) do={ :set ip [/ip dhcp-server lease get [:pick $lease 0] address]; :set hname [/ip dhcp-server lease get [:pick $lease 0] host-name] }; :local ac [/ip hotspot active find mac-address=$mac]; :local bin 0; :local bout 0; :local upt ""; :if ([:len $ac] > 0) do={ :set user [/ip hotspot active get [:pick $ac 0] user]; :set auth "true"; :if ([:len $ip] = 0) do={ :set ip [/ip hotspot active get [:pick $ac 0] address] }; :set bin [/ip hotspot active get [:pick $ac 0] bytes-in]; :set bout [/ip hotspot active get [:pick $ac 0] bytes-out]; :set upt [/ip hotspot active get [:pick $ac 0] uptime] }; :local hs [/ip hotspot host find mac-address=$mac]; :if ([:len $hs] > 0) do={ :if ([:len $ip] = 0) do={ :set ip [/ip hotspot host get [:pick $hs 0] address] }; :if ($auth = "false") do={ :set auth [/ip hotspot host get [:pick $hs 0] authorized] } }; :local bd [/ip hotspot ip-binding find mac-address=$mac]; :if ([:len $bd] > 0) do={ :if ([/ip hotspot ip-binding get [:pick $bd 0] type] = "bypassed") do={ :set auth "true" } }; :if ([:len $user] > 0) do={ :local usr [/ip hotspot user find name=$user]; :if ([:len $usr] > 0) do={ :set profile [/ip hotspot user get [:pick $usr 0] profile] } }; :set out ($out . "mac=" . $mac . "|ip=" . $ip . "|name=" . $hname . "|user=" . $user . "|profile=" . $profile . "|auth=" . $auth . "|bin=" . $bin . "|bout=" . $bout . "|up=" . $upt . ";") } } on-error={}; :if ([:len $out] = 0) do={ :set out "none=1" }; :do { /tool fetch url="${origin}/api/devices/report" mode=${mode} check-certificate=no http-method=post http-data=$out keep-result=no } on-error={}; ${commands}};
:do { /system scheduler remove [find name=logics-devices]; } on-error={};
/system scheduler add name=logics-devices interval=5s on-event="/system script run logics-devices" policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon start-time=startup;
/system script run logics-devices`;
}

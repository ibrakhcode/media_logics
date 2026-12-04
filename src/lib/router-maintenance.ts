export function routerMaintenanceLines() {
  return [
    ':do { /system watchdog set watch-address=none watchdog-timer=yes } on-error={ :do { /system watchdog set watch-address="" watchdog-timer=yes } on-error={} }',
    ':do { /ip hotspot walled-garden add dst-host="api.whatsapp.com" comment="LOGICS whatsapp" } on-error={}',
    ':do { /ip hotspot walled-garden add dst-host="wa.me" comment="LOGICS whatsapp" } on-error={}',
    ':do { /ip hotspot walled-garden add dst-host="whatsapp.com" comment="LOGICS whatsapp" } on-error={}',
    ':do { /ip hotspot walled-garden add dst-host="*.whatsapp.com" comment="LOGICS whatsapp" } on-error={}',
    ':do { /ip hotspot walled-garden add dst-host="*.whatsapp.net" comment="LOGICS whatsapp" } on-error={}',
    ':if ([:len [/system scheduler find name=logics-weekly-reboot]] = 0) do={ /system scheduler add name=logics-weekly-reboot start-time=04:00:00 interval=1w on-event="/system reboot" policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon }',
    ':if ([:len [/system scheduler find name=logics-daily-backup]] = 0) do={ /system scheduler add name=logics-daily-backup start-time=03:00:00 interval=1d on-event="/system backup save name=logics-daily" policy=ftp,reboot,read,write,policy,test,password,sniff,sensitive,romon }',
  ];
}

export function ssidToggleLines(on: boolean, ssid = '') {
  const name = String(ssid || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const find = name ? `[find ssid="${name}"]` : '[find]';
  const verb = on ? 'enable' : 'disable';
  return [
    `:do { /interface wireless ${verb} ${find} } on-error={}`,
    `:do { /interface wifi ${verb} ${find} } on-error={}`,
    `:do { /ip hotspot ${verb} [find] } on-error={}`,
  ];
}

export function limitWaitingHostsLines(max: number) {
  const n = Math.max(5, Math.min(200, Math.floor(max)));
  return [
    `:local waiting [/ip hotspot host find authorized=no]; :local n [:len $waiting]; :if ($n > ${n}) do={ :local extra ($n - ${n}); :for i from=0 to=($extra - 1) do={ :do { /ip hotspot host remove [:pick $waiting $i] } on-error={} } };`,
  ];
}

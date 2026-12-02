export const ROUTER_MODELS = [
  { id: 'hap-wlan', label: 'hAP / hAP ac (wlan1)', wifi: 'wlan1' },
  { id: 'hap-ax', label: 'hAP ax (wifi1)', wifi: 'wifi1' },
  { id: 'no-wifi', label: 'No wireless card', wifi: '' },
] as const;

export function modelWifiInterface(model: string) {
  return ROUTER_MODELS.find(item => item.id === model)?.wifi ?? 'wlan1';
}

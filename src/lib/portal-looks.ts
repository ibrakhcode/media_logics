export const portalLooks = [
  { id: 'classic', label: 'Classic', background: '#f7f4ef', color: '#10243A' },
  { id: 'light', label: 'Light', background: '#ffffff', color: '#10243A' },
  { id: 'soft', label: 'Soft', background: '#fffbeb', color: '#10243A' },
  { id: 'dark', label: 'Dark', background: '#10243A', color: '#ffffff' },
  { id: 'vibrant', label: 'Vibrant cards', background: '#1d4ed8', color: '#ffffff' },
  { id: 'gradient', label: 'Gradient', background: '#0ea5e9', color: '#ffffff' },
  { id: 'mtaani', label: 'Mtaani', background: '#7c2d12', color: '#fff7ed' },
  { id: 'elegant', label: 'Elegant', background: '#1c1917', color: '#f5f5f4' },
  { id: 'night', label: 'Night', background: '#020617', color: '#e2e8f0' },
  { id: 'sokoni', label: 'Sokoni', background: '#b45309', color: '#fffbeb' },
  { id: 'pwani', label: 'Pwani', background: '#0f766e', color: '#f0fdfa' },
  { id: 'ofisi', label: 'Ofisi', background: '#e2e8f0', color: '#0f172a' },
  { id: 'chuo', label: 'Chuo', background: '#1e3a8a', color: '#eff6ff' },
  { id: 'porini', label: 'Porini', background: '#14532d', color: '#f0fdf4' },
  { id: 'duka', label: 'Duka la Simu', background: '#111827', color: '#f9fafb' },
  { id: 'glass', label: 'Frosted Glass', background: '#334155', color: '#f8fafc' },
  { id: 'karatasi', label: 'Karatasi', background: '#faf5ef', color: '#44403c' },
  { id: 'jiji', label: 'Jiji (usiku)', background: '#0b1120', color: '#f8fafc' },
  { id: 'machweo', label: 'Machweo', background: '#9a3412', color: '#fff7ed' },
  { id: 'ndimu', label: 'Ndimu', background: '#65a30d', color: '#f7fee7' },
  { id: 'mtumbwi', label: 'Mtumbwi', background: '#155e75', color: '#ecfeff' },
  { id: 'pipi', label: 'Pipi', background: '#be185d', color: '#fdf2f8' },
  { id: 'uwanja', label: 'Uwanja', background: '#166534', color: '#f0fdf4' },
  { id: 'wimbi', label: 'Wimbi', background: '#0369a1', color: '#f0f9ff' },
  { id: 'bambo', label: 'Bambo', background: '#a16207', color: '#fefce8' },
  { id: 'ufukwe', label: 'Ufukwe', background: '#0284c7', color: '#f0f9ff' },
];

export function portalLook(id?: string) {
  return portalLooks.find(item => item.id === id) || portalLooks[0];
}

export function portalIsLight(background?: string) {
  const hex = (background || '#ffffff').replace('#', '');
  if (hex.length < 6) return true;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return (red * 299 + green * 587 + blue * 114) / 1000 > 160;
}

function mix(hex: string, toward: string, amount: number) {
  const read = (value: string) => {
    const raw = value.replace('#', '');
    return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
  };
  const from = read(hex);
  const to = read(toward);
  const next = from.map((part, index) => Math.round(part + (to[index] - part) * amount));
  return `#${next.map(part => part.toString(16).padStart(2, '0')).join('')}`;
}

export function portalTheme(look?: { id?: string; background?: string; color?: string }) {
  const id = look?.id || 'classic';
  const background = look?.background || '#f7f4ef';
  const color = look?.color || '#10243A';
  const beach = id === 'ufukwe';
  const lightPage = portalIsLight(background);
  const header = beach ? '#123888' : (lightPage ? color : background);
  const tile = beach ? '#1d4ed8' : (lightPage ? mix(color, background, 0.2) : mix(background, '#ffffff', 0.32));
  return {
    beach,
    background,
    header,
    headerDeep: beach ? '#0c2d78' : mix(header, '#000000', 0.32),
    tile,
    tileDeep: beach ? '#12307a' : mix(tile, '#000000', 0.34),
    ink: portalIsLight(header) ? '#0f172a' : '#ffffff',
    name: portalIsLight(header) ? '#0f172a' : '#7dd3fc',
  };
}

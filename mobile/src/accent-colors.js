export const DEFAULT_ACCENT = '#D2F87A';

export const ACCENT_PRESETS = [
  { name: 'Offbeat', color: DEFAULT_ACCENT }, { name: 'Forest', color: '#2F855A' },
  { name: 'Mint', color: '#5EE6B1' }, { name: 'Teal', color: '#0D9488' },
  { name: 'Lagoon', color: '#22D3EE' }, { name: 'Sky', color: '#38BDF8' },
  { name: 'Ocean', color: '#2563EB' }, { name: 'Midnight', color: '#3730A3' },
  { name: 'Iris', color: '#7C3AED' }, { name: 'Lavender', color: '#B69CFF' },
  { name: 'Orchid', color: '#D946EF' }, { name: 'Berry', color: '#BE185D' },
  { name: 'Rose', color: '#F472B6' }, { name: 'Cherry', color: '#E11D48' },
  { name: 'Coral', color: '#FB7185' }, { name: 'Terracotta', color: '#C66A46' },
  { name: 'Tangerine', color: '#F97316' }, { name: 'Amber', color: '#F59E0B' },
  { name: 'Sunshine', color: '#FACC15' }, { name: 'Olive', color: '#8A9A39' },
  { name: 'Cocoa', color: '#8B5E3C' }, { name: 'Slate', color: '#64748B' },
  { name: 'Pearl', color: '#F5F5F4' }, { name: 'Graphite', color: '#292524' },
];

export function normalizeHexColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${[...hex].map((digit) => digit + digit).join('').toUpperCase()}`;
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
}

const rgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const toHex = (values) => `#${values.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const mix = (first, second, amount) => toHex(rgb(first).map((channel, index) => channel + (rgb(second)[index] - channel) * amount));
const luminance = (hex) => rgb(hex).map((channel) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}).reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);

export function contrastRatio(first, second) {
  const a = luminance(first); const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const readableText = (background) => contrastRatio(background, '#FFFFFF') >= contrastRatio(background, '#000000') ? '#FFFFFF' : '#000000';

function ensureContrast(color, backgrounds, minimum) {
  const score = (candidate) => Math.min(...backgrounds.map((background) => contrastRatio(candidate, background)));
  if (score(color) >= minimum) return color;
  const target = score('#FFFFFF') > score('#000000') ? '#FFFFFF' : '#000000';
  let low = 0; let high = 1;
  for (let step = 0; step < 24; step++) {
    const amount = (low + high) / 2;
    if (score(mix(color, target, amount)) >= minimum) high = amount;
    else low = amount;
  }
  return mix(color, target, high);
}

export function applyAccent(base, value) {
  const accent = normalizeHexColor(value) || DEFAULT_ACCENT;
  // Preserve Offbeat's original palette, including its forest/lime pairing.
  if (accent === DEFAULT_ACCENT) return base;
  const dark = base.background === '#000000';
  const softGreen = mix(accent, base.background, dark ? 0.84 : 0.91);
  const surfaces = [base.background, base.surface, base.subtle];
  const primary = ensureContrast(accent, surfaces, 3);
  const onPrimary = readableText(primary);
  const brandSurface = mix(accent, '#000000', 0.8);
  return {
    ...base,
    primary, onPrimary, selected: primary, onSelected: onPrimary,
    lime: primary, onAccent: onPrimary, softGreen,
    green: ensureContrast(accent, [...surfaces, softGreen], 4.5),
    brandSurface, onBrand: '#FFFFFF', brandMuted: mix(accent, '#FFFFFF', 0.8),
    brandBorder: ensureContrast(accent, [brandSurface], 3),
    photoScrim: `${brandSurface}BF`,
  };
}

export function hsvToHex(hue, saturation, value) {
  const h = ((hue % 360) + 360) % 360 / 60;
  const s = Math.max(0, Math.min(1, saturation)); const v = Math.max(0, Math.min(1, value));
  const chroma = v * s; const x = chroma * (1 - Math.abs(h % 2 - 1));
  const channels = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]][Math.floor(h)];
  return toHex(channels.map((channel) => (channel + v - chroma) * 255));
}

export function hexToHsv(value) {
  const [r, g, b] = rgb(normalizeHexColor(value) || DEFAULT_ACCENT).map((channel) => channel / 255);
  const maximum = Math.max(r, g, b); const minimum = Math.min(r, g, b); const difference = maximum - minimum;
  const hue = !difference ? 0 : maximum === r ? ((g - b) / difference) % 6 : maximum === g ? (b - r) / difference + 2 : (r - g) / difference + 4;
  return { hue: (hue * 60 + 360) % 360, saturation: maximum ? difference / maximum : 0, value: maximum };
}

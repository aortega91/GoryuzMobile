/**
 * Colours for the virtual drapes — zena ARScannerModal's presets and its
 * `describeHex`. The name matters: it is what the AI is asked about, so a
 * custom colour is described ("dark red") rather than sent as a hex.
 */
import type { TFunction } from 'i18next';

export interface DrapeColor {
  /** Overlay colour, `rgba(r,g,b,0.4)` — the format zena stores. */
  hex: string;
  name: string;
}

const OVERLAY_ALPHA = 0.4;

export const toOverlay = (r: number, g: number, b: number) => `rgba(${r},${g},${b},${OVERLAY_ALPHA})`;

/** The swatch shows the colour opaque; the face overlay uses it at 40 %. */
export const toSolid = (overlay: string) => overlay.replace(/,\s*0?\.\d+\)$/, ',1)');

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = match[1];
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

/** zena's five starting drapes. */
export function presetDrapes(t: TFunction): DrapeColor[] {
  return [
    { hex: toOverlay(220, 20, 60), name: t('styles.drape.preset.crimson') },
    { hex: toOverlay(0, 0, 128), name: t('styles.drape.preset.navy') },
    { hex: toOverlay(80, 200, 120), name: t('styles.drape.preset.emerald') },
    { hex: toOverlay(255, 219, 88), name: t('styles.drape.preset.mustard') },
    { hex: toOverlay(192, 192, 192), name: t('styles.drape.preset.silver') },
  ];
}

/**
 * The "+" colour choices. zena opens the browser's colour input; there is no
 * native equivalent, so a palette covering every hue at three depths plus the
 * neutrals stands in for it.
 */
export const CUSTOM_PALETTE = [
  '#7F1D1D', '#DC2626', '#FCA5A5',
  '#7C2D12', '#EA580C', '#FDBA74',
  '#713F12', '#EAB308', '#FDE68A',
  '#14532D', '#16A34A', '#86EFAC',
  '#134E4A', '#0D9488', '#5EEAD4',
  '#1E3A8A', '#2563EB', '#93C5FD',
  '#4C1D95', '#7C3AED', '#C4B5FD',
  '#831843', '#DB2777', '#F9A8D4',
  '#111827', '#6B7280', '#F9FAFB',
  '#3F2A1D', '#A0785A', '#E8D5B7',
];

type Tone = 'red' | 'orange' | 'yellow' | 'green' | 'turquoise' | 'blue' | 'purple' | 'pink';

/** Readable name for a colour from its hue and lightness (zena `describeHex`). */
export function describeColor(t: TFunction, r: number, g: number, b: number): string {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const light = (max + min) / 2;
  const delta = max - min;

  if (delta < 0.08) {
    const neutral = light > 0.8 ? 'white' : light > 0.55 ? 'lightGray' : light > 0.25 ? 'gray' : 'black';
    return t(`styles.drape.neutral.${neutral}`);
  }

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  let hue: number;
  if (max === rn) hue = ((gn - bn) / delta) % 6;
  else if (max === gn) hue = (bn - rn) / delta + 2;
  else hue = (rn - gn) / delta + 4;
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  let tone: Tone;
  if (hue < 15 || hue >= 345) tone = 'red';
  else if (hue < 45) tone = 'orange';
  else if (hue < 70) tone = 'yellow';
  else if (hue < 165) tone = 'green';
  else if (hue < 200) tone = 'turquoise';
  else if (hue < 255) tone = 'blue';
  else if (hue < 290) tone = 'purple';
  else tone = 'pink';

  const name = t(`styles.drape.tone.${tone}`);
  if (light > 0.72) return t('styles.drape.shadeLight', { tone: name });
  if (light < 0.32) return t('styles.drape.shadeDark', { tone: name });
  return name;
}

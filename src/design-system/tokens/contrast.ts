/**
 * WCAG 2.2 contrast ratio between two opaque hex colors (#RGB, #RRGGBB or #RRGGBBAA,
 * alpha ignored). Used by the token tests and the catalog to audit text/background pairs.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

const expand = (hex: string): string => {
  const clean = hex.replace('#', '');
  return clean.length === 3
    ? clean
        .split('')
        .map((c) => c + c)
        .join('')
    : clean.slice(0, 6);
};

const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const full = expand(hex);
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(full.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (foreground: string, background: string): number => {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

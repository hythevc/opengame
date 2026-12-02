// WCAG 2.x contrast for the theme's six-digit hex colours: blend a colour over a background at an
// opacity, and compute the contrast ratio of two colours (1 to 21).
export type Rgb = readonly [number, number, number];

function channels(colour: string | Rgb): Rgb {
  if (typeof colour !== 'string') return colour;
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  if (!match) throw new Error(`not a six-digit hex colour: ${colour}`);
  return [parseInt(match[1] ?? '', 16), parseInt(match[2] ?? '', 16), parseInt(match[3] ?? '', 16)];
}

export function blend(foreground: string, background: string, opacity: number): Rgb {
  const fg = channels(foreground);
  const bg = channels(background);
  return [0, 1, 2].map(i => (fg[i] ?? 0) * opacity + (bg[i] ?? 0) * (1 - opacity)) as unknown as Rgb;
}

function luminance(colour: string | Rgb): number {
  const [r, g, b] = channels(colour).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

export function contrastRatio(a: string | Rgb, b: string | Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

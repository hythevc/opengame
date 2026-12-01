const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export const formatSeconds = (seconds: number): string => `${seconds.toFixed(1)} s`;

export function aspectRatio({ width, height }: { width: number; height: number }): string {
  const d = gcd(Math.round(width), Math.round(height)) || 1;
  return `${Math.round(width) / d}:${Math.round(height) / d}`;
}

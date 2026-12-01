export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const product = (xs: number[]) => xs.reduce((a, b) => a * b, 1);

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
export const lcmAll = (xs: number[]) => xs.reduce(lcm, 1);

/** Modulo that is always non-negative. */
export const mod = (n: number, m: number) => ((n % m) + m) % m;

export const range = (start: number, end: number, step = 1): number[] =>
  Array.from({ length: Math.max(0, Math.ceil((end - start) / step)) }, (_, i) => start + i * step);

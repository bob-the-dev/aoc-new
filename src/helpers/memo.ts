/**
 * Memoize functions by their JSON-serialised arguments.
 * Keep a reference to the Memo to inspect or clear its cache between runs.
 *
 *   const memo = new Memo('paths');
 *   const count = memo.memoize((node: string, seen: boolean): number => ...);
 */
export class Memo {
  stored = new Map<string, unknown>();
  id: string;

  constructor(name?: string) {
    this.id = name ?? crypto.randomUUID();
  }

  memoize<Args extends unknown[], Result>(originalFunction: (...args: Args) => Result) {
    return (...args: Args): Result => {
      const k = JSON.stringify(args);
      if (this.stored.has(k)) return this.stored.get(k) as Result;
      const result = originalFunction(...args);
      this.stored.set(k, result);
      return result;
    };
  }

  clear() {
    this.stored.clear();
  }
}

/** One-off memoization when you don't need access to the cache. */
export const memoize = <Args extends unknown[], Result>(fn: (...args: Args) => Result) => new Memo().memoize(fn);

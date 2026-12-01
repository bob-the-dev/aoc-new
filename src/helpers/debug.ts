/** Log primitives as-is and everything else as readable JSON (Maps and Sets included). */
export const log = (input: unknown) => {
  if (['string', 'number', 'bigint', 'boolean'].includes(typeof input)) {
    return console.log(input);
  }
  return console.log(
    JSON.stringify(
      input,
      (_, v) => (v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : typeof v === 'bigint' ? `${v}n` : v),
      1,
    ),
  );
};

/** Sleep, e.g. for animating a grid in the terminal. */
export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let quiet = false;

/** Set by the runner from the `quiet` flag. */
export const setQuiet = (value: boolean) => {
  quiet = value;
};

/** True when the run was started with `quiet`, e.g. `if (isQuiet()) return ...` to skip a slow part. */
export const isQuiet = () => quiet;

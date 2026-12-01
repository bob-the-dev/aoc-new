/** Split input into lines. */
export const lines = (input: string): string[] => input.split('\n');

/** Split input into blank-line separated blocks. */
export const blocks = (input: string): string[] => input.split(/\n\s*\n/);

/** Extract all (optionally negative) integers from a string. */
export const ints = (s: string): number[] => (s.match(/-?\d+/g) ?? []).map(Number);

/** Extract all non-negative integers (ignores '-' so ranges like "3-7" parse as [3, 7]). */
export const uints = (s: string): number[] => (s.match(/\d+/g) ?? []).map(Number);

/** Parse input into a 2D array of characters. */
export const charGrid = (input: string): string[][] => lines(input).map((l) => [...l]);

/** Parse input into a 2D array of single-digit numbers. */
export const digitGrid = (input: string): number[][] => lines(input).map((l) => [...l].map(Number));

/** Split on any run of whitespace, ignoring leading/trailing spaces (handles column-aligned input). */
export const words = (s: string): string[] => s.trim().split(/\s+/);

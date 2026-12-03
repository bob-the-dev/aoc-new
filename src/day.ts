import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSession, loginAndStoreSession } from './session.ts';

export const SRC_DIR = fileURLToPath(new URL('.', import.meta.url));

const envFile = join(SRC_DIR, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export type Answer = string | number | bigint | null | undefined;
export type Solver = (input: string) => Answer | Promise<Answer>;

export interface Puzzle {
  year: number;
  day: number;
}

export const dayDir = ({ year, day }: Puzzle) => join(SRC_DIR, String(year), String(day).padStart(2, '0'));
export const partFile = (puzzle: Puzzle, part: 1 | 2) => join(dayDir(puzzle), `0${part}.ts`);

/** Current date in Advent of Code's timezone (puzzles unlock at midnight EST). */
function aocNow() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export interface Target {
  puzzle: Puzzle;
  part?: 1 | 2;
  /** 1-based index of a single multi-case test to run. */
  case?: number;
  /** Silence console output from solutions while they run. */
  quiet?: boolean;
}

/**
 * Parse flag-free arguments, so they survive `npm test 1 2` (npm swallows flags like `-p`):
 *   - a number >= 2015      -> year (default: current year)
 *   - first number 1-25     -> day  (default: today, during December)
 *   - next number 1-2       -> part (default: both); `p2` / `part2` also work
 *   - `c3` / `case3`        -> run only test case 3 of a multi-case test
 *   - `quiet` / `q`         -> silence console output from solutions
 *   - `day3` is accepted as a day
 */
export function resolveTarget(args: string[]): Target {
  const now = aocNow();
  let year: number | undefined;
  let day: number | undefined;
  let part: 1 | 2 | undefined;
  let caseNo: number | undefined;
  let quiet = false;

  for (const arg of args) {
    const partMatch = arg.match(/^p(?:art)?([12])$/i);
    const caseMatch = arg.match(/^c(?:ase)?(\d+)$/i);
    const n = Number(arg.replace(/^day/i, ''));
    if (partMatch) part = Number(partMatch[1]) as 1 | 2;
    else if (/^(?:q|quiet)$/i.test(arg)) quiet = true;
    else if (caseMatch) {
      caseNo = Number(caseMatch[1]);
      if (caseNo < 1) throw new Error(`Invalid case "${arg}". Case numbers start at 1.`);
    } else if (!Number.isInteger(n)) throw new Error(`Unknown argument "${arg}".`);
    else if (n >= 2015 && year === undefined) year = n;
    else if (day === undefined && n >= 1 && n <= 25) day = n;
    else if (day !== undefined && part === undefined && (n === 1 || n === 2)) part = n;
    else throw new Error(`Invalid argument "${arg}". Days are 1-25, parts 1 or 2, years 2015+.`);
  }

  if (day === undefined) {
    if (now.month !== 12 || now.day > 25) {
      throw new Error(`It's not Advent of Code season right now; please pass a day, e.g. "npm test 1".`);
    }
    day = now.day;
  }
  return { puzzle: { year: year ?? now.year, day }, part, case: caseNo, quiet };
}

export const dayExists = (puzzle: Puzzle) => existsSync(partFile(puzzle, 1));

/** Puzzles unlock at midnight EST (05:00 UTC) on December `day`. */
export const isUnlocked = ({ year, day }: Puzzle) => Date.now() >= Date.UTC(year, 11, day, 5);

const requestInput = ({ year, day }: Puzzle, session: string) =>
  fetch(`https://adventofcode.com/${year}/day/${day}/input`, {
    headers: {
      Cookie: `session=${session}`,
      // Advent of Code asks automated tools to identify themselves
      'User-Agent': 'personal advent-of-code runner (node fetch)',
    },
  });

/**
 * Downloads the puzzle input. Uses the stored session (env/.env or Keychain); when there is none
 * or it was rejected, opens a browser to log in. Returns undefined if the input can't be fetched.
 */
export async function fetchInput(puzzle: Puzzle): Promise<string | undefined> {
  if (!isUnlocked(puzzle)) {
    console.warn(`${puzzle.year} day ${puzzle.day} isn't unlocked yet, so the input wasn't downloaded.`);
    return undefined;
  }

  let session = getSession();
  for (let attempt = 0; attempt < 2; attempt++) {
    session ??= await loginAndStoreSession();
    if (!session) return undefined;

    const res = await requestInput(puzzle, session);
    if (res.ok) return res.text();
    if (res.status === 404) {
      console.warn('Could not fetch input: HTTP 404 (puzzle not unlocked yet?)');
      return undefined;
    }
    console.warn(`Stored session was rejected (HTTP ${res.status}); logging in again.`);
    if (process.env.AOC_SESSION) {
      console.warn('Note: AOC_SESSION is set and overrides the Keychain, so update or remove it.');
    }
    session = undefined;
  }
  return undefined;
}

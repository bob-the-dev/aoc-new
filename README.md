# Advent of Code (TypeScript)

Runs on Node ≥ 23.6 using its built-in TypeScript support, so there's nothing to install.

## Logging in to Advent of Code (for auto-downloading inputs)

Advent of Code has no API tokens: the only credential is the `session` cookie from a browser login.
This is handled automatically:

1. `npm run new` / `npm start` need an input and there's no (valid) session stored.
2. A dedicated Chrome/Edge window opens on the AoC login page. Log in there.
3. The session cookie is picked up, validated, saved to the **macOS Keychain**, and the window closes.
4. The input is downloaded to `input.txt` (once, it's reused afterwards).

The browser uses its own profile (`~/.config/advent-of-code/browser-profile`), so your GitHub/Google login
is remembered and re-logging in (the cookie lasts about a month) is a single click. Set
`AOC_AUTH_PROVIDER=github` (or `google`, `twitter`, `reddit`) in `.env` to skip the provider choice and make it zero clicks.
Inputs are never requested before a puzzle unlocks.

| Command | |
| --- | --- |
| `npm run login` | Log in via the browser now |
| `npm run login paste` | Paste the cookie manually instead (hidden input) |
| `npm run logout` | Remove the stored session from the Keychain |

Optional `.env` settings (see `.env.example`): `AOC_AUTH_PROVIDER`, `AOC_BROWSER` (path to a Chromium-based
browser executable), and `AOC_SESSION` (a plain-text cookie, which overrides the Keychain; for non-macOS systems).

## Commands

| Command | What it does |
| --- | --- |
| `npm test [year] [day] [part]` | Run on the test input(s) and compare with `expected_N.txt` / `expected_multiple_N.txt` |
| `npm start [year] [day] [part]` | Run on the real `input.txt`, downloading it if missing (`npm run solve` also works) |
| `npm run new [year] [day]` | Scaffold `src/YYYY/DD/` and download the input |

- `day`: 1-25, defaults to today (EST, when puzzles unlock). `day3` also works.
- `year`: any 4-digit year from 2015, defaults to the current year.
- `part`: `1`/`2` (or `p1`/`p2`), after the day, defaults to both.
- `case`: `c3` or `case3`, runs only that test case of a multi-case test (`test_multiple_N.txt`).
- `quiet`: `quiet`, `q`, or `-q`, silences `console` output from the solution while the results still print.

Type-check everything with `npm run typecheck`.

Examples: `npm test`, `npm test 3`, `npm test 3 2`, `npm start 3`, `npm start 2025 11 p2`.

No `--` is needed: all arguments are plain values because npm swallows flags like `-p`.
npm's own header output is hidden via `.npmrc`.

## Day layout

```
src/2026/03/
  01.ts          export const parse = (input) => ...;  export const solution = (input) => ...
  02.ts          import { parse } from './01.ts';      export const solution = (input) => ...
  test1.txt             example input for part 1
  test2.txt             example input for part 2 (leave empty to reuse test1.txt)
  expected_1.txt        expected part 1 answer
  expected_2.txt        expected part 2 answer
  test_multiple_1.txt   optional: several part 1 examples, separated by blank lines (overrides test1.txt)
  test_multiple_2.txt   optional: several part 2 examples, separated by blank lines (overrides test2.txt)
  expected_multiple_1.txt  one answer per line, matched by position with test_multiple_1.txt
  expected_multiple_2.txt  one answer per line, matched by position with test_multiple_2.txt
  input.txt             your puzzle input, shared by both parts (git-ignored)
```

Older days (2023-2025) keep both answers in a single `expected.txt` (line 1 = part 1, line 2 = part 2), which is still read.

`solution` receives the file contents as a string with line endings normalised to `\n` and trailing
newlines removed. It may be `async`. Timing is printed by the runner.

## Previous years

2023 (days 1-17), 2024 (days 1-6) and 2025 (days 1-12) were migrated from the old repo and run the same way,
e.g. `npm test 2023 5` or `npm start 2025 11 2`. They keep their original code, with two adjustments:
they export `rawInput = true` (they get the input file unmodified, as before), and their `solution(file)`
parameter now holds the input text instead of a path. A few use `canvas`, `gif-encoder-2`, `three` and `z3-solver`
(listed in `package.json`).

## Helpers

Import from `src/helpers/index.ts` (e.g. `import { lines, ints, DIRS4 } from '../../helpers/index.ts'`):

- `parse.ts`: `lines`, `blocks` (split on blank lines), `ints`, `uints`, `words`, `charGrid`, `digitGrid`
- `grid.ts`: `{ x, y }` points with `grid[y][x]`: `DIRS4` (clockwise from up) / `DIRS8`, `add`, `scale`, `eq`,
  `turnLeft`/`turnRight`, `manhattan`, `key`/`fromKey` (`"x,y"`), `inBounds`, `at`, `neighbors`, `cells`,
  `findInGrid`, `gridToMap`, `transpose`, `printGrid`
- `math.ts`: `sum`, `product`, `gcd`, `lcm`, `lcmAll`, `mod`, `range`
- `collections.ts`: `counter`, `chunk`, `windows`, `pairs`, `zip`, `MinHeap`
- `memo.ts`: `Memo` class (`new Memo().memoize(fn)`, `.clear()`) and a one-off `memoize`
- `debug.ts`: `log` (pretty JSON, including Maps/Sets), `delay`

Note: relative imports must include the `.ts` extension, and TS-only runtime syntax (`enum`, `namespace`,
constructor parameter properties) isn't supported.

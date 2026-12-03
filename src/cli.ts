import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { type Solver, dayDir, dayExists, fetchInput, partFile, resolveTarget } from './day.ts';
import { setQuiet } from './helpers/quiet.ts';
import { writeSquares } from './helpers/squares.ts';

const USAGE = `
Usage:
  npm test  [year] [day] [part] [case]   run on the test input(s) and check expected_N.txt / expected_multiple_N.txt
  npm start [year] [day] [part]   run on the real input (alias: npm run solve)
  npm run new [year] [day]        scaffold a new day and download its input

  day    1-25, defaults to today (EST)
  year   defaults to the current year
  part   1 or 2 (or p1 / p2), defaults to both
  case   c3 or case3: only test case 3 of a multi-case test (test_multiple_N.txt)
  quiet  q or quiet: silence console.log output from the solution (the runner's results still print)

Examples:
  npm test             today, both parts, test input
  npm test 3 2         day 3, part 2
  npm test 3 2 c4      day 3, part 2, only its 4th test case
  npm test 3 quiet     day 3, both parts, without the solution's console output
  npm start 2025 11    2025 day 11, real input
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    test: { type: 'boolean', short: 't' },
    real: { type: 'boolean', short: 'r' },
    part: { type: 'string', short: 'p' },
    case: { type: 'string', short: 'c' },
    quiet: { type: 'boolean', short: 'q' },
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;

const formatMs = (ms: number) => dim(`(${ms.toFixed(2)} ms)`);

const fail = (msg: string): never => {
  console.error(red(msg));
  process.exit(1);
};

if (values.test && values.real) fail('Choose either --test or --real, not both.');
if (values.part && !['1', '2'].includes(values.part)) fail(`Invalid part "${values.part}". Use 1 or 2.`);

let target;
try {
  const flagArgs = [values.part && `p${values.part}`, values.case !== undefined && `c${values.case}`, values.quiet && 'quiet'].filter(Boolean) as string[];
  target = resolveTarget([...positionals, ...flagArgs]);
} catch (e) {
  fail((e as Error).message);
}
const puzzle = target!.puzzle;
const { year, day } = puzzle;
const caseNo = target!.case;
const quiet = target!.quiet ?? false;
setQuiet(quiet);
if (caseNo !== undefined && values.real) fail('A test case can only be selected for test runs.');
const mode = values.real ? 'real' : 'test';
const parts = target!.part ? [target!.part] : ([1, 2] as const);
const dir = dayDir(puzzle);

if (!dayExists(puzzle)) fail(`${year} day ${day} has no solution yet. Create it with: npm run new ${year} ${day}`);

const hasContent = (file: string) => existsSync(file) && readFileSync(file, 'utf8').trim() !== '';

const CONSOLE_METHODS = ['log', 'info', 'debug', 'warn', 'error'] as const;

/** With --quiet, mutes console output while a solution runs. The runner's own output is printed outside this call. */
async function runSolution(solution: Solver, input: string) {
  if (!quiet) return solution(input);
  const saved = CONSOLE_METHODS.map((m) => console[m]);
  for (const m of CONSOLE_METHODS) console[m] = () => {};
  try {
    return await solution(input);
  } finally {
    CONSOLE_METHODS.forEach((m, i) => (console[m] = saved[i]));
  }
}

/** Normalise line endings and strip trailing newlines (leading/trailing spaces on lines are kept). */
const readInput = (file: string) => readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

/** expected_N.txt holds the part N answer. Older days keep both answers in expected.txt (line 1 = part 1, line 2 = part 2). */
function expectedAnswer(part: 1 | 2): string | undefined {
  const file = join(dir, `expected_${part}.txt`);
  if (existsSync(file)) return readFileSync(file, 'utf8').trim() || undefined;
  const legacy = join(dir, 'expected.txt');
  if (!existsSync(legacy)) return undefined;
  return readFileSync(legacy, 'utf8').replace(/\r/g, '').split('\n')[part - 1]?.trim() || undefined;
}

/** Part 2 falls back to test1.txt when the example input is shared between parts. */
function testInputFile(part: 1 | 2): string | undefined {
  const candidates = part === 2 ? ['test2.txt', 'test1.txt'] : ['test1.txt'];
  return candidates.map((f) => join(dir, f)).find(hasContent);
}

/** test_multiple_N.txt: inputs separated by blank lines; expected_multiple_N.txt: one answer per line, matched by position. */
function multiCaseTests(part: 1 | 2): { inputs: string[]; expected: string[]; answersName: string } | undefined {
  const casesFile = join(dir, `test_multiple_${part}.txt`);
  if (!hasContent(casesFile)) return undefined;
  const inputs = readInput(casesFile).split(/\n(?:[ \t]*\n)+/);
  const answersName = `expected_multiple_${part}.txt`;
  const answersFile = join(dir, answersName);
  const expected = existsSync(answersFile) ? readFileSync(answersFile, 'utf8').replace(/\r/g, '').split('\n') : [];
  return { inputs, expected, answersName };
}

async function runMultiCaseTests(label: string, solution: Solver, { inputs, expected, answersName }: { inputs: string[]; expected: string[]; answersName: string }, only?: number) {
  if (only !== undefined && only > inputs.length) {
    console.log(`${label}: ${yellow(`no case ${only} (has ${inputs.length})`)}`);
    return undefined;
  }
  let anyFailed = false;
  let passed = 0;
  let totalMs = 0;
  const indices = only === undefined ? inputs.map((_, i) => i) : [only - 1];
  for (const i of indices) {
    const input = inputs[i];
    const caseLabel = `${label} case ${i + 1}/${inputs.length}`;
    const start = performance.now();
    let actual: string;
    try {
      actual = String(await runSolution(solution, input));
    } catch (e) {
      const ms = performance.now() - start;
      totalMs += ms;
      anyFailed = true;
      console.log(`${caseLabel}: ${red('threw an error')} ${formatMs(ms)}`);
      console.error(e);
      continue;
    }
    const ms = performance.now() - start;
    totalMs += ms;
    const time = formatMs(ms);
    const want = expected[i]?.trim();
    if (!want) {
      console.log(`${caseLabel}: ${actual} ${yellow(`(no expected answer on line ${i + 1} of ${answersName})`)} ${time}`);
    } else if (actual === want) {
      passed++;
      console.log(`${caseLabel}: ${green('✔ PASS')} ${actual} ${time}`);
    } else {
      anyFailed = true;
      console.log(`${caseLabel}: ${red('✘ FAIL')} expected ${green(want)}, got ${red(actual)} ${time}`);
    }
  }
  return { anyFailed, passed, total: indices.length, ms: totalMs };
}

async function realInputFile(): Promise<string> {
  const file = join(dir, 'input.txt');
  if (!hasContent(file)) {
    const fetched = await fetchInput(puzzle);
    if (!fetched) fail(`Missing real input: paste your puzzle input into ${file} (or run "npm run login")`);
    writeFileSync(file, fetched!);
  }
  return file;
}

console.log(`\n🎄 ${year} day ${day} — ${mode === 'test' ? 'test input' : 'real input'}\n`);

let failed = false;
const summaries: { label: string; passed: number; total: number; ms: number }[] = [];

for (const part of parts) {
  const label = `Part ${part}`;
  const file = partFile(puzzle, part);
  if (!existsSync(file)) {
    console.log(`${label}: ${yellow(`not implemented (create 0${part}.ts)`)}`);
    continue;
  }
  const { solution, rawInput }: { solution?: Solver; rawInput?: boolean } = await import(pathToFileURL(file).href);
  if (!solution) {
    console.log(`${label}: ${yellow('0' + part + '.ts does not export a `solution` function')}`);
    continue;
  }

  const cases = mode === 'test' ? multiCaseTests(part) : undefined;
  if (cases) {
    console.log(`${label} starts`);
    const result = await runMultiCaseTests(label, solution, cases, caseNo);
    if (result) {
      if (result.anyFailed) failed = true;
      summaries.push({ label, passed: result.passed, total: result.total, ms: result.ms });
    }
    continue;
  }

  if (caseNo !== undefined) console.log(yellow(`${label}: no multi-case tests (test_multiple_${part}.txt), case ignored`));

  let inputFile: string | undefined;
  if (mode === 'test') {
    inputFile = testInputFile(part);
    if (!inputFile) {
      console.log(`${label}: ${yellow(`no test input (add test${part}.txt or test_multiple_${part}.txt)`)}`);
      continue;
    }
  } else {
    inputFile = await realInputFile();
  }

  console.log(`${label} starts`);

  // Migrated solutions from older years export `rawInput = true` and expect the file exactly as-is
  const input = rawInput ? readFileSync(inputFile, 'utf8') : readInput(inputFile);
  const start = performance.now();
  let result;
  try {
    result = await runSolution(solution, input);
  } catch (e) {
    failed = true;
    console.log(`${label}: ${red('threw an error')} ${formatMs(performance.now() - start)}`);
    console.error(e);
    continue;
  }
  const time = formatMs(performance.now() - start);
  const actual = String(result);

  if (mode === 'real') {
    console.log(`${label}: ${green(actual)} ${time}`);
    continue;
  }

  const expected = expectedAnswer(part);
  if (expected === undefined) {
    console.log(`${label}: ${actual} ${yellow(`(no expected answer in expected_${part}.txt)`)} ${time}`);
  } else if (actual === expected) {
    console.log(`${label}: ${green('✔ PASS')} ${actual} ${time}`);
  } else {
    failed = true;
    console.log(`${label}: ${red('✘ FAIL')} expected ${green(expected)}, got ${red(actual)} ${time}`);
  }
}

console.log();
if (mode === 'real') {
  const written = writeSquares(dir);
  if (written) console.log(`Wrote ${written} squares to squares.json and squares.html`);
}
if (summaries.length) {
  const line = summaries.map((s) => `${s.label} ${s.passed}/${s.total} passed ${formatMs(s.ms)}`).join(', ');
  console.log(`Multi-case results: ${line}`);
}
console.log();
process.exit(failed ? 1 : 0);

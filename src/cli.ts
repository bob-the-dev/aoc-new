import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { type Solver, dayDir, dayExists, fetchInput, partFile, resolveTarget } from './day.ts';

const USAGE = `
Usage:
  npm test  [year] [day] [part]   run on the test input(s) and check expected.txt
  npm start [year] [day] [part]   run on the real input (alias: npm run solve)
  npm run new [year] [day]        scaffold a new day and download its input

  day    1-25, defaults to today (EST)
  year   defaults to the current year
  part   1 or 2 (or p1 / p2), defaults to both

Examples:
  npm test             today, both parts, test input
  npm test 3 2         day 3, part 2
  npm start 2025 11    2025 day 11, real input
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    test: { type: 'boolean', short: 't' },
    real: { type: 'boolean', short: 'r' },
    part: { type: 'string', short: 'p' },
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

const fail = (msg: string): never => {
  console.error(red(msg));
  process.exit(1);
};

if (values.test && values.real) fail('Choose either --test or --real, not both.');
if (values.part && !['1', '2'].includes(values.part)) fail(`Invalid part "${values.part}". Use 1 or 2.`);

let target;
try {
  target = resolveTarget(values.part ? [...positionals, `p${values.part}`] : positionals);
} catch (e) {
  fail((e as Error).message);
}
const puzzle = target!.puzzle;
const { year, day } = puzzle;
const mode = values.real ? 'real' : 'test';
const parts = target!.part ? [target!.part] : ([1, 2] as const);
const dir = dayDir(puzzle);

if (!dayExists(puzzle)) fail(`${year} day ${day} has no solution yet. Create it with: npm run new ${year} ${day}`);

const hasContent = (file: string) => existsSync(file) && readFileSync(file, 'utf8').trim() !== '';

/** Normalise line endings and strip trailing newlines (leading/trailing spaces on lines are kept). */
const readInput = (file: string) => readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

/** expected.txt: line 1 = part 1 answer, line 2 = part 2 answer (blank = unknown). */
function expectedAnswer(part: 1 | 2): string | undefined {
  const file = join(dir, 'expected.txt');
  if (!existsSync(file)) return undefined;
  return readFileSync(file, 'utf8').replace(/\r/g, '').split('\n')[part - 1]?.trim() || undefined;
}

/** Part 2 falls back to test1.txt when the example input is shared between parts. */
function testInputFile(part: 1 | 2): string | undefined {
  const candidates = part === 2 ? ['test2.txt', 'test1.txt'] : ['test1.txt'];
  return candidates.map((f) => join(dir, f)).find(hasContent);
}

/** testCases.txt: inputs separated by blank lines; expectedAnswers.txt: one answer per line, matched by position. */
function multiCaseTests(): { inputs: string[]; expected: string[] } | undefined {
  const casesFile = join(dir, 'testCases.txt');
  if (!hasContent(casesFile)) return undefined;
  const inputs = readInput(casesFile).split(/\n(?:[ \t]*\n)+/);
  const answersFile = join(dir, 'expectedAnswers.txt');
  const expected = existsSync(answersFile) ? readFileSync(answersFile, 'utf8').replace(/\r/g, '').split('\n') : [];
  return { inputs, expected };
}

async function runMultiCaseTests(label: string, solution: Solver, { inputs, expected }: { inputs: string[]; expected: string[] }) {
  let anyFailed = false;
  for (const [i, input] of inputs.entries()) {
    const caseLabel = `${label} case ${i + 1}/${inputs.length}`;
    const start = performance.now();
    let actual: string;
    try {
      actual = String(await solution(input));
    } catch (e) {
      anyFailed = true;
      console.log(`${caseLabel}: ${red('threw an error')}`);
      console.error(e);
      continue;
    }
    const time = dim(`(${(performance.now() - start).toFixed(2)} ms)`);
    const want = expected[i]?.trim();
    if (!want) {
      console.log(`${caseLabel}: ${actual} ${yellow(`(no expected answer on line ${i + 1} of expectedAnswers.txt)`)} ${time}`);
    } else if (actual === want) {
      console.log(`${caseLabel}: ${green('✔ PASS')} ${actual} ${time}`);
    } else {
      anyFailed = true;
      console.log(`${caseLabel}: ${red('✘ FAIL')} expected ${green(want)}, got ${red(actual)} ${time}`);
    }
  }
  return anyFailed;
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

  const cases = mode === 'test' ? multiCaseTests() : undefined;
  if (cases) {
    if (await runMultiCaseTests(label, solution, cases)) failed = true;
    continue;
  }

  let inputFile: string | undefined;
  if (mode === 'test') {
    inputFile = testInputFile(part);
    if (!inputFile) {
      console.log(`${label}: ${yellow(`no test input (add test${part}.txt)`)}`);
      continue;
    }
  } else {
    inputFile = await realInputFile();
  }

  // Migrated solutions from older years export `rawInput = true` and expect the file exactly as-is
  const input = rawInput ? readFileSync(inputFile, 'utf8') : readInput(inputFile);
  const start = performance.now();
  let result;
  try {
    result = await solution(input);
  } catch (e) {
    failed = true;
    console.log(`${label}: ${red('threw an error')}`);
    console.error(e);
    continue;
  }
  const time = dim(`(${(performance.now() - start).toFixed(2)} ms)`);
  const actual = String(result);

  if (mode === 'real') {
    console.log(`${label}: ${green(actual)} ${time}`);
    continue;
  }

  const expected = expectedAnswer(part);
  if (expected === undefined) {
    console.log(`${label}: ${actual} ${yellow(`(no expected answer on line ${part} of expected.txt)`)} ${time}`);
  } else if (actual === expected) {
    console.log(`${label}: ${green('✔ PASS')} ${actual} ${time}`);
  } else {
    failed = true;
    console.log(`${label}: ${red('✘ FAIL')} expected ${green(expected)}, got ${red(actual)} ${time}`);
  }
}

console.log();
process.exit(failed ? 1 : 0);

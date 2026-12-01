import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { dayDir, fetchInput, resolveTarget } from './day.ts';

let puzzle;
try {
  puzzle = resolveTarget(process.argv.slice(2)).puzzle;
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const dir = dayDir(puzzle);
mkdirSync(dir, { recursive: true });

const files: Record<string, () => string | Promise<string>> = {
  '01.ts': () => `import { lines } from '../../helpers/index.ts';

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);
  return data.length;
};
`,
  '02.ts': () => `import { parse } from './01.ts';

export const solution = (input: string) => {
  const data = parse(input);
  return data.length;
};
`,
  'test1.txt': () => '',
  'test2.txt': () => '',
  'expected.txt': () => '\n\n',
  'input.txt': async () => (await fetchInput(puzzle)) ?? '',
};

for (const [name, content] of Object.entries(files)) {
  const file = join(dir, name);
  const rel = relative(process.cwd(), file);
  if (existsSync(file)) {
    console.log(`skip    ${rel} (exists)`);
    continue;
  }
  const text = await content();
  writeFileSync(file, text);
  console.log(`create  ${rel}${name === 'input.txt' && !text ? ' (empty: paste input or run "npm run login")' : ''}`);
}

console.log(`
${puzzle.year} day ${puzzle.day} ready. Next:
  - paste the example into test1.txt (and test2.txt if part 2 uses a different one)
  - put the expected answers on line 1 / line 2 of expected.txt
  - npm test ${puzzle.year} ${puzzle.day}`);

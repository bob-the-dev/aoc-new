import { execFileSync, spawnSync } from 'node:child_process';
import { userInfo } from 'node:os';
import { createInterface } from 'node:readline';
import { loginViaBrowser } from './browser-login.ts';

const SERVICE = 'advent-of-code-session';
const ACCOUNT = userInfo().username;
const hasKeychain = process.platform === 'darwin';

/** AOC_SESSION env var (or .env) wins; otherwise read from the macOS Keychain. */
export function getSession(): string | undefined {
  if (process.env.AOC_SESSION) return process.env.AOC_SESSION;
  if (!hasKeychain) return undefined;
  try {
    return execFileSync('security', ['find-generic-password', '-a', ACCOUNT, '-s', SERVICE, '-w'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

/** Commands go through `security -i` on stdin so the cookie never shows up in the process list. */
function saveToKeychain(session: string) {
  const res = spawnSync('security', ['-i'], {
    input: `add-generic-password -U -a "${ACCOUNT}" -s "${SERVICE}" -w "${session}"\n`,
    encoding: 'utf8',
  });
  if (res.status !== 0 || res.stderr.trim()) throw new Error(`Could not save to Keychain: ${res.stderr.trim()}`);
}

function removeFromKeychain() {
  spawnSync('security', ['delete-generic-password', '-a', ACCOUNT, '-s', SERVICE], { stdio: 'ignore' });
}

/** Reads a line without echoing it, so the cookie doesn't end up on screen or in shell history. */
function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => {};
    rl.question('', (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

/** A valid session can fetch an input; an invalid one gets a 400/500. */
export async function isValid(session: string) {
  const res = await fetch('https://adventofcode.com/2015/day/1/input', {
    headers: { Cookie: `session=${session}` },
  });
  return res.ok;
}

/** Opens a browser to log in, then stores the new session in the Keychain (when available). */
export async function loginAndStoreSession(): Promise<string | undefined> {
  const session = await loginViaBrowser(isValid);
  if (!session) {
    console.warn('No session obtained. Paste the input into input.txt, or run "npm run login paste".');
    return undefined;
  }
  if (hasKeychain) {
    saveToKeychain(session);
    console.log('✔ Logged in; session saved to the macOS Keychain.');
  } else {
    console.log('✔ Logged in (no Keychain on this OS, so set AOC_SESSION to avoid logging in each time).');
  }
  return session;
}

async function pasteSession() {
  console.log(`Log in at https://adventofcode.com, open DevTools → Application/Storage → Cookies,
and copy the value of the "session" cookie.\n`);
  const session = (await promptHidden('Session cookie (input hidden): ')).replace(/^session=/, '');

  if (!/^[0-9a-f]+$/i.test(session)) {
    console.error('That does not look like a session cookie (expected a hex string).');
    process.exit(1);
  }
  if (!(await isValid(session))) {
    console.error('Advent of Code rejected that cookie. Is it expired or copied incompletely?');
    process.exit(1);
  }
  saveToKeychain(session);
  console.log('✔ Saved to the macOS Keychain. Inputs will now be downloaded automatically.');
}

if (import.meta.main) {
  if (process.argv.includes('--logout')) {
    if (hasKeychain) removeFromKeychain();
    console.log('Removed the Advent of Code session from the Keychain.');
  } else if (process.argv.some((a) => a === '--paste' || a === 'paste')) {
    if (!hasKeychain) {
      console.error('Keychain storage is macOS-only. Set AOC_SESSION in .env or your shell instead.');
      process.exit(1);
    }
    await pasteSession();
  } else {
    process.exit((await loginAndStoreSession()) ? 0 : 1);
  }
}

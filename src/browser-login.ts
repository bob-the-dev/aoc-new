import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

/**
 * Logs in to Advent of Code in a dedicated Chrome/Edge window and returns the session cookie.
 *
 * The browser runs with its own persistent profile, so your GitHub/Google login is remembered
 * between runs and later logins are a single click (or zero with AOC_AUTH_PROVIDER). The cookie
 * is read over the Chrome DevTools Protocol, after which the window is closed.
 */

const PROFILE_DIR = join(homedir(), '.config', 'advent-of-code', 'browser-profile');
const TIMEOUT_MS = 5 * 60_000;
const PROVIDERS = ['github', 'google', 'twitter', 'reddit'];

const BROWSERS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
];

const findBrowser = () => [process.env.AOC_BROWSER, ...BROWSERS].find((p) => p && existsSync(p));

function loginUrl() {
  const provider = process.env.AOC_AUTH_PROVIDER?.toLowerCase();
  if (provider && PROVIDERS.includes(provider)) return `https://adventofcode.com/auth/${provider}`;
  return 'https://adventofcode.com/auth/login';
}

/** Chrome writes its debugging port to this file once it's ready. */
async function waitForDevToolsUrl(child: ChildProcess): Promise<string> {
  const file = join(PROFILE_DIR, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) {
      throw new Error('The browser exited immediately. Is another instance using the AoC profile?');
    }
    if (existsSync(file)) {
      const [port, path] = readFileSync(file, 'utf8').trim().split('\n');
      if (port && path) return `ws://127.0.0.1:${port}${path}`;
    }
    await sleep(100);
  }
  throw new Error('Timed out waiting for the browser to start.');
}

/** Minimal Chrome DevTools Protocol client for browser-level commands. */
async function connect(url: string) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('Could not connect to the browser.')), { once: true });
  });

  let nextId = 0;
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    const handler = pending.get(msg.id);
    if (!handler) return;
    pending.delete(msg.id);
    if (msg.error) handler.reject(new Error(msg.error.message));
    else handler.resolve(msg.result);
  });
  ws.addEventListener('close', () => {
    for (const { reject } of pending.values()) reject(new Error('Browser window was closed.'));
    pending.clear();
  });

  return {
    get closed() {
      return ws.readyState >= WebSocket.CLOSING;
    },
    send<T = any>(method: string, params: object = {}): Promise<T> {
      if (ws.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Browser window was closed.'));
      const id = ++nextId;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    close: () => ws.close(),
  };
}

type Cookie = { name: string; value: string; domain: string };

/**
 * Opens the login page and waits until the browser holds a session cookie that `isValid` accepts.
 * Returns undefined if no supported browser is installed, the user closes the window, or it times out.
 */
export async function loginViaBrowser(isValid: (session: string) => Promise<boolean>): Promise<string | undefined> {
  const browser = findBrowser();
  if (!browser) {
    console.warn('No Chrome/Edge/Brave found for browser login (set AOC_BROWSER to its executable path).');
    return undefined;
  }

  mkdirSync(PROFILE_DIR, { recursive: true });
  rmSync(join(PROFILE_DIR, 'DevToolsActivePort'), { force: true });

  console.log('🔐 Opening a browser window: log in to Advent of Code there, it closes automatically afterwards.');
  const child = spawn(
    browser,
    [
      `--user-data-dir=${PROFILE_DIR}`,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      '--new-window',
      loginUrl(),
    ],
    { stdio: 'ignore' },
  );

  let cdp: Awaited<ReturnType<typeof connect>> | undefined;
  try {
    cdp = await connect(await waitForDevToolsUrl(child));
    const checked = new Set<string>();
    const deadline = Date.now() + TIMEOUT_MS;

    while (Date.now() < deadline && !cdp.closed && child.exitCode === null) {
      const { cookies } = await cdp.send<{ cookies: Cookie[] }>('Storage.getCookies');
      const session = cookies.find((c) => c.name === 'session' && c.domain.endsWith('adventofcode.com'))?.value;
      // A stale cookie from an earlier login can linger in the profile, so only accept one AoC accepts
      if (session && !checked.has(session)) {
        checked.add(session);
        if (await isValid(session)) return session;
      }
      await sleep(1000);
    }
    console.warn(Date.now() >= deadline ? 'Timed out waiting for login.' : 'Browser closed before login completed.');
    return undefined;
  } catch (e) {
    console.warn(`Browser login failed: ${(e as Error).message}`);
    return undefined;
  } finally {
    await cdp?.send('Browser.close').catch(() => {});
    cdp?.close();
    if (child.exitCode === null) child.kill();
  }
}

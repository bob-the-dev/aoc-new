// Renders squares.html frame by frame at the output size and encodes an animated GIF (no WebM step).
// Usage: node scripts/squares2gif.ts <squares.html> [output.gif] [--fps 10] [--size 720]
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { createCanvas, loadImage } from 'canvas';
import GIFEncoder from 'gif-encoder-2';

const CHROME = join(
  homedir(),
  'Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
);

const args = process.argv.slice(2);
const option = (name: string, fallback: number) => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : Number(args[i + 1]);
};
const positional = args.filter((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [input, outputArg] = positional;
if (!input) {
  console.error('Usage: node scripts/squares2gif.ts <squares.html> [output.gif] [--fps 10] [--size 720]');
  process.exit(1);
}
const htmlPath = resolve(input);
const output = outputArg ?? htmlPath.replace(/\.html$/, '.gif');
const fps = option('--fps', 10);
const size = option('--size', 720);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.goto('file://' + htmlPath);
  const { cycleMs, width, height } = await page.evaluate(() => {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    return { cycleMs: CYCLE_MS, width: canvas.width, height: canvas.height };
  });

  const frameCount = Math.ceil((cycleMs / 1000) * fps);
  const encoder = new GIFEncoder(width, height);
  encoder.setDelay(Math.round(1000 / fps));
  encoder.setQuality(1);
  encoder.setRepeat(0);
  encoder.start();
  const ctx = createCanvas(width, height).getContext('2d');

  for (let i = 0; i < frameCount; i++) {
    const dataUrl: string = await page.evaluate((t) => {
      (window as any).renderAt(t);
      return (document.getElementById('canvas') as HTMLCanvasElement).toDataURL('image/png');
    }, (i * 1000) / fps);
    const image = await loadImage(Buffer.from(dataUrl.split(',')[1], 'base64'));
    ctx.drawImage(image, 0, 0);
    encoder.addFrame(ctx);
    if ((i + 1) % 100 === 0 || i + 1 === frameCount) console.log(`Frame ${i + 1}/${frameCount}`);
  }

  encoder.finish();
  writeFileSync(output, encoder.out.getData());
  console.log(`Wrote ${output} (${frameCount} frames, ${width}x${height}, ${(cycleMs / 1000).toFixed(1)} s at ${fps} fps)`);
} finally {
  await browser.close();
}

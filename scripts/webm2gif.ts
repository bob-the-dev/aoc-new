// Converts a WebM recording to an animated GIF by decoding frames in headless Chromium.
// Usage: node scripts/webm2gif.ts <input.webm> [output.gif] [--fps 5] [--width 480]
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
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
  console.error('Usage: node scripts/webm2gif.ts <input.webm> [output.gif] [--fps 5] [--width 480]');
  process.exit(1);
}
const output = outputArg ?? input.replace(/\.webm$/, '.gif');
const fps = option('--fps', 5);
const width = option('--width', 480);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<canvas></canvas>');
  const base64 = readFileSync(input).toString('base64');

  const info = await page.evaluate(
    async ({ base64, width }) => {
      const blob = await fetch(`data:video/webm;base64,${base64}`).then((r) => r.blob());
      const video = document.createElement('video');
      video.muted = true;
      video.preload = 'auto';
      video.src = URL.createObjectURL(blob);
      const seek = (t: number) =>
        new Promise<void>((resolve) => {
          video.addEventListener('seeked', () => resolve(), { once: true });
          video.currentTime = t;
        });
      await new Promise((resolve) => video.addEventListener('loadedmetadata', resolve, { once: true }));
      // MediaRecorder WebM files have no duration header; seeking past the end reveals it.
      await seek(1e101);
      const duration = video.duration;
      await seek(0);
      const height = Math.round((width * video.videoHeight) / video.videoWidth);
      const canvas = document.querySelector('canvas')!;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      (window as any).grabFrame = async (t: number) => {
        await seek(t);
        ctx.drawImage(video, 0, 0, width, height);
        return canvas.toDataURL('image/png');
      };
      return { duration, height };
    },
    { base64, width },
  );

  const frameCount = Math.floor(info.duration * fps);
  const canvas = createCanvas(width, info.height);
  const ctx = canvas.getContext('2d');
  const encoder = new GIFEncoder(width, info.height);
  encoder.setDelay(Math.round(1000 / fps));
  encoder.setQuality(10);
  encoder.setRepeat(0);
  encoder.start();

  for (let i = 0; i < frameCount; i++) {
    const dataUrl: string = await page.evaluate((t) => (window as any).grabFrame(t), i / fps);
    const image = await loadImage(Buffer.from(dataUrl.split(',')[1], 'base64'));
    ctx.drawImage(image, 0, 0, width, info.height);
    encoder.addFrame(ctx);
    if ((i + 1) % 50 === 0 || i + 1 === frameCount) console.log(`Frame ${i + 1}/${frameCount}`);
  }

  encoder.finish();
  writeFileSync(output, encoder.out.getData());
  console.log(`Wrote ${output} (${frameCount} frames, ${info.duration.toFixed(1)} s at ${fps} fps)`);
} finally {
  await browser.close();
}

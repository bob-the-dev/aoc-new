import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Point {
  x: number;
  y: number;
}

const squares: Point[][] = [];
let grid: string[] = [];

/** Record the input grid so the HTML can show it behind the squares. */
export const recordGrid = (rows: string[]) => {
  grid = rows;
};

/** Record one found square as its four corners in drawing order. Only written out after a real run. */
export const recordSquare = (corners: Point[]) => {
  squares.push(corners);
};

/** Writes squares.json and an animated squares.html into dir. Returns the number of squares written. */
export const writeSquares = (dir: string) => {
  if (squares.length === 0) return 0;
  const shuffled = [...squares];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const json = JSON.stringify(shuffled, null, 2);
  writeFileSync(join(dir, 'squares.json'), `${json}\n`);
  writeFileSync(join(dir, 'squares.html'), html(JSON.stringify(shuffled), JSON.stringify(grid)));
  return squares.length;
};

const html = (data: string, cells: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Found squares</title>
<style>
  html, body { margin: 0; height: 100%; background: #111; overflow: hidden; }
  canvas { display: block; }
  #rec { position: fixed; top: 12px; right: 12px; padding: 6px 12px; font: 14px sans-serif; }
</style>
</head>
<body>
<canvas id="canvas"></canvas>
<button id="rec">Record WebM</button>
<script>
const grid = ${cells};
const squares = ${data};
const MAX_VISIBLE = 10;
const TOTAL_MS = 60000;
const STEP_MS = Math.min(150, TOTAL_MS / squares.length);
const HOLD_MS = 2000;
const PAD = 40;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const rows = grid.length;
const cols = Math.max(...grid.map((line) => line.length));
const layer = document.createElement('canvas');
let scale = 1;

function fit() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  layer.width = canvas.width;
  layer.height = canvas.height;
  scale = Math.min((canvas.width - 2 * PAD) / cols, (canvas.height - 2 * PAD) / rows);
  drawGrid();
}

const toScreen = (p) => ({ x: PAD + (p.x + 0.5) * scale, y: PAD + (p.y + 0.5) * scale });

function drawGrid() {
  const lctx = layer.getContext('2d');
  lctx.clearRect(0, 0, layer.width, layer.height);
  const radius = Math.max(1, scale * 0.3);
  grid.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const p = toScreen({ x, y });
      const filled = line[x] === '#';
      lctx.fillStyle = filled ? 'rgba(200, 200, 200, 0.9)' : 'rgba(255, 255, 255, 0.08)';
      lctx.beginPath();
      lctx.arc(p.x, p.y, filled ? radius : Math.max(0.5, radius * 0.3), 0, Math.PI * 2);
      lctx.fill();
    }
  });
}

function drawSquare(corners, alpha) {
  const pts = corners.map(toScreen);
  ctx.strokeStyle = 'rgba(120, 220, 255, ' + alpha + ')';
  ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

let next = 0;
let nextAt = null;
let shown = [];

function frame(now) {
  if (nextAt === null) nextAt = now;
  if (next >= squares.length && now - nextAt > HOLD_MS) {
    if (recorder && recorder.state === 'recording') recorder.stop();
    next = 0;
    shown = [];
    nextAt = now;
  }
  while (next < squares.length && now >= nextAt) {
    shown.unshift(squares[next]);
    if (shown.length > MAX_VISIBLE) shown.pop();
    next++;
    nextAt += STEP_MS;
    if (nextAt < now - STEP_MS) nextAt = now;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(layer, 0, 0);
  shown.forEach((corners, rank) => drawSquare(corners, 1 - rank / MAX_VISIBLE));

  ctx.fillStyle = '#888';
  ctx.font = '14px sans-serif';
  ctx.fillText('square ' + next + ' / ' + squares.length, PAD, canvas.height - 12);
  requestAnimationFrame(frame);
}
let recorder = null;
const recButton = document.getElementById('rec');
recButton.addEventListener('click', () => {
  if (recorder) return;
  const chunks = [];
  recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'squares.webm';
    a.click();
    recorder = null;
    recButton.disabled = false;
    recButton.textContent = 'Record WebM';
  };
  recButton.disabled = true;
  recButton.textContent = 'Recording...';
  next = 0;
  shown = [];
  nextAt = null;
  recorder.start();
});

fit();
addEventListener('resize', fit);
requestAnimationFrame(frame);
</script>
</body>
</html>
`;

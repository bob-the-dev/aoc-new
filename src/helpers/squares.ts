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
  const json = JSON.stringify(squares, null, 2);
  writeFileSync(join(dir, 'squares.json'), `${json}\n`);
  writeFileSync(join(dir, 'squares.html'), html(JSON.stringify(squares), JSON.stringify(grid)));
  return squares.length;
};

const html = (data: string, cells: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Found squares</title>
<style>
  html, body { margin: 0; height: 100%; background: #111; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; }
  canvas { display: block; }
  #rec { position: fixed; top: 12px; right: 12px; padding: 6px 12px; font: 14px sans-serif; }
  #sound { position: fixed; top: 12px; right: 150px; padding: 6px 12px; font: 14px sans-serif; }
</style>
</head>
<body>
<canvas id="canvas"></canvas>
<button id="sound">Sound off</button>
<button id="rec">Record WebM</button>
<script>
const grid = ${cells};
const squares = ${data};
const MAX_VISIBLE = 10;
const STEP_MS = 33;
const HOLD_MS = 2000;
const CYCLE_MS = squares.length * STEP_MS + HOLD_MS;
const PAD = 40;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const rows = grid.length;
const cols = Math.max(...grid.map((line) => line.length));
const layer = document.createElement('canvas');
let scale = 1;

function fit() {
  const aspect = cols / rows;
  canvas.width = Math.floor(Math.min(innerWidth, innerHeight * aspect));
  canvas.height = Math.floor(canvas.width / aspect);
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
      if (line[x] !== '#') continue;
      lctx.fillStyle = 'rgba(200, 200, 200, 0.9)';
      lctx.beginPath();
      lctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      lctx.fill();
    }
  });
}

function drawSquare(corners, alpha) {
  const pts = corners.map(toScreen);
  ctx.strokeStyle = 'rgba(255, 165, 0, ' + alpha + ')';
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

// Pure function of time (ms since the cycle started), so frames can be rendered deterministically.
const areas = squares.map(polygonArea);
const minArea = Math.min(...areas);
const maxArea = Math.max(...areas);
function polygonArea(corners) {
  let sum = 0;
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    sum += p.x * q.y - q.x * p.y;
  });
  return Math.abs(sum) / 2;
}

function squareCountAt(t) {
  return Math.min(squares.length, Math.floor(t / STEP_MS) + 1);
}

function renderAt(t) {
  const count = squareCountAt(t);
  const shown = squares.slice(Math.max(0, count - MAX_VISIBLE), count).reverse();

  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(layer, 0, 0);
  shown.forEach((corners, rank) => drawSquare(corners, 1 - rank / MAX_VISIBLE));

  ctx.fillStyle = '#888';
  ctx.font = '14px sans-serif';
  ctx.fillText('square ' + count + ' / ' + squares.length, PAD, canvas.height - 12);
}
window.renderAt = renderAt;

let startAt = null;
let soundCount = 0;
let audio = null;
let audioDest = null;
let bus = null;
let soundOn = false;

function ensureAudio() {
  if (!audio) {
    audio = new AudioContext();
    audioDest = audio.createMediaStreamDestination();
    bus = audio.createDynamicsCompressor();
    bus.connect(audio.destination);
    bus.connect(audioDest);
  }
  if (audio.state === 'suspended') audio.resume();
}

// Larger squares ring lower: 2000 Hz for the smallest, 125 Hz for the largest.
function ding(i) {
  if (!audio || !soundOn) return;
  const norm = maxArea > minArea ? (areas[i] - minArea) / (maxArea - minArea) : 0.5;
  const pitch = 2000 * Math.pow(2, -4 * norm);
  const t0 = audio.currentTime;
  [[1, 0.3], [2.76, 0.1]].forEach(([ratio, amp]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = pitch * ratio;
    gain.gain.setValueAtTime(amp, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t0);
    osc.stop(t0 + 0.8);
  });
}

function frame(now) {
  if (startAt === null) startAt = now;
  let t = now - startAt;
  if (t >= CYCLE_MS) {
    if (recorder && recorder.state === 'recording') recorder.stop();
    startAt = now;
    t = 0;
  }
  const count = squareCountAt(t);
  if (count < soundCount) soundCount = 0;
  while (soundCount < count) ding(soundCount++);
  renderAt(t);
  requestAnimationFrame(frame);
}
let recorder = null;
const recButton = document.getElementById('rec');
recButton.addEventListener('click', () => {
  if (recorder) return;
  const chunks = [];
  ensureAudio();
  const stream = canvas.captureStream(30);
  stream.addTrack(audioDest.stream.getAudioTracks()[0]);
  recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9,opus',
    videoBitsPerSecond: 12000000,
    audioBitsPerSecond: 192000,
  });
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
  startAt = null;
  recorder.start();
});

const soundButton = document.getElementById('sound');
soundButton.addEventListener('click', () => {
  ensureAudio();
  soundOn = !soundOn;
  soundButton.textContent = soundOn ? 'Sound on' : 'Sound off';
});

fit();
addEventListener('resize', fit);
requestAnimationFrame(frame);
</script>
</body>
</html>
`;

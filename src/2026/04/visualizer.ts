// Writes an animated canvas replay of part 2's chunk-length search: visualizer.html for input.txt,
// otherwise visualizer-<input name>.html.
// Usage: node src/2026/04/visualizer.ts [input file, relative to this folder] (defaults to input.txt)
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "./01.ts";

interface Frame {
  len: number;
  /** Chunk position where the chunks first disagree. Absent when every chunk agrees. */
  mismatchAt?: number;
  /** Index of the first chunk that disagrees at mismatchAt. */
  mismatchChunk?: number;
  /** Index of the first chunk whose character at mismatchAt sets the reference that mismatchChunk breaks. */
  referenceChunk?: number;
}

const chunksOf = (data: string, len: number) => {
  const chunks = data.match(new RegExp(`.{1,${len}}`, "g")) || ([""] as string[]);
  const last = chunks.length - 1;
  if (chunks[last].length !== chunks[0].length) {
    chunks[last] += chunks[0].slice(chunks[last].length);
  }
  return chunks;
};

/** Same search as 02.ts, but records where each length fails instead of logging. */
const framesFor = (data: string): Frame[] => {
  const frames: Frame[] = [];
  for (let len = 1; len <= data.length; len++) {
    const chunks = chunksOf(data, len);
    let mismatch: { position: number; chunk: number; reference: number } | undefined;
    for (let position = 0; position < len && mismatch === undefined; position++) {
      const reference = chunks.findIndex((c) => c.charAt(position) !== "?");
      const firstNonQ = reference === -1 ? "?" : chunks[reference].charAt(position);
      const chunk = chunks.findIndex((c) => c.charAt(position) !== "?" && c.charAt(position) !== firstNonQ);
      if (chunk !== -1) mismatch = { position, chunk, reference };
    }
    if (!mismatch) {
      frames.push({ len });
      break;
    }
    frames.push({ len, mismatchAt: mismatch.position, mismatchChunk: mismatch.chunk, referenceChunk: mismatch.reference });
  }
  return frames;
};

const TEMPLATE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Day 4 part 2: chunk visualizer</title>
<style>
  html, body { margin: 0; background: #111; font: 14px sans-serif; color: #ccc; }
  body { padding-bottom: 56px; }
  canvas { display: block; __CANVAS_CSS__ }
  #status { position: fixed; bottom: 12px; left: 12px; right: 12px; display: flex; gap: 16px; align-items: center; pointer-events: none; }
  #status button { pointer-events: auto; padding: 6px 12px; }
  .swatch { display: inline-block; width: 12px; height: 12px; margin: 0 4px 0 12px; vertical-align: -2px; }
</style>
</head>
<body>
<canvas id="canvas"></canvas>
<div id="status">
  <button id="replay">Replay</button>
  <button id="rec">Record WebM</button>
  <span id="label"></span>
  <span id="legend"></span>
</div>
<script>
const input = __INPUT__;
const frames = __FRAMES__;
const N = input.length;
const SQUARE_CANVAS = __SQUARE_CANVAS__;
const SOUND = __SOUND__;
const SLOWEST_MS = __SLOWEST__;
const FASTEST_MS = __FASTEST__;
const HOLD_MS = 150;
const SQUARE_PX = __SQUARE__;
const CELL_PX = __CELL__;
const DOT_RATIO = 0.2;
const MARGIN = 16;
const GUTTER = 72;
const GAP = 8;
const WINDOW = __WINDOW__;
const LETTER_COLORS = { r: '#e53935', o: '#fb8c00', y: '#fdd835', g: '#43a047', b: '#1e88e5', v: '#8e24aa' };
const LETTER_NAMES = { r: 'red', o: 'orange', y: 'yellow', g: 'green', b: 'blue', v: 'violet', '?': 'wildcard' };
const QUESTION_COLOR = '#757575';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const label = document.getElementById('label');

// Each square's highlight takes the same time within a length; the time eases from SLOWEST_MS to FASTEST_MS and back across lengths.
const stepFor = (index) => {
  const x = frames.length > 1 ? index / (frames.length - 1) : 0;
  return FASTEST_MS + (SLOWEST_MS - FASTEST_MS) * Math.cos(Math.PI * x) ** 2;
};
// Shows the first chunk, then the WINDOW chunks ending at the mismatch (or at the last chunk when all agree).
// The reference chunk is added too, so the orange reference highlight is always visible.
const shownChunks = (frame, chunkCount) => {
  const end = frame.mismatchChunk ?? chunkCount - 1;
  const set = new Set([0]);
  for (let c = Math.max(1, end - WINDOW + 1); c <= end; c++) set.add(c);
  if (frame.referenceChunk !== undefined) set.add(frame.referenceChunk);
  return [...set].sort((a, b) => a - b);
};

const timeline = [];
let totalMs = 0;
frames.forEach((frame, index) => {
  const chunkCount = Math.ceil(N / frame.len);
  const shown = shownChunks(frame, chunkCount);
  const positions = frame.mismatchAt === undefined ? frame.len : frame.mismatchAt + 1;
  const stepMs = stepFor(index);
  const steps = positions * (frame.mismatchAt === undefined ? 1 : shown.length);
  const holdMs = Math.min(HOLD_MS, stepMs);
  const scanMs = steps * stepMs;
  timeline.push({ frame, chunkCount, shown, positions, steps, scanMs, holdMs, startAt: totalMs });
  totalMs += scanMs + holdMs;
});
const finalMs = totalMs;

let dpr = 1;
let lastT = 0;
let startTime = null;
let rafId = 0;

// The last chunk is padded from the start of the input, so a padded slot reads input[p].
const cellIndex = (frame, c, p) => {
  const i = c * frame.len + p;
  return i < N ? i : p;
};

const centerOf = (l, c, p) => ({
  x: MARGIN + GUTTER + (p % l.cols + 0.5) * CELL_PX,
  y: l.tops[l.slot.get(c)] + (Math.floor(p / l.cols) + 0.5) * CELL_PX,
});

const colorOf = (ch) => (ch === '?' ? QUESTION_COLOR : LETTER_COLORS[ch]);

// Lays out one row block per displayed chunk, wrapping each chunk to the window width.
// Geometry is measured first so the square test canvas can size itself to the largest frame.
let square = null;
let cache = { entry: null, layout: null };
function geometryFor(e) {
  const { frame, shown } = e;
  const cols = Math.min(frame.len, Math.max(1, Math.floor((innerWidth - MARGIN * 2 - GUTTER) / CELL_PX)));
  const blockH = Math.ceil(frame.len / cols) * CELL_PX;
  const tops = [];
  let y = MARGIN;
  shown.forEach((c, k) => {
    if (k > 0 && c - shown[k - 1] > 1) y += GAP * 2;
    tops.push(y);
    y += blockH + GAP;
  });
  return { cols, tops, contentW: MARGIN + GUTTER + cols * CELL_PX + MARGIN, contentH: y - GAP + MARGIN };
}
// The square canvas is side x side. The content block is vertically centred using the tallest frame, and it is
// left-aligned, so chunks keep the same position from frame to frame.
function measureSquare() {
  if (!SQUARE_CANVAS) return null;
  let maxW = 0;
  let maxH = 0;
  for (const e of timeline) {
    const g = geometryFor(e);
    maxW = Math.max(maxW, g.contentW);
    maxH = Math.max(maxH, g.contentH);
  }
  const side = Math.max(maxW, maxH);
  return { side, offsetY: (side - maxH) / 2 };
}
function layoutFor(e) {
  if (cache.entry === e) return cache.layout;
  const { frame, shown } = e;
  const g = geometryFor(e);
  const offsetY = square ? square.offsetY : 0;
  const tops = g.tops.map((t) => t + offsetY);
  const width = square ? square.side : g.contentW;
  const height = square ? square.side : g.contentH;
  const slot = new Map(shown.map((c, k) => [c, k]));
  const l = { cols: g.cols, tops, slot, width, height, layer: document.createElement('canvas') };
  l.layer.width = Math.round(width * dpr);
  l.layer.height = Math.round(height * dpr);
  const lctx = l.layer.getContext('2d');
  lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lctx.textAlign = 'right';
  lctx.textBaseline = 'middle';
  shown.forEach((c, k) => {
    for (let p = 0; p < frame.len; p++) {
      const { x, y } = centerOf(l, c, p);
      lctx.fillStyle = colorOf(input[cellIndex(frame, c, p)]);
      roundSquare(lctx, x, y, SQUARE_PX);
      lctx.fill();
    }
    lctx.font = '11px sans-serif';
    lctx.fillStyle = '#777';
    lctx.fillText('chunk ' + (c + 1), MARGIN + GUTTER - 8, tops[k] + CELL_PX / 2);
  });
  cache = { entry: e, layout: l };
  return l;
}

function fit() {
  dpr = window.devicePixelRatio || 1;
  square = measureSquare();
  cache = { entry: null, layout: null };
  draw(lastT);
}

function entryAt(t) {
  return timeline.find((e) => t < e.startAt + e.scanMs + e.holdMs) || timeline[timeline.length - 1];
}

// For a matching length, reveals one position at a time: each shows its colored cells, or all its ? cells when it has none.
function revealMarks(e, positionCount) {
  const marks = [];
  for (let p = 0; p < positionCount; p++) {
    const cells = e.shown.map((c) => ({ c, p }));
    const colored = cells.filter(({ c, p }) => input[cellIndex(e.frame, c, p)] !== '?');
    marks.push(...(colored.length ? colored : cells));
  }
  return marks;
}

function marksAt(e, local) {
  if (e.frame.mismatchAt === undefined) {
    const revealed = Math.min(e.frame.len, Math.floor((local / e.scanMs) * e.frame.len) + 1);
    return revealMarks(e, revealed);
  }
  const { shown, steps, scanMs } = e;
  const scanned = Math.floor((local / scanMs) * steps);
  const marks = [];
  for (let s = 0; s < scanned; s++) {
    marks.push({ c: shown[s % shown.length], p: Math.floor(s / shown.length) });
  }
  return marks;
}

function describe(e, local) {
  const { frame, chunkCount } = e;
  const head = 'length ' + frame.len + ' · ' + chunkCount + ' chunks';
  if (frame.mismatchAt === undefined) {
    return head + (local < e.scanMs ? ' · revealing the matching chunks' : ' · all chunks match, answer ' + frame.len);
  }
  if (local < e.scanMs) {
    const position = Math.min(e.positions, Math.floor((local / e.scanMs) * e.positions) + 1);
    return head + ' · checking position ' + position + ' / ' + frame.len;
  }
  return head + ' · first mismatch: chunk ' + (frame.mismatchChunk + 1) + ', position ' + frame.mismatchAt;
}


function draw(t) {
  lastT = t;
  const e = entryAt(t);
  const local = Math.min(t - e.startAt, e.scanMs + e.holdMs);
  const { frame } = e;
  const l = layoutFor(e);
  if (canvas.width !== l.layer.width || canvas.height !== l.layer.height) {
    canvas.width = l.layer.width;
    canvas.height = l.layer.height;
    canvas.style.width = l.width + 'px';
    canvas.style.height = l.height + 'px';
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(l.layer, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const at = (c, p) => input[cellIndex(frame, c, p)];

  if (local < e.scanMs || frame.mismatchAt === undefined) {
    const marks = marksAt(e, local);
    for (const { c, p } of marks) drawSquare(l, c, p, at(c, p), 0);
    noteScanned(e, marks, at);
  } else if (frame.mismatchChunk !== undefined) {
    const shake = Math.sin(local / 18) * 2.5;
    drawSquare(l, frame.referenceChunk, frame.mismatchAt, at(frame.referenceChunk, frame.mismatchAt), 0);
    drawSquare(l, frame.mismatchChunk, frame.mismatchAt, at(frame.mismatchChunk, frame.mismatchAt), shake, true);
    noteMismatch(e, at);
  }
  label.textContent = describe(e, local);
}

// Draws a highlighted cell: its coloured square over the base cell, offset by dx, with a small dark dot at its centre.
// Outlined when it is the first mismatch.
function drawSquare(l, c, p, ch, dx, outline) {
  const { x, y } = centerOf(l, c, p);
  ctx.fillStyle = '#111';
  roundSquare(ctx, x, y, SQUARE_PX);
  ctx.fill();
  ctx.fillStyle = colorOf(ch);
  roundSquare(ctx, x + dx, y, SQUARE_PX);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    roundSquare(ctx, x + dx, y, SQUARE_PX);
    ctx.stroke();
  }
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(x + dx, y, SQUARE_PX * DOT_RATIO, 0, Math.PI * 2);
  ctx.fill();
}

// Builds a rounded square path (2px corners) centred on x, y. The caller fills or strokes it.
function roundSquare(c2d, x, y, size) {
  c2d.beginPath();
  c2d.roundRect(x - size / 2, y - size / 2, size, size, 2);
}


// Each highlighted square plays a note. Gray is a quiet, low tone; r to v rise from low to high pitch.
let audioCtx = null;
let noted = { entry: null, count: 0, position: -1, held: false };
const resetNoted = (e) => {
  noted = { entry: e, count: 0, position: -1, held: false };
};
// Pitches follow day 3's scale: 125 Hz to 2000 Hz over four octaves, r lowest and v highest.
// Gray sits an octave below r and is quieter.
const NOTE_INDEX = { r: 5, o: 4, y: 3, g: 2, b: 1, v: 0 };
let bus = null;
function playNote(ch) {
  if (!SOUND || !audioCtx) return;
  const gray = ch === '?';
  const pitch = gray ? 62.5 : 125 * Math.pow(2, (4 * NOTE_INDEX[ch]) / 5);
  const amp = gray ? 0.06 : 0.2;
  const now = audioCtx.currentTime;
  [[1, amp], [2.76, amp / 3]].forEach(([ratio, a]) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = pitch * ratio;
    gain.gain.setValueAtTime(a, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    osc.connect(gain).connect(bus);
    osc.start(now);
    osc.stop(now + 0.8);
  });
}
// Plays only the squares scanned since the last draw, so redraws and resizes do not repeat notes.
// On the all-match frame, each position plays once, using its first coloured (non-?) character.
function noteScanned(e, marks, at) {
  if (noted.entry !== e) resetNoted(e);
  const allMatch = e.frame.mismatchAt === undefined;
  for (let s = noted.count; s < marks.length; s++) {
    const { c, p } = marks[s];
    if (!allMatch) {
      playNote(at(c, p));
      continue;
    }
    if (p === noted.position) continue;
    noted.position = p;
    const ch = e.shown.map((k) => at(k, p)).find((x) => x !== '?');
    if (ch) playNote(ch);
  }
  noted.count = marks.length;
}
// The faulty square is the last one scanned, which the scan never reaches, so it is played once when the hold starts.
function noteMismatch(e, at) {
  if (noted.entry !== e) resetNoted(e);
  if (noted.held) return;
  noted.held = true;
  playNote(at(e.frame.mismatchChunk, e.frame.mismatchAt));
}

function frameLoop(now) {
  if (startTime === null) startTime = now;
  const t = Math.min(now - startTime, finalMs);
  draw(t);
  if (t < finalMs) rafId = requestAnimationFrame(frameLoop);
  else if (recorder && recorder.state === 'recording') recorder.stop();
}

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new AudioContext();
    bus = audioCtx.createDynamicsCompressor();
    bus.connect(audioCtx.destination);
    audioDest = audioCtx.createMediaStreamDestination();
    bus.connect(audioDest);
  }
  audioCtx.resume();
}

function replay() {
  cancelAnimationFrame(rafId);
  startTime = null;
  noted = { entry: null, count: 0, position: -1, held: false };
  if (SOUND) ensureAudio();
  rafId = requestAnimationFrame(frameLoop);
}

// Records the canvas with its sound while the animation plays from the start, then downloads it.
let recorder = null;
const recButton = document.getElementById('rec');
function startRecording() {
  if (recorder) return;
  const chunks = [];
  const SIDE = 600;
  const square = document.createElement('canvas');
  square.width = square.height = SIDE;
  const squareCtx = square.getContext('2d');
  const stream = square.captureStream(30);
  if (SOUND) {
    ensureAudio();
    stream.addTrack(audioDest.stream.getAudioTracks()[0]);
  }
  const compose = () => {
    if (!recorder || recorder.state !== 'recording') return;
    squareCtx.fillStyle = '#111';
    squareCtx.fillRect(0, 0, SIDE, SIDE);
    const dx = Math.round((SIDE - canvas.width) / 2);
    const dy = Math.round((SIDE - canvas.height) / 2);
    squareCtx.drawImage(canvas, dx, dy);
    requestAnimationFrame(compose);
  };

  recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9,opus',
    videoBitsPerSecond: 12000000,
    audioBitsPerSecond: 192000,
  });
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = location.pathname.split('/').pop().replace(/\.html$/, '') + '.webm';
    a.click();
    recorder = null;
    recButton.disabled = false;
    recButton.textContent = 'Record WebM';
  };
  recButton.disabled = true;
  recButton.textContent = 'Recording...';
  recorder.start();
  compose();
  replay();
}
recButton.addEventListener('click', startRecording);

const legend = document.getElementById('legend');
const legendEntries = [...new Set(input)].sort().map((ch) => ({ ch, name: LETTER_NAMES[ch] }));
legendEntries.forEach(({ ch, name }) => {
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.background = colorOf(ch);
  legend.append(swatch, name + ' (' + ch + ')  ');
});
legend.append(' dot = scanning, shake = mismatch');

addEventListener('resize', fit);
document.getElementById('replay').addEventListener('click', replay);
fit();
replay();
</script>
</body>
</html>
`;

const dir = dirname(fileURLToPath(import.meta.url));
const inputName = process.argv[2] ?? "input.txt";
const inputPath = resolve(dir, inputName);
const outName = inputName === "input.txt" ? "visualizer.html" : `visualizer-${basename(inputName, extname(inputName))}.html`;
const data = parse(readFileSync(inputPath, "utf8")).join("");
const frames = framesFor(data);

// The real input has about 2000 length checks, so its ease is tuned to total about one minute.
// The test input keeps the slower 1 s to 35 ms ease, uses slightly larger squares, and is centred on the page.
const timing = inputName === "input.txt"
  ? { slowestMs: 50, fastestMs: 10, squarePx: 12, cellPx: 16, canvasCss: "", squareCanvas: false, sound: false, window: 5 }
  // Every length check takes the same 140 ms per square. The test shows every chunk, with no truncation.
  : { slowestMs: 140, fastestMs: 140, squarePx: 16, cellPx: 22, canvasCss: "margin: 0 auto;", squareCanvas: true, sound: true, window: Infinity };
const page = TEMPLATE.replace("__INPUT__", () => JSON.stringify(data))
  .replace("__FRAMES__", () => JSON.stringify(frames))
  .replace("__WINDOW__", () => String(timing.window))
  .replace("__SLOWEST__", () => String(timing.slowestMs))
  .replace("__FASTEST__", () => String(timing.fastestMs))
  .replace("__SQUARE__", () => String(timing.squarePx))
  .replace("__CELL__", () => String(timing.cellPx))
  .replace("__CANVAS_CSS__", () => timing.canvasCss)
  .replace("__SQUARE_CANVAS__", () => String(timing.squareCanvas))
  .replace("__SOUND__", () => String(timing.sound));
writeFileSync(resolve(dir, outName), page);
console.log(`Wrote ${outName} with ${frames.length} frames, answer ${frames[frames.length - 1].len}`);

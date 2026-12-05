// Generates a random roygbiv string (16 letters repeated five times), hides about 45% of each chunk behind '?',
// and writes a standalone page that replays the chunk-length search for it with sound.
// The seed is the current datetime (ISO, UTC) unless one is passed, so a run can be reproduced.
// Usage: node visualizations/roygbiv/generate.ts [seed]
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const LETTERS = [..."roygbiv"];
const CHUNK_LENGTH = 16;
const CHUNKS = 5;
// The first three characters of the full string always stay visible.
const VISIBLE_PREFIX = 3;
// About 45% of a chunk: 7 of its 16 characters become '?' (7.2 rounded).
const HIDDEN_SHARE = 0.45;
const HIDDEN_COUNT = Math.round(CHUNK_LENGTH * HIDDEN_SHARE);

/** FNV-1a: turns the seed text into a 32-bit number. */
const hash = (text: string) => {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193);
  return h >>> 0;
};

/** mulberry32: a small seeded generator that returns numbers in [0, 1). */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Picks which of the allowed positions of one chunk become '?': HIDDEN_COUNT of them, at random. */
const hiddenPositions = (rand: () => number, allowed: number[]) => {
  const order = [...allowed];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return new Set(order.slice(0, HIDDEN_COUNT));
};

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

/** Same search as day 4 part 2, but records where each length fails instead of logging. */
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
<title>roygbiv visualizer</title>
<style>
  html, body { margin: 0; background: #111; font: 14px sans-serif; color: #ccc; }
  body { padding-bottom: 56px; }
  canvas { display: block; margin: 0 auto; }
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
const SEED = __SEED__;
const N = input.length;
const SIZE = 600;
const STEP_MS = 140;
const HOLD_MS = 150;
const WINDOW = 5;
const GUTTER = 84;
const ROW = 64;
const SQUARE = 18;
const DOT_RATIO = 0.2;
const LETTER_COLORS = { r: '#e53935', o: '#fb8c00', y: '#fdd835', g: '#43a047', b: '#1e88e5', i: '#3949ab', v: '#8e24aa' };
const LETTER_NAMES = { r: 'red', o: 'orange', y: 'yellow', g: 'green', b: 'blue', i: 'indigo', v: 'violet', '?': 'wildcard' };
const NOTE_INDEX = { r: 0, o: 1, y: 2, g: 3, b: 4, i: 5, v: 6 };
const QUESTION_COLOR = '#757575';
const ANSWER = frames[frames.length - 1].len;
const CELL = Math.min(28, Math.floor((SIZE - GUTTER - 40) / ANSWER));
const LEFT = GUTTER + (SIZE - GUTTER - ANSWER * CELL) / 2;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const label = document.getElementById('label');
canvas.width = canvas.height = SIZE;

// Shows the first chunk, then the WINDOW chunks ending at the mismatch (or at the last chunk when all agree).
// The reference chunk is added too, so the reference highlight is always visible.
const shownChunks = (frame, chunkCount) => {
  const end = frame.mismatchChunk ?? chunkCount - 1;
  const set = new Set([0]);
  for (let c = Math.max(1, end - WINDOW + 1); c <= end; c++) set.add(c);
  if (frame.referenceChunk !== undefined) set.add(frame.referenceChunk);
  return [...set].sort((a, b) => a - b);
};

// Every square takes the same time to scan. Each length plays out its scan, then holds.
const timeline = [];
let totalMs = 0;
frames.forEach((frame) => {
  const chunkCount = Math.ceil(N / frame.len);
  const shown = shownChunks(frame, chunkCount);
  const positions = frame.mismatchAt === undefined ? frame.len : frame.mismatchAt + 1;
  const steps = frame.mismatchAt === undefined ? positions : positions * shown.length;
  const scanMs = steps * STEP_MS;
  const top = SIZE / 2 - ((shown.length - 1) * ROW) / 2;
  const rowY = shown.map((_, k) => top + k * ROW);
  timeline.push({ frame, chunkCount, shown, rowY, positions, steps, scanMs, startAt: totalMs });
  totalMs += scanMs + HOLD_MS;
});
const finalMs = totalMs;

let rafId = 0;
let startTime = null;
let noted = { entry: null, count: 0, held: false };

// The last chunk is padded from the start of the input, so a padded slot reads input[p].
const cellIndex = (frame, c, p) => {
  const i = c * frame.len + p;
  return i < N ? i : p;
};
const charAt = (e, c, p) => input[cellIndex(e.frame, c, p)];
const colorOf = (ch) => (ch === '?' ? QUESTION_COLOR : LETTER_COLORS[ch]);
const centerOf = (e, c, p) => ({ x: LEFT + (p + 0.5) * CELL, y: e.rowY[e.shown.indexOf(c)] });

// Rounded square path (2px corners) centred on x, y. The caller fills it.
function roundSquare(x, y, size) {
  ctx.beginPath();
  ctx.roundRect(x - size / 2, y - size / 2, size, size, 2);
}

function entryAt(t) {
  return timeline.find((e) => t < e.startAt + e.scanMs + HOLD_MS) || timeline[timeline.length - 1];
}

// Number of scan steps lit by now. A mismatch length never lights its last step, which is the mismatch cell itself
// (the window ends at the mismatch chunk), so the hold shows it instead. A matching length lights one position at a time.
const litSteps = (e, local) => (e.frame.mismatchAt === undefined
  ? Math.min(e.steps, Math.floor(local / STEP_MS) + 1)
  : Math.min(e.steps - 1, Math.floor(local / STEP_MS)));

// The cells one step lights: a single cell of a mismatch length, or the coloured cells at one position of a
// matching length (its ? cells when it has none).
function cellsForStep(e, s) {
  if (e.frame.mismatchAt !== undefined) {
    return [{ c: e.shown[s % e.shown.length], p: Math.floor(s / e.shown.length) }];
  }
  const cells = e.shown.map((c) => ({ c, p: s }));
  const coloured = cells.filter(({ c, p }) => charAt(e, c, p) !== '?');
  return coloured.length ? coloured : cells;
}

function drawChunks(e) {
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  e.shown.forEach((c, k) => {
    ctx.fillStyle = '#777';
    ctx.fillText('chunk ' + (c + 1), LEFT - 10, e.rowY[k]);
    for (let p = 0; p < e.frame.len; p++) {
      const { x, y } = centerOf(e, c, p);
      ctx.fillStyle = colorOf(charAt(e, c, p));
      roundSquare(x, y, SQUARE);
      ctx.fill();
    }
  });
}

// Draws a highlighted cell: its coloured square over a dark square, offset by dx, with a small dark dot at its centre.
// Outlined when it is the first mismatch.
function highlight(e, c, p, dx, outline) {
  const { x, y } = centerOf(e, c, p);
  roundSquare(x, y, SQUARE);
  ctx.fillStyle = '#111';
  ctx.fill();
  ctx.fillStyle = colorOf(charAt(e, c, p));
  roundSquare(x + dx, y, SQUARE);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    roundSquare(x + dx, y, SQUARE);
    ctx.stroke();
  }
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(x + dx, y, SQUARE * DOT_RATIO, 0, Math.PI * 2);
  ctx.fill();
}

function describe(e, local) {
  const { frame, chunkCount } = e;
  const head = 'length ' + frame.len + ' · ' + chunkCount + ' chunks';
  if (frame.mismatchAt === undefined) {
    return head + (local < e.scanMs ? ' · revealing the matching positions' : ' · all chunks match, answer ' + frame.len);
  }
  if (local < e.scanMs) {
    const position = Math.min(e.positions, Math.floor((local / e.scanMs) * e.positions) + 1);
    return head + ' · checking position ' + position + ' / ' + frame.len;
  }
  return head + ' · first mismatch: chunk ' + (frame.mismatchChunk + 1) + ', position ' + frame.mismatchAt;
}

function draw(t) {
  const e = entryAt(t);
  const local = Math.min(t - e.startAt, e.scanMs + HOLD_MS);
  const { frame } = e;
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, SIZE, SIZE);
  drawChunks(e);

  if (local < e.scanMs || frame.mismatchAt === undefined) {
    const lit = litSteps(e, local);
    for (let s = 0; s < lit; s++) for (const { c, p } of cellsForStep(e, s)) highlight(e, c, p, 0, false);
  } else {
    const shake = Math.sin(local / 18) * 2.5;
    highlight(e, frame.referenceChunk, frame.mismatchAt, 0, false);
    highlight(e, frame.mismatchChunk, frame.mismatchAt, shake, true);
  }
  sound(e, local);
  label.textContent = describe(e, local);
}

// Pitches run from 125 Hz (red) to 2000 Hz (violet), four octaves as in the day 4 visualizer.
// Gray sits an octave below red and is quieter.
let audioCtx = null;
let bus = null;
let audioDest = null;
function playNote(ch) {
  if (!audioCtx) return;
  const gray = ch === '?';
  const pitch = gray ? 62.5 : 125 * Math.pow(2, (4 * NOTE_INDEX[ch]) / 6);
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

// Plays the note for one scan step. A matching position plays its first coloured character and stays silent
// when all its cells are ?. A mismatch step plays its cell, gray when it is ?.
function playStep(e, s) {
  const chars = cellsForStep(e, s).map(({ c, p }) => charAt(e, c, p));
  const ch = e.frame.mismatchAt === undefined ? chars.find((x) => x !== '?') : chars[0];
  if (ch) playNote(ch);
}

// Plays only the steps lit since the last draw, so redraws do not repeat notes.
// The mismatch cell is never reached by the scan, so it is played once when the hold starts.
function sound(e, local) {
  if (noted.entry !== e) noted = { entry: e, count: 0, held: false };
  const lit = litSteps(e, local);
  for (let s = noted.count; s < lit; s++) playStep(e, s);
  noted.count = lit;
  if (e.frame.mismatchAt !== undefined && local >= e.scanMs && !noted.held) {
    noted.held = true;
    playNote(charAt(e, e.frame.mismatchChunk, e.frame.mismatchAt));
  }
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

function frameLoop(now) {
  if (startTime === null) startTime = now;
  const t = Math.min(now - startTime, finalMs);
  draw(t);
  if (t < finalMs) rafId = requestAnimationFrame(frameLoop);
  else if (recorder && recorder.state === 'recording') recorder.stop();
}

function replay() {
  cancelAnimationFrame(rafId);
  startTime = null;
  noted = { entry: null, count: 0, held: false };
  rafId = requestAnimationFrame(frameLoop);
}

// Records the canvas with its sound while the animation plays from the start, then downloads it.
let recorder = null;
const recButton = document.getElementById('rec');
function startRecording() {
  if (recorder) return;
  const chunks = [];
  const stream = canvas.captureStream(30);
  ensureAudio();
  stream.addTrack(audioDest.stream.getAudioTracks()[0]);

  recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9,opus',
    videoBitsPerSecond: 8000000,
    audioBitsPerSecond: 192000,
  });
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'roygbiv-' + SEED.replace(/[^0-9A-Za-z]+/g, '-') + '.webm';
    a.click();
    recorder = null;
    recButton.disabled = false;
    recButton.textContent = 'Record WebM';
  };
  recButton.disabled = true;
  recButton.textContent = 'Recording...';
  recorder.start();
  replay();
}
recButton.addEventListener('click', startRecording);

// The page plays silently on load. Replay (or Record) is a user gesture, so it is when the audio starts.
document.getElementById('replay').addEventListener('click', () => {
  ensureAudio();
  replay();
});

const legend = document.getElementById('legend');
[...new Set(input)].sort().forEach((ch) => {
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.background = colorOf(ch);
  legend.append(swatch, LETTER_NAMES[ch] + ' (' + ch + ')  ');
});
legend.append(' dot = scanning, shake = mismatch · seed ' + SEED);

replay();
</script>
</body>
</html>
`;

const seed = process.argv[2] ?? new Date().toISOString();
const rand = random(hash(seed));
const base = Array.from({ length: CHUNK_LENGTH }, () => LETTERS[Math.floor(rand() * LETTERS.length)]);
const input = Array.from({ length: CHUNKS }, (_, k) => {
  const allowed = Array.from({ length: CHUNK_LENGTH }, (_, i) => i).filter((i) => k * CHUNK_LENGTH + i >= VISIBLE_PREFIX);
  const hidden = hiddenPositions(rand, allowed);
  return base.map((ch, i) => (hidden.has(i) ? "?" : ch)).join("");
}).join("");
const frames = framesFor(input);

const dir = dirname(fileURLToPath(import.meta.url));
const outName = `roygbiv-${seed.replace(/[^0-9A-Za-z]+/g, "-")}.html`;
const page = TEMPLATE.replace("__INPUT__", () => JSON.stringify(input))
  .replace("__FRAMES__", () => JSON.stringify(frames))
  .replace("__SEED__", () => JSON.stringify(seed));
writeFileSync(resolve(dir, outName), page);
console.log(`Wrote ${outName}: seed ${seed}, string ${input}, answer ${frames[frames.length - 1].len}`);

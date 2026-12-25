import type { Frame, Painter } from './Wall';

export const g = (l: number) => { const v = Math.round(Math.min(1, Math.max(0, l)) * 255); return `rgb(${v},${v},${v})`; };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => t * t * (3 - 2 * t);
export const rand = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Visit every tile inside a slot, with coordinates relative to it. */
export function each(f: Frame, fn: (i: number, x: number, y: number) => void) {
  const c0 = Math.max(0, Math.round(f.x)), c1 = Math.min(f.cols, Math.round(f.x + f.w));
  const r0 = Math.max(0, Math.round(f.y)), r1 = Math.min(f.rows, Math.round(f.y + f.h));
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) fn(r * f.cols + c, c - Math.round(f.x), r - Math.round(f.y));
}

/**
 * His shadow. The photo stands in front of the wall and the morning sun comes
 * from the upper left, so the same outline falls on the tiles, low and to the right.
 */
export function shade(src: string, onLoad: () => void): Painter {
  const W = 34, H = 43, img = new Image();
  let mask: Uint8ClampedArray | null = null;
  img.src = src;
  img.onload = () => {
    // Read once, as numbers. Drawing this small canvas onto the wall's own would
    // move that one to the graphics card, and reading it back then costs 7 ms a frame.
    const cut = document.createElement('canvas'), c = cut.getContext('2d', { willReadFrequently: true })!;
    cut.width = W; cut.height = H;
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, W, H);
    mask = c.getImageData(0, 0, W, H).data;
    onLoad();
  };
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : mask![(y * W + x) * 4 + 3] / 255);
  return {
    post(f) {
      if (!mask) return;
      const w = f.w / 1.28, k = W / w, x0 = (f.w - w) / 2 + w * 0.085, y0 = w * 0.05;
      each(f, (i, x, y) => {
        // stretched back up between the samples, which softens the edge
        const u = (x + 0.5 - x0) * k - 0.5, v = (y + 0.5 - y0) * k - 0.5, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b;
        if (a < -1 || b < -1 || a >= W || b >= H) return;
        const m = (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q;
        if (m > 0.01) f.lum[i] += (0.1 - f.lum[i]) * m;
      });
    },
  };
}

/**
 * The internship: an invented scan. Every tile belongs to one of six regions.
 * While the scan passes through its 37 bands each region brightens and dims in
 * its own way; then the regions settle at six heights, one per label.
 */
export const bands: Painter = (() => {
  const N = 37, level = [0.9, 0.1, 0.72, 0.34, 0.97, 0.2];
  // seeds inside the outline, as [x, y, label]; the nearest one, on a warped grid, claims the tile
  const seeds = [[-0.62, -0.3, 0], [-0.18, -0.7, 3], [0.34, -0.62, 2], [0.68, -0.1, 4], [-0.1, -0.18, 5], [-0.66, 0.34, 2], [-0.2, 0.3, 0], [0.28, 0.1, 1], [0.5, 0.52, 0], [0.02, 0.74, 3], [-0.36, 0.72, 4]];
  // the map is worked out once per size: a label for each tile, -1 outside the outline, 6 on a seam
  let map = new Int8Array(0), grain = new Float32Array(0), mw = 0, mh = 0;
  const survey = (w: number, h: number) => {
    mw = w; mh = h; map = new Int8Array(w * h).fill(-1); grain = new Float32Array(w * h);
    const H = h * 0.78, rx = Math.min(w * 0.43, H * 0.66), ry = Math.min(H * 0.45, w * 0.52);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x - w / 2) / rx, v = (y - H * 0.54) / ry;
      if (u * u + v * v > 1.1) continue;
      const a = Math.atan2(v, u), rim = 0.93 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7 + 2);
      if (u * u + v * v > rim * rim) continue;
      const p = u + 0.11 * Math.sin(v * 8 + 1.3) + 0.05 * Math.sin(v * 19 + u * 6), q = v + 0.12 * Math.sin(u * 7 + 0.4) + 0.05 * Math.sin(u * 17 + v * 5);
      let label = 0, best = 9, next = 9;
      for (const [sx, sy, l] of seeds) { const d = Math.sqrt((p - sx) ** 2 + (q - sy) ** 2); if (d < best) { next = best; best = d; label = l; } else if (d < next) next = d; }
      map[y * w + x] = next - best < 0.05 ? 6 + label : label;
      grain[y * w + x] = (rand(y * w + x) - 0.5) * 0.16;
    }
  };
  return {
    live: 7.4,
    post(f) {
      const X = Math.round(f.x), Y = Math.round(f.y), w = Math.round(f.w), h = Math.round(f.h);
      if (w !== mw || h !== mh) survey(w, h);
      const k = clamp((f.age - 0.5) / 4.6), done = ease(clamp((f.age - 5.1) / 1.2)), band = k * (N - 1), start = clamp(f.age * 2);
      const glow = level.map((_, c) => 0.34 * Math.sin(band * (0.2 + c * 0.045) + c * 1.9));
      for (let y = Math.max(0, -Y); y < Math.min(h, f.rows - Y); y++) for (let x = Math.max(0, -X); x < Math.min(w, f.cols - X); x++) {
        const m = map[y * w + x];
        if (m < 0) continue;
        const seam = m > 5, c = seam ? m - 6 : m, i = (Y + y) * f.cols + X + x;
        f.lum[i] = clamp((0.5 + (glow[c] + grain[y * w + x]) * start) * (1 - done) + (seam ? 0.5 : level[c]) * done);
        f.lift[i] = seam ? 0 : f.tile * done * (0.3 + ((c * 5) % 6) * 0.42);
      }
      // 37 marks underneath, one for each band as it is read
      const step = Math.max(1, Math.min(3, Math.floor((w * 0.86) / N))), x0 = Math.round(X + w / 2 - (N * step) / 2), y0 = Math.round(Y + h * 0.78 * 1.03);
      for (let n = 0; n < N; n++) for (let r = 0; r < 4; r++) for (let c = 0; c < Math.max(1, step - 1); c++) {
        const cc = x0 + n * step + c, rr = y0 + r;
        if (cc < 0 || rr < 0 || cc >= f.cols || rr >= f.rows || (step === 1 && n % 2)) continue;
        const on = n <= band && f.age > 0.5, here = on && band - n < 1 && k < 1, i = rr * f.cols + cc;
        f.lum[i] = on ? 0.96 : 0.3;
        if (here) { f.lift[i] = f.tile * 1.5; f.tint[i] = 1; }
      }
    },
  };
})();

/** Jignasa: pages of text with a search pass moving down them, leaving its matches lit. */
export const scan: Painter = {
  live: true, reveal: true,
  draw(f) {
    const pitch = 4, lines = Math.ceil(f.h / pitch);
    const at = ((f.t * 0.16) % 1.35) * lines;
    for (let l = 0; l < lines; l++) {
      if (l % 7 === 6) continue;
      let x = 3;
      const end = f.w - 3 - (l % 7 === 5 ? f.w * 0.45 : rand(l) * 6);
      for (let k = 0; x < end; k++) {
        const w = 2 + Math.floor(rand(l * 31 + k) * 8);
        const hit = rand(l * 17 + k * 7) > 0.93;
        const d = at - l;
        const pass = d > 0 && d < 5 ? 1 - d / 5 : 0;
        f.ctx.fillStyle = g(0.6 + pass * 0.18 + (hit && d > 0 ? 0.36 : 0));
        f.ctx.fillRect(Math.round(f.x + x), Math.round(f.y + l * pitch), Math.min(w, end - x), 2);
        x += w + 2;
      }
    }
  },
};

/**
 * Space Learn: the FSRS-5 forgetting curve. Recall decays as
 * R(t) = (1 + 19/81 · t/S)^-0.5; a review lands when R reaches 90%, and each
 * one stretches the stability S, so the gaps widen.
 */
export const curve: Painter = {
  live: 2.6,
  draw(f) {
    const S = [2.4, 5.5, 11, 21, 40], total = 72;
    const R = (t: number, s: number) => (1 + (19 / 81) * (t / s)) ** -0.5;
    const reach = ease(clamp(f.age / 2.2)) * f.w;
    const top = f.y + f.h * 0.1, bottom = f.y + f.h * 0.92;
    for (let x = 0; x < reach; x++) {
      let t = (x / f.w) * total, k = 0;
      while (k < S.length - 1 && t >= S[k]) { t -= S[k]; k++; }
      const r = R(t, S[k]);
      const y = top + ((1 - r) / 0.115) * (bottom - top);
      const review = t < total / f.w && x > 1;
      f.ctx.fillStyle = g(0.62);
      f.ctx.fillRect(Math.round(f.x + x), Math.round(y), 1, Math.ceil(f.y + f.h - y));
      f.ctx.fillStyle = g(1);
      f.ctx.fillRect(Math.round(f.x + x), Math.round(y), 1, 2);
      if (review) { f.ctx.fillStyle = g(0.92); f.ctx.fillRect(Math.round(f.x + x), Math.round(top), 1, Math.ceil(f.y + f.h - top)); }
    }
  },
};

/**
 * A strip chart that writes over itself from left to right, like a heart monitor.
 * Only the tiles under the pen move, so watching the cost doesn't add to it.
 */
class Strip {
  private bars: number[] = [];
  private pen = 0; private seen = 0;
  constructor(private readonly source: () => number | undefined, private readonly every: number) {}
  /** returns bar values by position and where the pen is */
  read(n: number, t: number) {
    if (this.bars.length !== n) { this.bars = new Array(n).fill(0); this.pen = 0; }
    if (t - this.seen > 1) this.seen = t;
    while (t - this.seen >= this.every) {
      this.seen += this.every;
      this.bars[this.pen] = this.source() ?? 0;
      this.pen = (this.pen + 1) % n;
    }
    return { bars: this.bars, pen: this.pen };
  }
}
const FULL = 34, BUDGET = 1000 / 60;

/** Legion Vitals: this page's own frame times, on the visitor's machine. */
export function frames(source: number[]): Painter {
  const strip = new Strip(() => source[source.length - 1], 1 / 30);
  return {
    live: true,
    draw(f) {
      const n = Math.floor((f.w - 2) / 2), { bars, pen } = strip.read(n, f.t), base = f.y + f.h, top = f.h * 0.94;
      for (let k = 0; k < n; k++) {
        const behind = (pen - k - 1 + n) % n;
        if (!bars[k] || behind > n - 4) continue;
        const h = Math.max(1, clamp(bars[k] / FULL) * top);
        f.ctx.fillStyle = g(bars[k] > 20 ? 1 : 0.74);
        f.ctx.fillRect(Math.round(f.x) + 1 + k * 2, Math.round(base - h), 1, Math.ceil(h));
      }
      f.ctx.fillStyle = g(0.16);
      f.ctx.fillRect(f.x, Math.round(base - (BUDGET / FULL) * top), f.w, 1);
    },
  };
}

/** The switches: how many milliseconds of work each frame takes. Over budget, the bars stand up and turn warm. */
export function cost(work: number[]): Painter {
  const latest = () => { let m = 0; for (let i = Math.max(0, work.length - 3); i < work.length; i++) m = Math.max(m, work[i]); return m; };
  const strip = new Strip(latest, 1 / 22);
  let tall: number[] = [];
  return {
    live: true,
    draw(f) {
      const wide = f.tile < 6 ? 2 : 3, n = Math.floor((f.w - 2) / wide), { bars, pen } = strip.read(n, f.t), base = f.y + f.h, top = f.h * 0.96;
      tall = [];
      for (let k = 0; k < n; k++) {
        const behind = (pen - k - 1 + n) % n;
        if (!bars[k] || behind > n - 4) continue;
        const h = Math.max(1, Math.round(clamp(bars[k] / FULL) * top));
        f.ctx.fillStyle = g(0.86);
        const x = Math.round(f.x) + 1 + k * wide;
        f.ctx.fillRect(x, Math.round(base) - h, wide - 1, h);
        if (bars[k] > BUDGET) for (let j = 0; j < wide - 1; j++) tall.push(x + j, Math.round(base) - h, h);
      }
      f.ctx.fillStyle = g(0.12);
      f.ctx.fillRect(f.x, Math.round(base - (BUDGET / FULL) * top), f.w, 1);
    },
    post(f) {
      for (let k = 0; k < tall.length; k += 3) for (let y = Math.max(0, tall[k + 1]); y < Math.min(f.rows, tall[k + 1] + tall[k + 2]); y++) {
        const c = tall[k], i = y * f.cols + c;
        if (c < 0 || c >= f.cols) continue;
        f.tint[i] = 1; f.lift[i] = f.tile * 1.6; f.lum[i] = 0.8;
      }
    },
  };
}

/** UpWise: a heap of saved links settling into a list. */
export const sort: Painter = {
  live: 3.4,
  draw(f) {
    const k = clamp((f.age - 0.7) / 2.4);
    const rows = 5, H = f.h * 0.82, rh = H / rows, bh = Math.max(3, Math.round(rh * 0.4));
    // the ones that never made the list go first, and go dark
    for (let i = rows; i < rows * 6; i++) {
      const fade = 1 - ease(clamp(k * 1.7 - rand(i) * 0.6));
      if (fade <= 0.02) continue;
      const w = f.w * (0.1 + rand(i + 9) * 0.2);
      f.ctx.fillStyle = g(0.5 + (rand(i + 5) > 0.45 ? 0.24 : -0.26) * fade);
      f.ctx.fillRect(Math.round(f.x + rand(i + 50) * (f.w - w)), Math.round(f.y + H * (0.1 + rand(i + 80) * 0.85)), Math.round(w), bh);
    }
    for (let i = 0; i < rows; i++) {
      const e = ease(clamp(k * 1.6 - i * 0.12));
      const w0 = f.w * 0.2, w = w0 + (f.w * (0.5 + rand(i + 3) * 0.3) - w0) * e;
      const x0 = rand(i + 51) * (f.w - w0), x = x0 + (f.w * 0.15 - x0) * e;
      const y0 = H * (0.3 + rand(i + 81) * 0.6), y = y0 + (i * rh + rh * 0.45 - y0) * e;
      f.ctx.fillStyle = g(0.66 + 0.08 * e);
      f.ctx.fillRect(Math.round(f.x + x), Math.round(f.y + y), Math.round(w), bh);
      if (e > 0.9) { f.ctx.fillStyle = g(i < 3 ? 1 : 0.24); f.ctx.fillRect(Math.round(f.x + f.w * 0.15) - bh - 3, Math.round(f.y + y), bh, bh); }
    }
  },
};

const SKULL = [
  '...#######...', '..#########..', '.###########.', '#############', '##...###...##', '##...###...##', '##...###...##',
  '######.######', '.####...####.', '..#########..', '...#######...', '...#.#.#.#...', '...#.#.#.#...',
];
/**
 * Grave Dash, in tiles. Seven skulls stand off the wall; a line drawn through
 * them is the blade. As in the game there is one still beat after the cut, then
 * they come apart one after another along the line. A while later they are back.
 */
export class Graves implements Painter {
  live = true; readonly toy = true;
  private line: [number, number, number, number] | null = null;
  private aim = false; private at = -9; private shown = false; private f: Frame | null = null;
  private order: number[] = []; private seen = -1e9;
  /** Tiles are moving in front of somebody right now. */
  get busy() { return this.live && performance.now() - this.seen < 250; }

  /** Where the seven stand, in tiles from the slot's corner. */
  private stand(f: Pick<Frame, 'w' | 'h'>) {
    const s = Math.max(1, Math.floor(Math.min(f.w / 62, f.h / 31))), top = f.h * 0.27, low = f.h * 0.75;
    return { s, at: [0, 1, 2, 3, 4, 5, 6].map((i) => (i < 4 ? [f.w * (0.14 + i * 0.24), top] : [f.w * (0.26 + (i - 4) * 0.24), low]) as [number, number]) };
  }
  /** Wall coordinates in, slot coordinates kept, so scrolling can't shift the cut. */
  draws(c0: number, r0: number, c1: number, r1: number) {
    const f = this.f;
    if (!f || f.t - this.at < 3.9) return;
    this.line = [c0 - f.x, r0 - f.y, c1 - f.x, r1 - f.y]; this.aim = true; this.live = true;
  }
  drop() { this.aim = false; this.line = null; }
  release() {
    const f = this.f, l = this.line;
    if (!f || !this.aim || !l) return;
    this.aim = false; this.shown = true;
    let [x0, y0, x1, y1] = l;
    // a tap, or a very short line, is taken as a slash straight through that point
    if (Math.hypot(x1 - x0, y1 - y0) < 8) { x0 -= f.w; x1 += f.w; y0 += f.w * 0.16; y1 -= f.w * 0.16; this.line = [x0, y0, x1, y1]; }
    const L = Math.hypot(x1 - x0, y1 - y0), { s, at } = this.stand(f);
    this.order = at.map(([x, y]) => {
      const k = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (L * L), off = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / L;
      return k > -5 / L && k < 1 + 5 / L && off < 6.5 * s ? k : -1;
    });
    const met = this.order.filter((k) => k !== -1).sort((a, b) => a - b);
    this.order = this.order.map((k) => (k === -1 ? -1 : met.indexOf(k)));
    this.at = f.t; this.live = true;
  }
  /** One slash through the most of them, for the first look and for the button. */
  show() {
    const f = this.f;
    if (!f || f.t - this.at < 3.9) return;
    this.line = [f.w * 0.02, f.h * 0.98, f.w * 0.98, f.h * 0.04]; this.aim = true; this.release();
  }
  post(f: Frame) {
    this.f = f; this.seen = performance.now();
    const since = f.t - this.at, { s, at } = this.stand(f), X = Math.round(f.x), Y = Math.round(f.y);
    const set = (x: number, y: number, lum: number, lift: number, tint = 0) => {
      if (x < 0 || y < 0 || x >= Math.round(f.w) || y >= Math.round(f.h)) return;
      const c = X + x, r = Y + y, i = r * f.cols + c;
      if (c < 0 || r < 0 || c >= f.cols || r >= f.rows || lift < f.lift[i]) return;
      f.lum[i] = lum; f.lift[i] = lift; f.tint[i] = tint;
    };
    const l = this.line, L = l ? Math.hypot(l[2] - l[0], l[3] - l[1]) || 1 : 1, nx = l ? -(l[3] - l[1]) / L : 0, ny = l ? (l[2] - l[0]) / L : 0;
    at.forEach(([cx, cy], n) => {
      const hit = l && !this.aim && since < 3.9 && this.order[n] >= 0;
      const fall = hit ? clamp((since - 0.62 - this.order[n] * 0.13) / 0.6) : 0, back = hit ? ease(clamp((since - 2.9 - n * 0.07) / 0.5)) : 1;
      const rise = ease(clamp((f.age - 0.15 - n * 0.09) / 0.5)) * (fall >= 1 ? back : 1);
      if (rise <= 0.01) return;
      const gone = fall >= 1 && back > 0 ? 0 : fall;
      for (let r = 0; r < 13 * s; r++) for (let c = 0; c < 13 * s; c++) {
        const bone = SKULL[Math.floor(r / s)][Math.floor(c / s)] === '#';
        const x = cx + c - 6.5 * s, y = cy + r - 6.5 * s;
        if (!bone) { if (!gone && r > 3 * s && r < 9 * s && c > s && c < 11 * s) set(Math.round(x), Math.round(y), 0.5 - 0.44 * rise, 0); continue; }
        // each half slides away along the cut and drops
        const side = l && (x - l[0]) * nx + (y - l[1]) * ny > 0 ? 1 : -1, d = hit ? gone * gone * 9 * s : 0, slit = hit && since > 0.16 ? 0.8 * s : 0;
        const px = x + side * nx * (d + slit) + (hit ? side * ny * d * 0.5 : 0), py = y + side * ny * (d + slit) + d * 0.9;
        set(Math.round(px), Math.round(py), 0.5 + (0.38 - 0.38 * gone) * rise, f.tile * 1.7 * rise * (1 - gone));
      }
    });
    if (l && (this.aim || since < 1.1)) {
      const reach = this.aim ? 1 : ease(clamp(since / 0.16)), glow = this.aim ? 0.55 : 1 - clamp((since - 0.5) / 0.6);
      if (glow > 0) for (let d = 0; d < L * reach; d += 0.5) {
        const x = l[0] + ((l[2] - l[0]) * d) / L, y = l[1] + ((l[3] - l[1]) * d) / L;
        for (let k = 0; k < (this.aim ? 1 : 2); k++) set(Math.round(x + nx * k), Math.round(y + ny * k), 0.5 + 0.34 * glow, f.tile * 2.6 * glow, this.aim ? 0.35 : glow);
      }
    }
    if (!this.shown && f.age > 1.5) this.show();
    if (since > 4 && !this.aim) this.line = null;
    this.live = !this.shown || this.aim || since < 4.1;
  }
}

/** Contact: his name on one line, standing proud of the wall in low sun. */
export function lettering(text: string): Painter {
  let fit = 0, forW = 0, forH = 0, ink: { l: number; w: number; next: number }[] = [], at: number[] = [];
  const font = (px: number) => `${px}px "Special Gothic Expanded One"`;
  return {
    reveal: true,
    draw(f) {
      const c = f.ctx;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (forW !== f.w || forH !== f.h) {
        // each letter's own ink, and the space the font leaves before the next one, per px of size
        c.font = font(100);
        const m = [...text].map((ch) => c.measureText(ch));
        ink = m.map((a, i) => ({ l: a.actualBoundingBoxLeft / 100, w: (a.actualBoundingBoxLeft + a.actualBoundingBoxRight) / 100, next: m[i + 1] ? (a.width - a.actualBoundingBoxRight - m[i + 1].actualBoundingBoxLeft) / 100 : 0 }));
        // small letters are only a dozen tiles tall, so the space between them is never less than a tile and a half
        const gap = (i: number) => (i < ink.length - 1 ? Math.max(1.5, ink[i].next * fit) : 0), room = f.w * 0.985, wide = ink.reduce((n, a) => n + a.w, 0);
        fit = room / wide;
        for (let k = 0; k < 6; k++) fit = Math.min((room - ink.reduce((n, _, i) => n + gap(i), 0)) / wide, f.h * 1.28);
        let x = (f.w - wide * fit - ink.reduce((n, _, i) => n + gap(i), 0)) / 2;
        at = ink.map((a, i) => { const from = x; x += a.w * fit + gap(i); return from; });
        forW = f.w; forH = f.h;
      }
      c.font = font(fit);
      c.fillStyle = g(1);
      // every letter starts on a whole tile, so its edge is clean
      [...text].forEach((ch, i) => c.fillText(ch, Math.round(f.x + at[i]) + ink[i].l * fit, Math.round(f.y + f.h * 0.5 + fit * 0.36)));
    },
    post(f) {
      each(f, (i) => { if (f.lum[i] > 0.62) f.lift[i] = f.tile * 1.4 * ((f.lum[i] - 0.5) * 2); });
    },
  };
}

/** Ask: one block per passage, as bright as it is similar to the question. */
export class Heat implements Painter {
  reveal = true;
  scores: Float32Array | null = null;
  hits: number[] = [];
  answered = true;
  constructor(public count: number) {}
  layout(f: Pick<Frame, 'w' | 'h'>) {
    let size = 12;
    for (; size > 2; size--) if (Math.floor(f.w / size) * Math.floor(f.h / size) >= this.count) break;
    const cols = Math.floor(f.w / size), rows = Math.ceil(this.count / cols);
    return { size, cols, ox: Math.floor((f.w - cols * size) / 2), oy: Math.floor((f.h - rows * size) / 2) };
  }
  draw(f: Frame) {
    const { size, cols, ox, oy } = this.layout(f);
    let lo = 1, hi = 0;
    if (this.scores) for (const s of this.scores) { if (s < lo) lo = s; if (s > hi) hi = s; }
    for (let i = 0; i < this.count; i++) {
      let l = 0.56 + rand(i) * 0.1;
      if (this.scores) { const v = (this.scores[i] - lo) / (hi - lo || 1); l = this.answered ? 0.16 + 0.72 * v ** 1.15 : 0.14 + 0.2 * v; }
      f.ctx.fillStyle = g(l);
      f.ctx.fillRect(Math.round(f.x) + ox + (i % cols) * size, Math.round(f.y) + oy + Math.floor(i / cols) * size, size - 1, size - 1);
    }
  }
  post(f: Frame) {
    if (!this.answered) return;
    const { size, cols, ox, oy } = this.layout(f);
    this.hits.forEach((p, rank) => {
      const x = Math.round(f.x) + ox + (p % cols) * size, y = Math.round(f.y) + oy + Math.floor(p / cols) * size;
      for (let r = y; r < y + size - 1; r++) for (let c = x; c < x + size - 1; c++) {
        if (r < 0 || c < 0 || r >= f.rows || c >= f.cols) continue;
        const i = r * f.cols + c;
        f.lift[i] = f.tile * (rank ? 1.4 : 3);
        f.tint[i] = rank ? 0 : 1;
        f.lum[i] = rank ? 0.95 : 0.8;
      }
    });
  }
}

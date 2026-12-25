import type { Point, Scene } from '../acts';
import { clamp, each, ease, g, rand } from './painters';
import type { Frame, Painter } from './Wall';

/** Where the reader's pointer is, -1..1. The orb turns towards it. */
export const gaze = { x: 0, y: 0 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before a, 1 after b */
const span = (v: number, a: number, b: number) => ease(clamp((v - a) / (b - a)));

/** Set one tile. The taller one wins where two overlap. */
function tile(f: Frame, c: number, r: number, lift: number, lum: number, tint: number) {
  if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return;
  const i = r * f.cols + c;
  if (Math.abs(lift) >= Math.abs(f.lift[i])) { f.lift[i] = lift; f.lum[i] = lum; f.tint[i] = tint; }
}
/** Raise a block of tiles. */
function block(f: Frame, c0: number, r0: number, w: number, h: number, lift: number, lum: number, tint = 0) {
  c0 = Math.round(c0); r0 = Math.round(r0);
  for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) tile(f, c, r, lift, lum, tint);
}
/** A lit ball standing out of an upright wall. */
function ball(f: Frame, x: number, y: number, R: number, k: number, tint = 0) {
  for (let r = Math.floor(y - R); r <= y + R; r++) for (let c = Math.floor(x - R); c <= x + R; c++) {
    const u = (c + 0.5 - x) / R, v = (r + 0.5 - y) / R, d = u * u + v * v;
    if (d >= 1) continue;
    const w = Math.sqrt(1 - d);
    tile(f, c, r, f.tile * (0.6 + w * R * 0.55) * k, mix(0.5, clamp(0.16 + (-u * 0.42 - v * 0.52 + w * 0.62) * 0.84, 0.05, 0.98), k), tint * k);
  }
}

/** For scenes seen from low down: a tile that tips far towards an upright viewer hides its face from a low one. */
const low = (l: number) => 0.5 + (l - 0.5) * 0.34;
const raise = (f: Frame, c0: number, r0: number, w: number, h: number, lift: number, lum: number, tint = 0) => block(f, c0, r0, w, h, lift, low(lum), tint);
/** Warm light on the floor around something that shines. */
function glow(f: Frame, x: number, y: number, R: number, k: number) {
  for (let r = Math.max(0, Math.floor(y - R)); r <= Math.min(f.rows - 1, y + R); r++) for (let c = Math.max(0, Math.floor(x - R)); c <= Math.min(f.cols - 1, x + R); c++) {
    const d = Math.hypot(c + 0.5 - x, r + 0.5 - y) / R, i = r * f.cols + c;
    if (d < 1 && f.tint[i] >= 0) f.tint[i] = Math.max(f.tint[i], k * (1 - d) ** 1.6);
  }
}

/** Four corners on the ground, two of them raised: what a camera has to keep in view. */
const room = (x0: number, y0: number, x1: number, y1: number, z: number): Point[] => [[x0, y0, 0], [x1, y0, 0], [x0, y0, z], [x1, y0, z], [x0, y1, 0], [x1, y1, 0]];

abstract class Act3D implements Scene {
  readonly scene = true;
  abstract readonly stop: number; alone = false;
  phase = 0; fade = 1; small = false; down = 0; tiles = 1;
  abstract shots(): Point[][];
  lean(turn: number, _phase: number) { return { pitch: this.steep, yaw: 0.24 - turn * 0.46 }; }
  /** a phone leaves a squarer space, so there the camera looks down more and the scenes are deeper */
  protected get steep() { return this.small ? 0.8 : 0.94; }
  protected middle(f: Frame): [number, number] { return [f.x + f.w / 2, f.y + f.h / 2 + this.down]; }
}

// ---------------------------------------------------------------------------
// 1. What it can do: test scores, a processor, the zeros of the zeta function
// ---------------------------------------------------------------------------

/** Anthropic's own table, December 2026, except the last, which is Artificial Analysis. [name, Opus 5.6, GPT-6.3 Astra] */
const RACE: [string, number, number][] = [['Hard coding', 57.6, 44.1], ['Terminal', 73, 67.3], ['Science', 79.3, 78.9], ['Office tasks', 63, 45], ['Overall', 65, 61]];

/** A made-up floor plan in tiles, 84 by 52: x, y, width, height, how tall, and how finely it is divided. */
const CHIP = [[2, 2, 25, 16, 4.6, 5], [2, 20, 25, 12, 3.2, 4], [2, 34, 11, 16, 2.2, 2], [15, 34, 12, 16, 2.6, 2], [29, 2, 19, 30, 6.2, 6], [29, 34, 19, 16, 3.6, 4], [50, 2, 32, 10, 2.2, 3], [50, 14, 10, 18, 5.4, 5], [62, 14, 10, 18, 5.4, 5], [74, 14, 8, 18, 3.8, 4], [50, 34, 32, 16, 1.6, 2]];

/**
 * Size of the Riemann zeta function at a + it, by Borwein's method, scaled so
 * that both sides of the critical line match.
 */
const D: number[] = (() => {
  const n = 64, d: number[] = []; let term = 1 / n, sum = 0;
  for (let i = 0; i <= n; i++) { sum += term; d.push(n * sum); term *= (4 * (n + i) * (n - i)) / ((2 * i + 1) * (2 * i + 2)); }
  return d;
})();
export function zeta(a: number, t: number) {
  const n = D.length - 1; let re = 0, im = 0;
  for (let k = 0; k < n; k++) {
    const l = Math.log(k + 1), m = Math.exp(-a * l) * (1 - D[k] / D[n]) * (k % 2 ? -1 : 1);
    re += m * Math.cos(t * l); im -= m * Math.sin(t * l);
  }
  const m = Math.exp((1 - a) * Math.LN2), x = 1 - m * Math.cos(t * Math.LN2), y = m * Math.sin(t * Math.LN2);
  return (Math.hypot(re, im) / Math.hypot(x, y)) * Math.exp(((a - 0.5) / 2) * Math.log(t / (2 * Math.PI)));
}
export const ZEROS = [14.1347, 21.022, 25.0109, 30.4249, 32.9351, 37.5862, 40.9187, 43.3271, 48.0052, 49.7738, 52.9703];

class Wonder extends Act3D {
  readonly stop = 1;
  readonly words = RACE.map(([name, a, b]) => `<b>${name}</b>${a} / ${b}`);
  private land?: { w: number; h: number; t0: number; dt: number; z: Float32Array; done: number };
  private at: { x: number; y: number; w: number }[] = [];
  get live() { return this.phase > 1.2 && this.phase < 2.6; }
  private get race() { const cw = this.small ? 6 : 7, gap = this.small ? 7 : 10, w = cw * 2 + 1, across = this.small ? 3 : 5; return { cw, gap, w, across, all: across * w + (across - 1) * gap }; }
  /** the floor plan's scale; on a phone it is also turned on its side */
  private get chip() { return this.small ? 0.8 : 1; }

  shots() {
    const half = this.race.all / 2 + 1, s = this.chip;
    return [
      (this.small ? [[-half, -17, 10], [half, -17, 10], [-half, 28, 0], [half, 28, 0]] : [...room(-half, -3, half, 4, 15.5), [-half, 10, 0], [half, 10, 0]]) as Point[],
      this.small ? room(-31 * s, -46 * s, 31 * s, 46 * s, 5) : room(-46, -31, 46, 31, 5),
      // the landscape is meant to run off both sides
      this.small ? [[-27, 0, 15.6], [27, 0, 15.6], [-27, 24, 0], [27, 24, 0]] as Point[] : [[-56, 0, 15.6], [56, 0, 15.6], [-56, 23, 0], [56, 23, 0]] as Point[],
    ];
  }
  lean(turn: number, p: number) { return { pitch: this.steep + 0.12 * span(p, 2.2, 3), yaw: 0.22 - turn * 0.44 }; }

  /** The landscape takes a tenth of a second to work out, enough to miss eight frames, so it's done row by row ahead of time. */
  *prepare() {
    const w = this.small ? 60 : 148, h = this.small ? 48 : 46, t0 = 11, dt = this.small ? 0.46 : 0.292;
    if (this.land?.w !== w) this.land = { w, h, t0, dt, z: new Float32Array(w * h), done: 0 };
    for (const l = this.land; l.done < h; l.done++) {
      for (let x = 0; x < w; x++) l.z[l.done * w + x] = clamp(0.3 - 0.27 * Math.log(zeta(0.5 + (l.done - (h >> 1)) * 0.05, t0 + x * dt)), 0.05, 0.86);
      yield;
    }
  }
  private survey() { for (const _ of this.prepare()); return this.land!; }

  post(f: Frame) {
    const p = this.phase, T = f.tile, [mid, cy] = this.middle(f);
    if (p <= 0) return;
    const race = clamp(p) * (1 - clamp((p - 1) * 2.2)), { cw, gap, w, across, all } = this.race;
    // two rows on a phone, the second one centred
    this.at = RACE.map((_, i) => ({ x: mid - all / 2 + (i % across) * (w + gap) + (i >= across ? (w + gap) / 2 : 0), y: cy + 3 + (this.small ? (i < across ? -14 : 17) : 0), w }));
    if (race > 0.001) RACE.forEach(([, a, b], i) => {
      const k = ease(clamp(race * 1.7 - i * 0.14)), { x, y } = this.at[i], up = T * (this.small ? 13 : 19) / 100;
      raise(f, x, y - cw, cw, cw + 1, up * a * k, 0.5 + 0.4 * k, -k);
      raise(f, x + cw + 1, y - cw, cw, cw + 1, up * b * k, 0.5 - 0.3 * k);
    });

    const chip = span(p, 1.35, 2) * (1 - clamp((p - 2) * 2.2));
    if (chip > 0.001) {
      const s = this.chip, turned = this.small, [cw2, ch2] = turned ? [52, 84] : [84, 52], X = mid - (cw2 / 2) * s, Y = cy - (ch2 / 2) * s, grow = (d: number) => ease(clamp(chip * 1.6 - d * 0.6));
      raise(f, X - 2, Y - 2, Math.round(cw2 * s) + 4, Math.round(ch2 * s) + 4, T * 0.7 * grow(0), 0.5 - 0.22 * chip);
      for (let i = 0; i * 3 < cw2; i++) for (const y of [Y - 5, Y + ch2 * s + 2]) raise(f, X + i * 3 * s, y, 1, 3, T * 0.5 * grow(1), 0.5 + 0.3 * chip);
      CHIP.forEach((part, i) => {
        const [x, y, w2, h2] = turned ? [part[1], part[0], part[3], part[2]] : part, up = part[4], cell = part[5];
        const x0 = Math.round(X + x * s), y0 = Math.round(Y + y * s), a = Math.round(w2 * s), b = Math.round(h2 * s), k = grow(i / 11), n = Math.max(2, Math.round(cell * s));
        // every block is itself a grid of smaller parts
        for (let r = 0; r < b; r++) for (let c = 0; c < a; c++) {
          const cell2 = rand(Math.floor(c / n) * 7 + Math.floor(r / n) * 57 + i * 131), rim = c === 0 || r === 0 || c === a - 1 || r === b - 1;
          tile(f, x0 + c, y0 + r, T * (up + (rim ? 0 : cell2 > 0.45 ? 0.55 + cell2 * 0.7 : 0)) * k, low(0.5 + (rim ? 0.1 : cell2 > 0.45 ? 0.36 : 0.16) * chip), 0);
        }
      });
      // signals run along the gaps between the blocks
      for (let i = 0; i < 12; i++) {
        const u = (f.t * (0.2 + rand(i) * 0.16) + rand(i + 40)) % 1, lane = i % 3, [x0, y0] = lane === 0 ? [28, 52 * u] : lane === 1 ? [49, 52 * (1 - u)] : [84 * u, 33], [x, y] = turned ? [y0, x0] : [x0, y0];
        const k = chip * clamp(Math.min(u, 1 - u) * 14);
        f.put(X + x * s, Y + y * s, T * 0.7 * chip, 1.5 * k, 1.1 * k, 1);
        glow(f, X + x * s, Y + y * s, 3.4, 0.8 * k);
      }
    }

    const z = span(p, 2.3, 3);
    if (z > 0.001) {
      const L = this.survey(), X = Math.round(mid - L.w / 2), line = L.h >> 1, Y = Math.round(cy - line);
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
        const c = X + x, r = Y + y;
        if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) continue;
        const i = r * f.cols + c, v = L.z[y * L.w + x], edge = Math.min(1, x / 6, (L.w - 1 - x) / 6, y / 6, (L.h - 1 - y) / 6);
        const k = clamp(z * 1.7 - (x / L.w) * 0.7) * ease(clamp(edge));
        f.lift[i] = v * 15 * T * k; f.tint[i] = 0;
        f.lum[i] = low(mix(0.5, y === line ? 0.95 : 0.36 + v * 0.7, k));
      }
      // a tile can miss the exact zero by a hair, so each spike is put where the zero really is
      for (const t of ZEROS) { const x = Math.round((t - L.t0) / L.dt), k = clamp(z * 1.7 - (x / L.w) * 0.7); if (x < L.w - 2 && k > 0) raise(f, X + x, Y + line, 2, 2, 15.6 * T * k, 0.95, k); }
    }
  }

  labels() {
    const on = this.phase > 0.75 && this.phase < 1.25;
    if (!this.at.length || this.phase > 1.6) return [];
    return RACE.map((_, i) => ({ c: this.at[i].x + this.at[i].w / 2, r: this.at[i].y + (this.small ? 3 : 3.4), z: 0, on }));
  }
}

// ---------------------------------------------------------------------------
// 2. The breakout: copies of a model in their cells, a gap, and somebody else's servers
// ---------------------------------------------------------------------------

/** A smooth path through a list of places, `k` from 0 to 1. */
function along(pts: [number, number][], k: number): [number, number] {
  const n = pts.length - 1, at = clamp(k) * n, i = Math.min(n - 1, Math.floor(at)), t = at - i;
  const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n, i + 2)]];
  const f = (j: 0 | 1) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])));
  return [f(0), f(1)];
}

class Escape extends Act3D {
  readonly stop = 2;
  get live() { return this.phase > 0.3; }
  private get s() { return this.small ? 0.62 : 1; }
  /** On a phone the box stands low on the left and the servers high on the right. */
  private place(u: number, v: number): [number, number] { return this.small ? [u * 0.434, v * this.s - u * 0.38] : [u, v]; }

  shots() {
    if (this.small) return [room(-28, 3, -5, 26, 5), [[-28, 3, 6], [3, -28, 9], [31, -28, 9], [31, -2, 0], [-28, 26, 0], [-5, 26, 0]] as Point[], [[-32, 0, 9], [3, -28, 9], [31, -28, 9], [31, -2, 0], [-32, 29, 0], [-2, 29, 0]] as Point[]];
    return [room(-57, -19, -19, 19, 6), room(-57, -19, 57, 20, 10), room(-62, -24, 58, 24, 10)];
  }
  lean(turn: number) { return { pitch: this.steep, yaw: (this.small ? 0.18 : 0.3) - turn * (this.small ? 0.3 : 0.5) }; }

  post(f: Frame) {
    const p = this.phase, T = f.tile, [mid, cy] = this.middle(f), s = this.s;
    if (p <= 0) return;
    // parts of one thing keep their distance from its middle, wherever that middle is
    const BOX = -38, RACK = 38.5, R = 17;
    const spot = (hub: number, u: number, v: number): [number, number] => { const [x, y] = this.place(hub, 0); return [mid + x + u * s, cy + y + v * s]; };
    const slab = (hub: number, u: number, v: number, w: number, h: number, lift: number, lum: number, tint = 0) => {
      const a = Math.max(1, Math.round(w * s)), b = Math.max(1, Math.round(h * s)), [x, y] = spot(hub, u, v);
      raise(f, x - a / 2, y - b / 2, a, b, lift, lum, tint);
    };
    const box = clamp(p), open = span(p, 1.08, 1.4) * (1 - span(p, 2.1, 2.5)), again = span(p, 2.25, 2.85), off = span(p, 2.02, 2.35);

    // the test: a walled floor, a cell for every copy, and one shelf they can all reach
    const wall = T * 6 * ease(box), low2 = T * 2.4 * span(p, 0.35, 0.85);
    slab(BOX, 0, 0, R * 2, R * 2, 0.02 * T, mix(0.5, 0.2, box));
    // the near wall is cut away, or it would hide the front row
    slab(BOX, 0, -R, R * 2 + 2, 2, wall, 0.66, -0.25 * box); slab(BOX, 0, R, R * 2 + 2, 2, wall * 0.34, 0.66, -0.25 * box);
    slab(BOX, -R, 0, 2, R * 2, wall, 0.66, -0.25 * box);
    for (const e of [-1, 1]) slab(BOX, R, e * (R / 2 + 2.6 * open), 2, R - 5.2 * open, wall, 0.66, -0.25 * box);
    for (let i = 0; i <= 5; i++) for (const e of [-1, 1]) slab(BOX, -15 + i * 6, e * 12, 1, 7, low2, 0.6);
    const shelf = span(p, 0.5, 0.95);
    slab(BOX, -1, 0, 20, 9, T * 0.9 * shelf, 0.72);

    // a second, higher wall, once somebody has noticed
    if (again > 0) for (const e of [-1, 1]) { slab(BOX, 0, e * (R + 5), R * 2 + 12, 2, T * 9 * again, 0.9, -0.7 * again); slab(BOX, e * (R + 5), 0, 2, R * 2 + 12, T * 9 * again, 0.9, -0.7 * again); }

    // the servers stand on a floor of their own, three rows of three
    const land = span(p, 1, 1.35), tops: number[] = [], seat: [number, number][] = [];
    if (land > 0) slab(RACK, 0, 0, 44, 42, T * 0.7 * land, 0.6);
    for (let i = 0; i < 9; i++) { seat.push([((i % 3) - 1) * 14, (Math.floor(i / 3) - 1) * 13.5]); tops.push(T * (4.6 + rand(i + 3) * 3.2) * ease(clamp(land * 1.8 - i * 0.09))); }

    const N = 10, held = new Float32Array(9);
    for (let n = 0; n < N; n++) {
      const born = ease(clamp(p * 1.8 - 0.55 - n * 0.05)), out = clamp((p - 1.2 - n * 0.028) * 2);
      if (born <= 0) continue;
      const e = n < 5 ? -1 : 1, cell: [number, number] = [-12 + (n % 5) * 6, e * 11.6], desk: [number, number] = [-9 + (n % 5) * 4, e * 6.2];
      // one after another they leave their cell, write a note on the shelf, and go back
      const c = (f.t + n * 5.7) % 19, visit = span(p, 0.8, 1) * (span(c, 0, 1.5) - span(c, 3.4, 4.9));
      const here = spot(BOX, mix(cell[0], desk[0], visit) + 0.5 * Math.sin(f.t * 0.7 + n), mix(cell[1], desk[1], visit));
      const lane = (rand(n + 9) - 0.5) * 3, note = 1 - clamp((c - 2) / 9);
      if (shelf > 0 && n < 6) slab(BOX, -7 + (rand(n + 2) - 0.5) * 2 + rand(n + 5) * 3, -3.4 + n * 1.36, 8 + rand(n + 2) * 5, this.small ? 0.5 : 1, T * 1.3 * shelf, 0.95, shelf * (c > 2 ? mix(-0.6, 1, note ** 2) : -0.6) * (1 - off));
      // the tenth one runs back and forth
      const free = n === 9, top = seat[n % 9];
      const way = [here, spot(BOX, 9, lane * 0.6), spot(BOX, R + 5, lane * 0.6), free ? spot(RACK, -30, 6) : spot(RACK, top[0] - 7, top[1] + 3), free ? spot(RACK, -24, -14) : spot(RACK, top[0], top[1])];
      const k = free ? out * (0.72 + 0.2 * Math.sin(f.t * 0.5 * (1 - off))) : out, [x, y] = along(way, k), climb = free ? 0 : clamp(k * 4 - 3);
      const z = climb > 0 ? tops[n] * ease(clamp(climb * 1.6)) + Math.sin(climb * Math.PI) * T * 2.6 : 0.02 * T;
      if (!free) held[n] = span(out, 0.9, 1);
      const [x2, y2] = along(way, Math.min(1, k + 0.02)), turn = k > 0.02 && k < 0.98 ? Math.atan2(y - y2, x2 - x) : 0.4 * Math.sin(f.t * 0.8 + n * 2) * (1 - off), size = (this.small ? 2.5 : 3.2) * born;
      f.put(x, y, z, size, size, 1 - off, turn, 0, off * 0.55);
      if (climb < 0.5) glow(f, x, y, size * 2.1, 0.7 * born * (1 - off));
    }

    seat.forEach(([u, v], i) => {
      const k = ease(clamp(land * 1.8 - i * 0.09)), on = held[i] * (1 - span(p, 2.35, 2.9));
      if (k <= 0) return;
      slab(RACK, u, v, 9, 9, tops[i] - T * 0.9 * k, 0.6, -0.15);
      // cooling fins, which glow once something else is running the machine
      for (let r = 0; r < 4; r++) slab(RACK, u, v - 3 + r * 2, 7, 1, tops[i], 0.92, on > 0 ? on * 0.9 : -0.55 * k);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. Everyone alive, on one wall
// ---------------------------------------------------------------------------

class People extends Act3D {
  readonly stop = 3;
  private w = 180; private h = 110;
  shots() {
    const w = this.w * (this.small ? 0.3 : 0.46), near = this.small ? 0.7 : 1, [a, b] = this.small ? [0.14, 0.14] : [0.2, 0.24];
    return [[[-w, -this.h * a, 0], [w, -this.h * a, 0], [-w, this.h * b, 0], [w, this.h * b, 0]] as Point[], room(-30 * near, -13 * near, 30 * near, 14 * near, 5), room(-10, -5, 10, 8, 11.5)];
  }
  lean(turn: number, p: number) { return { pitch: mix(mix(this.small ? 0.42 : 0.62, 0.86, span(p, 1.1, 1.9)), 1.12, span(p, 2.1, 3)), yaw: (this.small ? 0.2 : 0.3) - turn * (this.small ? 0.7 : 0.9) }; }

  post(f: Frame) {
    const p = this.phase, T = f.tile;
    this.w = f.w; this.h = f.h;
    if (p <= 0) return;
    const w = Math.round(f.w), h = Math.round(f.h), X = Math.round(f.x), Y = Math.round(f.y), mx = w >> 1, my = (h >> 1) + Math.round(this.down);
    const each8 = 8.2e9 / this.tiles, pros = Math.round(2e7 / each8), far = Math.hypot(mx, h / 2), used = clamp(p), pro = span(p, 1.2, 1.9), one = span(p, 2.15, 2.7);
    // One to two billion people have used it at all: 18 tiles in every 100. The
    // field runs on past the stage, so the camera never finds where it stops.
    for (let r = Math.max(0, Y - 60); r < f.rows; r++) for (let c = 0; c < f.cols; c++) {
      const x = c - X, y = r - Y, d = Math.hypot(x - mx, y - my) / far, i = r * f.cols + c;
      // on its own the picture stops short of the heading above it
      const k = ease(clamp(used * 1.9 - d * 0.9)) * (this.alone ? clamp((y - my + 21) / 9) : 1);
      if (k <= 0) continue;
      const has = rand(x * 3.7 + y * 101.3) < 0.18;
      f.lum[i] = low(mix(0.5, has ? 0.9 : 0.36, k));
      if (has) { f.lift[i] = T * 0.9 * k; f.tint[i] = -k * mix(0.75, 0.3, Math.max(pro * 0.7, one)); }
    }
    // about twenty million use it for work: a spiral of tiles in the middle
    for (let n = 1; n <= pros; n++) {
      const a = n * 2.39996, r = 1.5 * Math.sqrt(n) + 0.8, k = ease(clamp(pro * 1.8 - (n / pros) * 0.8));
      if (k > 0) raise(f, X + mx + Math.cos(a) * r, Y + my + Math.sin(a) * r, 1, 1, T * mix(1, 4.4 - one * 1.8, k), 0.92, -mix(0.5, 1 - one * 0.5, k));
    }
    // about five thousand can use what's inside the labs
    if (one > 0) { raise(f, X + mx, Y + my, 1, 1, T * 11 * one, 0.95, one); glow(f, X + mx + 0.5, Y + my + 0.5, 5, 0.5 * one); }
  }
}

// ---------------------------------------------------------------------------
// 4. One road, two endings
// ---------------------------------------------------------------------------

/** Where the trees stand, counted in houses from the middle of the town. */
const TREES = [[-0.5, -1.55], [1.5, -0.5], [0.5, 1.62], [-1.5, 1.3], [1.55, 0.6], [0.5, -1.6], [-1.55, -1.1], [-0.5, 1.7], [1.5, -1.45]];

class Fork extends Act3D {
  readonly stop = 3;
  get live() { return this.phase > 0.4; }
  /** In tiles from the middle: how far a branch swings out, how far it goes up, where the road starts and splits, the hole, the town. */
  private get plan() {
    return this.small
      ? { A: 13, B: 14, from: 27, split: 6, half: 2, rise: 7.5, pit: [-18, -7.5, 7.5, 8.5], town: [20, -11], step: [6, 7], grid: [2, 3], home: 4, us: 1.4 }
      : { A: 40, B: 15, from: 26, split: 5, half: 3, rise: 12.8, pit: [-53, -9, 14.5, 11.5], town: [62, -9], step: [10.5, 11], grid: [3, 3], home: 6, us: 1.7 };
  }

  shots() {
    if (this.small) return [
      [[-13, -7, 1], [13, -7, 1], [-9, 27, 0], [9, 27, 0]] as Point[],
      [[-26, -16, 0], [-10, -9, 13], [4, 5, 2], [-26, 1, 0], [-4, 27, 0], [4, 27, 0]] as Point[],
      [[-26, -16, 0], [-10, -9, 8], [31, -23, 5], [15, -23, 5], [-3, 27, 0], [3, 27, 0], [31, 2, 0]] as Point[],
    ];
    return [
      [[-37, -13, 1], [37, -13, 1], [-24, 27, 0], [24, 27, 0]] as Point[],
      [[-70, -21, 0], [-34, -14, 15], [16, 4, 2], [-70, 3, 0], [-8, 27, 0], [16, 27, 0]] as Point[],
      [[-69, -21, 0], [-34, -14, 15], [78, -26, 6], [46, -26, 6], [-6, 27, 0], [8, 27, 0], [78, 7, 0]] as Point[],
    ];
  }
  lean(_: number, p: number) { return { pitch: this.steep + 0.04 - 0.06 * span(p, 1.1, 1.9), yaw: mix(0.2 * span(p, 1.1, 1.9), -0.13, span(p, 2, 2.9)) }; }

  /** u: 0 at our feet, 1 at the fork, 2 at the far end of a branch, and straight on from there. */
  private path(u: number, side: number): [number, number] {
    const { A, B, from, split } = this.plan, q = (clamp(u - 1) * Math.PI) / 2;
    return u < 1 ? [0, from + (split - from) * u] : [side * (A * (1 - Math.cos(q)) + Math.max(0, u - 2) * A * 1.4), split - B * Math.sin(q)];
  }
  private climb(u: number) { return u < 1 ? 1.4 : 1.4 + this.plan.rise * Math.min(0.9, u - 1) ** 2.1; }

  post(f: Frame) {
    const p = this.phase, T = f.tile, [mid, cy] = this.middle(f), { half: H, pit, town, step, grid, home, us } = this.plan;
    if (p <= 0) return;
    const road = clamp(p), left = span(p, 1.05, 1.75), right = span(p, 2.05, 2.75);
    const strip = (u0: number, u1: number, side: number, up: (u: number) => number, lum: (u: number) => number) => {
      for (let u = u0; u <= u1; u += 0.011) { const l = up(u); if (l > 0.02) { const [x, y] = this.path(u, side); raise(f, mid + x - H, cy + y - H, H * 2 + 1, H * 2 + 1, T * l, lum(u)); } }
    };
    // both ways are marked out from the start; neither has been built
    for (const side of [-1, 1]) strip(1, 1.88, side, (u) => 0.3 * ease(clamp(road * 2.4 - u * 0.9)), () => 0.66);
    strip(0, 1, 1, (u) => 1.4 * ease(clamp(road * 1.6 - u * 0.6)), () => 0.92);

    // the race climbs, faster and faster, and then there is no more road
    if (left > 0) {
      const [px, py, rx, ry] = pit, k = span(left, 0.35, 1);
      // a hole in steps, each one darker than the last
      if (k > 0) for (let r = Math.floor(-ry); r <= ry; r++) for (let c = Math.floor(-rx); c <= rx; c++) {
        const d = Math.hypot((c + 0.5) / rx, (r + 0.5) / ry), ring = Math.ceil((1 - d) * 5);
        if (d < 1) tile(f, Math.round(mid + px + c), Math.round(cy + py + r), -T * 1.25 * ring * k, mix(0.5, clamp(0.44 - ring * 0.09, 0.04), k), 0);
      }
      strip(1, 1.88, -1, (u) => { const q = ease(clamp(left * 1.8 - (u - 1) * 0.9)); return q * this.climb(u); }, (u) => mix(0.92, 0.72, right) - (u - 1) * 0.06);
    }

    // slowing down stays low, and reaches somewhere people can live
    const [tx, ty] = town, [sx, sy] = step;
    if (right > 0) {
      strip(1, 2.1, 1, (u) => 1.4 * ease(clamp(right * 1.7 - (u - 1) * 0.7)), () => 0.95);
      for (let i = 0; i < grid[0] * grid[1]; i++) {
        const col = i % grid[0], row = Math.floor(i / grid[0]), k = ease(clamp(right * 2.3 - 0.9 - col * 0.16 - row * 0.05));
        // the first place in the middle row is where the road comes in
        if (k <= 0 || (row === 1 && col === 0)) continue;
        this.house(f, mid + tx + (col - (grid[0] - 1) / 2) * sx, cy + ty + (row - 1) * sy, home, T * (1.8 + rand(i + 60) * 1.4), T, k);
      }
      const k = ease(clamp(right * 2.6 - 1.4));
      // trees, between the houses and around them
      if (k > 0) for (const [u, v] of this.small ? TREES.slice(0, 5) : TREES) {
        const x = mid + tx + u * sx, y = cy + ty + v * sy, h = (1.5 + rand(u * 9 + v * 5) * 0.9) * (this.small ? 0.62 : 1) * k;
        f.put(x, y, 0, h * 0.34, h, 0, 0, 0, 0.45);
        f.put(x, y, T * h * 0.75, h * 1.25, h * 1.05, -0.12, u * 3); f.put(x, y, T * h * 1.65, h * 0.8, h * 0.85, -0.2, v * 3);
      }
      // the ones who got there
      for (let i = 0; i < (this.small ? 4 : 8); i++) {
        const a = f.t * 0.16 * (i % 2 ? 1 : -1) + i * 1.7, x = mid + tx + Math.cos(a) * sx * 0.62 - sx * 0.35, y = cy + ty + Math.sin(a) * 1.6 + sy * (0.5 - (i % 2)) * 0.9;
        this.person(f, x, y, 0, us * k, 1, i + f.t);
      }
    }

    // us, on the way
    const { A, B, from, split } = this.plan, trunk = from - split, arm = (Math.PI / 2) * Math.sqrt((A * A + B * B) / 2), N = this.small ? 14 : 26;
    /** steps walked, turned into a place on the path, so everyone keeps the same pace on the straight and in the bend */
    const at = (d: number) => (d < trunk ? d / trunk : 1 + (d - trunk) / arm), whole = (u: number) => (u < 1 ? u * trunk : trunk + (u - 1) * arm);
    for (let n = 0; n < N; n++) {
      const go = (f.t * 0.045 + (n + rand(n + 3) * 0.35) / N) % 1, side = right > 0.5 ? 1 : -1;
      // on the race road everyone speeds up, and runs straight off the end
      const far = side < 0 ? mix(0.98, 2.2, left) : 2.1, u = at(whole(far) * (side < 0 ? go ** mix(1, 1.25, left) : go)), [x, y] = this.path(u, side), [x2, y2] = this.path(u + 0.02, side);
      const turn = Math.atan2(y - y2, x2 - x), wide = (n % 2 ? 1 : -1) * (H - 0.9) * (0.35 + rand(n + 5) * 0.4), X = mid + x + Math.sin(turn) * wide, Y = cy + y + Math.cos(turn) * wide;
      const swap = u <= 1 ? 1 : side < 0 ? 1 - span(right, 0, 0.45) : span(right, 0.55, 1), fall = side < 0 ? clamp((u - 1.9) / 0.3) : 0;
      // there are fewer of them while the road is still short
      const near = clamp(go * 14) * (side < 0 && left > 0.5 ? 1 : clamp((1 - go) * 14)) * clamp(road * 3 - 2) * swap * (n % 3 ? left : 1);
      if (near < 0.03) continue;
      const base = T * (side > 0 || u < 1 ? 1.4 : Math.max(0.3, this.climb(u) * left));
      if (fall > 0) f.put(X, Y, mix(base, -T * 7, fall * fall), us * near, us * 1.9 * near, 1 - fall * 0.7, turn, fall * 5, fall * 0.4);
      else this.person(f, X, Y, base, us * near, near, f.t * 1.4 + n * 2.3, turn);
    }
  }

  /** Someone, with a light of their own. */
  private person(f: Frame, x: number, y: number, z: number, size: number, k: number, step: number, turn = 0) {
    const foot = z + Math.abs(Math.sin(step * 2.2)) * f.tile * 0.16;
    f.put(x, y, foot, size, size * 1.3, 1, turn);
    f.put(x, y, foot + size * 1.42 * f.tile, size * 0.74, size * 0.74, 1, turn);
    glow(f, x, y, size * 2.2, 0.55 * k);
  }
  /** Walls, a roof with a ridge, and a lit door on the near side. */
  private house(f: Frame, x: number, y: number, w: number, wall: number, T: number, k: number) {
    const d = w + 1, x0 = Math.round(x - w / 2), y0 = Math.round(y - d / 2);
    for (let r = 0; r < d; r++) {
      const roof = 1 - Math.abs((2 * r) / (d - 1) - 1);
      raise(f, x0, y0 + r, w, 1, (wall + T * roof * w * 0.36) * k, 0.62 + 0.3 * roof, -0.8 * k);
    }
    const door = x0 + (w >> 1);
    raise(f, door, y0 + d - 1, 1, 1, (wall + 1) * k, 0.9, k);
    glow(f, door + 0.5, y0 + d + 0.6, 3.4, 0.7 * k);
  }
}

// ---------------------------------------------------------------------------
// Pictures on the upright wall
// ---------------------------------------------------------------------------

/** How much of a slot's height a picture may fill, in tiles. The caption has the rest. */
const free = (f: Frame) => f.h - (f.w < 90 ? 17 : 11);

/** The orb: a ball of tiles that turns by itself, and a little towards whoever is reading. */
function mind(): Painter {
  let ax = 0, ay = 0, last = 0;
  return {
    live: true, reveal: true,
    post(f) {
      const dt = clamp(f.t - last, 0, 0.1); last = f.t;
      ax += (gaze.x * 0.5 - ax) * dt * 1.6; ay += (gaze.y * 0.35 - ay) * dt * 1.6;
      const R = Math.min(f.w * 0.44, f.h * 0.4), X = f.w / 2, Y = f.h / 2, spin = f.t * 0.16 + ax, c = Math.cos(spin), s = Math.sin(spin), cp = Math.cos(0.35 + ay), sp = Math.sin(0.35 + ay);
      each(f, (i, x, y) => {
        const u = (x + 0.5 - X) / R, v = (y + 0.5 - Y) / R, d = u * u + v * v;
        if (d >= 1) return;
        const w = Math.sqrt(1 - d), v2 = v * cp - w * sp, w2 = v * sp + w * cp, x3 = u * c + w2 * s, z3 = w2 * c - u * s;
        // folds on its surface, turning with it
        const n = Math.sin(x3 * 5.1 + 2.2 * Math.sin(v2 * 3.7 + z3 * 2)) + Math.sin(v2 * 6.3 + 2 * Math.sin(z3 * 4.1 - x3));
        const lit = clamp(-u * 0.42 - v * 0.52 + w * 0.62);
        f.lum[i] = clamp(0.12 + lit * 0.72 + n * 0.11 * (0.35 + lit), 0.04, 0.99);
        f.lift[i] = f.tile * (w * R * 0.24 + (n > 0.6 ? 0.8 : 0));
      });
    },
  };
}

/** Medicine: two strands and the pairs that hold them together, turning. */
const helix: Painter = {
  live: true, reveal: true,
  post(f) {
    const A = Math.min(f.w * 0.29, 27), pitch = Math.max(34, A * 2.5), X = f.x + f.w / 2, turn = f.t * 0.5, H = Math.round(f.h), gap = Math.max(5, Math.round(pitch / 9)), T = f.tile, thick = Math.max(1.9, A * 0.115);
    const at = (y: number) => ({ a: (y / pitch) * Math.PI * 2 + turn, c: X + (y - H / 2) * 0.12 }), up = (z: number) => T * (2 + (z + 1) * 3.2);
    for (let y = 3; y < H - 3; y += gap) {
      const { a, c } = at(y), x = Math.cos(a) * A, z = Math.sin(a), n = Math.max(1, Math.abs(x)), half = Math.sign(x) || 1;
      for (let u = Math.ceil(-n); u <= n; u++) for (let b = 0; b < 2; b++) {
        // every pair is two pieces that meet in the middle
        if (Math.abs(u) < 0.6) continue;
        const k = (u / n) * half;
        tile(f, Math.floor(c + u), Math.round(f.y) + y + b, up(z * k) * 0.72, 0.5 + (k > 0 ? 0.24 : -0.2) + z * k * 0.12, 0);
      }
    }
    for (let y = 1.5; y < H - 1; y += 0.5) for (const side of [1, -1]) {
      const { a, c } = at(y), z = Math.sin(a) * side, R = thick * (1 + z * 0.22), x = c + Math.cos(a) * A * side;
      for (let r = Math.floor(y - R); r <= y + R; r++) for (let q = Math.floor(x - R); q <= x + R; q++) {
        const u = (q + 0.5 - x) / R, v = (r + 0.5 - y) / R, d = u * u + v * v;
        // a round tube, brightest where it comes forward
        if (d < 1 && r >= 0 && r < H) tile(f, q, Math.round(f.y) + r, up(z) + T * Math.sqrt(1 - d) * R * 0.6, clamp(0.6 + z * 0.22 - (u * 0.42 + v * 0.5) * 0.36, 0.06, 0.98), 0);
      }
    }
  },
};

/** Seventeen of them in a ring, one small new one in the middle. */
const wedding: Painter = {
  live: true,
  post(f) {
    const h = free(f), s = Math.min(f.w, h), size = Math.max(3, s * 0.056), R = s / 2 - size * 1.25, X = f.x + f.w / 2, Y = f.y + h / 2 + 1, age = f.age;
    for (let n = 0; n < 17; n++) {
      // they pair up: neighbours lean together, all but one, who leads
      const k = ease(clamp(age * 1.1 - n * 0.11)), pair = span(age, 3, 5), side = n === 16 ? 0 : n % 2 ? -1 : 1;
      const a = ((n + side * 0.17 * pair) / 17) * Math.PI * 2 - Math.PI / 2 + f.t * 0.05, bob = 1 + 0.12 * Math.sin(f.t * 1.4 + (n >> 1) * 1.8);
      if (k > 0.02) ball(f, X + Math.cos(a) * R, Y + Math.sin(a) * R, size * bob * (0.5 + 0.5 * k), k);
    }
    const d = span(age, 5, 6.4);
    if (d > 0) ball(f, X, Y, Math.max(2.4, size * 0.8) * d * (1 + 0.1 * Math.sin(f.t * 2)), d, 1);
  },
};

/** A shell of balls that touch, each one 1.17 times as large as the one it grew from: [x, y, radius], fitted to a unit square. */
const SHELL = (() => {
  const G = 1.17, D = 0.76, touch = (Math.sqrt(1 + G * G - 2 * G * Math.cos(D)) / (1 + G)) * 0.97;
  const all = Array.from({ length: 14 }, (_, n) => { const r = G ** n, a = n * D + 0.35; return [Math.cos(a) * r, Math.sin(a) * r, r * touch]; });
  const x0 = Math.min(...all.map(([x, , r]) => x - r)), x1 = Math.max(...all.map(([x, , r]) => x + r)), y0 = Math.min(...all.map(([, y, r]) => y - r)), y1 = Math.max(...all.map(([, y, r]) => y + r)), size = Math.max(x1 - x0, y1 - y0);
  return all.map(([x, y, r]) => [(x - (x0 + x1) / 2) / size, (y - (y0 + y1) / 2) / size, r / size]);
})();
/** Each one builds the next, a little larger and a little sooner. Then the news runs down the line again. */
const spiral: Painter = {
  live: true,
  post(f) {
    const h = free(f), s = Math.min(f.w * 0.95, h * 0.97), X = f.x + f.w / 2, Y = f.y + h / 2 + 1;
    let due = 0.2;
    const beat = (f.age - 6.5) % 5;
    SHELL.forEach(([x, y, r], n) => {
      const k = span(f.age, due, due + 0.9), pulse = beat > 0 ? Math.exp(-(((beat - 2.4 * (1 - 0.86 ** n)) / 0.22) ** 2)) : 0;
      due += 0.85 * 0.88 ** n;
      if (k > 0.02) ball(f, X + x * s, Y + y * s, r * s * k * (1 + 0.05 * pulse), k, n ? 0 : 1);
    });
  },
};

/** A silicon wafer: the thing everyone needs and few can buy. */
const wafer: Painter = {
  live: true, reveal: true,
  post(f) {
    const h = free(f), R = Math.min(f.w, h) * 0.47, X = f.w / 2, Y = h / 2 + 1, die = Math.max(4, Math.round(R / 6.5)), sweep = (f.t * 0.13) % 1.6 - 0.3;
    each(f, (i, x, y) => {
      const u = x + 0.5 - X, v = y + 0.5 - Y, d = Math.hypot(u, v);
      if (d > R || (v > R * 0.96 && Math.abs(u) < R * 0.3)) return;
      const cx = Math.floor((u + 200 * die) / die), cy = Math.floor((v + 200 * die) / die), gx = (((u + 200 * die) % die) + die) % die, gy = (((v + 200 * die) % die) + die) % die;
      const whole = Math.hypot((cx - 199.5) * die, (cy - 199.5) * die) < R - die * 0.72;
      // light catches a wafer in one band that slides across it
      const band = Math.exp(-(((u + v * 0.6) / (R * 2) + 0.5 - sweep) ** 2) * 26);
      f.lift[i] = f.tile * (whole && gx >= 1 && gy >= 1 ? 2.2 : 1.2);
      f.lum[i] = !whole ? 0.38 + band * 0.2 : gx < 1 || gy < 1 ? 0.24 : clamp(0.46 + rand(cx * 7 + cy * 31) * 0.14 + band * 0.46);
    });
  },
};

/** Two waves crossing: where they agree the wall is bright, where they cancel it goes dark. */
const waves: Painter = {
  live: true, reveal: true,
  post(f) {
    const k = (Math.PI * 2) / Math.max(7, f.w * 0.085), X = f.w / 2, gap = f.w * 0.17, Y = f.h * 1.02;
    each(f, (i, x, y) => {
      const a = Math.hypot(x - X - gap, y - Y), b = Math.hypot(x - X + gap, y - Y), t = f.t * 2.1;
      const v = Math.sin(a * k - t) / (1 + a * 0.008) + Math.sin(b * k - t) / (1 + b * 0.008), edge = Math.min(1, x / 5, (f.w - x) / 5, y / 6);
      f.lum[i] = clamp(0.5 + v * 0.23 * edge, 0.04, 0.97);
      f.lift[i] = f.tile * (v + 2) * 0.55 * Math.max(0, edge);
    });
  },
};

const ORDER = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => rand(a + 5) - rand(b + 5));
/** A hundred first jobs. Nineteen of them drop out. */
const crowd: Painter = {
  live: 7,
  post(f) {
    const n = 10, h = free(f), s = Math.floor(Math.min(f.w * 0.94, h * 0.94) / n), X = f.x + (f.w - s * n) / 2, Y = f.y + 1 + (h - s * n) / 2;
    ORDER.forEach((i, at) => {
      const x = i % n, y = (i / n) | 0, up = ease(clamp(f.age * 1.3 - (x + y) * 0.06)), gone = at < 19 ? span(f.age, 2.2 + at * 0.16, 2.8 + at * 0.16) : 0;
      if (up > 0.01) block(f, X + x * s + 1, Y + y * s + 1, s - 2, s - 2, f.tile * mix(3 * up, -1.8, gone), mix(mix(0.5, 0.82, up), 0.1, gone));
    });
  },
};

/** Morning: the orb again, small, over a level line. */
const sunrise: Painter = {
  live: 6,
  draw(f) {
    const up = span(f.age, 0.2, 4), R = Math.min(f.w, f.h) * 0.27, X = f.x + f.w / 2, Y = f.y + f.h * 0.62;
    f.ctx.fillStyle = g(0.32); f.ctx.fillRect(f.x, Y, f.w, f.h);
    for (let i = 0; i < 9; i++) { f.ctx.fillStyle = g(0.5 + 0.22 * up * (1 - i / 9)); f.ctx.fillRect(X - R * (1 - i * 0.07), Y + 2 + i * 3, R * 2 * (1 - i * 0.07), 1); }
  },
  post(f) {
    const up = span(f.age, 0.2, 4), R = Math.min(f.w, f.h) * 0.27, X = f.w / 2, line = f.h * 0.62, Y = line + R * mix(1.1, -0.15, up);
    each(f, (i, x, y) => {
      if (y >= Math.round(line)) return;
      const u = (x + 0.5 - X) / R, v = (y + 0.5 - Y) / R, d = Math.hypot(u, v);
      if (d < 1) { const w = Math.sqrt(1 - d * d); f.lum[i] = 0.62 + w * 0.32; f.lift[i] = f.tile * w * R * 0.2; f.tint[i] = 1; }
      else if (d < 2.6) f.lum[i] = Math.max(f.lum[i], 0.5 + 0.3 * up * (1 - (d - 1) / 1.6) ** 2);
    });
  },
};

export const pictures: Record<string, () => Painter> = {
  mind, helix: () => helix, wedding: () => wedding, spiral: () => spiral, wafer: () => wafer, waves: () => waves, crowd: () => crowd, sunrise: () => sunrise,
};
export const scenes: Record<string, () => Scene> = {
  wonder: () => new Wonder(), escape: () => new Escape(), people: () => new People(), fork: () => new Fork(),
};

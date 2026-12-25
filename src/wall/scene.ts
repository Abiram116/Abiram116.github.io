import type { Point, Scene } from '../acts';
import { clamp, ease } from './painters';
import type { Frame } from './Wall';

/** What the 3D scenes have in common. */

/** Where the reader's pointer is, -1..1. The orb and the sphere turn towards it. */
export const gaze = { x: 0, y: 0 };

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before a, 1 after b */
export const span = (v: number, a: number, b: number) => ease(clamp((v - a) / (b - a)));

/** Set one tile. The taller one wins where two overlap. */
export function tile(f: Frame, c: number, r: number, lift: number, lum: number, tint: number) {
  if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return;
  const i = r * f.cols + c;
  if (Math.abs(lift) >= Math.abs(f.lift[i])) { f.lift[i] = lift; f.lum[i] = lum; f.tint[i] = tint; }
}
/** Raise a block of tiles. */
export function block(f: Frame, c0: number, r0: number, w: number, h: number, lift: number, lum: number, tint = 0) {
  c0 = Math.round(c0); r0 = Math.round(r0);
  for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) tile(f, c, r, lift, lum, tint);
}
/** A lit ball standing out of an upright wall. */
export function ball(f: Frame, x: number, y: number, R: number, k: number, tint = 0) {
  for (let r = Math.floor(y - R); r <= y + R; r++) for (let c = Math.floor(x - R); c <= x + R; c++) {
    const u = (c + 0.5 - x) / R, v = (r + 0.5 - y) / R, d = u * u + v * v;
    if (d >= 1) continue;
    const w = Math.sqrt(1 - d);
    tile(f, c, r, f.tile * (0.6 + w * R * 0.55) * k, mix(0.5, clamp(0.16 + (-u * 0.42 - v * 0.52 + w * 0.62) * 0.84, 0.05, 0.98), k), tint * k);
  }
}

/** For scenes seen from low down: a tile that tips far towards an upright viewer hides its face from a low one. */
export const low = (l: number) => 0.5 + (l - 0.5) * 0.34;
export const raise = (f: Frame, c0: number, r0: number, w: number, h: number, lift: number, lum: number, tint = 0) => block(f, c0, r0, w, h, lift, low(lum), tint);
/** Warm light on the floor around something that shines. */
export function glow(f: Frame, x: number, y: number, R: number, k: number) {
  for (let r = Math.max(0, Math.floor(y - R)); r <= Math.min(f.rows - 1, y + R); r++) for (let c = Math.max(0, Math.floor(x - R)); c <= Math.min(f.cols - 1, x + R); c++) {
    const d = Math.hypot(c + 0.5 - x, r + 0.5 - y) / R, i = r * f.cols + c;
    if (d < 1 && f.tint[i] >= 0) f.tint[i] = Math.max(f.tint[i], k * (1 - d) ** 1.6);
  }
}

/** Four corners on the ground, two of them raised: what a camera has to keep in view. */
export const room = (x0: number, y0: number, x1: number, y1: number, z: number): Point[] => [[x0, y0, 0], [x1, y0, 0], [x0, y0, z], [x1, y0, z], [x0, y1, 0], [x1, y1, 0]];

export abstract class Act3D implements Scene {
  readonly scene = true;
  abstract readonly stop: number; alone = false;
  phase = 0; fade = 1; small = false; down = 0; tiles = 1; wide = 180; high = 110;
  abstract shots(): Point[][];
  lean(turn: number, _phase: number) { return { pitch: this.steep, yaw: 0.24 - turn * 0.46 }; }
  /** a phone leaves a squarer space, so there the camera looks down more and the scenes are deeper */
  protected get steep() { return this.small ? 0.8 : 0.94; }
  protected middle(f: Frame): [number, number] { return [f.x + f.w / 2, f.y + f.h / 2 + this.down]; }
}

/** Someone, with a light of their own. */
export function person(f: Frame, x: number, y: number, z: number, size: number, k: number, step: number, turn = 0) {
  const foot = z + Math.abs(Math.sin(step * 2.2)) * f.tile * 0.16;
  f.put(x, y, foot, size, size * 1.3, 1, turn);
  f.put(x, y, foot + size * 1.42 * f.tile, size * 0.74, size * 0.74, 1, turn);
  glow(f, x, y, size * 2.2, 0.55 * k);
}

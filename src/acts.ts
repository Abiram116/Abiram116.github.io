import { $, $$, FOV, clamp, smooth, still } from './util';
import type { Painter, Pose, Wall } from './wall/Wall';

export interface Size { W: number; V: number; T: number }
/** A place in a scene, in tiles: across from the middle, down from the middle, and up off the wall. */
export type Point = [number, number, number];
interface Box { x0: number; y0: number; x1: number; y1: number }

/** A 3D scene. `phase` runs from 0 (flat wall) to the number of steps in its text. */
export interface Scene extends Painter {
  phase: number;
  /** 1 while it stands, down to 0 as the whole thing sinks back into the wall */
  fade: number;
  /** the simple version is one picture: the scene as it is at this phase */
  readonly stop: number;
  small: boolean;
  /** how far below the middle of the stage the scene stands, in tiles, so it's clear of the words */
  down: number;
  /** true when the words are under the picture, not in front of it */
  alone: boolean;
  /** how many tiles fit on the screen */
  tiles: number;
  /** For each step, the points that have to stay in view. The camera goes as close as they allow. */
  shots(): Point[][];
  /** Which way the camera leans. `turn` is how far through the scene we are, 0..1. */
  lean(turn: number, phase: number): { pitch: number; yaw: number };
  /** Labels, and where on the wall each one is now, in tile coordinates. */
  readonly words?: string[];
  labels?(): { c: number; r: number; z: number; on: boolean }[];
  /** Anything slow to work out, a little at a time, so it's ready before the scene is. */
  prepare?(): Generator<void>;
}

/**
 * Put the camera where the points just fill a box on the stage. The box is
 * whatever the words leave free, so a scene can't run into them on any screen.
 */
export function fit(pts: Point[], pitch: number, yaw: number, { W, V, T }: Size, h: number, box: Box): Pose {
  const S = Math.sin(pitch), C = Math.cos(pitch), a = Math.sin(yaw), b = Math.cos(yaw), far = V / 2 / Math.tan((FOV * Math.PI) / 360);
  const bw = Math.max(40, box.x1 - box.x0), bh = Math.max(40, box.y1 - box.y0), cx = (box.x0 + box.x1 - W) / 2, cy = (box.y0 + box.y1 - h) / 2;
  let dist = 0.8, tx = 0, ty = 0;
  for (let n = 0; n < 24; n++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [u, v, z] of pts) {
      const X = u * T - tx, Y = -v * T - ty, Z = z * T, d = Math.max(far * 0.05, far * dist + S * (b * Y - a * X) - C * Z);
      const x = ((b * X + a * Y) / d) * far, y = ((C * (a * X - b * Y) - S * Z) / d) * far;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    // if it can't all fit, the edge next to the words is the one that matters
    const ex = (x0 + x1) / 2 - cx, ey = y1 - y0 > bh * 1.01 ? y0 - (cy - bh / 2) : (y0 + y1) / 2 - cy, right = ex * dist * 0.9, up = (-ey * dist * 0.8) / Math.max(0.5, C);
    tx += right * b - up * a; ty += right * a + up * b;
    dist = clamp(dist * Math.max((x1 - x0) / bw, (y1 - y0) / bh) ** 0.8, 0.1, 1.45);
  }
  return { pitch, yaw, dist, tx, ty, tz: 0 };
}
const blend = (p: Pose, q: Pose, k: number): Pose => ({
  pitch: p.pitch + (q.pitch - p.pitch) * k, yaw: p.yaw + (q.yaw - p.yaw) * k, dist: p.dist * (q.dist / p.dist) ** k,
  tx: p.tx + (q.tx - p.tx) * k, ty: p.ty + (q.ty - p.ty) * k, tz: p.tz + (q.tz - p.tz) * k,
});
const FLAT: Pose = { pitch: 0, yaw: 0, dist: 1, tx: 0, ty: 0, tz: 0 };

/** Scroll progress at which each picture starts and finishes forming, and at which the words change. */
const BEATS = [[-0.04, 0.15], [0.34, 0.52], [0.66, 0.84]], CUTS = [0.34, 0.66];
/**
 * In screen heights. As the stage arrives, the picture above it sinks (CLEAR)
 * and the camera leans in (COME). Once the stage scrolls away the camera levels
 * out (GO). A scene never plays backwards on its way out: it keeps its last
 * picture, leaves with the page, and sinks into the wall as one piece.
 */
const CLEAR = [-0.6, -0.08], COME = [-0.3, 0.28], GO = [0.06, 0.62];
/** 0 before the first number, 1 after the second */
const between = (v: number, [a, b]: number[]) => smooth(clamp((v - a) / (b - a)));

/**
 * One scene and its three steps. With a mouse it is pinned, and scrolling
 * through it is the timeline. Everywhere else it is one picture that plays once
 * when you reach it, with the words underneath.
 */
export class Act {
  /** where the picture goes: behind the words when pinned, a space of its own when not */
  readonly plot: HTMLElement;
  private readonly head: HTMLElement;
  private readonly steps: HTMLElement[];
  private readonly tags: HTMLElement[];
  /** page px where the picture starts, how long it stays pinned, its place on the wall, its height */
  top = 0; len = 0; place = 0; h = 1;
  /** the part of the picture each step's words leave free */
  private free: Box[] = [];
  private view = FLAT;
  /** how far this scene has taken over from the picture above it on the wall; it stays at 1 until the scene has gone */
  lead = 0;

  constructor(readonly el: HTMLElement, readonly scene: Scene, private readonly wall: Wall) {
    const add = (to: HTMLElement, className: string, at: 'after' | 'append') => { const d = Object.assign(document.createElement('div'), { className }); to[at](d); return d; };
    this.head = $('h2', el)!; this.steps = $$('.step', el);
    this.plot = add(this.head, 'plot', 'after'); this.plot.setAttribute('aria-hidden', 'true');
    // made now, because adding text in the middle of a scroll costs a layout
    const pins = scene.words && add(this.plot, 'pins', 'append');
    this.tags = (scene.words ?? []).map((html) => { const s = document.createElement('span'); s.innerHTML = html; pins!.append(s); return s; });
    wall.add(this.plot, scene);
  }

  /** `before` is how much pinned scrolling the acts above this one take up. */
  measure(simple: boolean, before: number) {
    const { W, V, T } = this.wall.size, r = (simple ? this.plot : this.el).getBoundingClientRect(), { scene } = this;
    this.h = this.plot.offsetHeight; this.top = r.top + scrollY; this.place = this.top - before;
    this.len = simple ? 0 : Math.max(0, r.height - this.h);
    const head = this.head.offsetTop + this.head.offsetHeight, edge = this.head.offsetLeft;
    this.free = this.steps.map((s) => simple ? { x0: 14, y0: 8, x1: W - 14, y1: this.h - 16 }
      : { x0: edge, y0: Math.max(head, s.offsetTop + s.offsetHeight) + 30, x1: W - edge, y1: this.h - 40 });
    const f = this.free[0];
    // a narrow space gets its own, squarer arrangement of the same scene
    scene.small = (f.x1 - f.x0) / T < 90;
    scene.down = Math.round(((f.y0 + f.y1) / 2 - this.h / 2) / T);
    scene.tiles = (W / T) * (V / T); scene.alone = simple;
    if (simple) this.view = this.shot(scene.stop - 1, scene.stop / this.steps.length, scene.stop);
  }

  private set(p: number) {
    if (Math.abs(p - this.scene.phase) > 1e-4) { this.scene.phase = p; this.wall.invalidate(); }
  }
  /** If this is inside a step that isn't showing yet, the place on the page where it is. */
  hidden(target: Node): number | null {
    const i = this.steps.findIndex((s) => s.contains(target));
    return i < 0 || !this.len || this.steps[i].classList.contains('on') ? null : this.top + this.len * (BEATS[i][1] + 0.01);
  }
  /** Back to a flat wall, for when it is off screen or the test scripts start over. */
  rest() { this.lead = 0; this.scene.fade = 1; this.set(0); }

  private shot(n: number, turn: number, phase: number) {
    const { pitch, yaw } = this.scene.lean(turn, phase), { down } = this.scene;
    return fit(this.scene.shots()[n].map(([u, v, z]) => [u, v + down, z]), pitch, yaw, this.wall.size, this.h, this.free[n]);
  }

  run(y: number, dt: number, V: number, simple: boolean): Pose | null {
    const n = this.steps.length;
    if (simple) {
      const seen = (Math.min(this.top + this.h, y + V) - Math.max(this.top, y)) / Math.min(this.h, V), { stop } = this.scene;
      if (seen <= 0) { if (this.scene.phase) this.rest(); return null; }
      const to = seen > 0.4 ? 1 : 0;
      this.lead = still || Math.abs(to - this.lead) < 0.002 ? to : this.lead + (to - this.lead) * (1 - Math.exp(-dt * 4));
      if (to) this.set(still ? stop : Math.min(stop, this.scene.phase + dt * 0.85));
      return this.lead ? blend(FLAT, this.view, smooth(this.lead)) : null;
    }
    const p = (y - this.top) / (this.len || 1), into = (y - this.top) / V, out = (y - this.top - this.len) / V;
    if (into < CLEAR[0] || out > 1.05) { if (this.lead) this.rest(); return null; }
    const lead = between(into, CLEAR), lean = between(into, COME), leave = between(out, GO), turn = clamp((p - 0.03) / 0.9);
    let phase = 0;
    BEATS.forEach(([a, b], i) => { if (p >= a) phase = i + clamp((p - a) / (b - a)); });
    const at = clamp(phase - 1, 0, n - 1), i = Math.floor(at), now = CUTS.filter((x) => p >= x).length;
    if (this.scene.fade !== 1 - leave || this.lead !== lead) { this.scene.fade = 1 - leave; this.lead = lead; this.wall.invalidate(); }
    this.set(phase);
    this.steps.forEach((s, j) => s.classList.toggle('on', j === now));
    const pose = at > i ? blend(this.shot(i, turn, phase), this.shot(i + 1, turn, phase), smooth(at - i)) : this.shot(i, turn, phase);
    return lean && leave < 1 ? blend(FLAT, pose, lean * (1 - leave)) : null;
  }

  /** After each drawn frame: keep the labels on their places in the scene. */
  pin() {
    const list = this.tags.length && this.scene.phase > 0 ? this.scene.labels!() : [];
    this.tags.forEach((el, i) => {
      const l = list[i];
      el.classList.toggle('on', !!l?.on);
      if (!l) return;
      const v = this.wall.screen(l.c, l.r, l.z, this.place);
      el.style.transform = `translate(calc(${v.x.toFixed(1)}px - 50%), ${v.y.toFixed(1)}px)`;
    });
  }
}

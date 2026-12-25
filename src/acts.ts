import { $, $$, FOV, clamp, smooth, stacked, still } from './util';
import type { Painter, Pose, Wall } from './wall/Wall';

export interface Size { W: number; V: number; T: number }
/** A place in a scene, in tiles: across from the middle, down from the middle, and up off the wall. */
export type Point = [number, number, number];
interface Box { x0: number; y0: number; x1: number; y1: number }
/** One moment of a film: something round, and how it sits in the part of the frame that the words leave free. */
export interface Shot {
  at: Point; r: number; yaw: number;
  /** how much of that space it fills, and how far down it the middle sits: halfway, unless it says so */
  fill: number; y?: number;
  /** how far the camera is from looking straight down, or else how high it stands above the wall, in tiles */
  pitch?: number; eye?: number;
}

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
  /** the size of the stage, in tiles */
  wide: number; high: number;
  /** For each step, the points that have to stay in view. The camera goes as close as they allow. */
  shots(): Point[][];
  /** Which way the camera leans. `turn` is how far through the scene we are, 0..1. */
  lean(turn: number, phase: number): { pitch: number; yaw: number };
  /** Instead of `shots` and `lean`: one unbroken camera move, with a shot for phase 0, phase 1 and so on. */
  readonly film?: Shot[];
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
    // Nearly the larger of the two. With a hard maximum the camera changes speed at once when the height takes over from the width.
    dist = clamp(dist * (((x1 - x0) / bw) ** 12 + ((y1 - y0) / bh) ** 12) ** (0.8 / 12), 0.1, 1.45);
  }
  return { pitch, yaw, dist, tx, ty, tz: 0 };
}
/**
 * The camera at one moment of a film. Between two shots it is the camera's
 * height that changes evenly, not its angle, so it can come down to the ground
 * and look up without ever dipping into it. The angle then follows exactly.
 */
export function filmed(film: Shot[], phase: number, turn: number, { W, V, T }: Size, h: number, box: Box): Pose {
  const far = V / 2 / Math.tan((FOV * Math.PI) / 360), bw = box.x1 - box.x0, bh = box.y1 - box.y0, i = Math.min(film.length - 2, Math.floor(phase)), k = smooth(phase - i);
  const key = ({ at, r, yaw, fill, y = 0.5, pitch = 0, eye }: Shot) => {
    const dist = Math.max((r * T * 2) / (fill * Math.min(bw, bh)), (r * T * 1.12) / far), down = box.y0 + y * bh - h / 2;
    return [...at, yaw, down, eye === undefined ? at[2] * T + (Math.sin(pitch) * down + Math.cos(pitch) * far) * dist : eye * T, Math.log(dist)];
  };
  const to = key(film[i + 1]), [u, v, z, lean, down, eye, size] = key(film[i]).map((n, j) => n + (to[j] - n) * k);
  const dist = Math.exp(size), D = far * dist, x = ((box.x0 + box.x1 - W) / 2) * dist, y = down * dist;
  const pitch = Math.atan2(y, D) + Math.acos(clamp((eye - z * T) / Math.hypot(D, y), -1, 1));
  // it never quite stops: it drifts round for as long as you scroll
  const yaw = lean + (0.5 - turn) * 0.22, S = Math.sin(pitch), C = Math.cos(pitch), a = Math.sin(yaw), b = Math.cos(yaw);
  return { pitch, yaw, dist, tx: u * T - b * x - a * C * y, ty: -v * T - a * x + b * C * y, tz: z * T + S * y };
}
const blend = (p: Pose, q: Pose, k: number): Pose => ({
  pitch: p.pitch + (q.pitch - p.pitch) * k, yaw: p.yaw + (q.yaw - p.yaw) * k, dist: p.dist * (q.dist / p.dist) ** k,
  tx: p.tx + (q.tx - p.tx) * k, ty: p.ty + (q.ty - p.ty) * k, tz: p.tz + (q.tz - p.tz) * k,
});
const FLAT: Pose = { pitch: 0, yaw: 0, dist: 1, tx: 0, ty: 0, tz: 0 };

/**
 * Scroll progress at which each of the pictures starts and finishes forming. The words change as the next one starts.
 * A film's camera travels much further, so it gets more of the scrolling to do it in.
 */
const beats = (n: number, film: boolean) => Array.from({ length: n }, (_, i) => { const a = i ? (i * 0.96) / n + 0.02 : -0.04; return [a, a + (film ? 0.84 : 0.54) / n + (i ? 0 : 0.01)]; });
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
 * A number that follows another the way something heavy would: it picks up speed
 * and slows down, and never jumps. Tied straight to the scroll, a camera lurches
 * with every notch of a wheel. This is a spring without a bounce, solved exactly,
 * so it does the same on a slow screen and a fast one.
 */
class Heavy {
  private at = 0; private speed = 0;
  /** `quick`: how soon it catches up. At 7 it is most of the way there after a quarter of a second. */
  constructor(private readonly quick: number) {}
  set(to: number) { this.at = to; this.speed = 0; }
  follow(to: number, dt: number) {
    const k = this.quick, gap = this.at - to, c = (this.speed + k * gap) * dt, e = Math.exp(-k * dt);
    this.at = to + (gap + c) * e; this.speed = (this.speed - k * c) * e;
    if (Math.abs(this.at - to) < 2e-5 && Math.abs(this.speed) < 2e-4) this.set(to);
    return this.at;
  }
}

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
  /** where the simple version ends */
  private stop = 1;
  private readonly beats: number[][];
  /** how far through the scene the picture is, and how far the camera leans in: both a moment behind the scroll */
  private readonly time: Heavy; private readonly tilt = new Heavy(9);
  /** how far this scene has taken over from the picture above it on the wall; it stays at 1 until the scene has gone */
  lead = 0;
  /** the same for the picture below it, which a film's camera can see; that one is back before you reach it */
  hush = 0;

  constructor(readonly el: HTMLElement, readonly scene: Scene, private readonly wall: Wall) {
    this.head = $('h2', el)!; this.steps = $$('.step', el); this.beats = beats(this.steps.length, !!scene.film); this.time = new Heavy(scene.film ? 7 : 11);
    // it's in the page from the start: if the page only grew now, a reload would lose the reader's place
    this.plot = $('.plot', el)!;
    // made now, because adding text in the middle of a scroll costs a layout
    const pins = scene.words && this.plot.appendChild(Object.assign(document.createElement('div'), { className: 'pins' }));
    this.tags = (scene.words ?? []).map((html) => { const s = document.createElement('span'); s.innerHTML = html; pins!.append(s); return s; });
    wall.add(this.plot, scene);
  }

  /** `before` is how much pinned scrolling the acts above this one take up. */
  measure(simple: boolean, before: number) {
    const { W, V, T } = this.wall.size, r = (simple ? this.plot : this.el).getBoundingClientRect(), { scene } = this;
    this.h = this.plot.offsetHeight; this.top = r.top + scrollY; this.place = this.top - before;
    this.len = simple ? 0 : Math.max(0, r.height - this.h);
    const head = this.head.offsetTop + this.head.offsetHeight, edge = this.head.offsetLeft;
    // in a film the words keep to one side and the picture has the other
    const side = scene.film && Math.max(...this.steps.map((s) => s.offsetLeft + s.offsetWidth));
    this.free = this.steps.map((s) => simple ? { x0: 14, y0: 8, x1: W - 14, y1: this.h - 16 }
      : side ? { x0: side, y0: 0, x1: W, y1: this.h }
      : { x0: edge, y0: Math.max(head, s.offsetTop + s.offsetHeight) + 30, x1: W - edge, y1: this.h - 40 });
    const f = this.free[0];
    // a narrow space gets its own, squarer arrangement of the same scene
    scene.small = (f.x1 - f.x0) / T < 90;
    scene.down = Math.round(((f.y0 + f.y1) / 2 - this.h / 2) / T);
    scene.tiles = (W / T) * (V / T); scene.wide = W / T; scene.high = this.h / T; scene.alone = simple;
    if (!simple) return;
    // On a phone the later parts have photos, so the live picture only shows what the first words are about.
    this.stop = stacked.matches && !scene.film ? 1 : scene.stop;
    this.view = this.shot(this.stop - 1, this.stop / this.steps.length, this.stop);
  }

  private set(p: number) {
    if (Math.abs(p - this.scene.phase) > 1e-4) { this.scene.phase = p; this.wall.invalidate(); }
  }
  /** If this is inside a step that isn't showing yet, the place on the page where it is. */
  hidden(target: Node): number | null {
    const i = this.steps.findIndex((s) => s.contains(target));
    return i < 0 || !this.len || this.steps[i].classList.contains('on') ? null : this.top + this.len * (this.beats[i][1] + 0.01);
  }
  /** Back to a flat wall, for when it is off screen or the test scripts start over. */
  rest() { this.lead = this.hush = 0; this.scene.fade = 1; this.set(0); }

  private shot(n: number, turn: number, phase: number) {
    if (this.scene.film) return filmed(this.scene.film, phase, turn, this.wall.size, this.h, this.free[n]);
    const { pitch, yaw } = this.scene.lean(turn, phase), { down } = this.scene;
    return fit(this.scene.shots()[n].map(([u, v, z]) => [u, v + down, z]), pitch, yaw, this.wall.size, this.h, this.free[n]);
  }

  run(y: number, dt: number, V: number, simple: boolean): Pose | null {
    const n = this.steps.length;
    if (simple) {
      const { stop } = this, end = this.top + this.h, seen = (Math.min(end, y + V) - Math.max(this.top, y)) / Math.min(this.h, V);
      // In one column the words under a picture fill the whole screen, so the camera can change places where nobody sees it.
      const alone = stacked.matches, below = this.top + this.h / 2 > y + V / 2;
      if (seen <= 0 && !(alone && !below && end + 160 > y)) {
        if (alone) this.lead = 0; else if (this.scene.phase) this.rest();
        return null;
      }
      // Nobody watches a picture that is on its way off the top of the screen: it stops where it is and leaves like a photo.
      // Coming back from there, it is simply there again. Somebody who jumps straight to it by a link still sees it play.
      if (alone && !below && !this.lead && (seen < 0.6 || this.scene.phase)) { this.lead = 1; this.set(stop); }
      else if (!alone || below || seen > 0.6) {
        const to = seen > 0.4 ? 1 : 0;
        this.lead = still || Math.abs(to - this.lead) < 0.002 ? to : this.lead + (to - this.lead) * (1 - Math.exp(-dt * 4));
        if (to) this.set(still ? stop : Math.min(stop, this.scene.phase + dt * (this.scene.film ? 1.15 : 0.85)));
      }
      return this.lead ? blend(FLAT, this.view, smooth(this.lead)) : null;
    }
    const to = (y - this.top) / (this.len || 1), into = (y - this.top) / V, out = (y - this.top - this.len) / V;
    if (into < CLEAR[0] || out > 1.05) { if (this.lead) this.rest(); return null; }
    const lead = between(into, CLEAR), leave = between(out, GO), near = between(into, COME) * (1 - leave);
    // it has only just come into view: start from here, not from wherever it was last time
    if (!this.lead) { this.time.set(to); this.tilt.set(near); }
    const p = this.time.follow(to, dt), lean = this.tilt.follow(near, dt), turn = clamp((p - 0.03) / 0.9);
    let phase = 0;
    this.beats.forEach(([a, b], i) => { if (p >= a) phase = i + clamp((p - a) / (b - a)); });
    const at = clamp(phase - 1, 0, n - 1), i = Math.floor(at), now = this.beats.filter(([a], j) => j && to >= a).length;
    if (this.scene.fade !== 1 - leave || this.lead !== lead) { this.scene.fade = 1 - leave; this.lead = lead; this.wall.invalidate(); }
    if (this.scene.film) this.hush = lead * (1 - leave);
    this.set(phase);
    this.steps.forEach((s, j) => s.classList.toggle('on', j === now));
    const pose = at > i && !this.scene.film ? blend(this.shot(i, turn, phase), this.shot(i + 1, turn, phase), smooth(at - i)) : this.shot(i, turn, phase);
    return lean > 1e-4 ? blend(FLAT, pose, lean) : null;
  }

  /** After each drawn frame: keep the labels on their places in the scene. A scene that is out of sight has none: its tiles are part of another picture by then. */
  pin() {
    const list = this.tags.length && this.scene.phase > 0 && this.lead > 0 ? this.scene.labels!() : [];
    this.tags.forEach((el, i) => {
      const l = list[i];
      el.classList.toggle('on', !!l?.on);
      if (!l) return;
      const v = this.wall.screen(l.c, l.r, l.z, this.place);
      el.style.transform = `translate(calc(${v.x.toFixed(1)}px - 50%), ${v.y.toFixed(1)}px)`;
    });
  }
}

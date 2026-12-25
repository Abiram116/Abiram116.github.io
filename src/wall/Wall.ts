import {
  BufferAttribute, BufferGeometry, Color, ColorManagement, DepthTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial,
  MeshBasicMaterial, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type IUniform,
} from 'three';
import { sunFrag, sunVert, tileFrag, tileVert } from './shaders';
import type { Light } from './light';
import { FOV } from '../util';

ColorManagement.enabled = false;

/*
 * How this stays smooth
 *
 * - The tiles belong to the page, not the screen. A picture on the wall never
 *   changes just because you scrolled, so scrolling costs almost nothing.
 * - Only the rows near the screen exist. As rows leave one edge they are reused
 *   at the other, already in position.
 * - A row whose tiles have all come to rest goes to sleep: no maths, no upload.
 * - If nothing moved, nothing is drawn.
 * - With native scrolling (phones) the canvas is part of the page and a little
 *   taller than the screen, so the browser itself keeps it glued to the text.
 */

/** What a painter gets: its slot in tile coordinates, plus the raw target arrays. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  x: number; y: number; w: number; h: number;
  /** seconds since the wall started */
  t: number;
  /** seconds since this slot first came into view */
  age: number;
  cols: number; rows: number; tile: number;
  /** targets, one per tile: brightness 0..1 (0.5 is flat), lift in px, tint 1 for warm and -1 for pale */
  lum: Float32Array; lift: Float32Array; tint: Float32Array;
  /** Stand a loose block anywhere on the wall. Its middle and its size are in tiles, `z` is the px its foot is above the wall. */
  put(x: number, y: number, z: number, size: number, tall: number, tint?: number, turn?: number, tumble?: number, dark?: number): void;
}
export interface Painter {
  /** draws brightness on a canvas with one pixel per tile */
  draw?(f: Frame): void;
  /** writes to the target arrays after the canvas has been read back */
  post?(f: Frame): void;
  /** true while it needs repainting every frame; a number means only for that many seconds after it appears */
  live?: boolean | number;
  /** tiles hold still until a wave crosses the slot the first time it is seen */
  reveal?: boolean;
  /** people play with this one, so it never waits for more of it to show */
  toy?: boolean;
  /** stands up from the wall while the camera leans; may use loose blocks */
  scene?: boolean;
  /** scenes only: 1 is all there, 0 is sunk into the wall */
  fade?: number;
  /** For a scene with objects of its own: called once, with the place to put them and the values the wall's shaders use. */
  build?(scene: Scene, uniforms: Record<string, IUniform>): void;
  /** It's off the screen now: put away anything it keeps outside its slot. */
  gone?(): void;
}
export interface Pose { pitch: number; yaw: number; dist: number; tx: number; ty: number; tz: number }
export const REST: Pose = { pitch: 0, yaw: 0, dist: 1, tx: 0, ty: 0, tz: 0 };

/** A painter and its place on the wall, in wall px (page px with any pinned stretch taken out). */
/** `lost`: seconds it spent waiting, too far off the screen to be worth moving */
interface Slot { el: Element; painter: Painter; x: number; y: number; w: number; h: number; born: number; seen: boolean; lost: number }

const DARK = 0.74;
const LIT = 0.84;
const HALF_FOV = Math.tan((FOV * Math.PI) / 360);
const INDICES = 30;
/** the most loose blocks there can be at once */
const SPARE = 160;
/** The most pixels the wall draws. A 5K screen has 15 million, which would take most of its time and look no better. */
const PIXELS = 6e6;

export class Wall {
  readonly still: boolean;
  /** extra canvas above and below the screen, px; 0 when the canvas is fixed to the screen */
  readonly over: number;
  /** a film's camera comes down close to the wall, which takes the same number of rows in front of it in a short window as in a tall one */
  private readonly film: boolean;
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly cam = new PerspectiveCamera(FOV, 1, 10, 20000);
  private readonly sunScene = new Scene();
  private readonly sunCam = new OrthographicCamera();
  private readonly shadow: WebGLRenderTarget;
  private readonly mat: ShaderMaterial;
  private readonly sunMat: ShaderMaterial;
  private readonly back: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private mesh?: Mesh<InstancedBufferGeometry>;
  private sunMesh?: Mesh<InstancedBufferGeometry>;

  /** canvas width and height, screen height, tile size */
  private W = 0; private H = 0; private V = 0; private T = 10;
  private cols = 0; private rows = 0; private ox = 0; private oy = 0; private x0 = 0;
  /** the usual number of spare rows above the screen, and how many a low camera leaves there: it needs them in front of it instead */
  private above = 0; private leave = 0;
  private n = 0;
  /** wall px at the canvas's top edge; the wall row there; how far that row is cut off */
  private off = 0; private base = 0; private sub = 0; private y = 0; private placed = false;
  private lum = new Float32Array(0); private liftT = new Float32Array(0); private tintT = new Float32Array(0);
  private lum2 = new Float32Array(0); private lift2 = new Float32Array(0); private tint2 = new Float32Array(0);
  private ang = new Float32Array(0); private angV = new Float32Array(0);
  private lft = new Float32Array(0); private lftV = new Float32Array(0);
  private tnt = new Float32Array(0); private stiff = new Float32Array(0); private hold = new Float32Array(0);
  /** per row: needs maths / has just been recycled */
  private awake = new Uint8Array(0); private fresh = new Uint8Array(0);
  private state!: InstancedBufferAttribute;
  private readonly board = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;

  /** blocks that have left the grid: only pages with a 3D scene have any */
  private readonly loose = { n: 0, id: new Float32Array(SPARE * 2), state: new Float32Array(SPARE * 3), form: new Float32Array(SPARE * 4) };
  private looseGeo?: InstancedBufferGeometry;

  private readonly slots: Slot[] = [];
  private pose: Pose = { ...REST }; private anchor: number | null = null;
  private par = new Vector2(); private parT = new Vector2();
  private pool = new Vector3(); private poolT = new Vector3();
  private rings: { x: number; y: number; r: number; power: number }[] = [];
  private light?: Light;
  private t = 0; private last = 0; private holdUntil = 0;
  private breeze = 0; breezeT = 0;
  /** How much of the picture at this wall px may show. A leaning camera would otherwise find the one above a scene behind its words. */
  cover?: (y: number) => number;
  /** On a phone: the stretches of the page that paper covers from edge to edge, in wall px, top to bottom. */
  paper: [number, number][] = [];
  /** where on the screen the wall shows, in wall px, with a little to spare at both ends; nothing does when `from` isn't above `to` */
  private open = { from: -1e9, to: 1e9 };
  /** how fast the page went a moment ago, in wall px a frame */
  private rush = 0;
  private dirty = true; private wake = 2; private sunDirty = true; private uploadAll = true;
  private lo = 1e9; private hi = -1;
  /** a scene on the screen moves objects of its own; ms since the last drawn frame */
  private alive = false; private since = 0;
  private quality = 1; private density = 0; private slow = 0; private late = 0; private counted = 0;
  /** the screen's own time between frames, ms: 17 on most, 8 on a fast one */
  private pace = 1000 / 60;

  /** time between frames, and time spent working inside each one, in ms; newest last */
  readonly frames: number[] = [];
  readonly work: number[] = [];
  readonly stat = { calls: 0, moving: 0, drawn: 0, page: 0 };
  /** the optimisations a visitor can switch off */
  readonly opt = { batch: true, sleep: true, window: true };
  private solo = 400; private soloMat?: ShaderMaterial; private soloSun?: ShaderMaterial; private soloMesh?: Mesh; private soloSunMesh?: Mesh;
  private ghost?: { a: Float32Array; v: Float32Array };
  /** called after every rendered frame, for labels pinned to 3D positions */
  onRender?: () => void;

  constructor(readonly canvas: HTMLCanvasElement, opts: { still: boolean; over: number; film: boolean }) {
    this.still = opts.still; this.over = opts.over; this.film = opts.film;
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = LinearSRGBColorSpace;
    this.gl.info.autoReset = false;
    this.ctx = this.board.getContext('2d', { willReadFrequently: true })!;

    const small = canvas.clientWidth < 700;
    const res = small ? 1024 : 2048;
    const depth = new DepthTexture(res, res, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.shadow = new WebGLRenderTarget(res, res, { depthTexture: depth, minFilter: NearestFilter, magFilter: NearestFilter });

    const shared = {
      uT: { value: 10 }, uDepth: { value: 3 }, uSunVP: { value: new Matrix4() },
      uGrid: { value: new Vector4() }, uSub: { value: 0 }, uBase: { value: 0 }, uTime: { value: 0 }, uBreeze: { value: 0 },
    };
    this.mat = new ShaderMaterial({
      vertexShader: tileVert, fragmentShader: tileFrag, defines: { TAPS: small ? 2 : 3 },
      uniforms: {
        ...shared,
        uSun: { value: new Vector3(0, 0.7, 0.7) }, uEye: { value: new Vector3() }, uFade: { value: new Vector3(1, 1, 0) },
        uLit: { value: new Color() }, uMid: { value: new Color() }, uCalm: { value: new Color() }, uDeep: { value: new Color() },
        uHaze: { value: new Color() }, uWarm: { value: new Color('#ff9a55') }, uPool: { value: new Vector3() },
        uShadow: { value: depth }, uShadowOn: { value: 1 }, uTexel: { value: 1 / res },
      },
    });
    this.sunMat = new ShaderMaterial({ vertexShader: sunVert, fragmentShader: sunFrag, uniforms: shared, colorWrite: false });
    this.back = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
    this.scene.add(this.back);
    this.resize();
  }

  add(el: Element | null, painter: Painter) {
    if (el) this.slots.push({ el, painter, x: 0, y: 0, w: 0, h: 0, born: -1, seen: false, lost: 0 });
    if (painter.scene && !this.looseGeo) this.makeLoose();
    if (!painter.build) return;
    // only a page that needs it pays for a wall that can sag
    this.mat.defines = { ...this.mat.defines, WELL: 1 }; this.mat.needsUpdate = true;
    Object.assign(this.mat.uniforms, { uWell: { value: new Vector4(0, 0, 1, 0) }, uRing: { value: new Vector4(1, 1, 0, 0) }, uDim: { value: new Vector4(0, 0, 1, 0) }, uNear: { value: new Vector2() }, uDots: { value: this.ratio } });
    this.ends();
    painter.build(this.scene, this.mat.uniforms);
  }

  private makeLoose() {
    const g = (this.looseGeo = new InstancedBufferGeometry()), { position, normal, index } = pebble(), l = this.loose;
    g.setAttribute('position', position); g.setAttribute('normal', normal); g.setIndex(index);
    for (const [name, data, size] of [['aId', l.id, 2], ['aState', l.state, 3], ['aForm', l.form, 4]] as const) {
      const a = new InstancedBufferAttribute(data, size); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a);
    }
    g.instanceCount = 0;
    for (const [m, scene] of [[this.mat, this.scene], [this.sunMat, this.sunScene]] as const) {
      const mesh = new Mesh(g, new ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: { ...m.defines, LOOSE: 1 }, uniforms: m.uniforms, colorWrite: m.colorWrite }));
      mesh.frustumCulled = false; scene.add(mesh);
    }
  }
  private readonly put: Frame['put'] = (x, y, z, size, tall, tint = 0, turn = 0, tumble = 0, dark = 0) => {
    const l = this.loose, i = l.n;
    if (i >= SPARE || size < 0.05) return;
    l.n++;
    l.id[i * 2] = x; l.id[i * 2 + 1] = y;
    l.state[i * 3] = dark; l.state[i * 3 + 1] = z; l.state[i * 3 + 2] = tint;
    l.form[i * 4] = size; l.form[i * 4 + 1] = tall; l.form[i * 4 + 2] = turn; l.form[i * 4 + 3] = tumble;
  };

  /** Read where every slot sits. Called when the layout changes, never while scrolling. */
  measure(toWall: (pageY: number, el: Element) => number) {
    for (const s of this.slots) {
      const r = s.el.getBoundingClientRect();
      s.x = r.left; s.w = r.width; s.h = r.height; s.y = toWall(r.top + scrollY, s.el);
    }
    this.stat.page = Math.ceil(document.documentElement.scrollHeight / this.T) * this.cols;
    this.ghost = undefined;
    this.wake = 2;
  }

  setLight(l: Light) {
    this.light = l;
    const u = this.mat.uniforms;
    u.uSun.value.copy(l.sun);
    u.uLit.value.copy(l.lit); u.uMid.value.copy(l.mid); u.uCalm.value.copy(l.calm); u.uDeep.value.copy(l.deep); u.uHaze.value.copy(l.haze);
    this.back.material.color.copy(l.deep).multiplyScalar(0.8);
    this.gl.setClearColor(l.haze, 1);
    this.aimSun();
    this.dirty = true;
  }

  /** `anchor` is the wall px the camera looks at; the view stays glued to it as the page moves. */
  setPose(p: Pose, anchor: number | null = null) {
    const q = this.pose;
    this.anchor = anchor;
    if (p.pitch === q.pitch && p.yaw === q.yaw && p.dist === q.dist && p.tx === q.tx && p.ty === q.ty && p.tz === q.tz) return;
    this.pose = { ...p };
    this.leave = this.above - this.nearer(p);
    if (p.pitch > 0.02 !== q.pitch > 0.02) { this.aimSun(); this.wake = 2; this.uploadAll = true; }
    this.dirty = true;
  }
  /** How many more rows than usual the bottom corners of this view need, before they meet the wall. */
  private nearer({ pitch, yaw, dist, ty, tz }: Pose) {
    const s = Math.sin(pitch), c = Math.cos(pitch), a = Math.sin(yaw), b = Math.cos(yaw), D = (this.V / 2 / HALF_FOV) * dist, down = c + s * HALF_FOV;
    if (down < 0.01) return 0;
    const at = ty - D * s * b + ((s - c * HALF_FOV) * b - Math.abs(a) * HALF_FOV * (this.W / this.V)) * ((tz + D * c) / down);
    const spare = this.rows - this.above - (this.over + this.V / 2) / this.T;
    return Math.max(0, Math.min(this.above - 12, Math.ceil((-at / this.T - spare + 3) / 6) * 6));
  }

  /** Compile the shaders off the main thread, so the page stays responsive while the wall gets ready. */
  async warm() {
    if (this.gl.extensions.has('KHR_parallel_shader_compile')) await Promise.all([this.gl.compileAsync(this.scene, this.cam), this.gl.compileAsync(this.sunScene, this.sunCam)]);
    // the first use of a font or a picture's code is slow, so each picture is drawn once before anyone scrolls to it
    for (const s of this.slots) if (s.painter.draw && s.w > 0) { this.ctx.save(); s.painter.draw(this.frame(s)); this.ctx.restore(); await new Promise((r) => setTimeout(r)); }
    // compiling isn't enough: the browser finishes the job on the first real draw, so one block with no size is drawn now
    if (!this.looseGeo) return;
    this.looseGeo.instanceCount = 1;
    this.sunDirty = true;
    this.render();
    this.looseGeo.instanceCount = 0;
    for (const s of this.slots) s.painter.gone?.();
    this.dirty = true;
  }

  invalidate() { this.wake = 2; }

  private depth(s: Slot) { return (s.painter.scene ? s.painter.fade : this.cover?.(s.y + s.h / 2)) ?? 1; }

  /** Keep every tile flat until a wave from (x, y) reaches it. Screen px, seconds. */
  waveFrom(x: number, y: number, delay = 0, speed = 1500) {
    if (this.still) return;
    y = this.local(y);
    let max = 0;
    for (let i = 0; i < this.n; i++) {
      const dx = this.px(i % this.cols) - x, dy = this.py((i / this.cols) | 0) - y;
      this.hold[i] = this.t + delay + Math.sqrt(dx * dx + dy * dy) / speed + this.stiff[i] * 0.12;
      if (this.hold[i] > max) max = this.hold[i];
    }
    this.holdUntil = max;
  }

  /** A hand brushing across the tiles. */
  brush(x: number, y: number, dx: number, dy: number, R = 7) {
    if (this.still || this.asleep) return;
    const c0 = this.col(x), r0 = this.row(this.local(y));
    const speed = Math.min(Math.sqrt(dx * dx + dy * dy), 60);
    if (speed < 0.5) return;
    const dir = Math.abs(dy) > Math.abs(dx) * 0.4 ? -Math.sign(dy) : 1;
    for (let r = Math.max(0, (r0 - R) | 0); r <= Math.min(this.rows - 1, r0 + R); r++) {
      this.awake[r] = 1;
      for (let c = Math.max(0, (c0 - R) | 0); c <= Math.min(this.cols - 1, c0 + R); c++) {
        const a = c + 0.5 - c0, b = r + 0.5 - r0, d = Math.sqrt(a * a + b * b);
        if (d < R) this.angV[r * this.cols + c] += dir * speed * 0.16 * (1 - d / R) ** 2;
      }
    }
  }

  ring(x: number, y: number, power = 1) {
    if (this.still || this.asleep) return;
    this.rings.push({ x: this.col(x), y: this.row(this.local(y)), r: 0, power });
    if (this.rings.length > 4) this.rings.shift();
  }

  /** Move the viewpoint a little: the pointer on a desktop, the tilt of the phone in a hand. */
  lean(x: number, y: number) { if (!this.still) this.parT.set(x, y); }
  /** A patch of stronger sun, -1..1 across the screen. */
  shine(x: number, y: number, power: number) { if (!this.still) this.poolT.set(x, y, power); }

  // --- geometry -----------------------------------------------------------

  private px(c: number) { return (c - this.ox + 0.5) * this.T + this.x0; }
  private py(r: number) { return (r - this.oy + 0.5) * this.T - this.sub; }
  private col(x: number) { return (x - this.x0) / this.T + this.ox; }
  private row(y: number) { return (y + this.sub) / this.T + this.oy; }
  /** Screen y to canvas y. */
  private local(y: number) { return y + this.y - this.off; }

  get size() { return { W: this.W, V: this.V, T: this.T }; }

  /** Tile coordinate to canvas px relative to a wall position, under the current camera. */
  screen(c: number, r: number, z: number, from: number, out = new Vector3()) {
    out.set((c - this.ox) * this.T + this.x0 - this.W / 2, this.H / 2 - ((r - this.oy) * this.T - this.sub), z).project(this.cam);
    return out.set((out.x * 0.5 + 0.5) * this.W, (0.5 - out.y * 0.5) * this.H + this.off - from, out.z);
  }
  /** Tile under a screen point, on the plane z px in front of the wall. */
  pick(x: number, y: number, z = 0): { c: number; r: number } | null {
    y = this.local(y);
    const a = new Vector3((x / this.W) * 2 - 1, 1 - (y / this.H) * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    if (a.z >= 0) return null;
    const p = this.cam.position.clone().addScaledVector(a, (z - this.cam.position.z) / a.z);
    return { c: (p.x + this.W / 2 - this.x0) / this.T + this.ox, r: this.row(this.H / 2 - p.y) };
  }

  resize() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, density = Math.min(devicePixelRatio || 1, 2), sharper = density !== this.density;
    if (!W || !H) return false;
    // also when the window moves to another screen, or someone zooms
    if (sharper) this.density = this.quality = density;
    if (W === this.W && H === this.H) { if (sharper) { this.sharpen(); this.render(); } return false; }
    this.W = W; this.H = H; this.V = H - this.over * 2;
    // small enough to draw a face, large enough to see each tile turn
    this.T = W < 700 ? W / 72 : Math.max(7.5, Math.min(W / 180, H / 106));
    const vc = Math.ceil(W / this.T), vr = Math.ceil(H / this.T) + 1;
    this.x0 = (W - vc * this.T) / 2;
    // spare tiles past the edges, so the wall still fills the frame when the camera drops low
    this.ox = Math.round(vc * 0.12); this.oy = this.above = this.leave = Math.round(Math.max((this.V / this.T) * 0.72, this.film ? 92 : 0));
    this.cols = vc + this.ox * 2; this.rows = vr + this.oy + Math.round((this.V / this.T) * 0.14);
    const n = (this.n = this.cols * this.rows);

    this.lum = new Float32Array(n).fill(0.5); this.liftT = new Float32Array(n); this.tintT = new Float32Array(n);
    this.lum2 = new Float32Array(n); this.lift2 = new Float32Array(n); this.tint2 = new Float32Array(n);
    this.ang = new Float32Array(n); this.angV = new Float32Array(n);
    this.lft = new Float32Array(n); this.lftV = new Float32Array(n); this.tnt = new Float32Array(n);
    this.hold = new Float32Array(n); this.stiff = new Float32Array(n);
    this.awake = new Uint8Array(this.rows).fill(1); this.fresh = new Uint8Array(this.rows);
    for (let i = 0; i < n; i++) { const s = Math.sin(i * 12.9898) * 43758.5453; this.stiff[i] = s - Math.floor(s); }
    this.board.width = this.cols; this.board.height = this.rows;
    this.placed = false;

    const g = new InstancedBufferGeometry();
    const { position, normal, index } = box();
    g.setAttribute('position', position); g.setAttribute('normal', normal); g.setIndex(index);
    // Rows are stored bottom to top. The spare rows above the screen come last,
    // so a flat wall simply stops drawing before it reaches them.
    const id = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { id[i * 2] = i % this.cols; id[i * 2 + 1] = this.rows - 1 - ((i / this.cols) | 0); }
    g.setAttribute('aId', new InstancedBufferAttribute(id, 2));
    this.state = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.state.setUsage(DynamicDrawUsage);
    g.setAttribute('aState', this.state);
    g.instanceCount = n;

    if (this.mesh) { this.scene.remove(this.mesh); this.sunScene.remove(this.sunMesh!); this.mesh.geometry.dispose(); }
    this.mesh = new Mesh(g, this.mat); this.sunMesh = new Mesh(g, this.sunMat);
    this.mesh.frustumCulled = this.sunMesh.frustumCulled = false;
    this.scene.add(this.mesh); this.sunScene.add(this.sunMesh);

    const u = this.mat.uniforms;
    u.uT.value = this.T;
    u.uDepth.value = this.T * 0.34;
    (u.uGrid.value as Vector4).set(this.ox, this.oy, this.x0 - W / 2, H / 2);
    const top = H / 2 + this.oy * this.T, low = H / 2 - (this.rows - this.oy) * this.T;
    this.back.scale.set(this.cols * this.T, top - low, 1);
    this.back.position.set(0, (top + low) / 2, -this.T * 2.2);
    u.uFade.value.x = (this.cols * this.T) / 2;
    this.ends();
    this.sharpen();
    if (this.light) this.aimSun();
    this.dirty = this.uploadAll = true; this.wake = 2;
    return true;
  }

  /** where the wall's last rows are now, at the far end and at the near one */
  private ends() {
    const { uFade, uNear } = this.mat.uniforms;
    uFade.value.y = this.H / 2 + this.oy * this.T;
    if (uNear) uNear.value.x = uFade.value.y - this.rows * this.T;
  }

  /** Put the canvas's top edge at a wall position, recycling the rows that fell off the far side. */
  private place(top: number) {
    if (this.over) top = Math.round(top);
    const base = Math.floor(top / this.T), k = base - this.base + this.oy - this.leave;
    if (this.oy !== this.leave) {
      this.oy = this.leave;
      this.mat.uniforms.uGrid.value.y = this.oy;
      this.ends(); this.aimSun();
    }
    if (!this.placed || Math.abs(k) >= this.rows) this.fresh.fill(1);
    else if (k) this.shift(k);
    this.placed = true;
    this.base = base; this.off = top; this.sub = top - base * this.T;
    this.mat.uniforms.uSub.value = this.sub; this.mat.uniforms.uBase.value = base - this.oy;
    if (this.over) this.canvas.style.transform = `translate3d(0,${top}px,0)`;
    this.dirty = true;
    return k !== 0 || this.fresh[0] === 1;
  }

  private shift(k: number) {
    const m = Math.abs(k), by = m * this.cols, up = k > 0;
    for (const a of [this.lum, this.liftT, this.tintT, this.ang, this.angV, this.lft, this.lftV, this.tnt, this.stiff, this.hold])
      if (up) a.copyWithin(0, by); else a.copyWithin(by, 0);
    const s = this.state.array as Float32Array;
    if (up) s.copyWithin(by * 3, 0); else s.copyWithin(0, by * 3);
    if (up) { this.awake.copyWithin(0, m); this.fresh.copyWithin(0, m); this.fresh.fill(1, this.rows - m); }
    else { this.awake.copyWithin(m, 0); this.fresh.copyWithin(m, 0); this.fresh.fill(1, 0, m); }
    for (const g of this.rings) g.y -= k;
    this.uploadAll = true;
  }

  /** Fit the sun's view tightly around the wall so every shadow texel is used. */
  private aimSun() {
    const sun = this.mat.uniforms.uSun.value as Vector3;
    const c = this.sunCam, tilted = this.pose.pitch > 0.02;
    c.position.copy(sun).multiplyScalar(4000);
    c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const inv = c.matrixWorld.clone().invert(), p = new Vector3();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    const top = this.H / 2 + (tilted ? this.oy * this.T : this.T * 6), low = -this.H / 2 - (5 + this.above - this.oy) * this.T;
    const side = this.W / 2 + this.ox * this.T * (tilted ? 1 : 0.2);
    for (const X of [-side, side]) for (const Y of [low, top]) for (const Z of [-this.T * 8, this.T * 18]) {
      p.set(X, Y, Z).applyMatrix4(inv);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
    }
    c.left = x0; c.right = x1; c.bottom = y0; c.top = y1; c.near = -z1 - 5; c.far = -z0 + 5;
    c.updateProjectionMatrix();
    (this.mat.uniforms.uSunVP.value as Matrix4).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse.copy(inv));
    this.sunDirty = true;
  }

  private aim() {
    const p = this.pose, reach = this.V / 2 / HALF_FOV, D = reach * p.dist;
    const s = Math.sin(p.pitch), c = Math.cos(p.pitch);
    const flat = 1 - Math.min(p.pitch / 0.5, 1);
    // the view is a window on a larger picture centred on the anchor, so the
    // perspective doesn't slide when the canvas is re-placed
    const at = (this.anchor ?? this.y + this.V / 2) - this.off, dy = this.H / 2 - at;
    this.cam.fov = (Math.atan(this.H / 2 / reach) * 360) / Math.PI;
    this.cam.aspect = this.W / this.H;
    this.cam.setViewOffset(this.W, this.H, 0, dy, this.W, this.H);
    // worked out rather than guessed, so a camera low enough to look up at something stays the right way up
    this.cam.up.set(-Math.sin(p.yaw) * c, Math.cos(p.yaw) * c, s);
    this.cam.position.set(
      p.tx + D * s * Math.sin(p.yaw) + this.par.x * D * 0.028 * flat,
      p.ty + dy - D * s * Math.cos(p.yaw) - this.par.y * D * 0.028 * flat,
      p.tz + D * c,
    );
    this.cam.lookAt(p.tx, p.ty + dy, p.tz);
    this.cam.updateMatrixWorld();
    const u = this.mat.uniforms;
    (u.uEye.value as Vector3).copy(this.cam.position);
    (u.uFade.value as Vector3).z = Math.min(p.pitch / 0.35, 1);
    (u.uPool.value as Vector3).set((this.pool.x * this.W) / 2, dy - (this.pool.y * this.V) / 2, this.pool.z);
    this.back.visible = p.pitch < 0.35 && !(u.uWell?.value.w > 1);
  }

  // --- per frame ----------------------------------------------------------

  /** Advance and, if anything changed, draw. `y` is the wall px at the top of the screen. */
  tick(now: number, y: number) {
    const start = performance.now();
    const raw = this.last ? now - this.last : 16.7;
    this.last = now;
    if (raw < 400) push(this.frames, raw);
    const v = y - this.y;
    this.y = y;
    // Nobody sees the wall under the paper. There it waits, and its clock with it. It wakes up a little before some of it shows.
    this.rush = Math.max(this.rush * 0.92, Math.min(Math.abs(v), 120));
    this.peek();
    if (this.asleep) return;
    const dt = Math.min(raw, 40) / 1000;
    this.t += dt;

    // re-place the canvas: every scrolled px when it is fixed to the screen, only
    // when the spare edge is running out when it travels with the page
    let paint = false;
    const ahead = this.over ? Math.max(-this.over / 2, Math.min(this.over / 2, v * 2)) : 0;
    const drift = Math.abs(y - this.over - this.off);
    if (!this.placed || this.leave !== this.oy || (this.over ? drift > this.over * 0.4 : drift > 0.01)) paint = this.place(y - this.over + ahead);

    if (this.look(dt)) paint = true;
    // The graphics card moves a scene's own objects, so there is something new to draw although no tile has changed.
    // While the page rests, 60 to 90 times a second is plenty for that, also on a faster screen.
    if (this.alive && (this.since += raw) > 9.2) this.dirty = true;
    if (paint || this.wake > 0 || this.t < this.holdUntil + 0.1) { this.paint(); if (this.wake > 0) this.wake--; }

    const moving = this.step(dt);
    if (!this.still) this.drift(dt);
    if (!this.opt.window) this.simulatePage(dt);
    if (moving || this.dirty || !this.opt.batch || !this.opt.sleep) { this.render(); if (this.opt.batch && this.opt.sleep && this.opt.window) this.tune(raw); this.stat.drawn++; }
    push(this.work, performance.now() - start);
  }

  /** Paper covers the whole screen and some more. */
  private get asleep() { return this.placed && this.open.from >= this.open.to; }

  /** What the paper on a phone leaves uncovered. The browser scrolls ahead of us, the further the faster, so it looks past the edges of the screen. */
  private peek() {
    if (!this.over) return;
    const ahead = 120 + this.rush * 8;
    let from = this.y - ahead, to = this.y + this.V + ahead;
    for (const [a, b] of this.paper) if (a <= from && b > from) from = b;
    for (let i = this.paper.length - 1; i >= 0; i--) { const [a, b] = this.paper[i]; if (b >= to && a < to) to = a; }
    this.open = { from, to };
  }

  /** Which slots are showing, and whether any of them is still animating. */
  private look(dt = 0) {
    let live = false;
    this.alive = false;
    const from = this.off - this.oy * this.T, to = this.off + (this.rows - this.oy) * this.T;
    for (const s of this.slots) {
      const was = s.seen;
      s.seen = s.w > 0 && s.y + s.h > from && s.y < to && this.depth(s) > 0;
      if (s.seen !== was) { this.wake = 2; if (was) s.painter.gone?.(); }
      const p = s.painter, shown = (Math.min(s.y + s.h, this.y + this.V) - Math.max(s.y, this.y)) / Math.min(s.h, this.V);
      // On a phone a picture waits while most of it is off the screen, and later goes on from the same moment.
      const waits = this.over > 0 && shown < 0.5 && !p.toy;
      if (waits && s.born >= 0) s.lost += dt;
      if (!s.seen) continue;
      if (s.born < 0 && shown > 0.24) { s.born = this.t; live = true; }
      // an animation nobody can see doesn't run
      if (this.still || waits || s.born < 0 || shown < -20 / this.V) continue;
      const age = this.t - s.lost - s.born;
      if (p.live === true || (typeof p.live === 'number' && age < p.live) || (p.reveal && age < 1.6)) {
        live = true;
        if (p.build) this.alive = true;
      }
    }
    return live;
  }

  /** Slow, everywhere movement: viewpoint, the patch of sun, the breeze. */
  private drift(dt: number) {
    const k = 1 - Math.exp(-dt * 4.5), p = this.par, q = this.pool;
    const dx = (this.parT.x - p.x) * k, dy = (this.parT.y - p.y) * k;
    if (Math.abs(dx) + Math.abs(dy) > 1e-4) { p.x += dx; p.y += dy; this.dirty = true; }
    const ex = (this.poolT.x - q.x) * k, ey = (this.poolT.y - q.y) * k, ez = (this.poolT.z - q.z) * k;
    if (Math.abs(ex) + Math.abs(ey) + Math.abs(ez) > 2e-4) { q.x += ex; q.y += ey; q.z += ez; this.dirty = true; }
    this.breeze += (this.breezeT - this.breeze) * (1 - Math.exp(-dt * 2.5));
    if (Math.abs(this.breeze) < 3e-4 && !this.breezeT) this.breeze = 0;
    const u = this.mat.uniforms;
    if (this.breeze || u.uBreeze.value) { u.uBreeze.value = this.breeze; u.uTime.value = this.t; this.dirty = true; }
  }

  private frame(s: Slot): Frame {
    return {
      ctx: this.ctx, x: this.col(s.x), y: (s.y - this.base * this.T) / this.T + this.oy, w: s.w / this.T, h: s.h / this.T,
      t: this.still ? 9 : this.t - s.lost, age: this.still ? 9 : s.born < 0 ? 0 : this.t - s.lost - s.born,
      cols: this.cols, rows: this.rows, tile: this.T, lum: this.lum2, lift: this.lift2, tint: this.tint2, put: this.put,
    };
  }

  private paint() {
    const { ctx, cols, rows, lum2, lift2, tint2, lum, liftT, tintT, ang, angV, lft, lftV, tnt, hold, stiff, fresh } = this, out = this.state.array as Float32Array;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, cols, rows);
    const run: { s: Slot; f: Frame }[] = [], had = this.loose.n;
    this.loose.n = 0;
    let top = rows, end = 0;
    for (const s of this.slots) {
      if (!s.seen) continue;
      const f = this.frame(s);
      run.push({ s, f });
      if (s.painter.draw && !(s.painter.reveal && f.age <= 0)) {
        top = Math.min(top, Math.max(0, Math.floor(f.y) - 1)); end = Math.max(end, Math.min(rows, Math.ceil(f.y + f.h) + 1));
        ctx.save(); ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip();
        s.painter.draw(f);
        ctx.restore();
      }
    }
    lum2.fill(0.5); lift2.fill(0); tint2.fill(0);
    for (const { s, f } of run) if (s.painter.scene) { s.painter.post?.(f); this.sink(this.depth(s)); }
    if (end > top) {
      const px = ctx.getImageData(0, top, cols, end - top).data, o = top * cols;
      for (let i = 0, n = px.length; i < n; i += 4) if (px[i] !== 128) lum2[o + (i >> 2)] = px[i] / 255;
    }
    for (const { s, f } of run) if (!s.painter.scene) {
      s.painter.post?.(f);
      if (s.painter.reveal && f.age < 1.6) this.veil(f);
      this.sink(this.depth(s), f);
    }
    if (this.looseGeo && (had || this.loose.n)) {
      this.looseGeo.instanceCount = this.loose.n;
      for (const name of ['aId', 'aState', 'aForm']) this.looseGeo.attributes[name].needsUpdate = true;
      this.dirty = this.sunDirty = true;
    }
    // wake only the rows whose picture really changed; recycled rows start in place
    for (let r = 0; r < rows; r++) {
      const a = r * cols, b = a + cols;
      let changed = fresh[r];
      if (!changed) for (let i = a; i < b; i++) {
        if (Math.abs(lum2[i] - lum[i]) > 0.002 || lift2[i] !== liftT[i] || tint2[i] !== tintT[i]) { changed = 1; break; }
      }
      // a row that has barely moved keeps its old target, so a slow fade adds up instead of getting lost
      if (!changed) continue;
      for (let i = a; i < b; i++) { lum[i] = lum2[i]; liftT[i] = lift2[i]; tintT[i] = tint2[i]; }
      this.awake[r] = 1;
      if (fresh[r]) {
        const held = this.t < this.holdUntil, from = (this.base - this.oy + r) * 1013;
        for (let i = a, o = (rows - 1 - r) * cols * 3; i < b; i++, o += 3) {
          out[o] = ang[i] = held ? 0 : angle(lum[i]); out[o + 1] = lft[i] = held ? 0 : liftT[i]; out[o + 2] = tnt[i] = tintT[i]; angV[i] = lftV[i] = 0;
          if (!held) hold[i] = 0;
          stiff[i] = DICE[(from + i - a) & 4095];
        }
        // it's where it should be already, so there is nothing to work out
        if (!held) this.awake[r] = 0;
        fresh[r] = 0; this.uploadAll = this.dirty = true;
      }
    }
  }

  /** Lower everything drawn so far, or one picture, evenly into the wall. Loose blocks go under first and come up last, after the ground they stand on. */
  private sink(k: number, f?: Frame) {
    if (k >= 1) return;
    const { cols, rows, lum2, lift2, tint2, loose: l } = this;
    const r0 = f ? Math.max(0, Math.floor(f.y) - 1) : 0, r1 = f ? Math.min(rows, Math.ceil(f.y + f.h) + 1) : rows;
    for (let i = r0 * cols, e = r1 * cols; i < e; i++) { lum2[i] = 0.5 + (lum2[i] - 0.5) * k; lift2[i] *= k; tint2[i] *= k; }
    if (f) return;
    const up = Math.max(0, (k - 0.35) / 0.65);
    for (let i = 0; i < l.n; i++) { const o = i * 3 + 1; l.state[o] = l.state[o] * k - (1 - up) * l.form[i * 4 + 1] * this.T * 1.3; }
  }

  /** A slot's first appearance: tiles stay flat until a wave from its lower left reaches them. */
  private veil(f: Frame) {
    const { cols, rows, lum2, lift2, tint2 } = this;
    const c0 = Math.max(0, Math.floor(f.x)), c1 = Math.min(cols, Math.ceil(f.x + f.w));
    const r0 = Math.max(0, Math.floor(f.y)), r1 = Math.min(rows, Math.ceil(f.y + f.h));
    const far = Math.sqrt(f.w * f.w + f.h * f.h), front = (f.age / 1.25) * far;
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
      const a = c - f.x, b = f.y + f.h - r, i = r * cols + c;
      if (Math.sqrt(a * a + b * b) > front) { lum2[i] = 0.5; lift2[i] = 0; tint2[i] = 0; }
    }
  }

  private step(dt: number): boolean {
    const { rows, cols, lum, liftT, tintT, ang, angV, lft, lftV, tnt, stiff, hold, awake, still } = this;
    const out = this.state.array as Float32Array;
    for (const g of this.rings) {
      g.r += dt * 75;
      const lo = g.r - 1.6, hi = g.r + 0.6, amp = (g.power * 7) / (1 + g.r * 0.05);
      const r0 = Math.max(0, Math.floor(g.y - hi)), r1 = Math.min(rows - 1, Math.ceil(g.y + hi));
      for (let r = r0; r <= r1; r++) {
        const b = r + 0.5 - g.y;
        awake[r] = 1;
        for (let c = Math.max(0, Math.floor(g.x - hi)), e = Math.min(cols - 1, Math.ceil(g.x + hi)); c <= e; c++) {
          const a = c + 0.5 - g.x, d = Math.sqrt(a * a + b * b);
          if (d > lo && d < hi) angV[r * cols + c] += amp * (d > g.r - 0.5 ? 1 : -0.6);
        }
      }
    }
    if (this.rings.length) this.rings = this.rings.filter((g) => g.r < cols * 0.8);

    const holding = this.t < this.holdUntil + 0.05, all = !this.opt.sleep;
    const subs = dt > 0.0105 ? 2 : 1, h = dt / subs, ease = Math.min(1, dt * 9);
    let any = false, moving = 0;
    // with the camera straight on, a row out of sight can wait its turn; a leaning camera sees further
    const flat = this.over > 0 && this.pose.pitch < 0.01, row = (y: number) => (y - this.off) / this.T + this.oy;
    const r0 = flat ? Math.max(0, Math.floor(row(this.open.from))) : 0, r1 = flat ? Math.min(rows, Math.ceil(row(this.open.to))) : rows;
    for (let r = r0; r < r1; r++) {
      if (!awake[r] && !holding && !all) continue;
      let busy = false;
      for (let i = r * cols, e = i + cols, o = (rows - 1 - r) * cols * 3; i < e; i++, o += 3) {
        const wait = holding && this.t < hold[i];
        const a = wait ? 0 : angle(lum[i]), lt = wait ? 0 : liftT[i];
        if (still) { ang[i] = a; lft[i] = lt; tnt[i] = tintT[i]; }
        else {
          const k = 150 + stiff[i] * 90, d = 15 + stiff[i] * 5;
          let A = ang[i], V = angV[i], L = lft[i], U = lftV[i];
          for (let s = 0; s < subs; s++) {
            V += (k * (a - A) - d * V) * h; A += V * h;
            U += (90 * (lt - L) - 15 * U) * h; L += U * h;
          }
          const tn = tnt[i] + (tintT[i] - tnt[i]) * ease;
          ang[i] = A; angV[i] = V; lft[i] = L; lftV[i] = U; tnt[i] = tn;
          if (Math.abs(V) > 0.012 || Math.abs(a - A) > 0.003 || Math.abs(lt - L) > 0.05 || Math.abs(U) > 0.4 || Math.abs(tintT[i] - tn) > 0.004) { busy = true; moving++; }
        }
        out[o] = ang[i]; out[o + 1] = lft[i]; out[o + 2] = tnt[i];
      }
      awake[r] = busy ? 1 : 0;
      any ||= busy;
      const slot = rows - 1 - r;
      if (slot < this.lo) this.lo = slot;
      if (slot > this.hi) this.hi = slot;
    }
    this.stat.moving = all ? this.n : moving;
    return any || holding || this.rings.length > 0 || this.hi >= 0;
  }

  /** Switch 3 off: do the sums for every tile on the full page, on screen or not. */
  private simulatePage(dt: number) {
    const n = this.stat.page;
    const g = (this.ghost ??= { a: new Float32Array(n), v: new Float32Array(n).fill(0.2) });
    const h = dt / 2, { a, v } = g;
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { v[i] += (190 * -a[i] - 17 * v[i]) * h; a[i] += v[i] * h; }
    this.stat.moving = n;
  }

  private render() {
    this.aim();
    const g = this.mesh!.geometry, flat = this.pose.pitch < 0.001;
    // Rows nobody can see: above the screen when the wall is flat, and when the camera leans, those far enough away to have the
    // haze's own colour. Down on the ground (uNear) they still hide what glows behind the horizon.
    const gone = !this.opt.window ? 0 : flat ? Math.max(0, this.oy - 3) : this.pose.pitch > 0.36 && !this.mat.uniforms.uNear?.value.y ? Math.floor((this.oy + this.H / 2 / this.T) * 0.195) : 0;
    const count = (this.rows - gone) * this.cols;
    const uploaded = this.uploadAll || this.hi >= 0;
    if (uploaded) {
      this.state.clearUpdateRanges();
      if (this.uploadAll) this.state.addUpdateRange(0, (flat ? count : this.n) * 3);
      else this.state.addUpdateRange(this.lo * this.cols * 3, (this.hi - this.lo + 1) * this.cols * 3);
      this.state.needsUpdate = true;
    }
    this.uploadAll = false; this.lo = 1e9; this.hi = -1;

    const alone = this.opt.batch ? 0 : this.paceSolo(count);
    g.instanceCount = count - alone;
    this.gl.info.reset();
    if (this.mat.uniforms.uShadowOn.value && (uploaded || this.sunDirty || alone)) {
      this.gl.setRenderTarget(this.shadow);
      this.gl.clear();
      this.gl.render(this.sunScene, this.sunCam);
      this.gl.setRenderTarget(null);
      this.sunDirty = false;
    }
    this.gl.render(this.scene, this.cam);
    this.stat.calls = this.gl.info.render.calls + alone * (this.mat.uniforms.uShadowOn.value ? 2 : 1);
    this.dirty = false; this.since = 0;
    this.onRender?.();
  }

  // --- switch 1 off: one draw call per tile, the way a first version would do it ---

  /** Raise the number of tiles drawn one by one until frames hurt, but never freeze the page. */
  private paceSolo(count: number) {
    if (!this.soloMesh) this.makeSolo();
    const raw = this.frames[this.frames.length - 1] ?? 16;
    this.solo = Math.min(count, Math.max(200, raw < 60 ? this.solo * 1.25 + 50 : raw > 95 ? this.solo * 0.7 : this.solo));
    this.soloCount = this.solo | 0; this.soloEnd = count;
    return this.soloCount;
  }
  private soloCount = 0; private soloEnd = 0;

  setBatch(on: boolean) {
    this.opt.batch = on; this.solo = 400;
    if (!on && !this.soloMesh) this.makeSolo();
    if (this.soloMesh) this.soloMesh.visible = this.soloSunMesh!.visible = !on;
    this.dirty = this.sunDirty = true;
  }

  private makeSolo() {
    const g = new BufferGeometry(), { position, normal, index } = box();
    g.setAttribute('position', position); g.setAttribute('normal', normal); g.setIndex(index);
    const one = { uId: { value: new Vector2() }, uState: { value: new Vector3() } };
    const copy = (m: ShaderMaterial) => new ShaderMaterial({
      vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: { ...m.defines, SOLO: 1 }, uniforms: { ...m.uniforms, ...one }, colorWrite: m.colorWrite,
    });
    this.soloMat = copy(this.mat); this.soloSun = copy(this.sunMat);
    const each = () => {
      const gl = this.gl.getContext() as WebGL2RenderingContext, prog = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram;
      const id = gl.getUniformLocation(prog, 'uId'), st = gl.getUniformLocation(prog, 'uState'), a = this.state.array;
      for (let i = this.soloEnd - this.soloCount; i < this.soloEnd; i++) {
        gl.uniform2f(id, i % this.cols, this.rows - 1 - ((i / this.cols) | 0));
        gl.uniform3f(st, a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
        gl.drawElements(gl.TRIANGLES, INDICES, gl.UNSIGNED_SHORT, 0);
      }
    };
    this.soloMesh = new Mesh(g, this.soloMat); this.soloSunMesh = new Mesh(g, this.soloSun);
    for (const m of [this.soloMesh, this.soloSunMesh]) { m.frustumCulled = false; m.onAfterRender = each; }
    this.scene.add(this.soloMesh); this.sunScene.add(this.soloSunMesh);
  }

  /** how many of its own pixels the wall draws for each px of the page */
  private get ratio() { return Math.min(this.quality, Math.max(1, Math.sqrt(PIXELS / (this.W * this.H)))); }
  /** Uses the ratio of the moment. Whoever calls this has to draw straight away, because a resized canvas is blank. */
  private sharpen() {
    this.gl.setPixelRatio(this.ratio);
    this.gl.setSize(this.W, this.H, false);
    if (this.mat.uniforms.uDots) this.mat.uniforms.uDots.value = this.ratio;
  }
  /** If the machine can't hold a smooth rate, give up resolution before motion. */
  private tune(raw: number) {
    if (raw > 200) return;
    if (raw > 24) this.slow++; else if (raw > this.pace * 1.45) this.late++;
    if (++this.counted < 45) return;
    const was = this.ratio, { slow, late } = this;
    this.counted = this.slow = this.late = 0;
    this.pace = Math.min(17, this.frames.slice(-90).sort((a, b) => a - b)[8] ?? 17);
    if (slow > 22) {
      if (was > 1) this.quality = Math.max(1, was - (slow > 36 ? 1 : 0.5));
      else if (this.mat.uniforms.uShadowOn.value) this.mat.uniforms.uShadowOn.value = 0;
      else if (was > 0.7) this.quality = 0.7;
      else return;
    } else if (slow + late > 22 && was > 1.25) this.quality = Math.max(1.25, was - 0.25); // a fast screen that misses every other frame looks uneven
    else return;
    this.sharpen();
    this.render();
  }

  /** Run the physics to rest and draw one frame. Used by screenshots. */
  settle(y: number, seconds = 2) {
    this.y = y;
    this.open = { from: -1e9, to: 1e9 };
    this.place(y - this.over);
    this.t = Math.max(this.t, this.holdUntil + 1);
    this.look();
    for (const s of this.slots) if (s.seen && s.born < 0) s.born = this.t;
    this.t += 6;
    this.look();
    this.paint();
    // rows that dozed off while the opening wave held them back
    this.awake.fill(1);
    for (let i = 0; i < seconds * 60; i++) this.step(1 / 60);
    this.par.copy(this.parT);
    this.aimSun();
    this.uploadAll = true;
    this.render();
  }
}

/** Each tile's own stiffness comes from here, so a wave of them never moves in lockstep. */
const DICE = Float32Array.from({ length: 4096 }, () => Math.random());
/** Brightness to tilt. */
function angle(l: number) { return l < 0.5 ? (l * 2 - 1) * DARK : (l * 2 - 1) * LIT; }
function push(a: number[], v: number) { a.push(v); if (a.length > 240) a.shift(); }

/** One tile: a box without its back. Front face, then four sides. */
function box() {
  const h = 0.5, P: number[] = [], N: number[] = [], I: number[] = [];
  const quad = (v: number[][], nn: number[]) => {
    const b = P.length / 3;
    v.forEach((p) => { P.push(...p); N.push(...nn); });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad([[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]], [0, 0, 1]);
  quad([[-h, h, 0], [h, h, 0], [h, h, -1], [-h, h, -1]], [0, 1, 0]);
  quad([[-h, -h, -1], [h, -h, -1], [h, -h, 0], [-h, -h, 0]], [0, -1, 0]);
  quad([[h, -h, 0], [h, -h, -1], [h, h, -1], [h, h, 0]], [1, 0, 0]);
  quad([[-h, -h, -1], [-h, -h, 0], [-h, h, 0], [-h, h, -1]], [-1, 0, 0]);
  return {
    position: new BufferAttribute(new Float32Array(P), 3), normal: new BufferAttribute(new Float32Array(N), 3),
    index: new BufferAttribute(new Uint16Array(I), 1),
  };
}

/** A block that stands on its own: all six sides, with the edges softened so they catch the light. */
function pebble() {
  const R = 0.14, cuts = [-0.5, -0.5 + R * 0.35, -0.5 + R, 0.5 - R, 0.5 - R * 0.35, 0.5], n = cuts.length, P: number[] = [], N: number[] = [], I: number[] = [];
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const b = P.length / 3;
    for (const v of cuts) for (const u of cuts) {
      const p = [0, 0, 0]; p[axis] = side * 0.5; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v;
      const core = p.map((x) => Math.max(R - 0.5, Math.min(0.5 - R, x))), d = p.map((x, i) => x - core[i]), l = Math.hypot(d[0], d[1], d[2]);
      P.push(...core.map((x, i) => x + (d[i] / l) * R)); N.push(...d.map((x) => x / l));
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = b + j * n + i, q = [a, a + 1, a + n + 1, a, a + n + 1, a + n];
      I.push(...(side > 0 ? q : q.reverse()));
    }
  }
  return {
    position: new BufferAttribute(new Float32Array(P), 3), normal: new BufferAttribute(new Float32Array(N), 3),
    index: new BufferAttribute(new Uint16Array(I), 1),
  };
}

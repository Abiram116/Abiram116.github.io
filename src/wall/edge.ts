import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix3, Mesh, PlaneGeometry,
  Points, ShaderMaterial, SphereGeometry, Vector3, Vector4, type IUniform, type Scene as Room, type ShaderMaterialParameters,
} from 'three';
import type { Point, Shot } from '../acts';
import { clamp, rand } from './painters';
import { Act3D, gaze, glow, mix, person, span } from './scene';
import type { Frame } from './Wall';

/*
 * One camera move in five parts. The wall sags into a black hole with a ring of
 * tiles falling into it; the camera drops to its edge; the ring winds itself
 * into a sphere far bigger than the people in front of it; their lights go out,
 * all but one; and the sphere comes down and opens around that one, like a roof.
 *
 * The ring, the sphere and the roof are the same few thousand pieces. The
 * graphics card works out where each one is, so the page only has to send it a
 * handful of numbers.
 */

const PLACE = /* glsl */ `
uniform vec4 uGrid, uHub; // uHub: the middle of it all, in tiles and px above the wall, then its radius in px
uniform float uT, uSub, uBend;
vec3 spot(vec3 at) { return vec3((at.x - uGrid.x) * uT + uGrid.z, uGrid.w - (at.y - uGrid.y) * uT + uSub, at.z); }
vec3 seen(vec3 w) { return (viewMatrix * vec4(w, 1.0)).xyz; }

/**
 * Light from behind a black hole bends around it on its way to us, so what is
 * back there looks pushed outwards, and the far side of the ring stands up as an
 * arch over the top. way = 1 is that picture. way = -1 is the fainter one that
 * comes round underneath. This is the lens equation for one mass: v is the point
 * as the camera sees it, h the hole. A piece is bent as a whole, from where its
 * middle c is, because one that reached past the hole would be torn in two.
 */
vec4 lens(vec3 v, vec3 c, vec3 h, float way) {
  float back = uBend * (h.z - c.z);
  if (back > 0.0) {
    vec2 at = c.xy * h.z / c.z - h.xy, off = v.xy * h.z / v.z - h.xy - at;
    float l = max(length(at), 0.001), s = sqrt(l * l + 4.0 * back), to = 0.5 * (l + way * s);
    vec2 out1 = at / l, round1 = vec2(-out1.y, out1.x);
    // squeezed towards the hole, stretched around it
    v.xy = (h.xy + out1 * (to + dot(off, out1) * 0.5 * (1.0 + way * l / s)) + round1 * dot(off, round1) * min(abs(to) / l, 3.2)) * v.z / h.z;
  }
  return projectionMatrix * vec4(v, 1.0);
}`;

const swarmVert = /* glsl */ `
${PLACE}
attribute vec4 aSeat;  // its place on the sphere (round, up), how far along its fall it starts, a number of its own
uniform vec4 uRim;     // the ring: inner and outer edge, px; the size of a piece in the ring, px, and on the sphere, in radii
uniform vec4 uWhen;    // the fall, the spin, how many have arrived, time
uniform mat3 uAxis;    // which way the ring and the sphere lean
uniform vec3 uFront, uEye;
uniform float uMind, uOpen;
varying vec3 vN, vW; varying vec4 vHeat; // vHeat: how hot, how folded, how much it still glows, how much light its sides get

float soft(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
/** the same folds as the sphere at the top of the page */
float fold(vec3 p) { return sin(p.x * 5.1 + 2.2 * sin(p.y * 3.7 + p.z * 2.0)) + sin(p.y * 6.3 + 2.0 * sin(p.z * 4.1 - p.x)); }

void main() {
  float own = aSeat.w, u = fract(aSeat.z + uWhen.x);
  // those level with the ring take their places first, the poles last
  float m = soft(uMind * 1.75 - abs(aSeat.y) * 0.38 - fract(own * 7.3) * 0.15);
  float here = soft(uWhen.z * 1.7 - fract(own * 13.7) * 0.7);
  float far = mix(uRim.y, uRim.x, u);
  float az = aSeat.x - uWhen.y - (1.0 - m) * 15.0 * sqrt(uRim.x / far);
  float f = fold(vec3(cos(aSeat.y) * vec2(cos(aSeat.x), sin(aSeat.x)), sin(aSeat.y)));
  float lat = mix((fract(own * 31.1) - 0.5) * 0.1, aSeat.y, m), rho = mix(far * mix(1.9, 1.0, here), uHub.w * (1.0 + 0.012 * f), m);
  vec3 p = vec3(cos(lat) * vec2(cos(az), sin(az)), sin(lat)), t = vec3(sin(az), -cos(az), 0.0);
  // in the ring each one tumbles; on the sphere it faces out
  vec3 n = normalize(mix(vec3(sin(own * 97.0 + uWhen.w * 1.3), cos(own * 61.0 + uWhen.w), 0.9), p, m));
  p = uAxis * p; n = normalize(uAxis * n); t = uAxis * t;
  if (uOpen > 0.0) {
    // every piece slides back from the front by the same share of the surface, so the shell stays even as it opens
    float q = dot(p, uFront), to = 0.42 - (0.5 - 0.5 * q) * 1.42, a = mix(acos(clamp(q, -1.0, 1.0)), acos(clamp(to, -1.0, 1.0)), uOpen);
    n = p = uFront * cos(a) + normalize(p - uFront * q + vec3(1e-4)) * sin(a);
  }
  t = normalize(t - n * dot(t, n));
  vec3 b = cross(n, t), c = spot(uHub.xyz) + p * rho, h = seen(spot(uHub.xyz)), v = seen(c);
  float size = mix(uRim.z * (0.5 + fract(own * 5.7)) * here * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.92, 1.0, u)), uHub.w * uRim.w * here, m);

  // one in eight is the second picture of something behind the hole, so there is none of it in front
  float second = step(own, 0.125) * (1.0 - soft(m * 4.0));
  size *= mix(1.0, smoothstep(0.1, 0.8, (h.z - v.z) / uRim.x), second);

  // the closer to the hole, the further it is pulled out along its path
  vec3 q = position * vec3(size * (1.0 + (1.0 - m) * 2.0 * u * u), size, size * 0.2), w = c + t * q.x + b * q.y + n * q.z;
  vN = t * normal.x + b * normal.y + n * normal.z;
  vW = w;
  // the side of the ring that is coming towards us is the brighter one
  float beam = pow(1.0 + 0.4 * dot(t, normalize(uEye - w)), 3.0);
  vHeat = vec4(pow(uRim.x / far, 1.35) * beam * (0.45 + 0.8 * fract(own * 3.1)), f, 1.0 - m, mix(0.3, 1.0, abs(normal.z)));
  gl_Position = lens(seen(w), v, h, 1.0 - 2.0 * second);
}`;

const SKIN = /* glsl */ `
precision highp float;
uniform vec3 uKey, uSun, uLit, uMid, uCalm, uDeep, uWarm, uEye;
uniform vec4 uLamp;   // the small light: where it is, and how strong
uniform vec2 uReach;  // how far that light carries, px; how much light comes round the edge from behind
varying vec3 vN, vW;
vec3 skin(vec3 n, float f, float side) {
  float lit = max(dot(n, uKey), 0.0) * side, x = clamp(0.06 + lit * 0.82 + f * 0.1 * (0.2 + lit), 0.02, 1.0), hi = (x - 0.5) * 2.0;
  vec3 c = x < 0.5 ? mix(uDeep, uCalm, x * 2.0) : hi < 0.5 ? mix(uCalm, uMid, hi * 2.0) : mix(uMid, uLit, hi * 2.0 - 1.0);
  float edge = 1.0 - abs(dot(n, normalize(uEye - vW)));
  c += uLit * uReach.y * side * edge * edge * edge * max(dot(n, uSun) + 0.35, 0.0);
  // it carries further along the ground than up into the air
  vec3 l = uLamp.xyz - vW; float d = length(l * vec3(1.0, 1.0, 1.8)), warm = uLamp.w * max(dot(n, normalize(l)), 0.0) * side / (1.0 + d * d / (uReach.x * uReach.x));
  warm /= 1.0 + warm * 0.3; // right next to it, bright but not burnt out
  return c + mix(uWarm, vec3(1.0, 0.82, 0.54), clamp(warm * 0.7, 0.0, 1.0)) * warm;
}`;

const swarmFrag = /* glsl */ `
${SKIN}
varying vec4 vHeat;
vec3 ember(float h) {
  vec3 c = mix(vec3(0.1, 0.03, 0.03), vec3(0.9, 0.36, 0.13), smoothstep(0.0, 0.42, h));
  c = mix(c, vec3(1.0, 0.66, 0.39), smoothstep(0.36, 0.85, h));
  return mix(c, vec3(1.0, 0.95, 0.86), smoothstep(0.8, 1.7, h));
}
void main() {
  vec3 n = normalize(vN), c = ember(vHeat.x) * (0.82 + 0.18 * abs(n.z));
  // while it is all still a ring, none of the sphere's light is worked out
  if (vHeat.z < 0.999) c = mix(skin(n, vHeat.y, vHeat.w), c, vHeat.z);
  gl_FragColor = vec4(c, 1.0);
}`;

/** what is inside: nothing at all in a black hole, and something dark in the sphere */
const coreVert = /* glsl */ `
${PLACE}
uniform float uCore;
varying vec3 vN, vW;
void main() { vN = normal; vW = spot(uHub.xyz) + position * uHub.w * uCore; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const coreFrag = /* glsl */ `
${SKIN}
uniform float uMind;
void main() { gl_FragColor = vec4(skin(normalize(vN), -1.0, 1.0) * 0.4 * smoothstep(0.5, 1.0, uMind), 1.0); }`;

/** past the last row of tiles the ground goes on in the dark */
const floorVert = /* glsl */ `
${PLACE}
uniform vec2 uNear;
void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position.x * uT * 900.0, uNear.x + uT * (position.y * 330.0 - 135.0) * step(0.001, uNear.y), -uT * 1.3, 1.0); }`;
const floorFrag = /* glsl */ `
precision highp float; uniform vec3 uDeep;
void main() { gl_FragColor = vec4(uDeep, 1.0); }`;

/** Glows are flat, face the camera and add light. A wide one on a dark sky would show its steps, so each has a hair of noise in it. */
const GRAIN = /* glsl */ `
precision highp float;
vec4 light(vec3 c) { return vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * step(0.0005, c.r + c.b), 1.0); }`;

/** what the ring throws into the air around it */
const haloVert = /* glsl */ `
${PLACE}
uniform mat3 uAxis; uniform float uHalo;
varying vec2 vP, vUp; varying float vSlant;
void main() {
  vec3 up = (viewMatrix * vec4(uAxis * vec3(0.0, 0.0, 1.0), 0.0)).xyz;
  vUp = normalize(up.xy + vec2(0.0, 1e-4)); vSlant = max(abs(up.z), 0.1);
  vP = position.xy * 15.0;
  gl_Position = projectionMatrix * vec4(seen(spot(uHub.xyz)) + vec3(vP * uHub.w * step(0.001, uHalo), 0.0), 1.0);
}`;
const haloFrag = /* glsl */ `
${GRAIN}
uniform float uHalo; varying vec2 vP, vUp; varying float vSlant;
void main() {
  float r = length(vP), y = dot(vP, vUp), x = dot(vP, vec2(vUp.y, -vUp.x)), q = length(vec2(x, y / vSlant));
  float ring = exp(-pow((q - 1.9) / 0.85, 2.0)) * 0.3, arch = exp(-pow((r - 1.35) / 0.24, 2.0)) * 0.3 * (1.0 - vSlant), air = 0.34 * exp(-length(vec2(x * 0.42, y * 1.25)) * 0.8);
  gl_FragColor = light(vec3(1.0, 0.56, 0.28) * (ring + arch + air) * (1.0 + 0.3 * clamp(x / 3.0, -1.0, 1.0)) * smoothstep(0.78, 1.08, r) * (1.0 - smoothstep(4.8, 7.4, r)) * uHalo);
}`;

/** light from behind the sphere, so that what we mostly see of it is its edge */
const dawnVert = /* glsl */ `
${PLACE}
uniform float uDawn; varying vec2 vP;
void main() {
  vec3 v = seen(spot(uHub.xyz)); float k = 1.0 - uHub.w * 1.05 / v.z;
  vP = position.xy * 7.0;
  gl_Position = projectionMatrix * vec4(v * k + vec3(vP * uHub.w * k * step(0.001, uDawn), 0.0), 1.0);
}`;
const dawnFrag = /* glsl */ `
${GRAIN}
uniform float uDawn; varying vec2 vP;
void main() {
  float r = length(vP), high = 0.62 + 0.38 * vP.y / max(r, 0.001);
  gl_FragColor = light(vec3(0.34, 0.53, 0.94) * (0.5 * exp(-max(r - 0.98, 0.0) * 5.0) + 0.3 * exp(-max(r - 0.98, 0.0) * 1.5)) * high * (1.0 - smoothstep(2.2, 3.5, r)) * uDawn);
}`;

/** the light around each person */
const lampVert = /* glsl */ `
${PLACE}
attribute vec4 aAt; varying vec2 vP; varying float vK;
void main() {
  vP = position.xy * 2.0; vK = aAt.w;
  gl_Position = projectionMatrix * vec4(seen(spot(aAt.xyz)) + vec3(vP * uT * 9.0 * step(0.001, aAt.w) * (0.5 + 0.5 * aAt.w), 0.0), 1.0);
}`;
const lampFrag = /* glsl */ `
${GRAIN}
varying vec2 vP; varying float vK;
void main() {
  float r = length(vP);
  gl_FragColor = light(vec3(1.0, 0.6, 0.33) * (0.55 * exp(-r * 8.0) + 0.24 * exp(-r * 2.8)) * (1.0 - smoothstep(0.55, 1.0, r)) * vK);
}`;

const starVert = /* glsl */ `
${PLACE}
attribute vec2 aStar; uniform vec3 uEye; uniform vec4 uWhen; uniform float uDots;
varying float vK;
void main() {
  vec3 v = seen(uEye + position * 9000.0), h = seen(spot(uHub.xyz));
  vK = uWhen.z * aStar.y * (0.7 + 0.3 * sin(uWhen.w * (0.4 + aStar.y) + aStar.x * 40.0));
  gl_PointSize = uDots * aStar.x;
  gl_Position = lens(v, v, h, 1.0);
}`;
const starFrag = /* glsl */ `
precision highp float; varying float vK;
void main() { gl_FragColor = vec4(vec3(0.76, 0.86, 1.0) * vK, 1.0); }`;

/** The one who stays, in tiles from the middle; the crowd; and the few who come back, close around that one. */
const ONE: [number, number] = [-15, 31];
const CROWD = [ONE, ...Array.from({ length: 36 }, (_, i): [number, number] => [-47 + (i % 12) * 9.8 + rand(i + 4) * 7, 13 + Math.floor(i / 12) * 11 + rand(i + 31) * 8]).filter(([x, y]) => Math.hypot(x - ONE[0], y - ONE[1]) > 5)];
const HOME = [ONE, ...Array.from({ length: 15 }, (_, i): [number, number] => { const a = (i + 1) * 2.4 + rand(i + 60) * 0.5, r = 3.7 * Math.sqrt(i + 1.3); return [ONE[0] + Math.cos(a) * r, ONE[1] + Math.sin(a) * r * 0.8]; })];

export class Edge extends Act3D {
  /** the simple version is the black hole, seen from its edge */
  readonly stop = 2;
  private readonly group = new Group();
  private readonly lamps = new Float32Array(CROWD.length * 4);
  private lampAt?: InstancedBufferAttribute;
  private wall?: Record<string, IUniform>;
  private clock = { last: 0, fall: 0, spin: 0, x: 0, y: 0 };
  private readonly u = {
    uHub: { value: new Vector4() }, uBend: { value: 0 }, uRim: { value: new Vector4(1, 2, 0, 0.05) }, uWhen: { value: new Vector4() }, uAxis: { value: new Matrix3() },
    uFront: { value: new Vector3(0.05, -0.95, 0.3).normalize() }, uMind: { value: 0 }, uOpen: { value: 0 }, uKey: { value: new Vector3() }, uLamp: { value: new Vector4() },
    uReach: { value: { x: 1, y: 0 } }, uCore: { value: 0 }, uHalo: { value: 0 }, uDawn: { value: 0 },
  };

  shots(): Point[][] { return []; }
  get live() { return this.phase > 0; }
  /** the phone version is the same scene at half the size */
  private get s() { return this.alone ? 0.5 : 1; }

  get film(): Shot[] {
    const s = this.s, [px, py] = ONE;
    return [
      { at: [0, 0, 0], r: 50 * s, fill: 0.9, pitch: 0.5, yaw: 0.34 },
      { at: [0, 0, 0], r: 50 * s, fill: this.alone ? 1.05 : 1.12, pitch: 0.92, yaw: 0.3 },
      { at: [0, 0, 5 * s], r: 50 * s, fill: this.alone ? 1.3 : 1.62, pitch: 1.27, yaw: -0.1, y: 0.46 },
      { at: [0, -30, 45], r: 40, fill: 0.76, eye: 6.5, yaw: 0.1, y: 0.44 },
      { at: [0, -50, 60], r: 55, fill: 1.42, eye: 4.5, yaw: -0.05, y: 0.08 },
      { at: [px, py, 8], r: 22, fill: 0.92, eye: 15, yaw: 0.06, y: 0.58 },
    ];
  }

  build(room: Room, w: Record<string, IUniform>) {
    this.wall = w;
    const uniforms = { ...this.u, uGrid: w.uGrid, uT: w.uT, uSub: w.uSub, uEye: w.uEye, uSun: w.uSun, uLit: w.uLit, uMid: w.uMid, uCalm: w.uCalm, uDeep: w.uDeep, uWarm: w.uWarm, uNear: w.uNear, uDots: w.uDots };
    const add = (g: BufferGeometry, vertexShader: string, fragmentShader: string, more: ShaderMaterialParameters = {}) => {
      const m = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more }), o = g.getAttribute('aStar') ? new Points(g, m) : new Mesh(g, m);
      // the solid ones go before the wall, so the ground behind them is never worked out
      o.frustumCulled = false; o.renderOrder = more.transparent ? 0 : -1; this.group.add(o);
    };
    const many = (g: BufferGeometry, name: string, data: Float32Array) => {
      const i = new InstancedBufferGeometry(), a = new InstancedBufferAttribute(data, 4);
      i.setIndex(g.index); for (const k of ['position', 'normal']) i.setAttribute(k, g.getAttribute(k));
      i.setAttribute(name, a); i.instanceCount = data.length / 4;
      return [i, a] as const;
    };

    // evenly over a sphere, in the order a sunflower fills its head
    const n = innerWidth < 900 ? 1600 : 4200, seat = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) seat.set([(i * 2.399963) % (Math.PI * 2), Math.asin(1 - (2 * (i + 0.5)) / n), rand(i), rand(i + 0.37)], i * 4);
    this.u.uRim.value.w = (3.545 / Math.sqrt(n)) * 0.93;
    const glows = { blending: AdditiveBlending, transparent: true, depthWrite: false };
    const stars = new BufferGeometry(), S = 900, dir = new Float32Array(S * 3), look = new Float32Array(S * 2);
    for (let i = 0; i < S; i++) {
      const a = (rand(i + 7) - 0.5) * 2.2, e = rand(i + 900) ** 1.3 * 0.75 - 0.12;
      dir.set([Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)], i * 3); look.set([1.2 + rand(i + 50) ** 5 * 1.8, 0.12 + 0.8 * rand(i + 300) ** 2.4], i * 2);
    }
    stars.setAttribute('position', new BufferAttribute(dir, 3)); stars.setAttribute('aStar', new BufferAttribute(look, 2));
    add(stars, starVert, starFrag, glows);
    add(new PlaneGeometry(), floorVert, floorFrag);
    add(new SphereGeometry(1, 64, 40), coreVert, coreFrag);
    add(many(new BoxGeometry(), 'aSeat', seat)[0], swarmVert, swarmFrag);
    add(new PlaneGeometry(), dawnVert, dawnFrag, glows);
    add(new PlaneGeometry(), haloVert, haloFrag, { ...glows, depthTest: false });
    const [lamps, at] = many(new PlaneGeometry(), 'aAt', this.lamps);
    this.lampAt = at;
    add(lamps, lampVert, lampFrag, glows);
    room.add(this.group);
  }
  gone() {
    this.group.visible = false;
    const { uWell, uRing, uDim, uNear } = this.wall!;
    uWell.value.w = uRing.value.z = uRing.value.w = uDim.value.w = uNear.value.y = 0;
  }

  post(f: Frame) {
    const p = this.phase, T = f.tile, s = this.s, { u, clock } = this, mx = f.x + f.w / 2, my = f.y + f.h / 2, { uWell, uRing, uDim, uNear, uGrid, uSub } = this.wall!;
    if (p <= 0) return this.gone();
    this.group.visible = true;
    const dt = clamp(f.t - clock.last, 0, 0.05), turn = 1 - Math.exp(-dt * 2.2); clock.last = f.t;
    const dip = span(p, 0, 0.9), low = span(p, 1.05, 1.9), mind = clamp((p - 2.04) / 0.86), dark = span(p, 3.05, 3.75), open = span(p, 4.03, 4.62), down = span(p, 4.2, 4.92);
    // the ring stops falling as soon as it starts to become something else
    clock.fall += dt * (0.055 + 0.02 * low) * (1 - clamp(mind * 12)); clock.spin += dt * mix(0.05, 0.035, mind);
    clock.x += (gaze.x - clock.x) * turn; clock.y += (gaze.y - clock.y) * turn;

    // --- where it is, and how big ---
    const grown = span(p, 2.1, 2.9), [px, py] = ONE;
    const R = mix(mix(mix(13 * s, 40, grown), 55, dark), 22, down), v = mix(mix(-30 * grown, -50, dark), py, down), z = mix(mix(mix(5 * s * low, 45, grown), 60, dark), 7, down);
    // leaving, it goes down into the wall in one piece
    const sunk = 1 - this.fade;
    u.uHub.value.set(mx + px * down, my + v, (z - sunk * (z + R * 1.05)) * T, R * T * (p < 1 ? span(p, 0.1, 0.8) : 1));
    u.uCore.value = mix(1, 0.965, grown) * (1 - span(p, 4.0, 4.16));
    u.uRim.value.set(13 * s * 1.5 * T, 13 * s * 3.85 * T, 1.45 * (this.alone ? 0.72 : 1) * T, u.uRim.value.w);
    u.uBend.value = 0.77 * 13 * s * T * dip * (1 - span(p, 2.02, 2.4));
    u.uMind.value = mind; u.uOpen.value = open;
    // the sphere turns to follow the reader's pointer
    u.uWhen.value.set(clock.fall, clock.spin + open * 0.6 + clock.x * 0.55 * grown, clamp(p * 1.15 - 0.1), f.t);
    // tipped towards the camera, so we see the ring almost from the side
    this.tip(u.uAxis.value, mix(mix(0, -0.2, low), -0.3, grown) + clock.y * 0.2 * grown, mix(mix(0.05, 0.2, low), 0.25, grown));
    u.uHalo.value = dip * mix(0.75, 1.05, low) * (1 - span(p, 2, 2.5));
    u.uDawn.value = grown * mix(0.62, 1.15, dark) * (1 - 0.7 * down) * this.fade;

    // --- the wall it stands on ---
    const pull = dip * (1 - span(p, 2.03, 2.6));
    uWell.value.set(mx, my, 17 * s * T, 42 * s * T * pull);
    uRing.value.set(26 * s * T, 15 * s * T, 0.5 * pull, 1.5 * dip * (1 - span(p, 2, 2.7)));
    uDim.value.set(mx + px * down, my + v, R * T, 0.8 * grown * (1 - open) * this.fade);
    uNear.value.y = grown * this.fade;

    // --- light: a moon in front of it, then one behind it, then only the small one ---
    u.uKey.value.set(mix(-0.62, -0.5, dark), mix(-0.42, 0.75, dark), mix(0.62, 0.42, dark)).normalize();
    const flicker = 1 + 0.05 * Math.sin(f.t * 5.3) * Math.sin(f.t * 3.1), lit = span(p, 2.5, 3), size = 1.15;
    u.uReach.value.x = mix(17, 12.5, down) * T; u.uReach.value.y = mix(0.4, 1.3, dark) * (1 - 0.88 * down);
    this.lamps.fill(0);
    const stand = (i: number, [x, y]: [number, number], k: number, bright: number) => {
      if (k < 0.02) return;
      const big = size * (i ? 0.86 + rand(i + 8) * 0.28 : 1.1);
      person(f, mx + x, my + y, 0, big * k, k, i * 1.7 + f.t * (i ? 0.5 : 0.35), (rand(i + 20) - 0.5) * 0.9);
      this.lamps.set([mx + x, my + y, big * 1.5 * T, k * bright * flicker], i * 4);
    };
    stand(0, ONE, lit * this.fade, mix(0.6, 1.1, dark));
    for (let i = 1; i < CROWD.length; i++) {
      // the lights go out one at a time, and at the end some come back
      const wait = rand(i + 70) * 0.5, out = 3 + rand(i + 12) * 0.5, back = 4.5 + i * 0.022;
      if (p < 4) stand(i, CROWD[i], span(lit, wait, wait + 0.5) * (1 - span(p, out, out + 0.2)) * this.fade, 0.6);
      else if (HOME[i]) stand(i, HOME[i], span(p, back, back + 0.16) * this.fade, 0.42);
    }
    if (open > 0) glow(f, mx + px, my + py, 21, 0.62 * open);
    const [x0, y0] = [mx + px, my + py], g = uGrid.value as Vector4;
    u.uLamp.value.set((x0 - g.x) * T + g.z, g.w - (y0 - g.y) * T + uSub.value, size * mix(2.4, 5, open) * T, lit * mix(mix(0.24, 0.7, dark), 4.8, open) * this.fade * flicker);
    this.lampAt!.needsUpdate = true;
  }

  /** Lean everything about the level line, then to one side. */
  private tip(m: Matrix3, a: number, b: number) {
    const s = Math.sin(a), c = Math.cos(a), t = Math.sin(b), d = Math.cos(b);
    m.set(d, 0, t, s * t, c, -s * d, -c * t, s, c * d);
  }
}

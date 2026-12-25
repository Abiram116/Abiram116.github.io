/** Tilts a tile about its own centre, then pushes it out of (or into) the wall. */
const PLACE = /* glsl */ `
uniform float uT, uDepth, uBase, uTime, uBreeze;
uniform vec4 uGrid; // spare columns, spare rows, left edge, top edge
#ifdef SOLO
uniform vec2 uId; uniform vec3 uState;
#define aId uId
#define aState uState
#else
attribute vec2 aId;    // column, row
attribute vec3 aState; // tilt, lift, tint
#endif
#ifdef LOOSE
attribute vec4 aForm;  // width, height, which way it faces, how far it has tumbled
#endif

/** Air moving over the wall. Only tiles that are doing nothing feel it. Negative amounts only darken. */
float breeze() {
  float x = aId.x, y = aId.y + uBase;
  float a = sin(x * 0.11 + y * 0.05 - uTime * 0.9) * sin(x * 0.031 - y * 0.083 + uTime * 0.43);
  float idle = (1.0 - smoothstep(0.01, 0.06, abs(aState.x))) * step(aState.y, 0.5);
  return (uBreeze < 0.0 ? abs(a) : a) * uBreeze * 1.5 * idle;
}

/** Position on a wall that ignores sub-tile scrolling, so shadows don't shimmer as the page moves. */
#ifdef LOOSE
/** A block that has left the grid: aId can be any point, aState is how dark it is, its height above the wall, and its tint. */
vec3 place(vec3 p, out vec3 n) {
  vec3 q = p * vec3(aForm.xx, aForm.y) * uT;
  float s = sin(aForm.w), c = cos(aForm.w);
  q = vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z);
  n = vec3(normal.x, c * normal.y - s * normal.z, s * normal.y + c * normal.z);
  s = sin(aForm.z); c = cos(aForm.z);
  q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  return q + vec3((aId.x - uGrid.x) * uT + uGrid.z, uGrid.w - (aId.y - uGrid.y) * uT, aState.y + aForm.y * uT * 0.5);
}
#else
vec3 place(vec3 p, out vec3 n) {
  float tilt = aState.x + breeze();
  float s = sin(tilt), c = cos(tilt);
  vec2 cell = vec2((aId.x - uGrid.x + 0.5) * uT + uGrid.z, uGrid.w - (aId.y - uGrid.y + 0.5) * uT);
  vec3 q = vec3(p.xy * uT * 0.95, p.z * uDepth);
  q = vec3(q.x, c * q.y + s * q.z, c * q.z - s * q.y);
  n = vec3(normal.x, c * normal.y + s * normal.z, c * normal.z - s * normal.y);
  // a raised tile becomes a column: the face moves, the foot stays on the wall.
  // Low and sunken ones reach far down behind it, so a hole has sides.
  q.z += (p.z < -0.5 && abs(aState.y) > 0.5) ? (aState.y < uT ? -uT * 8.0 : -uDepth * 0.5) : aState.y;
  return q + vec3(cell, 0.0);
}
#endif`;

export const tileVert = /* glsl */ `
${PLACE}
uniform mat4 uSunVP;
uniform vec3 uSun;
uniform float uSub;
varying vec3 vN, vW, vSunPos;
varying float vTint, vRand, vFoot, vSide;
void main() {
  vec3 n;
  vec3 w = place(position, n);
  vN = n; vTint = aState.z;
#ifdef LOOSE
  vRand = 0.5; vFoot = 0.5 * (0.5 - position.z); vSide = 1.0 - aState.x;
#else
  vRand = fract(sin(dot(vec2(aId.x, mod(aId.y + uBase, 977.0)), vec2(12.9898, 78.233))) * 43758.5453);
  vFoot = position.z < -0.5 ? 1.0 : 0.0;
  // edges of a tilted tile stay quiet; the flanks of a raised column may catch light
  vSide = normal.z > 0.5 ? 1.0 : mix(0.3, 0.86, clamp(aState.y / uT, 0.0, 1.0));
#endif
  vec4 s = uSunVP * vec4(w + n * uT * 0.12 + uSun * uT * 0.1, 1.0);
  vSunPos = s.xyz / s.w * 0.5 + 0.5;
  w.y += uSub;
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

export const tileFrag = /* glsl */ `
precision highp float;
uniform vec3 uSun, uLit, uMid, uCalm, uDeep, uHaze, uWarm, uEye;
uniform vec3 uFade; // half width, top edge, strength: the wall dissolves before it ends
uniform vec3 uPool; // a patch of stronger sun: centre, strength
uniform float uShadowOn, uTexel;
uniform highp sampler2D uShadow;
varying vec3 vN, vW, vSunPos;
varying float vTint, vRand, vFoot, vSide;

float shade() {
  if (uShadowOn < 0.5) return 1.0;
  float lit = 0.0;
  const float mid = float(TAPS - 1) * 0.5;
  for (int x = 0; x < TAPS; x++) for (int y = 0; y < TAPS; y++) {
    vec2 o = (vec2(float(x), float(y)) - mid) * uTexel * 1.25;
    lit += step(vSunPos.z - 0.0012, texture2D(uShadow, vSunPos.xy + o).r);
  }
  return lit / float(TAPS * TAPS);
}

void main() {
  vec3 n = normalize(vN);
  float ndl = max(dot(n, uSun), 0.0);
  float calm = uSun.z;
  float peak = length(uSun.yz);
  // 0.5 is a tile lying flat; everything the wall draws is a departure from that
  float x = ndl < calm ? 0.5 * ndl / calm : 0.5 + 0.5 * (ndl - calm) / (peak - calm);
  x = clamp(x, 0.0, 1.0);
  // above zero a tile glows warm, below zero it is made of something paler
  float warm = max(vTint, 0.0), pale = max(-vTint, 0.0);
  x *= mix(mix(0.42, 1.0, shade()), 1.0, warm * 0.8);
  x *= vSide * (1.0 - 0.35 * vFoot);
  vec2 far = (vW.xy - uPool.xy) / (uFade.x * 0.62);
  x += uPool.z * exp(-dot(far, far)) * (0.05 + 0.3 * max(x - 0.5, 0.0));
  x = min(x, 1.0);
  vec3 deepC = mix(mix(uDeep, uCalm, pale * 0.75), uWarm * vec3(0.56, 0.36, 0.34), warm);
  // the pale stuff stays pale in a sunset too, or it would look as if it glowed
  const vec3 chalk = vec3(0.82, 0.89, 0.96);
  vec3 calmC = mix(mix(uCalm, chalk, pale * 0.66), uWarm, warm);
  vec3 litC = mix(mix(uLit, chalk * 1.06, pale), mix(uWarm, vec3(1.0), 0.45), warm);
  vec3 midC = mix(mix(uMid, chalk, pale * 0.9), mix(uWarm, vec3(1.0), 0.25), warm);
  float hi = (x - 0.5) * 2.0;
  vec3 c = x < 0.5 ? mix(deepC, calmC, x * 2.0) : hi < 0.5 ? mix(calmC, midC, hi * 2.0) : mix(midC, litC, hi * 2.0 - 1.0);
  // satin finish, only visible when you look along the wall
  vec3 v = normalize(uEye - vW);
  float g = pow(max(dot(reflect(-uSun, n), v), 0.0), 22.0);
  c += uLit * g * 0.16 * (1.0 - n.z * n.z + 0.15);
  c *= 0.975 + 0.05 * vRand;
  float f = uFade.z * max(smoothstep(uFade.y * 0.12, uFade.y * 0.8, vW.y), smoothstep(uFade.x * 0.84, uFade.x * 0.99, abs(vW.x)));
  gl_FragColor = vec4(mix(c, uHaze, f), 1.0);
}`;

export const sunVert = /* glsl */ `
${PLACE}
uniform mat4 uSunVP;
void main() { vec3 n; gl_Position = uSunVP * vec4(place(position, n), 1.0); }`;

export const sunFrag = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`;

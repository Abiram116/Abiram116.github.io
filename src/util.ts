export const $ = <T extends Element = HTMLElement>(s: string, from: ParentNode = document) => from.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, from: ParentNode = document) => [...from.querySelectorAll<T>(s)];
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const touch = matchMedia('(pointer: coarse)').matches;
/** one column, the phone layout; the same query is in style.css */
export const stacked = matchMedia('(max-width: 640px), (max-width: 900px) and (orientation: portrait)');
const pinned = matchMedia(['(min-width: 901px)', '(min-width: 641px) and (orientation: landscape)'].map((q) => `${q} and (min-height: 480px) and (pointer: fine) and (prefers-reduced-motion: no-preference)`).join());
/** no pinned scenes: one picture, then the words. For fingers, small windows and reduced motion; style.css has the same query */
export const simple = () => !pinned.matches;
/** the camera's field of view, in degrees */
export const FOV = 24;

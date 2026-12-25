/**
 * Photographs the 3D scenes of the AI page without their words. Phones show
 * these photos in place of the scenes. After changing a scene, retake its photos:
 *
 *   npm i --no-save playwright sharp        (the site itself needs neither)
 *   npm run build && npm run preview        (leave it running)
 *   node scripts/phone_photos.mjs race slow (no names: all of them)
 *
 * It prints each photo's average colour, which belongs in that photo's `tone`
 * in ai/index.html: it fills the space until the photo has loaded.
 * OUT=folder saves them somewhere else. CDP=ws://… uses a browser that is already running.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

/**
 * id: the section. q: how far through its scene, 0 to 1. bay: for a flat picture, its height.
 * age: seconds a flat picture has been playing. t: the wall's own clock, for pictures that follow it.
 * cam: what differs from the camera's usual place. near multiplies the distance; x and y move the aim, in tiles.
 */
const PEOPLE = [1060, 596]; // 11,232 tiles, about what a phone has. PHOTO in src/main.ts must match, or the numbers in the text are wrong
const PHOTOS = {
  chip: { id: 'wonder', q: 0.56, cam: { near: 0.74, pitch: 0.82, yaw: 0.34, y: 2 } },
  zeta: { id: 'wonder', q: 0.92, cam: { near: 0.74, pitch: 1, x: 2, y: -3 } },
  helix: { id: 'medicine', bay: 1500, cam: { pitch: 0.42, yaw: 1.28, near: 0.78 } },
  out: { id: 'escape', q: 0.55, cam: { near: 0.88, x: 3, y: 1 } },
  shut: { id: 'escape', q: 0.92, cam: { near: 0.9, x: 2 } },
  work: { id: 'people', q: 0.56, size: PEOPLE, cam: { near: 0.66, pitch: 0.95, y: -2 } },
  few: { id: 'people', q: 0.92, size: PEOPLE, cam: { near: 0.86 } },
  spiral: { id: 'loop', bay: 640, age: 6.4, cam: { pitch: 0.55, yaw: -0.3, near: 0.8 } },
  scores: { id: 'silent', bay: 560, age: 7, cam: { pitch: 0.36, yaw: -0.1, near: 0.95 } },
  edge: { id: 'singularity', q: 0.31, cam: { near: 0.52, x: 6 } },
  mind: { id: 'singularity', q: 0.57 },
  alone: { id: 'singularity', q: 0.77 },
  shelter: { id: 'singularity', q: 0.98, cam: { near: 0.88 } },
  wafer: { id: 'power', bay: 800, t: 12.5, cam: { pitch: 0.66, yaw: 0.42, near: 0.78 } },
  waves: { id: 'locks', bay: 900, cam: { pitch: 0.86, yaw: 0.12, near: 0.7 } },
  jobs: { id: 'jobs', bay: 760, age: 7, cam: { pitch: 0.7, yaw: 0.26, near: 1.16, y: 1 } },
  race: { id: 'endings', q: 0.56, cam: { near: 0.72, x: -14, y: -6 } },
  slow: { id: 'endings', q: 0.94, cam: { near: 0.52, x: 34, y: -8 } },
};
const SIZE = [960, 540];

/** The words are hidden, not removed: a scene still needs their boxes to frame its picture. */
const CSS = `
.bar, .bay-note, .pins, .skip, .photo, .chapter .sheet, .act-stage::before, .act-stage::after { display: none !important; }
.act h2, .act .step { position: absolute !important; inset: 0 auto auto 0 !important; width: 1px !important; height: 1px !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; font-size: 0 !important; opacity: 0 !important; }
.act-copy { padding: 0 !important; }
.chapter { display: block !important; min-height: 0 !important; }
.chapter .bay { height: var(--bay, 540px) !important; padding: 0 !important; }`;

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PHOTOS);
const unknown = names.filter((n) => !PHOTOS[n]);
if (unknown.length) throw new Error(`No such photo: ${unknown.join(', ')}. There are: ${Object.keys(PHOTOS).join(', ')}`);
const out = process.env.OUT ?? new URL('../public/media/ai', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = process.env.CDP ? await chromium.connectOverCDP(process.env.CDP) : await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.addInitScript((css) => addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style');
  s.textContent = css;
  document.head.append(s);
}), CSS);
// ?shot stops the page's own clock and hands over the wall. A retake has the same framing; only what moves is caught at another moment
await page.goto('http://localhost:4173/ai/?shot');
await page.waitForFunction(() => document.documentElement.classList.contains('wall-on'));
await page.waitForTimeout(1000);
await page.evaluate(() => {
  const place = __wall.setPose.bind(__wall);
  window.cam = {};
  __wall.setPose = (p, about) => place({
    pitch: cam.pitch ?? p.pitch, yaw: cam.yaw ?? p.yaw, dist: p.dist * (cam.near ?? 1),
    tx: p.tx + (cam.x ?? 0) * __wall.T, ty: p.ty - (cam.y ?? 0) * __wall.T, tz: p.tz,
  }, about);
});

for (const name of names) {
  const photo = PHOTOS[name], [width, height] = photo.size ?? SIZE;
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(250);
  await page.evaluate(async ({ id, q, bay, age, t, cam: moved }) => {
    const frame = () => new Promise(requestAnimationFrame), section = document.getElementById(id);
    document.documentElement.style.setProperty('--bay', (bay ?? innerHeight) + 'px');
    window.cam = moved ?? {};
    // only this section's picture: the ones above and below it stay flat
    const own = __wall.slots.find((s) => s.el === section.querySelector('[data-wall]'));
    __wall.cover = (y) => (own && Math.abs(y - own.y - own.h / 2) < 2 ? 1 : 0);
    await frame();
    dispatchEvent(new Event('resize'));
    await frame();
    await frame();
    const el = q === undefined ? section.querySelector('.bay') : section;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) * (q ?? 0.5), behavior: 'instant' });
    await frame();
    __shot();
    if (!t && !age) return;
    if (t) __wall.t = t - 6;
    for (const s of __wall.slots) if (s.seen) s.born = t ? -1e3 : __wall.t - age;
    __wall.settle(__wall.y, 3);
  }, photo);
  const png = await sharp(await page.screenshot()).resize(1080, 608).png().toBuffer();
  await Promise.all([
    sharp(png).avif({ quality: 52, effort: 6 }).toFile(`${out}/${name}.avif`),
    sharp(png).webp({ quality: 74, effort: 6 }).toFile(`${out}/${name}.webp`),
  ]);
  const { channels } = await sharp(png).stats();
  console.log(name.padEnd(8), 'tone=#' + channels.slice(0, 3).map((c) => Math.round(c.mean).toString(16).padStart(2, '0')).join(''));
}
await context.close();
process.exit();

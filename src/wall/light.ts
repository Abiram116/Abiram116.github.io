import { Color, ColorManagement, Vector3 } from 'three';

// The shader writes these values straight to the screen so they match the CSS.
ColorManagement.enabled = false;

export interface Light { sun: Vector3; lit: Color; mid: Color; calm: Color; deep: Color; haze: Color }

const key = (sun: [number, number, number], lit: string, mid: string, calm: string, deep: string): Light => ({
  sun: new Vector3(...sun).normalize(), lit: new Color(lit), mid: new Color(mid), calm: new Color(calm), deep: new Color(deep), haze: new Color(calm),
});

/** One day, start of page to end; the AI story also goes through a night. White text on `calm` stays above 5:1 at every hour. */
export const DAY = {
  morning: key([-0.46, 0.62, 0.6], '#eaf5fc', '#86b9e0', '#1f6eae', '#0a3259'),
  noon: key([-0.12, 0.74, 0.64], '#f6fbfe', '#8dbde1', '#2271b0', '#0c3a66'),
  golden: key([0.42, 0.62, 0.52], '#fff0d6', '#8fb9dc', '#1f5c94', '#0b2a4e'),
  dusk: key([0.62, 0.52, 0.4], '#ffa566', '#a3607a', '#1b3766', '#091430'),
  night: key([-0.4, 0.66, 0.56], '#b4d2f3', '#46699c', '#10264a', '#040a1a'),
  /** for the black hole: a night with nothing in it */
  abyss: key([-0.5, 0.56, 0.6], '#a6c4ee', '#34568d', '#0a1631', '#02050e'),
  dawn: key([-0.66, 0.5, 0.42], '#ffe0bd', '#a9b6d6', '#2a5f98', '#0d2a51'),
};
export type Hour = keyof typeof DAY;

export function mixLight(a: Light, b: Light, k: number, out: Light): Light {
  out.sun.lerpVectors(a.sun, b.sun, k).normalize();
  for (const c of ['lit', 'mid', 'calm', 'deep', 'haze'] as const) out[c].copy(a[c]).lerp(b[c], k);
  return out;
}
export const emptyLight = (): Light => ({ sun: new Vector3(), lit: new Color(), mid: new Color(), calm: new Color(), deep: new Color(), haze: new Color() });

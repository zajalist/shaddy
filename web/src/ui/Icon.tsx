// Shaddy's own icon set: 24px grid, one stroke weight, built from arcs and
// curves, with an optional soft fill. One glyph per block where it helps,
// otherwise the glyph of the block's family.
import type { Block } from '../lang/stdlib';

type G = { d: string; f?: string };
const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const rr = (x: number, y: number, s: number, r = 1.5) => `M${x + r} ${y}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(s - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(s - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const FRAME = 'M5 4.500h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z';
const DROP = 'M12 3c4 4.5 6.5 7.8 6.5 11a6.5 6.5 0 0 1-13 0C5.5 10.8 8 7.5 12 3z';
const SUN = 'M12 2.500v2.500M12 19v2.500M2.5 12H5M19 12h2.500M5.3 5.300l1.8 1.800M16.9 16.900l1.8 1.800M5.3 18.700l1.8-1.800M16.9 7.100l1.8-1.8';
const STAR4 = 'M12 4c.8 4.5 3.2 7.2 8 8-4.8.8-7.2 3.5-8 8-.8-4.5-3.2-7.2-8-8 4.8-.8 7.2-3.5 8-8z';
const SPIN = 'M19.5 12a7.5 7.5 0 1 1-2.8-5.850M17.5 2.500v4h-4';
const WAVE = 'M3 12c3-10 6-10 9 0s6 10 9 0';
const HALF: G = { d: c(12, 12, 8.5), f: 'M12 3.500a8.5 8.5 0 0 1 0 17z' };
const SPARK: G = { d: 'M10 5c.6 3.5 2.4 5.4 6 6-3.6.6-5.4 2.5-6 6-.6-3.5-2.4-5.4-6-6 3.6-.6 5.4-2.5 6-6zM18 3.500c.3 1.5 1 2.2 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.3 2.2-1 2.5-2.500zM18.5 15.500c.2 1.2.8 1.8 2 2-1.2.2-1.8.8-2 2-.2-1.2-.8-1.8-2-2 1.2-.2 1.8-.8 2-2z', f: 'M10 5c.6 3.5 2.4 5.4 6 6-3.6.6-5.4 2.5-6 6-.6-3.5-2.4-5.4-6-6 3.6-.6 5.4-2.5 6-6z' };
const GRID: G = { d: 'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.3 4v16M14.7 4v16', f: 'M4 4h5.300v5.300H4zM9.3 9.300h5.400v5.400H9.300zM14.7 14.700H20V20h-5.300z' };
const TARGET: G = { d: c(12, 12, 8.5) + c(12, 12, 3.2), f: c(12, 12, 3.2) };
const MOVE = 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3';
const SPIRAL = 'M12 12c0-1.5 2.5-1.5 2.5.5s-2.5 4-5.5 2.5-4-6-.5-8.5 9-1.5 10.5 3-1 9.5-6 10.5';
const ZOOM = c(10.5, 10.5, 6.5) + 'M15.5 15.500L21 21M8 10.500h5M10.5 8v5';
const SUNG: G = { d: c(12, 12, 4) + SUN, f: c(12, 12, 4) };
const SPHERE: G = { d: c(12, 12, 8.5) + 'M3.5 12c0 3.2 17 3.2 17 0M12 3.500c-4.2 0-4.2 17 0 17', f: 'M12 3.500a8.5 8.5 0 0 1 0 17c-4.2 0-4.2-17 0-17z' };
const RING: G = { d: c(12, 12, 8.5) + c(12, 12, 4.5) };
const NOISE = 'M2.5 14c2-6 3.5-6 5 0s3 4 4.5-2 3-7 4.5-1 3 5 5-2';

const FAMILY: Record<string, G> = {
  Start: { d: c(12, 12, 6) + 'M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3', f: c(12, 12, 2.2) },
  Shape: { d: c(9.5, 9.5, 5.5) + rr(11, 11, 9, 2), f: rr(11, 11, 9, 2) },
  Pattern: { d: 'M3 7c3-3 6 3 9 0s6-3 9 0M3 12c3-3 6 3 9 0s6-3 9 0M3 17c3-3 6 3 9 0s6-3 9 0', f: 'M3 7c3-3 6 3 9 0s6-3 9 0v5c-3-3-6 3-9 0s-6-3-9 0z' },
  Light: SUNG,
  Color: { d: DROP + 'M9 14.500a3 3 0 0 0 3 3', f: DROP },
  Picture: { d: FRAME + 'M3 16c3-5 5.5-5 8-1.5 2.5 3 4.5 1 10-4.5' + c(8, 9, 1.5), f: 'M3 16c3-5 5.5-5 8-1.5 2.5 3 4.5 1 10-4.500v7.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  Buffer: { d: rr(3.5, 7.5, 13, 2.5) + 'M8 5h10.500a2 2 0 0 1 2 2v10.5', f: rr(3.5, 7.5, 13, 2.5) },
  Move: { d: 'M4 17c2-8 8-11 15-10M15.5 3.500L19.5 7l-3.8 3.8' },
  '3D shape': SPHERE,
  '3D space': { d: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9', f: 'M4 7.500l8 4.500v9l-8-4.500z' },
  Camera: { d: 'M2.5 12c4-7 15-7 19 0-4 7-15 7-19 0z' + c(12, 12, 3), f: c(12, 12, 3) },
  '3D light': { d: c(6, 6, 2.5) + c(15, 15, 6.5) + 'M10.3 19.500c1-5 4.2-8.2 9.2-9.2', f: 'M10.3 19.500c1-5 4.2-8.2 9.2-9.200a6.5 6.5 0 0 1-9.2 9.200z' },
  Math: { d: 'M4 19c3.5 0 2.5-14 6-14M4 11.500h7M14.5 9.500l5.5 6M20 9.500l-5.5 6' },
  Screen: { d: 'M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8 20.500c2.5-1.3 5.5-1.3 8 0M12 16.500v3', f: 'M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z' },
  Return: { d: 'M19 5v5a4 4 0 0 1-4 4H5M9 10l-4 4 4 4' },
  Code: { d: 'M9 4c-3 0-1.5 8-4.5 8 3 0 1.5 8 4.5 8M15 4c3 0 1.5 8 4.5 8-3 0-1.5 8-4.5 8' },
};

const BLOCK: Record<string, G> = {
  imageUV: { d: 'M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3', f: c(12, 12, 2.6) },
  Time: { d: c(12, 12, 8.5) + 'M12 7v5l3.5 2', f: c(12, 12, 8.5) },
  Mouse: { d: 'M5 4l5.5 15 2.3-6.200L19 10.500z', f: 'M5 4l5.5 15 2.3-6.200L19 10.500z' },
  Number: { d: 'M9 4L7 20M17 4l-2 16M4.5 9h15.500M4 15h15.5' },
  Colour: FAMILY.Color!, tint: FAMILY.Color!,
  Point: TARGET, hit: TARGET, hitPoint: TARGET,
  slide: FAMILY.Move!, move: { d: MOVE },
  rotate: { d: SPIN }, spin: { d: SPIN }, tumble: { d: SPIN }, tilt: { d: SPIN },
  zoom: { d: ZOOM }, dollyZoom: { d: ZOOM },
  tile: { d: rr(4, 4, 7) + rr(13, 4, 7) + rr(4, 13, 7) + rr(13, 13, 7), f: rr(4, 4, 7) + rr(13, 13, 7) },
  repeatFloor: { d: rr(4, 4, 7) + rr(13, 4, 7) + rr(4, 13, 7) + rr(13, 13, 7), f: rr(4, 4, 7) + rr(13, 13, 7) },
  swirl: { d: SPIRAL }, twist: { d: SPIRAL },
  ripple: { d: c(12, 12, 2) + 'M7.5 7.500a6.4 6.4 0 0 0 0 9M16.5 7.500a6.4 6.4 0 0 1 0 9M4.5 4.500a10.6 10.6 0 0 0 0 15M19.5 4.500a10.6 10.6 0 0 1 0 15', f: c(12, 12, 2) },
  wobble: { d: 'M3 8c3-4 6 4 9 0s6-4 9 0M3 16c3-4 6 4 9 0s6-4 9 0' },
  kaleidoscope: { d: 'M12 3l7.8 4.500v9L12 21l-7.8-4.500v-9zM12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9', f: 'M12 12L12 3l7.8 4.500zM12 12l-7.8 4.500L12 21z' },
  fisheye: { d: c(12, 12, 9) + 'M12 3c-5 3-5 15 0 18M12 3c5 3 5 15 0 18M3 12h18' },
  lensWarp: { d: c(12, 12, 9) + 'M12 3c-5 3-5 15 0 18M12 3c5 3 5 15 0 18M3 12h18' },
  circle: { d: c(12, 12, 8), f: c(12, 12, 8) },
  ring: RING, hollow: RING, neonRing: { d: c(12, 12, 8.5) + c(12, 12, 5.8) },
  box: { d: rr(5, 5, 14, 2), f: rr(5, 5, 14, 2) },
  star: { d: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z', f: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z' },
  segment: { d: 'M6.5 17.500l11-11' + c(5, 19, 2) + c(19, 5, 2), f: c(5, 19, 2) + c(19, 5, 2) },
  neonLine: { d: 'M5 17L17 5M7.5 20L20 7.5' },
  distanceTo: { d: c(5.5, 12, 2.2) + 'M9 12h11M16.5 8.500L20 12l-3.5 3.5', f: c(5.5, 12, 2.2) },
  depth: { d: c(5.5, 12, 2.2) + 'M9 12h11M16.5 8.500L20 12l-3.5 3.5', f: c(5.5, 12, 2.2) },
  smoothNoise: { d: NOISE }, bumps: { d: NOISE }, handheld: { d: 'M3 12c1.5-4 2.5 4 4 0s2.5-6 4 0 2.5 5 4 0 2.5-3 6 0' },
  fbm: { d: 'M7 18a4 4 0 0 1-.5-7.970A5.5 5.5 0 0 1 17 9.500a4.25 4.25 0 0 1 0 8.500z', f: 'M7 18a4 4 0 0 1-.5-7.970A5.5 5.5 0 0 1 17 9.500a4.25 4.25 0 0 1 0 8.500z' },
  cells: { d: 'M12 3.500l3.5 2v4L12 11.5 8.5 9.500v-4zM8 12l3.5 2v4L8 20l-3.5-2v-4zM16 12l3.5 2v4L16 20l-3.5-2v-4z', f: 'M12 3.500l3.5 2v4L12 11.5 8.5 9.500v-4z' },
  stripes: { d: 'M5 4v16M9.7 4v16M14.3 4v16M19 4v16' },
  scanlines: { d: FRAME + 'M6.5 9h11M6.5 12h11M6.5 15h11' },
  checker: { d: 'M4 4h16v16H4zM12 4v16M4 12h16', f: 'M4 4h8v8H4zM12 12h8v8h-8z' },
  glow: SUNG, glowMarch: SUNG, sunLight: SUNG, brightness: SUNG,
  softGlow: { d: c(12, 12, 3.5) + c(12, 12, 6.5) + c(12, 12, 9.5), f: c(12, 12, 3.5) },
  blur: { d: c(12, 12, 3.5) + c(12, 12, 6.5) + c(12, 12, 9.5), f: c(12, 12, 6.5) },
  lightRays: { d: 'M12 2v5.500M12 16.500V22M2 12h5.500M16.5 12H22M4.9 4.900l3.9 3.900M15.2 15.200l3.9 3.900M4.9 19.100l3.9-3.900M15.2 8.800l3.9-3.9', f: c(12, 12, 1.8) },
  flare: { d: STAR4 + 'M1.5 12h1.500M21 12h1.5', f: STAR4 },
  caustics: { d: 'M3 8c3-4 6 4 9 0s6-4 9 0M3 16c3-4 6 4 9 0s6-4 9 0M8 3c-4 3 4 6 0 9s-4 6 0 9M16 3c-4 3 4 6 0 9s-4 6 0 9' },
  aurora: { d: 'M4 5c2 3-2 6 0 9M9 4c2 4-2 8 0 13M14 5c2 3-2 7 0 11M19 4c2 4-2 7 0 10M3 20.500h18' },
  sparkles: SPARK, bloom: SPARK, shine: SPARK, sharpen: SPARK,
  pulse: { d: WAVE }, 'Sine wave': { d: WAVE }, 'Smooth step': { d: 'M3 18h4c5 0 5-12 10-12h4' },
  flicker: { d: 'M13 3L6 13.500h5.500L10.5 21 18 10h-5.500z', f: 'M13 3L6 13.500h5.500L10.5 21 18 10h-5.500z' },
  rainbow: { d: 'M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0' },
  colorSplit: { d: c(9, 10, 5.5) + c(15, 10, 5.5) + c(12, 15, 5.5) },
  gradient: { d: rr(4.5, 4.5, 15, 2.5), f: 'M5.5 18.500L18.5 5.500a2.5 2.5 0 0 1 1 2v9.500a2.5 2.5 0 0 1-2.5 2.500H7.500a2.5 2.5 0 0 1-2-1z' },
  Mix: { d: rr(4.5, 4.5, 15, 2.5), f: 'M5.5 18.500L18.5 5.500a2.5 2.5 0 0 1 1 2v9.500a2.5 2.5 0 0 1-2.5 2.500H7.500a2.5 2.5 0 0 1-2-1z' },
  'Mix colours': { d: rr(4.5, 4.5, 15, 2.5), f: 'M5.5 18.500L18.5 5.500a2.5 2.5 0 0 1 1 2v9.500a2.5 2.5 0 0 1-2.5 2.500H7.500a2.5 2.5 0 0 1-2-1z' },
  heat: { d: 'M12 3c1 4 5 5.5 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2.500C10.5 9 11 6 12 3z', f: 'M12 3c1 4 5 5.5 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2.500C10.5 9 11 6 12 3z' },
  addLight: { d: c(12, 12, 8.5) + 'M12 8v8M8 12h8' }, Add: { d: c(12, 12, 8.5) + 'M12 8v8M8 12h8' },
  screenBlend: { d: rr(4, 4, 11, 2) + rr(9, 9, 11, 2), f: rr(9, 9, 11, 2) }, posterize: { d: 'M4 19h4v-5h4V9h4V5h4', },
  contrast: HALF, grayscale: HALF, invert: HALF, threshold: HALF, rim: HALF, contactShade: HALF, saturation: HALF, duotone: HALF, hueShift: { d: c(12, 12, 8.5) + SPIN.replace('M19.5 12a7.5 7.5 0 1 1-2.8-5.85', '').replace('M17.5 2.500v4h-4', '') + 'M12 7.500a4.5 4.5 0 1 0 4.5 4.500M12 4.800v5.400l2.5-2.700z' },
  tonemap: { d: 'M3 19c7 0 9-3 11-8s3-6 7-6M3 5v14h18' },
  vignette: { d: FRAME + c(12, 12, 4.5) }, grain: { d: FRAME + 'M7.5 9h.01M12 8h.01M16.5 9.500h.01M8 13h.01M12.5 12.500h.01M16 14.500h.01M10 16h.01' },
  image: FAMILY.Picture!, trail: { d: c(17, 12, 4) + 'M3 9.500h8M2 12h8.500M3 14.500h8', f: c(17, 12, 4) }, smear: { d: 'M4 17c4 0 5-3 8-3s4 3 8 3M4 12c4 0 5-3 8-3s4 3 8 3M4 7c4 0 5-3 8-3s4 3 8 3' },
  sampleTex: { d: rr(4, 4, 16, 3) + c(12, 12, 3) + 'M12 4v5M12 15v5M4 12h5M15 12h5', f: c(12, 12, 3) }, edges: { d: 'M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3' + c(12, 12, 4) },
  pixelate: GRID, repeat: GRID,
  sdSphere: SPHERE, sdBox: FAMILY['3D space']!,
  sdTorus: { d: 'M12 6.500c5.2 0 9.5 2.5 9.5 5.500s-4.3 5.5-9.5 5.500S2.5 15 2.5 12 6.8 6.5 12 6.500zM8 11.500c1 1.7 7 1.7 8 0' },
  sdCapsule: { d: 'M12 3a4.5 4.5 0 0 1 4.5 4.500v9a4.5 4.5 0 0 1-9 0v-9A4.5 4.5 0 0 1 12 3z', f: 'M12 3a4.5 4.5 0 0 1 4.5 4.500v9a4.5 4.5 0 0 1-9 0v-9A4.5 4.5 0 0 1 12 3z' },
  sdFloor: { d: 'M2.5 18.500h19M5 13.500h14M7 9.500h10M12 9.500v9M7 9.500l-4.5 9M17 9.500l4.5 9' },
  join: { d: c(9, 12, 6) + c(15, 12, 6), f: c(9, 12, 6) + c(15, 12, 6) },
  melt: { d: 'M8 6c2.5 0 2.5 2 4 2s1.5-2 4-2a6 6 0 0 1 0 12c-2.5 0-2.5-2-4-2s-1.5 2-4 2A6 6 0 0 1 8 6z', f: 'M8 6c2.5 0 2.5 2 4 2s1.5-2 4-2a6 6 0 0 1 0 12c-2.5 0-2.5-2-4-2s-1.5 2-4 2A6 6 0 0 1 8 6z' },
  carve: { d: 'M14 4.500a8 8 0 1 0 5.5 5.5 4.5 4.5 0 0 1-5.5-5.500z', f: 'M14 4.500a8 8 0 1 0 5.5 5.5 4.5 4.5 0 0 1-5.5-5.500z' },
  overlap: { d: c(9, 12, 6) + c(15, 12, 6), f: 'M12 6.800a6 6 0 0 1 0 10.400a6 6 0 0 1 0-10.400z' },
  orbit: { d: c(12, 12, 3.5) + 'M3 15c-1.5-2.5 4-7 10-9s9-.5 8 3-4 7-10 9-7 .5-8-3z', f: c(12, 12, 3.5) },
  dolly: { d: 'M3 18h18M6.5 18v-2.500M12 18v-2.500M17.5 18v-2.500M4.5 9h13M14 5.500L17.5 9 14 12.5' },
  crane: { d: 'M5 20.500V8l12-3.500M17 4.500v5' + c(17, 12.5, 3), f: c(17, 12.5, 3) },
  cameraRay: { d: 'M4 7.500h9a2 2 0 0 1 2 2V11l5-3v8l-5-3v1.500a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z', f: 'M4 7.500h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z' },
  raymarch: { d: 'M3 19.500L20.5 5' + c(6.3, 16.7, 3.3) + c(11.4, 12.5, 2.4) + c(15.2, 9.4, 1.7) + c(17.9, 7.2, 1), f: c(6.3, 16.7, 3.3) },
  normalAt: { d: 'M3 18.500c5-5 13-5 18 0M12 14.700V4M8.5 7.500L12 4l3.5 3.5' },
  lamp: { d: 'M9.5 18h5M10.5 21h3M8.5 14.500a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v1.500h-5v-1.500c0-.8-.4-1.5-1-2z', f: 'M8.5 14.500a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v1.500h-5v-1.500c0-.8-.4-1.5-1-2z' },
  softShadow: { d: c(11, 9.5, 6) + 'M13 20.500c4.4 0 8-1 8-2.300s-3.6-2.2-8-2.2-8 .9-8 2.2 3.6 2.3 8 2.300z', f: 'M13 20.500c4.4 0 8-1 8-2.300s-3.6-2.2-8-2.2-8 .9-8 2.2 3.6 2.3 8 2.300z' },
  fog: { d: 'M4 8h10M17.5 8H20M3 12h4M10.5 12H21M5 16h12' }, lightHaze: { d: 'M4 8h10M17.5 8H20M3 12h4M10.5 12H21M5 16h12' },
  sky: { d: 'M2.5 19c6-3.5 13-3.5 19 0M8.5 13a2.8 2.8 0 0 1 .3-5.6 4 4 0 0 1 7.6 1 2.3 2.3 0 0 1 0 4.600z', f: 'M8.5 13a2.8 2.8 0 0 1 .3-5.6 4 4 0 0 1 7.6 1 2.3 2.3 0 0 1 0 4.600z' },
  Power: FAMILY.Math!,
};
export const blockIconKey = (b: Block) => b.name || b.label;

export function BlockIcon({ cat, name, size = 20 }: { cat: string; name?: string; size?: number; bare?: boolean }) {
  const g = (name && BLOCK[name]) || FAMILY[cat] || FAMILY.Math!;
  return (
    <svg className="glyph" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5} data-cat={cat} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {g.f && <path className="glyph-fill" d={g.f} stroke="none" />}
      <path d={g.d} />
    </svg>
  );
}

// The Shaddy mark: an eight-point khatam star modelled as a low pyramid, lit
// from the upper left, with the light snapped to four flat bands and an ink
// outline. That snapping is cel shading, done the way a shader would do it.
const BANDS = ['#4a1418', '#b5382f', '#e08a3c', '#f6c98f', '#fff7ec'];
const INK = '#2a0c0e';
function star() {
  const R = 14.2, r = R * 0.62, h = 7, cx = 16, cy = 16;
  const L = [-0.52, -0.62, 0.59];
  const P = (a: number, rad: number): [number, number] => [rad * Math.cos(a), rad * Math.sin(a)];
  const facets: { d: string; fill: string }[] = []; const rim: string[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const T = P(a, R);
    for (const side of [-1, 1]) {
      const V = P(a + (side * Math.PI) / 8, r);
      // normal of the triangle (apex, tip, valley), flipped to face the viewer
      let n = [T[1] * -h - -h * V[1], -h * V[0] - T[0] * -h, T[0] * V[1] - T[1] * V[0]];
      if (n[2]! < 0) n = n.map((x) => -x);
      const len = Math.hypot(n[0]!, n[1]!, n[2]!);
      const lit = (n[0]! * L[0]! + n[1]! * L[1]! + n[2]! * L[2]!) / len;
      const band = lit > 0.86 ? 4 : lit > 0.7 ? 3 : lit > 0.5 ? 2 : lit > 0.3 ? 1 : 0;
      const f = (q: [number, number]) => `${(cx + q[0]).toFixed(2)} ${(cy + q[1]).toFixed(2)}`;
      facets.push({ d: `M${cx} ${cy}L${f(T)}L${f(V)}z`, fill: BANDS[band]! });
    }
    const f = (q: [number, number]) => `${(cx + q[0]).toFixed(2)} ${(cy + q[1]).toFixed(2)}`;
    rim.push(f(P(a - Math.PI / 8, r)), f(T));
  }
  return { facets, rim: 'M' + rim.join('L') + 'z' };
}
const STAR = star();
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d={STAR.rim} fill={INK} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      {STAR.facets.map((f, i) => <path key={i} d={f.d} fill={f.fill} stroke={f.fill} strokeWidth={0.35} strokeLinejoin="round" />)}
    </svg>
  );
}

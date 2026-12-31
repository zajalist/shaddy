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
  Cinema: { d: FRAME + 'M3 8h18M7 4v4M12 4v4M17 4v4M10 11l5 3-5 3z' },
  Field: { d: 'M3 7q4-5 9 0t9 0M3 12q4-5 9 0t9 0M3 17q4-5 9 0t9 0' },
  Print: { d: 'M3 11l8-8M3 17L17 3M5 21L21 5M11 21l10-10M17 21l4-4' },
  Optics: { d: 'M3 19L12 4l9 15zM2 12h9l11-3M11 12l11 2M11 12l11 5' },
  Warp: { d: SPIRAL },
  Surface: { d: 'M2 9l10-5 10 5-10 5zM2 13l10 5 10-5M2 17l10 5 10-5' },
  Wipe: { d: rr(3,3,18,3)+'M15 3L9 21M12 12h8M17 9l3 3-3 3' },
  Start: { d: c(12, 12, 6) + 'M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3', f: c(12, 12, 2.2) },
  Shape: { d: c(9.5, 9.5, 5.5) + rr(11, 11, 9, 2), f: rr(11, 11, 9, 2) },
  Pattern: { d: 'M3 7c3-3 6 3 9 0s6-3 9 0M3 12c3-3 6 3 9 0s6-3 9 0M3 17c3-3 6 3 9 0s6-3 9 0', f: 'M3 7c3-3 6 3 9 0s6-3 9 0v5c-3-3-6 3-9 0s-6-3-9 0z' },
  Light: SUNG,
  Color: { d: DROP + 'M9 14.500a3 3 0 0 0 3 3', f: DROP },
  Picture: { d: FRAME + 'M3 16c3-5 5.5-5 8-1.5 2.5 3 4.5 1 10-4.5' + c(8, 9, 1.5), f: 'M3 16c3-5 5.5-5 8-1.5 2.5 3 4.5 1 10-4.500v7.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  Abstract: { d: SPIRAL + c(12, 12, 9.5), f: c(12, 12, 9.5) },
  Look: { d: FRAME + 'M12 4.5v15M15 8h3M15 12h3M15 16h3', f: 'M5 4.5h7v15H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z' },
  Buffer: { d: rr(3.5, 7.5, 13, 2.5) + 'M8 5h10.500a2 2 0 0 1 2 2v10.5', f: rr(3.5, 7.5, 13, 2.5) },
  Move: { d: 'M4 17c2-8 8-11 15-10M15.5 3.500L19.5 7l-3.8 3.8' },
  SDF: { d: c(12,12,9) + c(12,12,6) + c(12,12,3) },
  '3D shape': SPHERE,
  '3D space': { d: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9', f: 'M4 7.500l8 4.500v9l-8-4.500z' },
  Camera: { d: 'M2.5 12c4-7 15-7 19 0-4 7-15 7-19 0z' + c(12, 12, 3), f: c(12, 12, 3) },
  '3D light': { d: c(6, 6, 2.5) + c(15, 15, 6.5) + 'M10.3 19.500c1-5 4.2-8.2 9.2-9.2', f: 'M10.3 19.500c1-5 4.2-8.2 9.2-9.200a6.5 6.5 0 0 1-9.2 9.200z' },
  Math: { d: 'M4 19c3.5 0 2.5-14 6-14M4 11.500h7M14.5 9.500l5.5 6M20 9.500l-5.5 6' },
  Screen: { d: 'M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8 20.500c2.5-1.3 5.5-1.3 8 0M12 16.500v3', f: 'M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z' },
  Return: { d: 'M19 5v5a4 4 0 0 1-4 4H5M9 10l-4 4 4 4' },
  Code: { d: 'M9 4c-3 0-1.5 8-4.5 8 3 0 1.5 8 4.5 8M15 4c3 0 1.5 8 4.5 8-3 0-1.5 8-4.5 8' },
};

// A pattern keeps its silhouette across print, lighting and compositing.
const patterns: Record<string, string> = {
  Agate: 'M4 16C0 7 11 0 18 5S20 22 11 21Q6 21 4 16ZM8 14C5 8 15 4 17 11S10 19 8 14Z',
  Dunes: 'M2 14Q9 2 22 10M2 18Q14 10 22 14M9 20Q17 16 22 18',
  Silkfolds: 'M4 21C18 14 0 7 11 3M10 21C24 14 6 7 17 3M16 21Q23 16 19 10',
  Marbling: SPIRAL+'M3 6Q8 0 17 3',
  Chladni: rr(3,3,18)+'M3 3Q12 12 3 21M21 3Q12 12 21 21M3 3Q12 12 21 3M3 21Q12 12 21 21',
  Vortex: SPIRAL,
  Petals: c(12,7,4)+c(7,12,4)+c(12,17,4)+c(17,12,4),
  Honeycomb: 'M6 8l6-4 6 4v8l-6 4-6-4zM6 8L2 6M18 8l4-2M6 16l-4 2M18 16l4 2',
  Scales: 'M2 5q5 11 10 0 5 11 10 0M2 12q5 11 10 0 5 11 10 0M7 17q5 9 10 0',
  Voronoi: 'M3 5l9-2 8 5 1 10-8 3-10-6zM3 5l8 6 9-3M11 11l2 10',
  Pebbles: c(8,9,5)+c(17,6,3)+c(15,16,5)+c(6,18,2),
  Bark: 'M4 3l2 8-2 10M11 3L9 14l3 7M16 3l-2 6 3 8M21 5l-2 6 2 10',
  Quilt: rr(3,3,18)+'M12 3v18M3 12h18M6 6l3 3M15 15l3 3M6 18l3-3M15 9l3-3',
  Twill: 'M4 6h16M4 12h16M4 18h16M6 3v6M6 15v6M12 9v6M18 3v6M18 15v6',
  Truchet: rr(3,3,18)+'M3 12q9 0 9-9M12 21q0-9 9-9',
  Parquet: 'M3 9l9-6 9 6M3 15l9-6 9 6M3 21l9-6 9 6',
  Dragonskin: 'M3 3l3 9 6-9 6 9 3-9M3 12l3 9 6-9 6 9 3-9',
  Woodcut: 'M3 8Q9 0 16 6T21 19M3 15Q9 2 15 14T21 21M5 21Q10 11 12 19',
  Terrain: 'M2 19L9 5l5 8 3-5 5 11zM6 11l3 2 3-3',
  Ridgeline: 'M2 17l4-9 5 4 4-8 7 13M4 20h16',
  Frost: 'M12 2v20M3 7l18 10M3 17L21 7M8 4l4 4 4-4M8 20l4-4 4 4',
  Solarwind: 'M2 16q4-11 14-7t4-5M2 20q7-9 15-6t3 6',
  Nebula: 'M6 18a4 4 0 0 1 0-8 6 6 0 0 1 12-1 5 5 0 0 1 0 10z'+c(12,13,2),
  Raindrops: DROP,
  River: 'M6 3C20 8 0 14 13 21M12 3C26 8 6 14 19 21',
  Plumes: 'M5 20C0 13 14 8 8 3M11 21C6 14 20 9 14 4M17 21Q14 17 20 10',
  Oscilloscope: 'M2 12h4l3-9 5 18 3-9h5',
  Chase: c(12,12,9)+'M12 3v9l7-5',
  Lenticular: 'M4 3q5 9 0 18M9 3q5 9 0 18M14 3q5 9 0 18M19 3q5 9 0 18',
  Knot: c(12,8,5)+c(8,15,5)+c(16,15,5),
  Starmap: SPARK.d,
  Rain: 'M6 3L3 12M12 3L6 21M18 3l-6 18M21 12l-3 9',
  Voronoiweb: 'M3 3l18 18M3 21L21 3M12 2v20M2 12h20M5 12l7-7 7 7-7 7z',
  Interlace: 'M2 7c8-12 12 22 20 10M2 17C10 29 14-5 22 7',
  Rippletank: c(8,12,6)+c(16,12,6)+c(8,12,2)+c(16,12,2),
  Labyrinth: 'M3 20V3h18v18H8V8h8v8h-4v-4',
  Sunflower: c(12,12,4)+'M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3',
  Cutglass: 'M3 9l5-5h8l5 5-9 12zM3 9h18M8 4l4 17 4-17',
  Paper: 'M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h6',
  Kiln: 'M12 2Q2 13 6 18T18 18Q22 13 12 2ZM12 12Q5 21 12 21T12 12Z',
};
const patternKeys = Object.keys(patterns).sort((a,b) => b.length-a.length);
const BLOCK: Record<string, G> = {
  // light
  laser: { d: 'M3 20L21 4M15.5 4H21v5.5', f: 'M3 20L19 3l3 3z' },
  laserFan: { d: 'M12 21L3.5 5M12 21L9 3M12 21l3-18M12 21l8.5-16', f: 'M12 21L9 3h6z' },
  lightCone: { d: 'M12 3L5 18.500M12 3l7 15.500M5 18.500c0 3 14 3 14 0s-14-3-14 0z', f: 'M12 3L5 18.500c0 3 14 3 14 0z' },
  poolOfLight: { d: 'M12 3v5M7 4.500l2 4M17 4.500l-2 4M3 16c0 5 18 5 18 0s-18-5-18 0z', f: 'M3 16c0 5 18 5 18 0s-18-5-18 0z' },
  starburst: { d: STAR4 + 'M6.5 6.500l2.5 2.500M17.5 6.500L15 9M6.5 17.500L9 15M17.5 17.500L15 15', f: STAR4 },
  crossFlare: { d: STAR4 + c(12, 12, 8.5), f: STAR4 },
  anamorphic: { d: 'M1.5 12h21' + 'M7 12c2-4 8-4 10 0-2 4-8 4-10 0z', f: 'M7 12c2-4 8-4 10 0-2 4-8 4-10 0z' },
  bokeh: { d: c(8.5, 9, 5.5) + c(16.5, 13, 4.5) + c(9, 18.5, 2.5), f: c(8.5, 9, 5.5) + c(9, 18.5, 2.5) },
  prism: { d: 'M10 5l7 13H3zM2 13l5-1.500M14 11.500L22 9M15 14l7-.5M16 16l6 1.5', f: 'M10 5l7 13H3z' },
  halo: { d: 'M3 17a9 9 0 0 1 18 0M6 17a6 6 0 0 1 12 0' + c(12, 17, 2), f: c(12, 17, 2) },
  lightLeak: { d: FRAME + 'M8 4.500c3 5-2 9 1 15', f: 'M5 4.500h3c3 5-2 9 1 15H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z' },
  rainbowDust: SPARK, lightShafts: { d: 'M9 3L3 17M14 3L8 20M19 3l-6 17M21.5 8L18 17', f: 'M9 3L3 17l5 3L14 3z' },
  // abstract
  ribbons: { d: 'M2 9c5-7 8 7 13 2s5-4 7-3M2 13c5-7 8 7 13 2s5-4 7-3M2 17c5-7 8 7 13 2s5-4 7-3', f: 'M2 9c5-7 8 7 13 2s5-4 7-3v4c-2-1-2-2-7 3s-8-9-13-2z' },
  portal: { d: c(12, 12, 3) + 'M5.5 9a7 7 0 0 1 9.5-3.300M18.5 15a7 7 0 0 1-9.5 3.300M2.5 14a10 10 0 0 0 6 7.300M21.5 10a10 10 0 0 0-6-7.3', f: c(12, 12, 3) },
  shockRings: { d: c(12, 12, 2.5) + c(12, 12, 6) + c(12, 12, 10), f: c(12, 12, 2.5) },
  electricOrb: { d: c(12, 12, 8.5) + 'M13 6l-4 6h5l-3 6', f: c(12, 12, 8.5) },
  liquidLight: { d: DROP + 'M8.5 15c2-3 4 2 7-1', f: DROP },
  colorClouds: { d: c(9, 9, 5.5) + c(16, 13, 5) + c(9, 17, 3.5), f: c(9, 9, 5.5) + c(16, 13, 5) },
  neonTunnel: { d: rr(2.5, 2.5, 19, 3) + rr(6.5, 6.5, 11, 2) + rr(10, 10, 4, 1), f: rr(6.5, 6.5, 11, 2) },
  blackHole: { d: c(12, 12, 4) + 'M8.5 10C3 11 1.5 13.5 3 15c2.5 2.5 17 .5 18.5-3.5.8-2-3-2.5-6-2', f: c(12, 12, 4) },
  swarm: { d: c(6, 8, 1.6) + c(12, 5, 1.2) + c(17, 9, 2) + c(9, 14, 2.2) + c(16, 16, 1.5) + c(5, 19, 1.2) + c(12, 20, 1), f: c(17, 9, 2) + c(9, 14, 2.2) },
  neonFractal: { d: c(12, 12, 9) + c(12, 7.5, 4.5) + c(12, 16.5, 4.5) + c(12, 7.5, 1.8) + c(12, 16.5, 1.8), f: c(12, 7.5, 4.5) + c(12, 16.5, 4.5) },
  silk: { d: 'M4 4c6 3-2 10 3 16M10 3c6 4-2 11 3 18M16 4c6 3-1 10 4 16', f: 'M4 4c6 3-2 10 3 16l6 1C8 14 16 7 10 3z' },
  warpSpeed: { d: 'M9.5 9.500L4 4M14.5 9.500L20 4M9.5 14.500L4 20M14.5 14.500L20 20M12 8V2.500M12 21.500V16M8 12H2.500M21.5 12H16', f: c(12, 12, 2) },
  lissajous: { d: 'M12 12C8 5 3 5 3 12s5 7 9 0 9-7 9 0-5 7-9 0z', f: 'M12 12C8 5 3 5 3 12s5 7 9 0z' },
  interference: { d: c(8, 12, 2.5) + c(16, 12, 2.5) + c(8, 12, 5.5) + c(16, 12, 5.5), f: c(8, 12, 2.5) + c(16, 12, 2.5) },
  moire: { d: 'M4 4v16M8 4v16M12 4v16M16 4v16M20 4v16M6 4L2.5 20M11 4L7.5 20M16 4l-3.5 16M21 4l-3.5 16' },
  wireWorld: { d: 'M2 17c4-6 6 1 10-4s6-3 10-1M2 21c4-5 6 1 10-3s6-2 10-1M5 15v5M12 13v5M19 11.500V17M2 8c4 5 6-1 10 3s6 1 10-1' },
  veins: { d: 'M12 21v-6M12 15c-4-1-6-4-7-9M12 15c4-1 6-4 7-9M12 15V4M8 11.500C5 12 4 13 3 15M16 11.500c3 .5 4 1.5 5 3.5' },
  iris: { d: c(12, 12, 9) + c(12, 12, 3.5) + 'M12 3v3.500M12 17.500V21M3 12h3.500M17.5 12H21M5.6 5.600l2.5 2.500M15.9 15.900l2.5 2.500M5.6 18.400l2.5-2.500M15.9 8.100l2.5-2.5', f: c(12, 12, 9) },
  lightHall: { d: 'M4 3v18M8 5v14M16 5v14M20 3v18M12 9v6', f: 'M4 3h4v18H4zM16 3h4v18h-4z' },
  burningSun: { d: c(12, 12, 6) + 'M8 11c2-2 3 1 5-1M9 15c2-1 3 1 6-1M12 2.500c1 1-1 2 0 3M12 18.500c1 1-1 2 0 3M2.5 12c1-1 2 1 3 0M18.5 12c1-1 2 1 3 0', f: c(12, 12, 6) },
  flame: { d: 'M12 2.500c1 4 6 6 6 11.500a6 6 0 0 1-12 0c0-2.5 1.5-3.5 2-5.5 1 .5 1.5 1.5 2 2.5 1-2 2.5-4.5 2-8.500z', f: 'M12 2.500c1 4 6 6 6 11.500a6 6 0 0 1-12 0c0-2.5 1.5-3.5 2-5.5 1 .5 1.5 1.5 2 2.5 1-2 2.5-4.5 2-8.500z' },
  lightning: { d: 'M13 2.500L5.5 13H11l-1 8.500L18 10h-5.500z', f: 'M13 2.500L5.5 13H11l-1 8.500L18 10h-5.500z' },
  // looks
  ledWall: { d: [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => c(5.5 + x * 6.5, 5.5 + y * 6.5, 2.2))).join(''), f: [0, 1, 2].map((y) => c(5.5, 5.5 + y * 6.5, 2.2) + c(18.5, 5.5 + y * 6.5, 2.2)).join('') },
  zoomStreaks: { d: FRAME + 'M12 12L5.5 7M12 12l6.5-5M12 12l-6.5 5M12 12l6.5 5', f: 'M12 12L5.5 7v10zM12 12l6.5-5v10z' },
  outlineGlow: { d: 'M12 4a3 3 0 0 1 1.5 5.600C17 10.5 17.5 14 17.5 19h-11c0-5 .5-8.5 4-9.400A3 3 0 0 1 12 4zM3 19c0-5 .5-8 3-10M21 19c0-5-.5-8-3-10', f: 'M12 4a3 3 0 0 1 1.5 5.600C17 10.5 17.5 14 17.5 19h-11c0-5 .5-8.5 4-9.400A3 3 0 0 1 12 4z' },
  xray: { d: 'M12 3v18M12 6c-6-1-8 2-8 4M12 6c6-1 8 2 8 4M12 10.500c-5-1-7 1.5-7 3.500M12 10.500c5-1 7 1.5 7 3.500M12 15c-3.5-1-5 1-5 3M12 15c3.5-1 5 1 5 3' },
  pixelSort: { d: 'M4 4v9M7.2 4v15M10.4 4v7M13.6 4v17M16.8 4v10M20 4v14M3 4h18', f: 'M5.6 4h3.200v15H5.600zM12 4h3.200v17H12z' },
  brushStrokes: { d: 'M20.5 3.500c-5 2-9 6-11 10l2.5 2.500c4-2 7-7 8.5-12.500zM9 14c-3 0-3.5 2-3.5 4 0 1.5-1 2-2.5 2.5 4 1 8.5 0 8.5-4z', f: 'M9 14c-3 0-3.5 2-3.5 4 0 1.5-1 2-2.5 2.5 4 1 8.5 0 8.5-4z' },
  symbols: { d: c(6, 6, 1.5) + 'M15 6h6M18 3v6M6 14l4 4-4 4-4-4z' + rr(14.5, 14.5, 7, 1.5), f: rr(14.5, 14.5, 7, 1.5) + 'M6 14l4 4-4 4-4-4z' },
  scribble: { d: 'M3 7c6-5 8-3 3 2S4 17 11 9s8-4 3 3-5 9 1 4 7-3 5 1' },
  sift: { d: 'M12 3l9 4.5-9 4.5-9-4.500zM3 12l9 4.5 9-4.500M3 16.500L12 21l9-4.5', f: 'M12 3l9 4.5-9 4.5-9-4.500z' },
  motionStudy: { d: rr(3, 3, 9, 1) + c(16.5, 15.5, 5) + 'M12 12l1 1M3 21h6M3 18v3', f: c(16.5, 15.5, 5) },
  rowDither: { d: 'M3 6h7M13 6h8M3 12h4M10 12h11M3 18h10M16 18h5' }, dither: GRID,
  thermal: { d: 'M10 4a2 2 0 0 1 4 0v9.500a4.5 4.5 0 1 1-4 0zM12 9v8M17 5h3M17 9h2', f: 'M10 9h4v4.500a4.5 4.5 0 1 1-4 0z' },
  oneColor: { d: DROP, f: DROP }, cutOut: { d: FRAME + c(12, 12, 4.5), f: c(12, 12, 4.5) },
  glitchBlocks: { d: 'M3 5h11v4H3zM9 10h12v4H9zM5 15h10v4H5z', f: 'M9 10h12v4H9z' },
  burst: { d: 'M12 2l2 6 5.5-3.500L17 10l5 2-5 2 2.5 5.500L14 16l-2 6-2-6-5.5 3.500L7 14l-5-2 5-2-2.5-5.500L10 8z', f: 'M12 2l2 6 5.5-3.500L17 10l5 2-5 2 2.5 5.500L14 16l-2 6-2-6-5.5 3.500L7 14l-5-2 5-2-2.5-5.500L10 8z' },
  filmDust: { d: FRAME + 'M8 8c1 2 0 3 1 5M15 9l1.5 2M12 15c1-1 2 0 3-1' },
  // the rest
  ribbedGlass: { d: rr(3.5, 3.5, 17, 2.5) + 'M8 3.500v17M12 3.500v17M16 3.500v17', f: 'M8 3.500h4v17H8z' },
  mirrorAll: { d: 'M12 3v18M3 12h18M5 9V5h4M19 9V5h-4M5 15v4h4M19 15v4h-4' }, tunnel: { d: c(12, 12, 9.5) + c(12, 12, 5.5) + c(12, 12, 2), f: c(12, 12, 5.5) }, flow: { d: 'M3 8c5-4 7 3 12 0 4-2 3-5 1-5s-2 3 0 3M3 13c6-4 9 3 15 0M3 18c5-3 7 2 11 0' },
  ink: { d: DROP + 'M9 14c2 2 4-2 6 0', f: DROP }, livingPattern: { d: c(7, 7, 3.5) + c(17, 8, 2.5) + c(9, 17, 2.5) + c(17, 17, 3.5), f: c(7, 7, 3.5) + c(17, 17, 3.5) }, videoFeedback: { d: rr(3, 3, 18, 3) + rr(6.5, 6.5, 11, 2) + rr(9.5, 9.5, 5, 1), f: rr(9.5, 9.5, 5, 1) },
  sdGyroid: { d: c(12, 12, 9) + 'M4 9c5-4 5 5 9 1s5 0 7 1M5 16c4-4 6 3 9 0s4-1 5 0', f: c(12, 12, 9) }, sdCrystal: { d: 'M12 2.500l6 7.5-6 11.500L6 10zM6 10h12M12 2.500l-2 7.5 2 11.5 2-11.500z', f: 'M12 2.500L6 10h12z' }, sdBulb: { d: c(12, 13, 5.5) + c(12, 5.5, 2) + c(5, 9.5, 2) + c(19, 9.5, 2) + c(6, 18.5, 1.8) + c(18, 18.5, 1.8), f: c(12, 13, 5.5) },
  fractalFold: { d: 'M12 3L3 19h18zM7.5 11h9L12 19z', f: 'M7.5 11h9L12 19z' }, mirror: { d: 'M3 20h18M5 5l7 14 7-14M15.5 5H19v3.5' }, glassBend: { d: 'M3 12h18M6 3l6 9 2.5 9', f: 'M3 12h18v8H3z' }, studioLights: { d: 'M4 4h16l-3 6H7zM12 10v11M8 21h8', f: 'M4 4h16l-3 6H7z' }, iridescence: { d: c(12, 12, 8.5) + 'M6 8c4-2 8-2 12 0M4 13c5-2 11-2 16 0', f: c(12, 12, 8.5) }, stageBeam: { d: 'M9 3h6v4H9zM10 7L5 20M14 7l5 13M5 20h14', f: 'M10 7L5 20h14L14 7z' }, plasmaVolume: { d: c(12, 12, 8.5) + 'M7 14c2-6 4 2 6-3s3 1 4 0', f: c(12, 12, 8.5) },
  spectrum: { d: 'M4 5v14M8 5v14M12 5v14M16 5v14M20 5v14', f: 'M8 5h8v14H8z' }, thinFilm: { d: c(12, 12, 8.5) + 'M8 7a6.5 6.5 0 0 0-2 4M16 17a6.5 6.5 0 0 0 2-4', f: c(12, 12, 8.5) }, filmic: { d: 'M3 19c7 0 7-13 18-14M3 5v14h18' }, halftone: { d: c(6, 6, 3) + c(14, 6, 2.2) + c(20, 6, 1.2) + c(6, 14, 2.2) + c(14, 14, 1.6) + c(6, 20.5, 1.2), f: c(6, 6, 3) + c(14, 6, 2.2) },
  Bass: { d: c(12, 12, 9) + c(12, 12, 3.5), f: c(12, 12, 9) }, 'Middle notes': { d: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' }, Treble: { d: 'M3 12h3l2-7 3 14 3-11 2 4h5' }, Loudness: { d: 'M4 9.500v5h4l5 4v-13l-5 4zM16 9a4 4 0 0 1 0 6M18.5 6.500a8 8 0 0 1 0 11', f: 'M4 9.500v5h4l5 4v-13l-5 4z' },

  imageUV: { d: 'M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3', f: c(12, 12, 2.6) },
  Time: { d: c(12, 12, 8.5) + 'M12 7v5l3.5 2', f: c(12, 12, 8.5) },
  Mouse: { d: 'M5 4l5.5 15 2.3-6.200L19 10.500z', f: 'M5 4l5.5 15 2.3-6.200L19 10.500z' },
  Number: { d: 'M9 4L7 20M17 4l-2 16M4.5 9h15.500M4 15h15.5' },
  Colour: FAMILY.Color!, tint: FAMILY.Color!,
  Point: TARGET, hit: TARGET, hitPoint: TARGET,
  slide: FAMILY.Move!, move: { d: MOVE },
  textureSource: { d: FRAME + 'M4 17l6-6 4 4 2-2 5 4' + c(15,9,2) },
  fxSilverBloom: { d: SPARK.d + c(10,11,8) }, fxGoldDust: { d: c(7,7,3)+c(16,14,5)+c(6,18,2)+c(18,5,1) },
  fxEclipse: { d: c(12,12,8)+c(14,10,6) }, fxFrond: { d: 'M4 21L19 4Q3 3 5 19Q20 20 19 4M10 14V8M10 14h6' },
  rotate: { d: SPIN },
  spin: { d: 'M12 2v20M18 6C24 9 21 15 12 15S0 9 6 6M5 2l2 4-4 1' + c(12, 10, 2) },
  tumble: { d: 'M2 12h20M6 6C9 0 15 3 15 12S9 24 6 18M2 19l4-2 1 4' + c(10, 12, 2) },
  tilt: { d: 'M3 16l18-8M4 20h16M9 20l3-7 3 7M5 5l4-2-1 4M3 12Q3 6 8 4' },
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
  contrast: HALF, grayscale: HALF, invert: HALF, threshold: HALF, rim: HALF, contactShade: HALF, saturation: HALF, duotone: HALF, hueShift: { d: c(12, 12, 8.5) + 'M12 7.500a4.5 4.5 0 1 0 4.5 4.500M12 4.800v5.400l2.5-2.700z' },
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
  const pattern = name?.startsWith('fx') && patternKeys.find(k => name.startsWith(k, 2));
  const g: G = (pattern && { d: patterns[pattern]! }) || (name && BLOCK[name]) || FAMILY[cat] || FAMILY.Math!;
  return (
    <svg className="glyph" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5} data-cat={cat} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {g.f && <path className="glyph-fill" d={g.f} stroke="none" />}
      <path d={g.d} />
    </svg>
  );
}

// The Shaddy mark: an eight-point star, each point split into a lit half and
// a shaded half. Two flat tones, nothing else: the simplest picture of shading.
function star() {
  const R = 15, r = R * 0.56, c = 16;
  const at = (a: number, rad: number) => `${(c + rad * Math.cos(a)).toFixed(3)} ${(c + rad * Math.sin(a)).toFixed(3)}`;
  const rim: string[] = []; let lit = '';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    rim.push(at(a - Math.PI / 8, r), at(a, R));
    lit += `M${c} ${c}L${at(a - Math.PI / 8, r)}L${at(a, R)}z`;
  }
  return { rim: 'M' + rim.join('L') + 'z', lit };
}
const STAR = star();
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d={STAR.rim} fill="#e08a3c" />
      <path d={STAR.lit} fill="#fff7ec" />
    </svg>
  );
}

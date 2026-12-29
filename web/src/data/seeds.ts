// Shaders that ship with the site. Supabase rows are added on top of these.
export interface Shader { id: string; title: string; author: string; code: string; layout?: Layout }
export type Layout = Record<string, { x: number; y: number }>;

const M = (body: string) => `void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n${body}}\n`;

export const STARTER = M(`  vec2 uv = screenUV(fragCoord);
  float light = glow(uv, 0.05);
  vec3 col = tint(light, vec3(1.0, 0.6, 0.2));
  fragColor = vec4(col, 1.0);
`);

export const SEEDS: Shader[] = [
  { id: 'trails', title: 'Light trails', author: 'shaddy', code: `// Buffer A: an extra picture other passes can read as iBufferA.
void bufferA(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = screenUV(fragCoord);
  vec2 spot = vec2(0.6 * sin(iTime * 1.3), 0.3 * sin(iTime * 2.1));
  float light = softGlow(slide(uv, spot), 0.05);
  vec3 fresh = tint(light, rainbow(iTime * 0.1));
  vec3 col = trail(iBufferA, fragCoord, fresh, 0.97);
  fragColor = vec4(col, 1.0);
}

` + M(`  vec3 lights = readBuffer(iBufferA, fragCoord);
  vec3 haze = blurBuffer(iBufferA, fragCoord, 14.0);
  vec3 col = tonemap(lights + haze * 0.6);
  fragColor = vec4(col, 1.0);
`) },
  { id: 'lanterns', title: 'Lantern field', author: 'shaddy', code: `// Your 3D world: how far point p is from the nearest shape.
float scene(vec3 p) {
  vec3 q = repeatFloor(p, 5.0);
  float d = sdSphere(q, 0.4);
  return d;
}

` + M(`  vec2 uv = screenUV(fragCoord);
  vec3 ro = orbit(iTime * 0.15, 9.0, 2.5);
  vec3 rd = cameraRay(uv, ro, vec3(0.0, 0.0, 0.0), 55.0);
  float light = glowMarch(ro, rd, 60.0, 0.3);
  vec3 col = tint(light, vec3(1.0, 0.5, 0.15));
  vec3 graded = tonemap(col);
  fragColor = vec4(graded, 1.0);
`) },
  { id: 'sunrise', title: 'Sunrise rays', author: 'shaddy', code: M(`  vec2 uv = screenUV(fragCoord);
  vec2 p = slide(uv, vec2(0.0, -0.2));
  float rays = lightRays(p, 14.0, 2.0, iTime * 0.5);
  float sun = glow(p, 0.06);
  vec3 warm = tint(rays + sun, vec3(1.0, 0.55, 0.2));
  vec3 dawn = gradient(uv.y + 0.5, vec3(0.25, 0.08, 0.2), vec3(0.02, 0.03, 0.12));
  vec3 col = tonemap(warm + dawn);
  fragColor = vec4(col, 1.0);
`) },
  { id: 'aurora', title: 'Aurora', author: 'shaddy', code: M(`  vec2 uv = screenUV(fragCoord);
  float curtain = aurora(uv, iTime);
  float high = aurora(uv * 1.4 + vec2(0.4, -0.15), iTime * 0.7);
  vec3 green = tint(curtain, vec3(0.2, 1.0, 0.5));
  vec3 violet = tint(high, vec3(0.5, 0.2, 1.0));
  float stars = sparkles(uv, 14.0, iTime);
  vec3 night = gradient(uv.y + 0.5, vec3(0.0, 0.03, 0.08), vec3(0.0, 0.0, 0.02));
  vec3 col = night + green + violet + vec3(stars * 0.6);
  fragColor = vec4(col, 1.0);
`) },
  { id: 'neon', title: 'Neon kaleidoscope', author: 'shaddy', code: M(`  vec2 uv = screenUV(fragCoord);
  vec2 p = kaleidoscope(uv, 6.0);
  vec2 q = slide(p, vec2(0.25, 0.0));
  float inner = neonRing(q, 0.15 + 0.05 * sin(iTime), 0.006);
  float outer = neonRing(uv, 0.32, 0.004);
  vec3 pink = tint(inner, vec3(1.0, 0.2, 0.6));
  vec3 blue = tint(outer, vec3(0.2, 0.5, 1.0));
  vec3 col = tonemap(pink + blue);
  fragColor = vec4(col, 1.0);
`) },
  { id: 'pool', title: 'Pool light', author: 'shaddy', code: M(`  vec2 uv = screenUV(fragCoord);
  vec2 p = ripple(uv, 0.02, 9.0, iTime);
  float light = caustics(p, 4.0, iTime);
  vec3 water = gradient(uv.y + 0.5, vec3(0.0, 0.25, 0.4), vec3(0.0, 0.5, 0.6));
  vec3 col = water + tint(light, vec3(0.8, 1.0, 0.9));
  fragColor = vec4(col, 1.0);
`) },
  { id: 'studio', title: 'Soft shadow studio', author: 'shaddy', code: `// Your 3D world: how far point p is from the nearest shape.
float scene(vec3 p) {
  float ball = sdSphere(move(p, vec3(-1.0, 0.0, 0.0)), 1.0);
  vec3 q = tumble(move(p, vec3(1.2, 0.1, 0.0)), iTime * 0.6);
  float donut = sdTorus(q, 0.8, 0.28);
  float shapes = melt(ball, donut, 0.3);
  float ground = sdFloor(p, -1.0);
  return join(shapes, ground);
}

` + M(`  vec2 uv = screenUV(fragCoord);
  vec3 ro = handheld(orbit(iTime * 0.2, 6.0, 2.0), iTime, 0.15);
  vec3 rd = cameraRay(uv, ro, vec3(0.0, -0.2, 0.0), 45.0);
  float t = raymarch(ro, rd, 0.1, 40.0);
  vec3 pos = hitPoint(ro, rd, t);
  vec3 n = normalAt(pos);
  vec3 sunDir = vec3(0.6, 0.8, 0.4);
  float sun = sunLight(n, sunDir) * softShadow(pos, sunDir, 10.0);
  float shade = contactShade(pos, n);
  vec3 lit = tint(sun, vec3(1.0, 0.85, 0.7)) + tint(shade * 0.25, vec3(0.4, 0.5, 0.8));
  vec3 col = fog(lit, t, 0.04, vec3(0.5, 0.6, 0.8));
  vec3 graded = pow(col, vec3(0.4545));
  fragColor = vec4(graded, 1.0);
`) },
  { id: 'tunnel', title: 'Ring tunnel', author: 'shaddy', code: `// Your 3D world: how far point p is from the nearest shape.
float scene(vec3 p) {
  vec3 q = vec3(p.x, p.y, mod(p.z, 2.0) - 1.0);
  float d = sdTorus(q.xzy, 1.5, 0.05);
  return d;
}

` + M(`  vec2 uv = tilt(screenUV(fragCoord), sin(iTime * 0.3) * 0.3);
  vec3 ro = vec3(0.3 * sin(iTime), 0.3 * cos(iTime * 0.7), -iTime * 2.0);
  vec3 rd = cameraRay(uv, ro, ro + vec3(0.0, 0.0, -1.0), 70.0);
  float light = glowMarch(ro, rd, 30.0, 0.12);
  vec3 col = tint(light, rainbow(iTime * 0.05 + light * 0.2));
  fragColor = vec4(tonemap(col), 1.0);
`) },
  { id: 'edge-glow', title: 'Photo: glowing edges', author: 'shaddy', code: M(`  vec2 uv = imageUV(fragCoord);
  vec3 photo = image(uv);
  vec3 lines = edges(uv, 4.0);
  vec3 neonLines = lines * vec3(0.2, 1.0, 0.9);
  vec3 dim = brightness(grayscale(photo), 0.25);
  vec3 col = dim + neonLines;
  fragColor = vec4(col, 1.0);
`) },
  { id: 'film', title: 'Photo: old film', author: 'shaddy', code: M(`  vec2 uv = imageUV(fragCoord);
  vec2 warped = lensWarp(uv, 0.15);
  vec3 photo = colorSplit(warped, 0.015);
  vec3 dreamy = photo + bloom(warped, 18.0, 0.55);
  vec3 toned = duotone(dreamy, vec3(0.08, 0.02, 0.2), vec3(1.0, 0.85, 0.6));
  vec3 mixed = mix(dreamy, toned, 0.5);
  vec3 grainy = grain(mixed, fragCoord, 0.08, iTime);
  vec3 col = vignette(grainy, fragCoord, 1.6);
  fragColor = vec4(col, 1.0);
`) },
];

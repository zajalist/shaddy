// Turns a document into something runnable: the user's code plus only the
// library blocks it actually uses.
import { parse, print, fns, idents, tokenize, type Doc, type Lang } from './lang';
import { BLOCKS, BY_NAME } from './stdlib';

const DEPS = new Map<string, string[]>();
for (const b of BLOCKS) if (b.src) DEPS.set(b.name, tokenize(b.src).filter((t) => t.t === 'id' && t.v !== b.name && (BY_NAME.has(t.v) || t.v === 'scene')).map((t) => t.v));

function used(doc: Doc): { blocks: string[]; scene: boolean } {
  const own = new Set(fns(doc).map((f) => f.name));
  const need = new Set<string>();
  let scene = false;
  const visit = (n: string) => {
    if (n === 'scene') { scene = true; return; }
    if (own.has(n) || need.has(n) || !BY_NAME.has(n)) return;
    need.add(n); DEPS.get(n)!.forEach(visit);
  };
  idents(doc).forEach(visit);
  // Definitions must come before their uses, wherever a block sits in the palette.
  const blocks: string[] = [];
  const place = (n: string) => { if (blocks.includes(n) || !need.has(n)) return; DEPS.get(n)!.forEach(place); blocks.push(n); };
  BLOCKS.forEach((b) => place(b.name));
  return { blocks, scene };
}

const DEFAULT_SCENE = 'float scene(vec3 p) { return length(p) - 1.0; }';
const libText = (names: string[], L: Lang) => names.map((n) => print(parse(BY_NAME.get(n)!.src!).doc, L).text.trimEnd()).join('\n');

const GLSL_HEAD = `#version 300 es
precision highp float;
uniform vec3 iResolution;
uniform float iTime;
uniform vec4 iMouse;
uniform int iFrame;
uniform vec4 iSound;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform sampler2D iChannel3;
uniform sampler2D iBufferA;
uniform sampler2D iBufferB;
uniform sampler2D iBufferC;
uniform sampler2D iBufferD;
out vec4 shaddyOut;`;
const glslMain = (entry: string, keepAlpha: boolean) => `void main() {
  vec4 c = vec4(0.0, 0.0, 0.0, 1.0);
  ${entry}(c, gl_FragCoord.xy);
  shaddyOut = ${keepAlpha ? 'c' : 'vec4(c.rgb, 1.0)'};
}`;
const GLSL_MAIN = glslMain('mainImage', false);

/** Which render passes a document defines: bufferA..bufferD, then the image. */
export function passNames(doc: Doc): string[] {
  const have = new Set(fns(doc).map((f) => f.name));
  return [...['A', 'B', 'C', 'D'].filter((l) => have.has('buffer' + l)), 'image'];
}

/** WebGL2 fragment shaders for the preview, one per pass. lineOffset maps GL error lines back to user lines. */
export function assemble(doc: Doc): { src: string; passes: { name: string; src: string }[]; lineOffset: number } {
  const u = used(doc);
  const hasScene = fns(doc).some((f) => f.name === 'scene');
  const head = [GLSL_HEAD, u.scene ? 'float scene(vec3 p);' : '', libText(u.blocks, 'glsl')].filter(Boolean).join('\n') + '\n';
  const body = head + print(doc, 'glsl').text + (u.scene && !hasScene ? DEFAULT_SCENE + '\n' : '');
  const passes = passNames(doc).map((name) => ({ name, src: body + (name === 'image' ? GLSL_MAIN : glslMain('buffer' + name, true)) + '\n' }));
  return { src: passes[passes.length - 1]!.src, passes, lineOffset: head.split('\n').length - 1 };
}

const HLSL_HEAD = `// Exported from Shaddy. Bind these however your engine expects.
float3 iResolution;
float iTime;
float4 iMouse;
int iFrame;
float4 iSound; // bass, mids, treble, loudness, each 0 to 1
sampler2D iChannel0, iChannel1, iChannel2, iChannel3;
sampler2D iBufferA, iBufferB, iBufferC, iBufferD; // render bufferA..D into these before the image
float mod(float x, float y) { return x - y * floor(x / y); }
float2 mod(float2 x, float y) { return x - y * floor(x / y); }
float3 mod(float3 x, float y) { return x - y * floor(x / y); }
float2 mod(float2 x, float2 y) { return x - y * floor(x / y); }
float3 mod(float3 x, float3 y) { return x - y * floor(x / y); }`;
const HLSL_MAIN = `float4 frag(float4 pos : SV_Position) : SV_Target {
  float4 c = float4(0.0, 0.0, 0.0, 1.0);
  mainImage(c, float2(pos.x, iResolution.y - pos.y));
  return float4(c.rgb, 1.0);
}`;

/** A complete, standalone file in either language. */
export function exportSource(doc: Doc, L: Lang): string {
  const u = used(doc);
  const hasScene = fns(doc).some((f) => f.name === 'scene');
  const proto = u.scene ? (L === 'hlsl' ? 'float scene(float3 p);' : 'float scene(vec3 p);') : '';
  const scene = u.scene && !hasScene ? print(parse(DEFAULT_SCENE).doc, L).text : '';
  return [L === 'hlsl' ? HLSL_HEAD : GLSL_HEAD, proto, libText(u.blocks, L), '', print(doc, L).text + scene, L === 'hlsl' ? HLSL_MAIN : GLSL_MAIN, ''].filter((x, i) => x || i === 3).join('\n');
}

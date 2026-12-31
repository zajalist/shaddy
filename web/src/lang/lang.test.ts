import { describe, expect, it } from 'vitest';
import { parse, print, parseExpr, printExpr, fns, type Lang } from './lang';
import { BLOCKS, BY_NAME, patterns } from './stdlib';
import { liveColors, previewNode, assemble, exportSource } from './build';
import { changePattern, addBlock, addBuffer, connect, duplicate, noteText, pullOut, removeNode, setNote, setSlot, shuffle, viewFn } from './graph';
import { STARTER } from '../data/seeds';
import { BUNDLED as SEEDS } from '../data/store';

const TRICKY = `#define TAU 6.28318
uniform float extra;
struct Ray { vec3 o; vec3 d; };
// a helper
vec3 pal(float t) {
  // note on a statement
  vec3 a = vec3(0.5);
  vec3 b = -a.xyz * (1.0 - t) - -0.5 + (t > 0.5 ? 1.0 : -(-2.0));
  float m = a.x < 0.0 || !(t >= 1.0) && t != 2.0 ? atan(a.y, a.x) : atan(t);
  mat2 r = mat2(1.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    if (i == 2) { continue; } else if (i > 2) b += vec3(float(i)) * atan(m, 1.0);
    b.x -= -1.0;
  }
  int k = 3;
  k++;
  b[0] *= 2.0;
  float c;
  c = mix(fract(m), mod(m, TAU), 0.5) + texture(iChannel0, a.xy).r;
  return a + b * c;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  fragColor = vec4(pal(extra), 1.0);
}
`;
const seed = (id: string) => SEEDS.find((s) => s.id === id)!.code;
const all = [...SEEDS.map((s) => s.code), STARTER, TRICKY, ...BLOCKS.filter((b) => b.src).map((b) => b.src!)];

describe('code <-> graph is a bijection', () => {
  it('canonical GLSL survives a round trip unchanged, in both directions', () => {
    for (const src of all) {
      const g1 = parse(src).doc;
      const text = print(g1).text;
      const g2 = parse(text).doc;
      expect(g2).toEqual(g1);
      expect(print(g2).text).toBe(text);
    }
  });
  it('the hosted shaders are already canonical', () => {
    for (const s of [...SEEDS.map((x) => x.code), STARTER]) expect(print(parse(s).doc).text).toBe(s);
  });
  it('GLSL -> graph -> HLSL -> graph -> GLSL is the identity', () => {
    for (const src of all) {
      const g = parse(src).doc;
      const hlsl = print(g, 'hlsl').text;
      const back = parse(hlsl, 'hlsl').doc;
      expect(back).toEqual(g);
      expect(print(back, 'hlsl').text).toBe(hlsl);
      expect(print(back).text).toBe(print(g).text);
    }
  });
  it('writes real HLSL names', () => {
    const h = print(parse(TRICKY).doc, 'hlsl').text;
    expect(h).toContain('float3 a = (float3)(0.5);');
    expect(h).toContain('atan2(a.y, a.x) : atan(t)');
    expect(h).toContain('lerp(frac(m), mod(m, TAU), 0.5) + tex2D(iChannel0, a.xy).r');
    expect(h).toContain('(float3)(float(i)) * atan2(m, 1.0)');
    expect(h).not.toMatch(/\bvec\d|\bmix\b|\bfract\b/);
  });
  it('expressions keep their exact structure', () => {
    for (const L of ['glsl', 'hlsl'] as Lang[])
      for (const e of ['a - (b - c)', 'a - b - c', '-(a + b) * -2.0', 'a * (b + c) / d', '(a ? b : c) ? d : e', '-(-x)', '!(-x)', 'v.xy[0]', 'f(g(1.0), -0.5).x']) {
        const ast = parseExpr(e, L)!;
        expect(parseExpr(printExpr(ast, L), L)).toEqual(ast);
      }
    expect(printExpr(parseExpr('((a)+(b))*c')!)).toBe('(a + b) * c');
  });
  it('spans point at the right statement', () => {
    const { doc, spans } = parse(seed('lanterns'));
    const main = fns(doc).find((f) => f.name === 'mainImage')!;
    const [s, e] = spans.get(main.body[1]!)!;
    expect(seed('lanterns').slice(s, e)).toBe('vec3 ro = orbit(iTime * 0.15, 9.0, 2.5);');
  });
});

describe('library', () => {
  it('every block has metadata for every argument', () => {
    for (const b of BLOCKS) if (b.src) for (const a of b.args) expect(a.def, `${b.name}.${a.name}`).toBeTruthy();
  });
  it('assembles only what is used, with dependencies first', () => {
    const { src } = assemble(parse(seed('lanterns')).doc);
    expect(src).toContain('float glowMarch(');
    expect(src).not.toContain('float caustics(');
    expect(src.indexOf('float scene(vec3 p);')).toBeLessThan(src.indexOf('float glowMarch('));
    expect(exportSource(parse(seed('aurora')).doc, 'hlsl')).toContain('float aurora(float2 p, float t)');
  });
});

describe('buffers', () => {
  it('builds one pass per buffer function, in order, then the image', () => {
    const { passes } = assemble(parse(seed('ink')).doc);
    expect(passes.map((p) => p.name)).toEqual(['A', 'image']);
    expect(passes[0]!.src).toContain('bufferA(c, gl_FragCoord.xy);');
    expect(passes[1]!.src).toContain('mainImage(c, gl_FragCoord.xy);');
    const hlsl = print(parse(seed('ink')).doc, 'hlsl').text;
    expect(hlsl).toContain('float3 old = ink(iBufferA, fragCoord, wind, 3.0, 0.99);');
  });
  it('adds buffers A to D and stays canonical', () => {
    let doc = parse(STARTER).doc;
    for (const l of ['A', 'B', 'C', 'D']) { const r = addBuffer(doc)!; expect(r.name).toBe('buffer' + l); doc = r.doc; }
    expect(addBuffer(doc)).toBeNull();
    expect(assemble(doc).passes.map((p) => p.name)).toEqual(['A', 'B', 'C', 'D', 'image']);
    expect(parse(print(doc).text).doc).toEqual(doc);
    expect(parse(print(doc, 'hlsl').text, 'hlsl').doc).toEqual(doc);
  });
});

describe('comments and helpers', () => {
  it('comments live in the code and survive both languages', () => {
    const doc = setNote(setNote(parse(STARTER).doc, 'mainImage', 1, 'A lamp in the middle. '.repeat(8)), 'mainImage', null, 'My first light');
    expect(print(doc).text).toContain('// My first light\nvoid mainImage');
    expect(parse(print(doc).text).doc).toEqual(doc);
    expect(parse(print(doc, 'hlsl').text, 'hlsl').doc).toEqual(doc);
    expect(noteText(fns(doc)[0]!.body[1]!.note)).toBe('A lamp in the middle. '.repeat(8).trim());
    expect(print(setNote(setNote(doc, 'mainImage', 1, ''), 'mainImage', null, '')).text).toBe(STARTER);
  });
  it('pulls an expression out, copies a block, shuffles sliders', () => {
    const doc = parse(STARTER.replace('glow(uv, 0.05)', 'glow(rotate(uv, 0.5), 0.05)')).doc;
    const slot = viewFn(fns(doc)[0]!).nodes[2]!.slots[0]!;
    const out = pullOut(doc, 'mainImage', 1, slot) as typeof doc;
    expect(print(out).text).toContain('vec2 rotate1 = rotate(uv, 0.5);\n  float light = glow(rotate1, 0.05);');
    expect(print(duplicate(doc, 'mainImage', 1) as typeof doc).text).toContain('float light2 = glow(rotate(uv, 0.5), 0.05);');
    for (const s of SEEDS) { const d = shuffle(parse(s.code).doc); expect(parse(print(d).text).doc).toEqual(d); }
  });
});

describe('graph edits', () => {
  it('views a function as nodes and wires', () => {
    const v = viewFn(fns(parse(STARTER).doc)[0]!);
    expect(v.nodes.map((n) => n.title)).toEqual(['Pixel', 'Screen position', 'Glow', 'Tint', 'Screen']);
    expect(v.wires.length).toBe(4);
  });
  it('edits stay inside the bijection', () => {
    let doc = parse(STARTER).doc;
    const added = addBlock(doc, 'mainImage', BY_NAME.get('lightRays')!);
    doc = added.doc;
    expect(print(doc).text).toContain('float lightRays1 = lightRays(uv, 12.0, 2.0, iTime);');
    doc = setSlot(doc, 'mainImage', 3, 'a1', { k: 'num', v: '9.0' });
    const c = connect(doc, 'mainImage', 'lightRays1', 1, 'a1');
    expect(typeof c).toBe('object');
    doc = c as typeof doc;
    expect(print(doc).text).toContain('float lightRays1 = lightRays(uv, 9.0, 2.0, iTime);\n  float light = glow(uv, lightRays1);');
    expect(connect(doc, 'mainImage', 'col', 1, 'a1', 'float')).toMatch(/needs a float/);
    doc = removeNode(doc, 'mainImage', 1);
    expect(print(doc).text).toContain('float light = glow(uv, 0.0);');
    expect(parse(print(doc).text).doc).toEqual(doc);
    const three = addBlock(parse(STARTER).doc, 'mainImage', BY_NAME.get('raymarch')!).doc;
    expect(fns(three)[0]!.name).toBe('scene');
    expect(parse(print(three).text).doc).toEqual(three);
  });
});

describe('studio blocks and live inspection', () => {
  it('keeps one palette item per effect and swaps fields without changing arguments', () => {
    for (const [name, variants] of patterns) {
      expect(BLOCKS.filter(b => b.treatment === name)).toHaveLength(1);
      const first = variants[0], last = variants.at(-1)!;
      const { doc } = addBlock(parse(STARTER).doc, 'mainImage', first);
      const changed = changePattern(doc, 'mainImage', fns(doc)[0].body.length - 2, last.name);
      expect(print(changed).text).toBe(print(doc).text.replace(first.name + '(', last.name + '('));
      expect(assemble(changed).src).toContain(last.name + '(');
    }
  });
  it('changes picker values without changing shader source or saved code', () => {
    const doc = parse(STARTER).doc;
    const a = liveColors(doc);
    const b = liveColors(parse(STARTER.replace('0.6, 0.2', '0.1, 0.9')).doc);
    expect(a.colors).toHaveLength(3);
    expect(a.colors).not.toEqual(b.colors);
    expect(assemble(a.doc).src).toBe(assemble(b.doc).src);
    expect(exportSource(doc, 'glsl')).not.toContain('shaddyLiveRGB');
  });
  it('has unique function names and usable default arguments', () => {
    const named = BLOCKS.filter(b => b.name);
    expect(new Set(named.map(b => b.name)).size).toBe(named.length);
    for (const b of named) for (const arg of b.args) expect(parseExpr(arg.def), b.name + '.' + arg.name).toBeTruthy();
  });
  it('cuts off downstream work without rewriting the saved program', () => {
    const doc = parse(STARTER).doc;
    const original = print(doc).text;
    const src = previewNode(doc, 'mainImage', 'light');
    expect(src).toContain('vec3(light)');
    expect(src).not.toContain('vec3 col =');
    expect(previewNode(doc, 'mainImage', 'removed')).toBeNull();
    expect(print(doc).text).toBe(original);
  });
  it('previews Screen from the current program after upstream edits', () => {
    const doc = parse(STARTER).doc;
    const changed = setSlot(doc, 'mainImage', 1, 'a1', parseExpr('0.24')!);
    const screen = previewNode(changed, 'mainImage', 'set:0', assemble(changed));
    expect(screen).toEqual(assemble(changed).src);
    expect(screen).not.toEqual(previewNode(doc, 'mainImage', 'set:0'));
    expect(screen).toContain('glow(uv, 0.24)');
  });
  it('distinguishes intermediate assignments from output writes', () => {
    const doc = parse('void mainImage(out vec4 c, in vec2 p) { float a = 0.1; a = 0.5; c = vec4(a); c.r = 1.0; }').doc;
    expect(previewNode(doc, 'mainImage', 'set:0')).toBeNull();
    expect(previewNode(doc, 'mainImage', 'set:1')).toEqual(assemble(doc).src);
    expect(previewNode(doc, 'mainImage', 'set:2')).toEqual(assemble(doc).src);
  });
  it('includes only the chosen effect and its dependencies', () => {
    const r = addBlock(parse(STARTER).doc, 'mainImage', BY_NAME.get('fxAgateGoldfoil')!);
    const src = previewNode(r.doc, 'mainImage', r.key);
    expect(src).toContain('float fxAgate(');
    expect(src).not.toContain('fxEclipse');
    expect(src).toContain('uniform sampler2D iChannel11;');
    expect(exportSource(r.doc,'hlsl')).toContain('iChannel11');
  });
});

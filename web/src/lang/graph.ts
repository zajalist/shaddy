// The graph is a *view* of a function body, plus edit operations that return
// a new document. Nothing here stores anything the code does not also say.
import { parse, parseExpr, printExpr, printStmt, fns, type Doc, type Expr, type Fn, type Stmt, type Lang } from './lang';
import { BLOCKS, BY_NAME, CAT_COLOR, CTOR_TITLE, SAMPLERS, argNames, type Block } from './stdlib';

export const NODE_W = 212, HEAD_H = 40, ROW_H = 28, LINE_H = 15, PAD = 8, GAP = 56;

export interface Slot {
  key: string; label: string; expr: Expr; text: string;
  kind: 'num' | 'color' | 'wire' | 'text' | 'self' | 'tex';
  type?: string; min?: number; max?: number; refs: string[];
}
export interface NodeV {
  key: string; idx: number; kind: Stmt['k'] | 'in';
  title: string; color: string; cat: string; icon: string; doc: string;
  outs: { name: string; type?: string }[]; slots: Slot[]; raw: string[]; note: string; h: number;
}
export interface Wire { from: string; port: number; to: string; slot: number; type?: string }

const OPNAME: Record<string, string> = { '+': 'Add', '-': 'Subtract', '*': 'Multiply', '/': 'Divide' };
const BUILTIN = new Set(['iTime', 'iResolution', 'iMouse', 'iFrame', 'iSound', ...SAMPLERS]);

function freeIds(e: Expr | null, out: string[] = []): string[] {
  if (!e) return out;
  switch (e.k) {
    case 'id': if (!out.includes(e.v)) out.push(e.v); break;
    case 'call': e.a.forEach((a) => freeIds(a, out)); break;
    case 'bin': freeIds(e.l, out); freeIds(e.r, out); break;
    case 'un': case 'post': case 'mem': freeIds(e.e, out); break;
    case 'idx': freeIds(e.e, out); freeIds(e.i, out); break;
    case 'tern': freeIds(e.c, out); freeIds(e.a, out); freeIds(e.b, out); break;
  }
  return out;
}
const rootId = (e: Expr): string | null => (e.k === 'id' ? e.v : e.k === 'mem' || e.k === 'idx' ? rootId(e.e) : null);
const isNum = (e: Expr) => e.k === 'num' && /^-?[\d.]+$/.test(e.v);

/** Names a statement writes. */
function writes(s: Stmt): string[] {
  if (s.k === 'let') return [s.id];
  if (s.k === 'set') { const r = rootId(s.target); return r ? [r] : []; }
  if (s.k === 'raw') {
    const out: string[] = [];
    s.toks.forEach((t, i) => { if (/^[A-Za-z_]\w*$/.test(t) && /^([-+*/%]?=|;)$/.test(s.toks[i + 1] ?? '') && !out.includes(t)) out.push(t); });
    return out;
  }
  return [];
}
const exprOf = (s: Stmt): Expr | null => (s.k === 'raw' ? null : s.e);

// Plain expressions that deserve the name of the palette block that makes them.
const FRIENDLY: Record<string, string> = { mix: 'Mix', smoothstep: 'Smooth step', sin: 'Sine wave', clamp: 'Clamp', pow: 'Power' };
const SOUND: Record<string, string> = { x: 'Bass', y: 'Middle notes', z: 'Treble', w: 'Loudness' };
function nameOf(e: Expr): string | undefined {
  if (e.k === 'call') return FRIENDLY[e.f];
  if (isNum(e)) return 'Number';
  const m = e.k === 'bin' && e.op === '*' ? e.l : e;
  if (m.k === 'id' && m.v === 'iTime') return 'Time';
  if (m.k === 'mem' && m.e.k === 'id' && m.e.v === 'iSound') return SOUND[m.m];
  return undefined;
}

function slotsOf(s: Stmt, L: Lang): { title: string; block?: Block; slots: Slot[] } {
  const e = exprOf(s); if (!e) return { title: s.k === 'ret' ? 'Return' : 'Code', slots: [] };
  const mk = (key: string, label: string, x: Expr, meta?: { type?: string; min?: number; max?: number; color?: boolean }): Slot => ({
    key, label, expr: x, text: printExpr(x, L), refs: [], type: meta?.type, min: meta?.min, max: meta?.max,
    kind: meta?.type === 'sampler2D' && x.k === 'id' && SAMPLERS.includes(x.v) ? 'tex' : isNum(x) ? 'num' : meta?.color && x.k === 'call' && x.f === 'vec3' && x.a.length === 3 && x.a.every(isNum) ? 'color' : x.k === 'id' ? 'wire' : 'text',
  });
  if (e.k === 'call') {
    const block = BY_NAME.get(e.f);
    const names = argNames(e.f, e.a.length);
    return { title: block?.label ?? nameOf(e) ?? CTOR_TITLE[e.f] ?? e.f, block, slots: e.a.map((a, i) => mk('a' + i, names?.[i] ?? String(i + 1), a, block?.args[i] ?? (s.k === 'let' && s.type === 'vec3' && e.f === 'mix' && i < 2 ? { color: true } : undefined))) };
  }
  if (e.k === 'bin' && OPNAME[e.op]) return { title: nameOf(e) ?? OPNAME[e.op]!, slots: [mk('l', 'a', e.l), mk('r', 'b', e.r)] };
  return { title: nameOf(e) ?? 'Value', slots: [mk('e', 'value', e, { color: true })] };
}

// Comments are the code's own // lines. On a node they read as one paragraph.
export const noteText = (n: string[]) => n.map((x) => x.trim()).filter(Boolean).join(' ');
const wrap = (text: string, width: number): string[] => {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/).filter(Boolean)) { if (line && line.length + 1 + w.length > width) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; }
  return line ? [...out, line] : out;
};
/** Height of a comment under a node; the wrap width is a safe estimate for the comment font. */
export const noteH = (t: string) => (t ? wrap(t, 29).length * 16 + 14 : 0);

export function nodeKey(body: Stmt[], idx: number): string {
  const s = body[idx]!;
  if (s.k === 'let') return s.id;
  let n = 0; for (let i = 0; i < idx; i++) if (body[i]!.k === s.k) n++;
  return `${s.k}:${n}`;
}

export function viewFn(fn: Fn, L: Lang = 'glsl'): { nodes: NodeV[]; wires: Wire[] } {
  const nodes: NodeV[] = []; const wires: Wire[] = [];
  const def = new Map<string, { key: string; port: number; type?: string }>();
  const ins = fn.params.filter((p) => !/\bout\b/.test(p.q));
  if (ins.length) {
    nodes.push({ key: 'in', idx: -1, kind: 'in', title: fn.name === 'mainImage' ? 'Pixel' : 'Inputs', color: CAT_COLOR.Start!, cat: 'Start', icon: '', doc: 'What this function is given.', outs: ins.map((p) => ({ name: p.name, type: p.type })), slots: [], raw: [], note: '', h: HEAD_H + ins.length * ROW_H + PAD });
    ins.forEach((p, i) => def.set(p.name, { key: 'in', port: i, type: p.type }));
  }
  fn.body.forEach((s, idx) => {
    const key = nodeKey(fn.body, idx);
    const { title, block, slots } = slotsOf(s, L);
    const w = writes(s);
    const out = fn.params.find((p) => /\bout\b/.test(p.q) && w.includes(p.name));
    const node: NodeV = {
      key, idx, kind: s.k, slots, raw: s.k === 'raw' ? printStmt(s, L).split('\n') : [], note: noteText(s.note),
      title: out ? (fn.name === 'mainImage' ? 'Screen' : 'Buffer output') : title,
      color: '',
      cat: out ? 'Screen' : s.k === 'ret' ? 'Return' : s.k === 'raw' ? 'Code' : block?.cat ?? 'Math',
      icon: block?.name ?? title,
      doc: block?.doc ?? '',
      outs: s.k === 'let' ? [{ name: s.id, type: s.type }] : s.k === 'ret' || out ? [] : w.slice(0, 1).map((name) => ({ name, type: def.get(name)?.type })),
      h: 0,
    };
    if (s.k === 'set' && (s.op !== '=' || s.target.k !== 'id')) {
      const r = rootId(s.target)!;
      node.slots.unshift({ key: 'self', label: `${printExpr(s.target, L)} ${s.op}`, expr: { k: 'id', v: r }, text: '', kind: 'self', refs: [r] });
    }
    for (const sl of node.slots) if (sl.kind !== 'self') sl.refs = freeIds(sl.expr).filter((n) => def.has(n));
    node.slots.forEach((sl, si) => sl.refs.forEach((n) => { const d = def.get(n)!; wires.push({ from: d.key, port: d.port, to: key, slot: si, type: d.type }); }));
    if (s.k === 'raw') {
      const seen = new Set<string>();
      for (const t of s.toks) if (def.has(t) && !seen.has(t) && !(w.includes(t) && !def.has(t))) { seen.add(t); const d = def.get(t)!; if (d.key !== key) wires.push({ from: d.key, port: d.port, to: key, slot: -1, type: d.type }); }
    }
    node.h = HEAD_H + node.slots.length * ROW_H + (node.raw.length ? Math.min(node.raw.length, 10) * LINE_H + 12 : 0) + PAD + noteH(node.note);
    nodes.push(node);
    for (const name of w) def.set(name, { key, port: 0, type: s.k === 'let' ? s.type : def.get(name)?.type });
  });
  return { nodes, wires };
}

/** Add the next free buffer pass (bufferA..D) before the image function. */
export function addBuffer(doc: Doc): { doc: Doc; name: string } | null {
  const have = new Set(fns(doc).map((f) => f.name));
  const letter = ['A', 'B', 'C', 'D'].find((l) => !have.has('buffer' + l)); if (!letter) return null;
  const name = 'buffer' + letter;
  const fn: Fn = { k: 'fn', type: 'void', name, note: [` Buffer ${letter}: an extra picture other passes can read as iBuffer${letter}.`],
    params: [{ q: 'out', type: 'vec4', name: 'fragColor' }, { q: 'in', type: 'vec2', name: 'fragCoord' }],
    body: [
      { k: 'let', id: 'uv', type: 'vec2', isConst: false, e: parseExpr('screenUV(fragCoord)')!, note: [] },
      { k: 'let', id: 'light', type: 'float', isConst: false, e: parseExpr('softGlow(uv, 0.2)')!, note: [] },
      { k: 'let', id: 'col', type: 'vec3', isConst: false, e: parseExpr('tint(light, vec3(1.0, 0.6, 0.2))')!, note: [] },
      { k: 'set', target: { k: 'id', v: 'fragColor' }, op: '=', e: parseExpr('vec4(col, 1.0)')!, note: [] },
    ] };
  const at = doc.items.findIndex((it) => it.k === 'fn' && it.name === 'mainImage');
  const items = [...doc.items]; items.splice(at < 0 ? items.length : at, 0, fn);
  return { doc: { items }, name };
}

export type Pos = Record<string, { x: number; y: number }>;
const ROW_GAP = 22, BAND_GAP = 48;

/** Left-to-right layout that wraps, like text, after `cols` columns. */
export function autoLayout(nodes: NodeV[], wires: Wire[], cols = Infinity): Pos {
  const col = new Map<string, number>();
  for (const n of nodes) col.set(n.key, Math.max(0, ...wires.filter((w) => w.to === n.key).map((w) => (col.get(w.from) ?? 0) + 1)));
  // A node with no inputs sits right before whatever first uses it, not at the far left.
  for (const n of nodes) if (n.kind !== 'in' && !wires.some((w) => w.to === n.key)) { const use = wires.filter((w) => w.from === n.key).map((w) => col.get(w.to)!); if (use.length) col.set(n.key, Math.max(0, Math.min(...use) - 1)); }
  const last = nodes[nodes.length - 1];
  if (last && !last.outs.length) col.set(last.key, Math.max(...col.values()));
  const out: Pos = {}; const depth = Math.max(0, ...col.values());
  let top = 0, bandH = 0;
  for (let c = 0; c <= depth; c++) {
    if (c && c % cols === 0) { top += bandH + BAND_GAP; bandH = 0; }
    // Order each column by where its inputs come from, so wires cross less.
    const pull = (n: NodeV) => { const ys = wires.filter((w) => w.to === n.key && out[w.from]).map((w) => out[w.from]!.y + w.port * ROW_H); return ys.length ? ys.reduce((x, y) => x + y, 0) / ys.length : Infinity; };
    let y = top;
    for (const n of nodes.filter((m) => col.get(m.key) === c).map((n) => [pull(n), n] as const).sort((x, z) => (x[0] === z[0] ? 0 : x[0] - z[0])).map(([, n]) => n)) { out[n.key] = { x: (c % cols) * (NODE_W + GAP), y }; y += n.h + ROW_GAP; }
    bandH = Math.max(bandH, y - top - ROW_GAP);
  }
  return out;
}

export function bounds(nodes: NodeV[], pos: Pos) {
  const x = Math.min(...nodes.map((n) => pos[n.key]!.x)), y = Math.min(...nodes.map((n) => pos[n.key]!.y));
  return { x, y, w: Math.max(...nodes.map((n) => pos[n.key]!.x)) + NODE_W - x, h: Math.max(...nodes.map((n) => pos[n.key]!.y + n.h)) - y };
}

/** The column count that lets the whole graph be shown largest in a w by h space. */
export function bestCols(nodes: NodeV[], wires: Wire[], w: number, h: number): number {
  let best = 3, top = 0;
  for (let c = 2; c <= 12 && nodes.length; c++) {
    const b = bounds(nodes, autoLayout(nodes, wires, c)); const k = Math.min(1, w / b.w, h / b.h);
    if (k >= top * 0.97) { best = c; top = Math.max(top, k); }
  }
  return best;
}

/** Saved positions win. A node without one goes beside its input, in the first free spot. */
export function positions(nodes: NodeV[], wires: Wire[], saved: Pos, cols: number): Pos {
  if (!nodes.some((n) => saved[n.key])) return autoLayout(nodes, wires, cols);
  const out: Pos = {};
  for (const n of nodes) if (saved[n.key]) out[n.key] = saved[n.key]!;
  for (const n of nodes) {
    if (out[n.key]) continue;
    const src = wires.filter((w) => w.to === n.key && out[w.from]).pop();
    const at = src ? { x: out[src.from]!.x + NODE_W + GAP, y: out[src.from]!.y } : { x: 0, y: 0 };
    while (nodes.some((m) => { const q = out[m.key]; return q && Math.abs(q.x - at.x) < NODE_W + 12 && at.y < q.y + m.h + 12 && q.y < at.y + n.h + 12; })) at.y += 14;
    out[n.key] = at;
  }
  return out;
}

type Pt = { x: number; y: number };
export const outPoint = (n: NodeV, q: Pt, port: number): Pt => ({ x: q.x + NODE_W, y: q.y + (n.kind === 'in' ? HEAD_H + port * ROW_H + ROW_H / 2 : HEAD_H / 2) });
export const curve = (a: Pt, b: Pt) => { const dx = Math.max(28, Math.abs(b.x - a.x) / 2); return `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`; };

function rounded(p: Pt[], r = 12): string {
  let d = `M${p[0]!.x} ${p[0]!.y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!];
    const la = Math.hypot(b.x - a.x, b.y - a.y), lc = Math.hypot(c.x - b.x, c.y - b.y), q = Math.min(r, la / 2, lc / 2);
    if (q < 0.5) continue;
    d += ` L${b.x - ((b.x - a.x) / la) * q} ${b.y - ((b.y - a.y) / la) * q} Q${b.x} ${b.y} ${b.x + ((c.x - b.x) / lc) * q} ${b.y + ((c.y - b.y) / lc) * q}`;
  }
  const e = p[p.length - 1]!; return `${d} L${e.x} ${e.y}`;
}

/** Wire paths: a simple curve when nothing is in the way, otherwise a route through free space. */
export function routeWires(nodes: NodeV[], wires: Wire[], pos: Pos): string[] {
  const rects = nodes.map((n) => ({ key: n.key, x: pos[n.key]!.x, y: pos[n.key]!.y, h: n.h }));
  const hits = (x0: number, x1: number, y0: number, y1: number, m: number) => rects.some((r) => x1 > r.x - m && x0 < r.x + NODE_W + m && y1 > r.y - m && y0 < r.y + r.h + m);
  const lanes: { from: string; x0: number; x1: number; y: number }[] = [];
  return wires.map((w) => {
    const si = nodes.findIndex((n) => n.key === w.from); const to = nodes.find((n) => n.key === w.to)!;
    const a = outPoint(nodes[si]!, pos[w.from]!, w.port); const q = pos[w.to]!;
    const b = { x: q.x, y: q.y + (w.slot < 0 ? HEAD_H / 2 : HEAD_H + w.slot * ROW_H + ROW_H / 2) };
    if (b.x - a.x >= 24) {
      const dx = Math.max(28, (b.x - a.x) / 2); let clear = true;
      for (let i = 1; i < 24 && clear; i++) {
        const t = i / 24, u = 1 - t;
        const x = u * u * u * a.x + 3 * u * u * t * (a.x + dx) + 3 * u * t * t * (b.x - dx) + t * t * t * b.x, y = (u * u * u + 3 * u * u * t) * a.y + (3 * u * t * t + t * t * t) * b.y;
        clear = !rects.some((r) => r.key !== w.from && r.key !== to.key && x > r.x - 3 && x < r.x + NODE_W + 3 && y > r.y - 3 && y < r.y + r.h + 3);
      }
      if (clear) return curve(a, b);
    }
    const nudge = ((si % 5) - 2) * 5; const xa = a.x + GAP / 2 + nudge, xb = b.x - GAP / 2 + nudge;
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    let best: number | null = null, cost = Infinity;
    const lo = Math.min(...rects.map((r) => r.y)) - 60, hi = Math.max(...rects.map((r) => r.y + r.h)) + 60;
    for (let y = lo; y <= hi; y += 4) {
      const c = Math.abs(y - a.y) + Math.abs(y - b.y); if (c >= cost) continue;
      if (hits(x0, x1, y, y, 9) || lanes.some((l) => l.from !== w.from && l.x0 < x1 && l.x1 > x0 && Math.abs(l.y - y) < 7)) continue;
      if (hits(xa, xa, Math.min(a.y, y), Math.max(a.y, y), 1) || hits(xb, xb, Math.min(b.y, y), Math.max(b.y, y), 1)) continue;
      cost = c; best = y;
    }
    if (best === null) return curve(a, b);
    lanes.push({ from: w.from, x0, x1, y: best });
    return rounded([a, { x: xa, y: a.y }, { x: xa, y: best }, { x: xb, y: best }, { x: xb, y: b.y }, b]);
  });
}

// ---- edits ----------------------------------------------------------------
const mapFn = (doc: Doc, name: string, f: (fn: Fn) => Fn): Doc => ({ items: doc.items.map((it) => (it.k === 'fn' && it.name === name ? f(it) : it)) });
const withExpr = (s: Stmt, e: Expr): Stmt => (s.k === 'raw' ? s : { ...s, e } as Stmt);

function setAt(e: Expr, key: string, v: Expr): Expr {
  if (key === 'e') return v;
  if (key === 'l' && e.k === 'bin') return { ...e, l: v };
  if (key === 'r' && e.k === 'bin') return { ...e, r: v };
  if (key[0] === 'a' && e.k === 'call') { const i = +key.slice(1); return { ...e, a: e.a.map((a, j) => (j === i ? v : a)) }; }
  return e;
}

export function setSlot(doc: Doc, fnName: string, idx: number, key: string, v: Expr): Doc {
  return mapFn(doc, fnName, (fn) => ({ ...fn, body: fn.body.map((s, i) => { const e = exprOf(s); return i === idx && e ? withExpr(s, setAt(e, key, v)) : s; }) }));
}

const zero = (type?: string): Expr => parseExpr(type === 'vec2' ? 'vec2(0.0, 0.0)' : type === 'vec3' ? 'vec3(0.0, 0.0, 0.0)' : type === 'vec4' ? 'vec4(0.0, 0.0, 0.0, 1.0)' : type === 'int' ? '0' : '0.0')!;

function scope(fn: Fn, before: number): Map<string, { type?: string; at: number }> {
  const m = new Map<string, { type?: string; at: number }>();
  fn.params.forEach((p) => { if (!/\bout\b/.test(p.q)) m.set(p.name, { type: p.type, at: -1 }); });
  fn.body.slice(0, before).forEach((s, i) => writes(s).forEach((n) => m.set(n, { type: s.k === 'let' ? s.type : m.get(n)?.type, at: i })));
  return m;
}

/** Wire variable `name` into a slot. Returns null (with a reason) if that is impossible. */
export function connect(doc: Doc, fnName: string, name: string, idx: number, key: string, want?: string): Doc | string {
  const fn = fns(doc).find((f) => f.name === fnName); if (!fn) return 'No such function';
  const all = scope(fn, fn.body.length).get(name);
  if (want && all?.type && want !== all.type) return `That needs a ${want}, but ${name} is a ${all.type}`;
  if (scope(fn, idx).has(name)) return setSlot(doc, fnName, idx, key, { k: 'id', v: name });
  // The source is defined later: move it up if everything it needs already exists.
  const j = fn.body.findIndex((s, i) => i >= idx && s.k === 'let' && s.id === name);
  if (j < 0 || j === idx) return 'A block cannot feed itself';
  const src = fn.body[j]!; const sc = scope(fn, idx);
  const locals = new Set(fn.body.flatMap(writes));
  if (freeIds(exprOf(src)).some((n) => locals.has(n) && !sc.has(n))) return 'That would make a loop';
  const body = fn.body.filter((_, i) => i !== j); body.splice(idx, 0, src);
  return setSlot(mapFn(doc, fnName, (f) => ({ ...f, body })), fnName, idx + 1, key, { k: 'id', v: name });
}

/** Replace a wire with a plain value. */
export function disconnect(doc: Doc, fnName: string, idx: number, slot: Slot): Doc {
  const fn = fns(doc).find((f) => f.name === fnName)!;
  const s = fn.body[idx]!; const e = exprOf(s);
  const block = e?.k === 'call' ? BY_NAME.get(e.f) : undefined;
  const meta = block?.args[+slot.key.slice(1)];
  const lit = meta && parseExpr(meta.def);
  const v = lit && !freeIds(lit).some((n) => !BUILTIN.has(n)) ? lit : zero(slot.type ?? meta?.type);
  return setSlot(doc, fnName, idx, slot.key, v);
}

export function removeNode(doc: Doc, fnName: string, idx: number): Doc {
  return mapFn(doc, fnName, (fn) => {
    const s = fn.body[idx]!;
    let body = fn.body.filter((_, i) => i !== idx);
    if (s.k === 'let') {
      const z = zero(s.type);
      const sub = (e: Expr): Expr => {
        switch (e.k) {
          case 'id': return e.v === s.id ? z : e;
          case 'call': return { ...e, a: e.a.map(sub) };
          case 'bin': return { ...e, l: sub(e.l), r: sub(e.r) };
          case 'un': case 'post': case 'mem': return { ...e, e: sub(e.e) };
          case 'idx': return { ...e, e: sub(e.e), i: sub(e.i) };
          case 'tern': return { ...e, c: sub(e.c), a: sub(e.a), b: sub(e.b) };
          default: return e;
        }
      };
      let live = true;
      body = body.map((t, i) => {
        if (i < idx || !live) return t;
        if (t.k === 'let' && t.id === s.id) { live = false; return { ...t, e: sub(t.e) }; }
        if (t.k === 'raw') return { ...t, toks: t.toks.flatMap((x) => (x === s.id ? ['(', ...printExpr(z).match(/[\w.]+|[(),]/g)!, ')'] : [x])) };
        return t.e ? withExpr(t, sub(t.e)) : t;
      });
    }
    return { ...fn, body };
  });
}

const RESERVED = new Set([...BLOCKS.map((b) => b.name), 'scene', 'mainImage', 'uv', 'p', 'col', 'color', 'mix', 'step', 'length', 'sin', 'cos', 'min', 'max', 'pow', 'abs', 'floor', 'fract', 'mod', 'dot', 'cross', 'clamp', 'sign', 'exp', 'log', 'sqrt', 'tan', 'atan', 'distance', 'reflect', 'normalize', 'smoothstep', 'texture', 'lerp', 'frac']);

/** Add a block to a function. Inputs are wired to the nearest thing that fits. */
export function addBlock(doc: Doc, fnName: string, block: Block): { doc: Doc; key: string } {
  let d = doc;
  if (block.src && /\bscene\(/.test(block.src) && !fns(d).some((f) => f.name === 'scene')) {
    const scene: Fn = { k: 'fn', type: 'float', name: 'scene', params: [{ q: '', type: 'vec3', name: 'p' }], note: [' Your 3D world: how far point p is from the nearest shape.'], body: [
      { k: 'let', id: 'd', type: 'float', isConst: false, e: parseExpr('sdSphere(p, 1.0)')!, note: [] }, { k: 'ret', e: { k: 'id', v: 'd' }, note: [] }] };
    d = { items: [scene, ...d.items] };
  }
  const fn = fns(d).find((f) => f.name === fnName)!;
  const last = fn.body[fn.body.length - 1];
  const outs = new Set(fn.params.filter((p) => /\bout\b/.test(p.q)).map((p) => p.name));
  const at = last && (last.k === 'ret' || writes(last).some((n) => outs.has(n))) ? fn.body.length - 1 : fn.body.length;
  const sc = scope(fn, at);
  const taken = new Set([...fn.params.map((p) => p.name), ...fn.body.flatMap(writes)]);
  let id = block.varName; for (let n = RESERVED.has(id) ? 1 : 2; taken.has(id) || RESERVED.has(id); n++) id = block.varName + n;
  let e: Expr;
  if (block.tpl) e = parseExpr(block.tpl)!;
  else e = { k: 'call', f: block.name, a: block.args.map((a): Expr => {
    const lit = parseExpr(a.def)!;
    if (lit.k !== 'id' || BUILTIN.has(lit.v)) return lit;
    if (sc.get(lit.v)?.type === a.type) return lit;
    const near = [...sc].filter(([, v]) => v.type === a.type).sort((x, y) => y[1].at - x[1].at)[0];
    return near ? { k: 'id', v: near[0] } : zero(a.type);
  }) };
  const s: Stmt = { k: 'let', id, type: block.type, isConst: false, e, note: [] };
  return { doc: mapFn(d, fnName, (f) => ({ ...f, body: [...f.body.slice(0, at), s, ...f.body.slice(at)] })), key: id };
}

/** Write a comment on a statement, or on the function itself when idx is null. */
export function setNote(doc: Doc, fnName: string, idx: number | null, text: string): Doc {
  const note = wrap(text, 56).map((l) => ' ' + l);
  return mapFn(doc, fnName, (fn) => (idx === null ? { ...fn, note } : { ...fn, body: fn.body.map((s, i) => (i === idx ? { ...s, note } : s)) }));
}

const freeName = (fn: Fn, want: string) => { const taken = new Set([...fn.params.map((p) => p.name), ...fn.body.flatMap(writes)]); let id = want; for (let n = RESERVED.has(id) ? 1 : 2; taken.has(id) || RESERVED.has(id); n++) id = want + n; return id; };

/** Turn an expression inside a slot into a block of its own, wired back in. */
export function pullOut(doc: Doc, fnName: string, idx: number, slot: Slot): Doc | string {
  const fn = fns(doc).find((f) => f.name === fnName)!; const e = slot.expr;
  const block = e.k === 'call' ? BY_NAME.get(e.f) : undefined;
  const type = block?.type ?? (e.k === 'call' && /^vec[234]$/.test(e.f) ? e.f : slot.type);
  if (!type || type === 'sampler2D') return 'This value cannot be its own block. Try it from the code.';
  const id = freeName(fn, block?.varName ?? slot.label.replace(/\W/g, '').replace(/^\d*$/, 'value'));
  const s: Stmt = { k: 'let', id, type, isConst: false, e, note: [] };
  return setSlot(mapFn(doc, fnName, (f) => ({ ...f, body: [...f.body.slice(0, idx), s, ...f.body.slice(idx)] })), fnName, idx + 1, slot.key, { k: 'id', v: id });
}

const renameExpr = (e: Expr, m: Map<string, string>): Expr => {
  const go = (x: Expr) => renameExpr(x, m);
  switch (e.k) {
    case 'id': return m.has(e.v) ? { ...e, v: m.get(e.v)! } : e;
    case 'call': return { ...e, a: e.a.map(go) };
    case 'bin': return { ...e, l: go(e.l), r: go(e.r) };
    case 'un': case 'post': case 'mem': return { ...e, e: go(e.e) };
    case 'idx': return { ...e, e: go(e.e), i: go(e.i) };
    case 'tern': return { ...e, c: go(e.c), a: go(e.a), b: go(e.b) };
    default: return e;
  }
};

/** Put statements into a function under fresh names. Wires between them stay between the copies. */
function insertCopies(doc: Doc, fnName: string, stmts: Stmt[], at: number): { doc: Doc; keys: string[] } {
  let fn = fns(doc).find((f) => f.name === fnName)!;
  const names = new Map<string, string>(); const keys: string[] = []; let idx = at;
  for (const s of stmts) {
    let copy: Stmt = s.k === 'raw' ? { ...s, toks: s.toks.map((t) => names.get(t) ?? t) } : s.k === 'set' ? { ...s, target: renameExpr(s.target, names), e: renameExpr(s.e, names) } : s.e ? withExpr(s, renameExpr(s.e, names)) : s;
    if (copy.k === 'let') { const id = freeName(fn, copy.id.replace(/\d+$/, '') || copy.id); names.set(copy.id, id); copy = { ...copy, id }; keys.push(id); }
    fn = { ...fn, body: [...fn.body.slice(0, idx), copy, ...fn.body.slice(idx)] }; idx++;
  }
  return { doc: mapFn(doc, fnName, () => fn), keys };
}

/** Copy blocks, right after the last of them. Only blocks that make a value can be copied. */
export function duplicate(doc: Doc, fnName: string, idxs: number[]): { doc: Doc; keys: string[]; from: string[] } | string {
  const body = fns(doc).find((f) => f.name === fnName)!.body;
  const lets = [...idxs].sort((a, b) => a - b).filter((i) => body[i]?.k === 'let');
  if (!lets.length) return 'Only blocks that make a value can be copied';
  const from = lets.map((i) => (body[i] as { id: string }).id);
  return { ...insertCopies(doc, fnName, lets.map((i) => body[i]!), lets[lets.length - 1]! + 1), from };
}

/** The clipboard holds plain code, so blocks can be pasted into any shader or any text editor. */
export const copyText = (doc: Doc, fnName: string, idxs: number[], L: Lang): string => {
  const body = fns(doc).find((f) => f.name === fnName)!.body;
  return [...idxs].sort((a, b) => a - b).map((i) => body[i]!).filter((s) => s?.k === 'let').map((s) => [...s.note.map((n) => '//' + n), printStmt(s, L)].join('\n')).join('\n');
};
export function pasteText(doc: Doc, fnName: string, text: string): { doc: Doc; keys: string[] } | string {
  const L: Lang = /\bfloat[234]\b/.test(text) ? 'hlsl' : 'glsl';
  let stmts: Stmt[];
  try { stmts = fns(parse(`void f() {\n${text}\n}`, L).doc)[0]?.body.filter((s) => s.k === 'let') ?? []; } catch { return 'That is not something I can turn into blocks'; }
  if (!stmts.length) return 'There are no blocks on the clipboard';
  const fn = fns(doc).find((f) => f.name === fnName)!; const outs = new Set(fn.params.filter((p) => /\bout\b/.test(p.q)).map((p) => p.name));
  const last = fn.body[fn.body.length - 1];
  return insertCopies(doc, fnName, stmts, last && (last.k === 'ret' || writes(last).some((n) => outs.has(n))) ? fn.body.length - 1 : fn.body.length);
}

/** Nudge every slider and colour in the program at random. Structure stays the same. */
export function shuffle(doc: Doc, rnd: () => number = Math.random): Doc {
  const FIXED = new Set(['near', 'far', 't', 'fade', 'cut', 'zoom']);
  const go = (e: Expr): Expr => {
    switch (e.k) {
      case 'call': {
        const args = BY_NAME.get(e.f)?.args;
        return { ...e, a: e.a.map((x, i): Expr => {
          const m = args?.[i];
          if (m && !FIXED.has(m.name) && m.min !== undefined && m.max !== undefined && isNum(x) && x.k === 'num') {
            const v = parseFloat(x.v) + (rnd() - 0.5) * 0.35 * (m.max - m.min);
            return { k: 'num', v: fmtNum(Math.min(m.max, Math.max(m.min + 0.02 * (m.max - m.min), v)), x.v) };
          }
          if (m?.color && x.k === 'call' && x.f === 'vec3' && x.a.length === 3 && x.a.every(isNum)) {
            const h = rnd(); const top = Math.max(...x.a.map((c) => (c.k === 'num' ? parseFloat(c.v) : 0)));
            return { ...x, a: [0, 1 / 3, 2 / 3].map((o): Expr => ({ k: 'num', v: (top * (0.5 + 0.5 * Math.cos(6.28318 * (h + o)))).toFixed(2) })) };
          }
          return go(x);
        }) };
      }
      case 'bin': return { ...e, l: go(e.l), r: go(e.r) };
      case 'un': case 'post': case 'mem': return { ...e, e: go(e.e) };
      case 'tern': return { ...e, a: go(e.a), b: go(e.b) };
      default: return e;
    }
  };
  return { items: doc.items.map((it) => (it.k === 'fn' ? { ...it, body: it.body.map((s) => (s.k === 'raw' || !s.e ? s : withExpr(s, go(s.e)))) } : it)) };
}

export const fmtNum = (v: number, like: string): string => {
  if (!like.includes('.')) return String(Math.round(v));
  const dec = Math.max(1, Math.min(4, (like.split('.')[1] ?? '').length || 1), Math.abs(v) < 1 ? 2 : 1);
  return v.toFixed(dec);
};

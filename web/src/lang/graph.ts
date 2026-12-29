// The graph is a *view* of a function body, plus edit operations that return
// a new document. Nothing here stores anything the code does not also say.
import { parseExpr, printExpr, printStmt, fns, type Doc, type Expr, type Fn, type Stmt, type Lang } from './lang';
import { BLOCKS, BY_NAME, CAT_COLOR, CTOR_TITLE, SAMPLERS, argNames, type Block } from './stdlib';

export const NODE_W = 236, HEAD_H = 50, ROW_H = 30, LINE_H = 15, PAD = 8;

export interface Slot {
  key: string; label: string; expr: Expr; text: string;
  kind: 'num' | 'color' | 'wire' | 'text' | 'self' | 'tex';
  type?: string; min?: number; max?: number; refs: string[];
}
export interface NodeV {
  key: string; idx: number; kind: Stmt['k'] | 'in';
  title: string; color: string; cat: string; icon: string; doc: string;
  outs: { name: string; type?: string }[]; slots: Slot[]; raw: string[]; h: number;
}
export interface Wire { from: string; port: number; to: string; slot: number; type?: string }

const OPNAME: Record<string, string> = { '+': 'Add', '-': 'Subtract', '*': 'Multiply', '/': 'Divide' };
const BUILTIN = new Set(['iTime', 'iResolution', 'iMouse', 'iFrame', ...SAMPLERS]);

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

function slotsOf(s: Stmt, L: Lang): { title: string; block?: Block; slots: Slot[] } {
  const e = exprOf(s); if (!e) return { title: s.k === 'ret' ? 'Return' : 'Code', slots: [] };
  const mk = (key: string, label: string, x: Expr, meta?: { type?: string; min?: number; max?: number; color?: boolean }): Slot => ({
    key, label, expr: x, text: printExpr(x, L), refs: [], type: meta?.type, min: meta?.min, max: meta?.max,
    kind: meta?.type === 'sampler2D' && x.k === 'id' && SAMPLERS.includes(x.v) ? 'tex' : isNum(x) ? 'num' : meta?.color && x.k === 'call' && x.f === 'vec3' && x.a.length === 3 && x.a.every(isNum) ? 'color' : x.k === 'id' ? 'wire' : 'text',
  });
  if (e.k === 'call') {
    const block = BY_NAME.get(e.f);
    const names = argNames(e.f, e.a.length);
    return { title: block?.label ?? CTOR_TITLE[e.f] ?? e.f, block, slots: e.a.map((a, i) => mk('a' + i, names?.[i] ?? String(i + 1), a, block?.args[i] ?? (s.k === 'let' && s.type === 'vec3' && e.f === 'mix' && i < 2 ? { color: true } : undefined))) };
  }
  if (e.k === 'bin' && OPNAME[e.op]) return { title: OPNAME[e.op]!, slots: [mk('l', 'a', e.l), mk('r', 'b', e.r)] };
  return { title: 'Value', slots: [mk('e', 'value', e, { color: true })] };
}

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
    nodes.push({ key: 'in', idx: -1, kind: 'in', title: fn.name === 'mainImage' ? 'Pixel' : 'Inputs', color: CAT_COLOR.Start!, cat: 'Start', icon: '', doc: 'What this function is given.', outs: ins.map((p) => ({ name: p.name, type: p.type })), slots: [], raw: [], h: HEAD_H + ins.length * ROW_H + PAD });
    ins.forEach((p, i) => def.set(p.name, { key: 'in', port: i, type: p.type }));
  }
  fn.body.forEach((s, idx) => {
    const key = nodeKey(fn.body, idx);
    const { title, block, slots } = slotsOf(s, L);
    const w = writes(s);
    const out = fn.params.find((p) => /\bout\b/.test(p.q) && w.includes(p.name));
    const node: NodeV = {
      key, idx, kind: s.k, slots, raw: s.k === 'raw' ? printStmt(s, L).split('\n') : [],
      title: out ? (fn.name === 'mainImage' ? 'Screen' : 'Buffer output') : title,
      color: '',
      cat: out ? 'Screen' : s.k === 'ret' ? 'Return' : s.k === 'raw' ? 'Code' : block?.cat ?? 'Math',
      icon: block?.name ?? '',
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
    node.h = HEAD_H + node.slots.length * ROW_H + (node.raw.length ? Math.min(node.raw.length, 10) * LINE_H + 12 : 0) + PAD;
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

/** Left-to-right layout for nodes that have no saved position. */
export function autoLayout(nodes: NodeV[], wires: Wire[]): Record<string, { x: number; y: number }> {
  const col = new Map<string, number>();
  for (const n of nodes) col.set(n.key, Math.max(0, ...wires.filter((w) => w.to === n.key).map((w) => (col.get(w.from) ?? 0) + 1)));
  const last = nodes[nodes.length - 1];
  if (last && !last.outs.length) col.set(last.key, Math.max(...col.values()));
  const y = new Map<number, number>(); const out: Record<string, { x: number; y: number }> = {};
  for (const n of nodes) { const c = col.get(n.key)!; const top = y.get(c) ?? 24; out[n.key] = { x: 24 + c * (NODE_W + 76), y: top }; y.set(c, top + n.h + 28); }
  return out;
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

export const fmtNum = (v: number, like: string): string => {
  if (!like.includes('.')) return String(Math.round(v));
  const dec = Math.max(1, Math.min(4, (like.split('.')[1] ?? '').length || 1), Math.abs(v) < 1 ? 2 : 1);
  return v.toFixed(dec);
};

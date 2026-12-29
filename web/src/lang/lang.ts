// The Shaddy language core: one document model (Doc), two text syntaxes
// (GLSL, HLSL). parse() and print() are inverse on canonical text, so the
// graph (a view of Doc) and the code are always the same program.

export type Lang = 'glsl' | 'hlsl';

export type Expr =
  | { k: 'num'; v: string }
  | { k: 'id'; v: string }
  | { k: 'call'; f: string; a: Expr[] }
  | { k: 'bin'; op: string; l: Expr; r: Expr }
  | { k: 'un'; op: string; e: Expr }
  | { k: 'post'; op: string; e: Expr }
  | { k: 'tern'; c: Expr; a: Expr; b: Expr }
  | { k: 'mem'; e: Expr; m: string }
  | { k: 'idx'; e: Expr; i: Expr };

export interface Param { q: string; type: string; name: string }

export type Stmt =
  | { k: 'let'; id: string; type: string; isConst: boolean; e: Expr; note: string[] }
  | { k: 'set'; target: Expr; op: string; e: Expr; note: string[] }
  | { k: 'ret'; e: Expr | null; note: string[] }
  | { k: 'raw'; toks: string[]; note: string[] };

export interface Fn { k: 'fn'; type: string; name: string; params: Param[]; body: Stmt[]; note: string[] }
export interface Top { k: 'top'; toks: string[]; pp: boolean; note: string[] }
export interface Doc { items: (Fn | Top)[] }

export type Spans = WeakMap<object, [number, number]>;

export class SyntaxErr extends Error {
  constructor(msg: string, public pos: number) { super(msg); }
}
class Fail extends Error {}

// ---- vocabulary -----------------------------------------------------------
// The model always stores GLSL names. HLSL is a bijective renaming of them.
const G2H: Record<string, string> = {
  vec2: 'float2', vec3: 'float3', vec4: 'float4',
  ivec2: 'int2', ivec3: 'int3', ivec4: 'int4',
  uvec2: 'uint2', uvec3: 'uint3', uvec4: 'uint4',
  bvec2: 'bool2', bvec3: 'bool3', bvec4: 'bool4',
  mat2: 'float2x2', mat3: 'float3x3', mat4: 'float4x4',
  mix: 'lerp', fract: 'frac', dFdx: 'ddx', dFdy: 'ddy',
  inversesqrt: 'rsqrt', texture: 'tex2D',
};
const H2G: Record<string, string> = Object.fromEntries(Object.entries(G2H).map(([g, h]) => [h, g]));
const CAST = new Set(Object.keys(G2H).filter((k) => /^([iub]?vec|mat)\d$/.test(k)));
export const TYPES = new Set(['void', 'float', 'int', 'uint', 'bool', 'sampler2D', ...CAST]);
const KEYWORDS = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'return', 'break', 'continue', 'discard', 'const', 'in', 'out', 'inout', 'struct', 'uniform']);
const CONTROL = new Set(['if', 'for', 'while', 'do', 'switch', '{']);
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const PREC: Record<string, number> = {
  '||': 1, '^^': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7,
  '<': 8, '>': 8, '<=': 8, '>=': 8, '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11,
};
const ren = (v: string, L: Lang) => (L === 'hlsl' ? G2H[v] ?? v : v);

// ---- tokenizer ------------------------------------------------------------
export interface Tok { t: 'id' | 'num' | 'op' | 'pp' | 'com'; v: string; s: number; e: number }
const OPS = ['<<=', '>>=', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '==', '!=', '<=', '>=', '&&', '||', '^^', '<<', '>>'];
const NUM = /(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[fFuUlL]*/y;
const ID = /[A-Za-z_][A-Za-z0-9_]*/y;

export function tokenize(src: string, lang: Lang = 'glsl'): Tok[] {
  const out: Tok[] = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') {
      let j = src.indexOf('\n', i); if (j < 0) j = n;
      out.push({ t: 'com', v: src.slice(i, j).trimEnd(), s: i, e: j }); i = j; continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const j = src.indexOf('*/', i + 2);
      if (j < 0) throw new SyntaxErr('This comment is never closed', i);
      out.push({ t: 'com', v: src.slice(i, j + 2), s: i, e: j + 2 }); i = j + 2; continue;
    }
    if (c === '#') {
      let j = i;
      for (;;) { let k = src.indexOf('\n', j); if (k < 0) k = n; if (src[k - 1] === '\\' && k < n) { j = k + 1; continue; } j = k; break; }
      out.push({ t: 'pp', v: src.slice(i, j).trimEnd(), s: i, e: j }); i = j; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      NUM.lastIndex = i; const m = NUM.exec(src)!;
      out.push({ t: 'num', v: m[0], s: i, e: i + m[0].length }); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      ID.lastIndex = i; const m = ID.exec(src)!;
      let v = m[0];
      if (lang === 'hlsl') v = v === 'atan2' ? 'atan' : H2G[v] ?? v;
      out.push({ t: 'id', v, s: i, e: i + m[0].length }); i += m[0].length; continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i)) ?? c;
    if (!/[-+*/%<>=!&|^~?:;,.()[\]{}]/.test(c)) throw new SyntaxErr(`Unexpected character "${c}"`, i);
    out.push({ t: 'op', v: op, s: i, e: i + op.length }); i += op.length;
  }
  return out;
}

// ---- expressions ----------------------------------------------------------
function parseToks(ts: Tok[]): Expr {
  let i = 0;
  const peek = () => ts[i]?.v;
  const fail = (): never => { throw new Fail(); };
  function tern(): Expr {
    const c = bin(1);
    if (peek() !== '?') return c;
    i++; const a = tern(); if (peek() !== ':') fail(); i++; const b = tern();
    return { k: 'tern', c, a, b };
  }
  function bin(min: number): Expr {
    let l = un();
    for (;;) {
      const t = ts[i]; const p = t && t.t === 'op' ? PREC[t.v] : undefined;
      if (!t || !p || p < min) break;
      i++; l = { k: 'bin', op: t.v, l, r: bin(p + 1) };
    }
    return l;
  }
  function un(): Expr {
    const t = ts[i];
    if (t && t.t === 'op' && ['-', '+', '!', '~', '++', '--'].includes(t.v)) {
      i++; const e = un();
      if (t.v === '-' && e.k === 'num' && !e.v.startsWith('-')) return { k: 'num', v: '-' + e.v };
      return { k: 'un', op: t.v, e };
    }
    if (t?.v === '(' && ts[i + 1]?.t === 'id' && CAST.has(ts[i + 1]!.v) && ts[i + 2]?.v === ')') {
      const f = ts[i + 1]!.v; i += 3;
      return { k: 'call', f, a: [un()] };
    }
    return post();
  }
  function post(): Expr {
    let e = prim();
    for (;;) {
      const v = peek();
      if (v === '.') { const m = ts[i + 1]; if (!m || m.t !== 'id') fail(); e = { k: 'mem', e, m: m!.v }; i += 2; }
      else if (v === '[') { i++; const ix = tern(); if (peek() !== ']') fail(); i++; e = { k: 'idx', e, i: ix }; }
      else if (v === '++' || v === '--') { i++; e = { k: 'post', op: v, e }; }
      else break;
    }
    return e;
  }
  function prim(): Expr {
    const t = ts[i]; if (!t) return fail();
    if (t.t === 'num') { i++; return { k: 'num', v: t.v }; }
    if (t.t === 'id') {
      if (KEYWORDS.has(t.v)) fail();
      i++;
      if (peek() !== '(') return { k: 'id', v: t.v };
      i++; const a: Expr[] = [];
      if (peek() !== ')') for (;;) { a.push(tern()); if (peek() === ',') { i++; continue; } break; }
      if (peek() !== ')') fail(); i++;
      return { k: 'call', f: t.v, a };
    }
    if (t.v === '(') { i++; const e = tern(); if (peek() !== ')') fail(); i++; return e; }
    return fail();
  }
  const e = tern(); if (i !== ts.length) fail();
  return e;
}

/** Parse one expression from text; null if it is not a valid expression. */
export function parseExpr(text: string, lang: Lang = 'glsl'): Expr | null {
  try { const ts = tokenize(text, lang).filter((t) => t.t !== 'com'); return ts.length ? parseToks(ts) : null; }
  catch { return null; }
}

export function printExpr(e: Expr, L: Lang = 'glsl', min = 0): string {
  const wrap = (s: string, p: number) => (p < min ? `(${s})` : s);
  switch (e.k) {
    case 'num': return e.v;
    case 'id': return ren(e.v, L);
    case 'call': {
      if (L === 'hlsl' && CAST.has(e.f) && e.a.length === 1) return wrap(`(${ren(e.f, L)})(${printExpr(e.a[0]!, L)})`, 12);
      const f = L === 'hlsl' && e.f === 'atan' && e.a.length === 2 ? 'atan2' : ren(e.f, L);
      return `${f}(${e.a.map((a) => printExpr(a, L)).join(', ')})`;
    }
    case 'bin': { const p = PREC[e.op]!; return wrap(`${printExpr(e.l, L, p)} ${e.op} ${printExpr(e.r, L, p + 1)}`, p); }
    case 'un': { let s = printExpr(e.e, L, 12); if (/^[-+]/.test(s)) s = `(${s})`; return wrap(e.op + s, 12); }
    case 'post': return neg(e.e, L) + e.op;
    case 'tern': return wrap(`${printExpr(e.c, L, 1)} ? ${printExpr(e.a, L)} : ${printExpr(e.b, L)}`, 0);
    case 'mem': return `${neg(e.e, L)}.${e.m}`;
    case 'idx': return `${neg(e.e, L)}[${printExpr(e.i, L)}]`;
  }
}
function neg(e: Expr, L: Lang): string {
  const s = printExpr(e, L, 13);
  return e.k === 'num' && s.startsWith('-') ? `(${s})` : s;
}

// ---- raw token runs -------------------------------------------------------
// Anything the structured grammar does not model (loops, branches, structs…)
// is kept as an exact token run, so no program is ever rejected or altered.
function matchClose(ts: string[], i: number): number {
  let d = 0;
  for (let j = i; j < ts.length; j++) { if (ts[j] === '(') d++; else if (ts[j] === ')') { d--; if (d === 0) return j; } }
  return -1;
}
function singleArg(ts: string[], open: number): number {
  const close = matchClose(ts, open); if (close < 0 || close === open + 1) return -1;
  let d = 0;
  for (let j = open + 1; j < close; j++) { const t = ts[j]; if (t === '(' || t === '[') d++; else if (t === ')' || t === ']') d--; else if (t === ',' && d === 0) return -1; }
  return close;
}
function rawToHlsl(ts: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i]!;
    if (ts[i + 1] === '(') {
      if (CAST.has(t) && singleArg(ts, i + 1) > 0) { out.push('(', G2H[t]!, ')'); continue; }
      if (t === 'atan') { const c = matchClose(ts, i + 1); if (c > 0 && singleArg(ts, i + 1) < 0 && c > i + 2) { out.push('atan2'); continue; } }
    }
    out.push(/^[A-Za-z_]/.test(t) ? G2H[t] ?? t : t);
  }
  return out;
}
function rawNorm(ts: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < ts.length; i++) {
    if (ts[i] === '(' && CAST.has(ts[i + 1] ?? '') && ts[i + 2] === ')') {
      const next = ts[i + 3];
      if (next === '(') { out.push(ts[i + 1]!); i += 2; continue; }
      if (next && /^[\w.]/.test(next)) { out.push(ts[i + 1]!, '(', next, ')'); i += 3; continue; }
    }
    out.push(ts[i]!);
  }
  return out;
}

const isWord = (t: string) => /^[\w.]/.test(t) && t !== '.';
const SPACE_KW = new Set(['if', 'for', 'while', 'switch', 'return', 'else', 'do', 'case']);
function fmtToks(ts: string[], ind: number): string {
  let out = ''; let depth = 0; let lvl = ind; let start = true; let prev = ''; let prevUnary = false;
  const nl = () => { out += '\n'; start = true; };
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i]!;
    if (t.startsWith('#')) { if (!start) nl(); out += t; nl(); prev = ''; continue; }
    if (t === '}') { lvl = Math.max(0, lvl - 1); if (!start) nl(); }
    const unary = (t === '-' || t === '+' || t === '!' || t === '~') && (prev === '' || (!isWord(prev) && prev !== ')' && prev !== ']') || SPACE_KW.has(prev));
    if (start) { out += '  '.repeat(lvl); start = false; }
    else if (space(prev, t, prevUnary, ts[i - 2] ?? '')) out += ' ';
    out += t;
    if (t === '(') depth++; else if (t === ')') depth--;
    if (t === '{') { lvl++; nl(); }
    else if (t === '}') { const n = ts[i + 1]; if (n !== undefined && n !== 'else' && n !== ';') nl(); }
    else if (t === ';' && depth === 0 && i < ts.length - 1) nl();
    prev = t; prevUnary = unary;
  }
  return out.replace(/\n+$/, '');
}
function space(prev: string, cur: string, prevUnary: boolean, prev2: string): boolean {
  if (cur === ')' || cur === ']' || cur === ',' || cur === ';' || cur === '.') return false;
  if (prev === '(' || prev === '[' || prev === '.') return false;
  if (prevUnary) return cur !== '(' && !isWord(cur);
  if (cur === '(') return SPACE_KW.has(prev) || (!isWord(prev) && prev !== ')' && prev !== ']');
  if (cur === '[') return false;
  if (cur === '++' || cur === '--') return !(isWord(prev) || prev === ')' || prev === ']');
  if (prev === '++' || prev === '--') return isWord(prev2) || prev2 === ')' || prev2 === ']';
  return true;
}

// ---- parser ---------------------------------------------------------------
export function parse(src: string, lang: Lang = 'glsl'): { doc: Doc; spans: Spans } {
  const all = tokenize(src, lang);
  // Keep only line comments that sit at a statement boundary; they become notes.
  const T: Tok[] = [];
  for (const t of all) {
    if (t.t !== 'com') { T.push(t); continue; }
    const p = T[T.length - 1];
    if (t.v.startsWith('//') && (!p || p.t === 'com' || p.t === 'pp' || p.v === ';' || p.v === '{' || p.v === '}')) T.push(t);
  }
  const spans: Spans = new WeakMap();
  const end = src.length;
  const err = (msg: string, i: number): never => { throw new SyntaxErr(msg, T[Math.min(i, T.length - 1)]?.s ?? end); };
  const close = (i: number, o: string, c: string): number => {
    let d = 0;
    for (let j = i; j < T.length; j++) { const v = T[j]!.v; if (T[j]!.t !== 'op') continue; if (v === o) d++; else if (v === c) { d--; if (d === 0) return j; } }
    return err(`This "${o}" is never closed`, i);
  };
  const stmtEnd = (i: number): number => {
    const t = T[i]; if (!t) return err('The code ends too early', i);
    if (t.t === 'pp' || t.t === 'com') return i + 1;
    if (t.v === '{') return close(i, '{', '}') + 1;
    if (t.v === 'if') { let j = stmtEnd(close(i + 1, '(', ')') + 1); if (T[j]?.v === 'else') j = stmtEnd(j + 1); return j; }
    if (t.v === 'for' || t.v === 'while' || t.v === 'switch') return stmtEnd(close(i + 1, '(', ')') + 1);
    if (t.v === 'do') { const j = stmtEnd(i + 1); return close(j + 1, '(', ')') + 2; }
    let d = 0;
    for (let j = i; j < T.length; j++) {
      const v = T[j]!.v; if (T[j]!.t !== 'op') continue;
      if (v === '(' || v === '[' || v === '{') d++; else if (v === ')' || v === ']' || v === '}') { d--; if (d < 0) return err('Missing ";"', j); }
      else if (v === ';' && d === 0) return j + 1;
    }
    return err('Missing ";"', T.length - 1);
  };
  const notes = (i: number): [string[], number] => {
    const n: string[] = [];
    while (T[i]?.t === 'com') { n.push(T[i]!.v.slice(2)); i++; }
    return [n, i];
  };
  const isType = (t?: Tok) => !!t && t.t === 'id' && TYPES.has(t.v);
  const topComma = (ts: Tok[]) => { let d = 0; for (const t of ts) { if (t.t !== 'op') continue; if ('([{'.includes(t.v)) d++; else if (')]}'.includes(t.v)) d--; else if (t.v === ',' && d === 0) return true; } return false; };

  const stmt = (i: number, note: string[]): [Stmt, number] => {
    const j = stmtEnd(i); const sl = T.slice(i, j);
    const raw = (): Stmt => ({ k: 'raw', toks: rawNorm(sl.map((t) => t.v)), note });
    const first = sl[0]!; const last = sl[sl.length - 1]!;
    let s: Stmt | null = null;
    try {
      if (first.t === 'pp' || CONTROL.has(first.v) || last.v !== ';') s = raw();
      else if (first.v === 'return') { const inner = sl.slice(1, -1); s = { k: 'ret', e: inner.length ? parseToks(inner) : null, note }; }
      else {
        const k = first.v === 'const' ? 1 : 0;
        if (isType(sl[k])) {
          const init = sl.slice(k + 3, -1);
          if (sl[k + 1]?.t === 'id' && !KEYWORDS.has(sl[k + 1]!.v) && sl[k + 2]?.v === '=' && init.length && !topComma(init))
            s = { k: 'let', id: sl[k + 1]!.v, type: sl[k]!.v, isConst: k === 1, e: parseToks(init), note };
        } else if (k === 0) {
          let d = 0; let a = -1;
          for (let x = 0; x < sl.length; x++) { const t = sl[x]!; if (t.t !== 'op') continue; if ('([{'.includes(t.v)) d++; else if (')]}'.includes(t.v)) d--; else if (d === 0 && ASSIGN.has(t.v)) { a = x; break; } }
          if (a > 0) {
            const target = parseToks(sl.slice(0, a));
            if (target.k === 'id' || target.k === 'mem' || target.k === 'idx') s = { k: 'set', target, op: sl[a]!.v, e: parseToks(sl.slice(a + 1, -1)), note };
          }
        }
      }
    } catch (e) { if (!(e instanceof Fail)) throw e; }
    return [s ?? raw(), j];
  };

  const items: (Fn | Top)[] = [];
  let i = 0;
  for (;;) {
    const from = T[i]?.s ?? end;
    let note: string[]; [note, i] = notes(i);
    const t = T[i]; if (!t) break;
    if (t.t === 'pp') { const it: Top = { k: 'top', toks: [t.v], pp: true, note }; spans.set(it, [from, t.e]); items.push(it); i++; continue; }
    let fn: Fn | null = null;
    if (isType(t) && T[i + 1]?.t === 'id' && T[i + 2]?.v === '(') {
      const pc = close(i + 2, '(', ')');
      if (T[pc + 1]?.v === '{') {
        const params: Param[] = []; let ok = true;
        const ps = T.slice(i + 3, pc);
        if (!(ps.length === 0 || (ps.length === 1 && ps[0]!.v === 'void'))) {
          let cur: Tok[] = [];
          for (const p of [...ps, { t: 'op', v: ',', s: 0, e: 0 } as Tok]) {
            if (p.v !== ',') { cur.push(p); continue; }
            const name = cur[cur.length - 1]; const type = cur[cur.length - 2]; const q = cur.slice(0, -2);
            if (!name || name.t !== 'id' || !isType(type) || q.some((x) => !['in', 'out', 'inout', 'const'].includes(x.v))) ok = false;
            else params.push({ q: q.map((x) => x.v).join(' '), type: type!.v, name: name.v });
            cur = [];
          }
        }
        if (ok) {
          const bc = close(pc + 1, '{', '}');
          const body: Stmt[] = []; let j = pc + 2;
          for (;;) {
            const sFrom = T[j]?.s ?? end;
            let n: string[]; [n, j] = notes(j);
            if (j >= bc) break;
            const [s, nj] = stmt(j, n); spans.set(s, [sFrom, T[nj - 1]!.e]); body.push(s); j = nj;
          }
          fn = { k: 'fn', type: t.v, name: T[i + 1]!.v, params, body, note };
          spans.set(fn, [from, T[bc]!.e]); i = bc + 1;
        }
      }
    }
    if (fn) { items.push(fn); continue; }
    // Any other top-level item: runs to ";" or to a closing "}" at depth 0.
    let d = 0; let j = i;
    for (; j < T.length; j++) {
      const v = T[j]!.v; if (T[j]!.t !== 'op') continue;
      if ('([{'.includes(v)) d++;
      else if (')]}'.includes(v)) { d--; if (d < 0) err(`Unexpected "${v}"`, j); if (d === 0 && v === '}' && T[j + 1]?.v !== ';') break; }
      else if (v === ';' && d === 0) break;
    }
    if (j >= T.length) err('Missing ";"', T.length - 1);
    const it: Top = { k: 'top', toks: rawNorm(T.slice(i, j + 1).map((x) => x.v)), pp: false, note };
    spans.set(it, [from, T[j]!.e]); items.push(it); i = j + 1;
  }
  return { doc: { items }, spans };
}

// ---- printer --------------------------------------------------------------
export function printStmt(s: Stmt, L: Lang = 'glsl'): string {
  switch (s.k) {
    case 'let': return `${s.isConst ? 'const ' : ''}${ren(s.type, L)} ${ren(s.id, L)} = ${printExpr(s.e, L)};`;
    case 'set': return `${printExpr(s.target, L)} ${s.op} ${printExpr(s.e, L)};`;
    case 'ret': return s.e ? `return ${printExpr(s.e, L)};` : 'return;';
    case 'raw': return fmtToks(L === 'hlsl' ? rawToHlsl(s.toks) : s.toks, 0);
  }
}

export function print(doc: Doc, L: Lang = 'glsl'): { text: string; spans: Spans } {
  const spans: Spans = new WeakMap();
  let text = '';
  const noteLines = (n: string[], ind: string) => n.map((x) => `${ind}//${x}\n`).join('');
  doc.items.forEach((it, idx) => {
    if (idx > 0) text += it.k === 'top' && it.pp && doc.items[idx - 1]!.k === 'top' && (doc.items[idx - 1] as Top).pp ? '\n' : '\n\n';
    const from = text.length;
    text += noteLines(it.note, '');
    if (it.k === 'top') text += it.pp ? it.toks[0] : fmtToks(L === 'hlsl' ? rawToHlsl(it.toks) : it.toks, 0);
    else {
      const ps = it.params.map((p) => `${p.q ? p.q + ' ' : ''}${ren(p.type, L)} ${ren(p.name, L)}`).join(', ');
      text += `${ren(it.type, L)} ${ren(it.name, L)}(${ps}) {\n`;
      for (const s of it.body) {
        const sFrom = text.length;
        text += noteLines(s.note, '  ');
        text += printStmt(s, L).split('\n').map((l) => '  ' + l).join('\n');
        spans.set(s, [sFrom, text.length]);
        text += '\n';
      }
      text += '}';
    }
    spans.set(it, [from, text.length]);
  });
  return { text: text + '\n', spans };
}

export const fns = (doc: Doc): Fn[] => doc.items.filter((x): x is Fn => x.k === 'fn');

/** Every identifier a document mentions (used to pull in library code). */
export function idents(doc: Doc): Set<string> {
  const out = new Set<string>();
  for (const t of tokenize(print(doc).text)) if (t.t === 'id') out.add(t.v);
  return out;
}

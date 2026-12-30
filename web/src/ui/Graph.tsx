import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { parseExpr, type Doc, type Fn, type Lang } from '../lang/lang';
import { BLOCKS, SAMPLERS, type Block } from '../lang/stdlib';
import { NODE_W, bestCols, bounds, connect, copyText, curve, disconnect, duplicate, fmtNum, noteH, outPoint, pasteText, positions, pullOut, removeNode, routeWires, setNote, setSlot, viewFn, type NodeV, type Pos, type Slot } from '../lang/graph';
import type { Layout } from '../data/seeds';
import { BlockIcon } from './Icon';
import { DRAG_TYPE, QuickAdd } from './Blocks';
import { AlignLeft, AlignTop, ArrowsIn, ChatText, CopySimple, DotsThreeOutline, DotsThreeOutlineVertical, Keyboard, MagicWand, Minus, Plus, Trash, X } from '@phosphor-icons/react';

type Edit = (f: (d: Doc) => Doc | string) => void;

function SlotRow({ n, sl, fnName, lang, edit, wiring }: { n: NodeV; sl: Slot; fnName: string; lang: Lang; edit: Edit; wiring: string | null }) {
  const [typing, setTyping] = useState<string | null>(null);
  const drag = useRef<{ x: number; v: number; moved: boolean; raf: number } | null>(null);
  const set = (text: string) => { const e = parseExpr(text, lang); if (e) edit((d) => setSlot(d, fnName, n.idx, sl.key, e)); return !!e; };
  const ranged = sl.min !== undefined && sl.max !== undefined;
  const v = sl.kind === 'num' ? parseFloat(sl.text) : 0;

  const down = (e: React.PointerEvent) => { if (sl.kind !== 'num' || typing !== null) return; e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, v, moved: false, raf: 0 }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x; if (Math.abs(dx) < 3 && !d.moved) return;
    d.moved = true;
    let nv = ranged ? d.v + (dx / NODE_W) * (sl.max! - sl.min!) : d.v + dx * Math.max(Math.abs(d.v), 0.5) * 0.01;
    if (ranged) nv = Math.min(sl.max!, Math.max(sl.min!, nv));
    cancelAnimationFrame(d.raf);
    d.raf = requestAnimationFrame(() => set(fmtNum(nv, sl.text)));
  };
  const up = () => { drag.current = null; };
  const hex = () => { const a = sl.expr.k === 'call' ? sl.expr.a.map((x) => Math.round(Math.min(1, Math.max(0, parseFloat(x.k === 'num' ? x.v : '0'))) * 255)) : [0, 0, 0]; return '#' + a.map((c) => c.toString(16).padStart(2, '0')).join(''); };
  const fromHex = (h: string) => set(`vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(2)).join(', ')})`);

  const bad = wiring !== null && !!sl.type && wiring !== '?' && wiring !== sl.type;
  const cls = `row ${sl.kind}${ranged && sl.kind === 'num' ? ' ranged' : ''}${wiring !== null && sl.kind !== 'self' ? (bad ? ' no' : ' yes') : ''}`;
  if (typing !== null) return (
    <div className="row"><input className="mono" autoFocus value={typing} aria-label={sl.label} onChange={(e) => setTyping(e.target.value)}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { if (set(typing)) setTyping(null); } else if (e.key === 'Escape') setTyping(null); }}
      onBlur={() => { set(typing); setTyping(null); }} onPointerDown={(e) => e.stopPropagation()} /></div>
  );
  return (
    <div className={cls} data-node={n.idx} data-slot={sl.kind === 'self' ? undefined : sl.key} data-type={sl.type}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onDoubleClick={() => sl.kind !== 'self' && sl.kind !== 'tex' && setTyping(sl.text)}
      title={sl.kind === 'num' ? 'Drag to change. Double-click to type.' : sl.kind === 'self' ? undefined : 'Double-click to type. Drop a wire here to connect.'}>
      {sl.kind === 'num' && ranged && <span className="fill" style={{ width: `calc((100% - 20px) * ${Math.min(1, Math.max(0, (v - sl.min!) / (sl.max! - sl.min!)))})` }} />}
      <button className={`port in${sl.refs.length ? ' on' : ''}`} aria-label={sl.kind === 'wire' && sl.refs.length ? `Disconnect ${sl.label}` : sl.kind === 'text' ? `Give ${sl.label} its own block` : `${sl.label} input`}
        title={sl.kind === 'wire' && sl.refs.length ? 'Click to disconnect' : sl.kind === 'text' ? 'Click to give this its own block' : undefined}
        onPointerDown={(e) => e.stopPropagation()} onClick={() => { if (sl.kind === 'wire' && sl.refs.length) edit((d) => disconnect(d, fnName, n.idx, sl)); else if (sl.kind === 'text') edit((d) => pullOut(d, fnName, n.idx, sl)); }} />
      <span className="label">{sl.label}</span>
      {sl.kind === 'color'
        ? <input type="color" value={hex()} aria-label={sl.label} onChange={(e) => fromHex(e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
        : sl.kind === 'tex'
          ? <select className="mono" value={sl.text} aria-label={sl.label} onChange={(e) => set(e.target.value)} onPointerDown={(e) => e.stopPropagation()}>{SAMPLERS.map((x) => <option key={x} value={x}>{x.replace('iChannel', 'Texture ').replace('iBuffer', 'Buffer ')}</option>)}</select>
          : sl.text !== sl.label && <span className={sl.kind === 'wire' ? 'val ref' : 'val'}>{sl.text}</span>}
    </div>
  );
}

/** A comment you click to edit. Enter or clicking away saves it. */
export function Note({ text, className, label, editing, onEdit, onSave, style }: { text: string; className: string; label: string; editing: boolean; onEdit: (on: boolean) => void; onSave: (t: string) => void; style?: React.CSSProperties }) {
  if (editing) return (
    <textarea className={className} style={style ? { minHeight: 46, ...style } : undefined} autoFocus defaultValue={text} aria-label={label} placeholder="What does this do?" rows={2}
      onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } else if (e.key === 'Escape') { e.currentTarget.value = text; e.currentTarget.blur(); } }}
      onBlur={(e) => { const v = e.currentTarget.value; if (v !== text) onSave(v); onEdit(false); }} />
  );
  return text ? <button className={className} style={style} title="Click to edit this comment" onPointerDown={(e) => e.stopPropagation()} onClick={() => onEdit(true)}>{text}</button> : null;
}

interface Api {
  edit: Edit; lang: Lang; fnName: string; locked: boolean;
  press: (e: React.PointerEvent, n: NodeV, grab: boolean) => void;
  dragWire: (e: React.PointerEvent, n: NodeV, port: number) => void;
  note: (key: string | null) => void; copy: (n: NodeV) => void; remove: (n: NodeV) => void;
}

/** One block. Memoised, so moving the canvas or other blocks does not redraw it. */
const NodeCard = memo(function NodeCard({ n, x, y, sel, noting, wiring, lang, locked, api }: { n: NodeV; x: number; y: number; sel: boolean; noting: boolean; wiring: string | null; lang: Lang; locked: boolean; api: RefObject<Api> }) {
  const a = () => api.current!;
  const edit: Edit = (f) => a().edit(f);
  const fnName = a().fnName;
  return (
    <div className={`node${sel ? ' sel' : ''}`} data-key={n.key} style={{ transform: `translate(${x}px, ${y}px)`, width: NODE_W }} onPointerDown={(e) => a().press(e, n, false)}>
      <div className="head" onPointerDown={(e) => a().press(e, n, true)} title={n.doc || undefined}>
        <BlockIcon cat={n.cat} name={n.icon} size={24} /><span className="title">{n.title}</span>
        {n.kind !== 'in' && n.outs[0] && <span className="out">{n.outs[0].name}</span>}
        {n.kind !== 'in' && n.outs[0] && <button className="port outp" aria-label={`Drag a wire from ${n.outs[0].name}`} onPointerDown={(e) => a().dragWire(e, n, 0)} />}
        {n.idx >= 0 && !locked && <div className="acts" onPointerDown={(e) => e.stopPropagation()}>
          <button aria-label={`Comment on ${n.title}`} title="Comment" onClick={() => a().note(n.key)}><ChatText size={14} /></button>
          {n.kind === 'let' && <button aria-label={`Copy ${n.title}`} title="Copy" onClick={() => a().copy(n)}><CopySimple size={14} /></button>}
          <button aria-label={`Delete ${n.title}`} title="Delete" onClick={() => a().remove(n)}><X size={12} weight="bold" /></button>
        </div>}
      </div>
      {n.kind === 'in' && n.outs.map((o, i) => (
        <div className="row outrow" key={o.name}><span className="label">{o.type}</span><span className="val">{o.name}</span>
          <button className="port outp" aria-label={`Drag a wire from ${o.name}`} onPointerDown={(e) => a().dragWire(e, n, i)} /></div>
      ))}
      {n.slots.map((sl) => <SlotRow key={sl.key} n={n} sl={sl} fnName={fnName} lang={lang} edit={edit} wiring={wiring} />)}
      {n.raw.length > 0 && <pre className="raw mono">{n.raw.slice(0, 10).join('\n')}</pre>}
      <Note className="note" text={n.note} label={`Comment on ${n.title}`} editing={noting} style={n.note ? { height: noteH(n.note) } : undefined} onEdit={(on) => a().note(on && !locked ? n.key : null)} onSave={(t) => edit((d) => setNote(d, fnName, n.idx, t))} />
    </div>
  );
});

type Item = { label: string; keys?: string; off?: boolean; danger?: boolean; run: () => void } | null;
/** The canvas's own right-click menu. Arrow keys, Enter and Esc work. */
function Menu({ x, y, host, items, onClose }: { x: number; y: number; host: RefObject<HTMLDivElement | null>; items: Item[]; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const m = el.current!, b = host.current!.getBoundingClientRect();
    m.style.left = `${Math.max(6, Math.min(x, b.width - m.offsetWidth - 6))}px`; m.style.top = `${Math.max(6, Math.min(y, b.height - m.offsetHeight - 6))}px`; m.focus({ preventScroll: true });
  }, [x, y]);
  const key = (e: React.KeyboardEvent) => {
    e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); onClose(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault();
    const all = [...el.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[e.key === 'ArrowDown' ? (i + 1) % all.length : (i <= 0 ? all.length : i) - 1]?.focus();
  };
  return (
    <>
      <div className="menu-veil" onPointerDown={(e) => { e.stopPropagation(); onClose(); }} />
      <div className="menu" ref={el} role="menu" tabIndex={-1} onKeyDown={key} onPointerDown={(e) => e.stopPropagation()}>
        {items.map((it, i) => it ? <button key={it.label} role="menuitem" disabled={it.off} className={it.danger ? 'danger' : undefined} onPointerEnter={(e) => e.currentTarget.focus({ preventScroll: true })} onClick={() => { onClose(); it.run(); }}><span>{it.label}</span>{it.keys && <kbd>{it.keys}</kbd>}</button> : <hr key={i} />)}
      </div>
    </>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Drag empty space', 'Move around'], ['Right-drag', 'Move around from anywhere (also Space + drag, middle button)'], ['Right-click', 'Menu for a block or the canvas'], ['Wheel', 'Zoom (trackpad: scroll and pinch)'],
  ['Shift + drag', 'Select an area'], ['Shift + click', 'Add or remove a block'], ['Ctrl A / Esc', 'Select all / none'],
  ['Ctrl C, X, V', 'Copy, cut, paste blocks'], ['Ctrl D', 'Duplicate'], ['Delete', 'Remove the selection'], ['Arrow keys', 'Nudge the selection (Shift: further)'],
  ['Space or double-click', 'Add a block here'], ['F / T', 'Fit view / tidy up'], ['+ / - / 0', 'Zoom in, out, to 100%'], ['Ctrl Z / Shift Ctrl Z', 'Undo / redo'],
];
type Box = { x0: number; y0: number; x1: number; y1: number };
type Guide = { x?: number; y?: number };

export function Graph(p: { fn: Fn; lang: Lang; layout: Layout; sel: string | null; locked: boolean; onSel: (key: string | null) => void; edit: Edit; onLayout: (l: Layout) => void; onNote: (msg: string) => void; onAdd: (b: Block, at: { x: number; y: number }, wire?: { name: string; type: string }, base?: Layout) => void }) {
  const { fn, lang, edit } = p;
  const host = useRef<HTMLDivElement>(null);
  const worldEl = useRef<HTMLDivElement>(null);
  const zoomEl = useRef<HTMLSpanElement>(null);
  const { nodes, wires } = useMemo(() => viewFn(fn, lang), [fn, lang]);
  const [cols, setCols] = useState(3);
  const [arranged, setArranged] = useState(0);
  const [moving, setMoving] = useState<Pos | null>(null);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [help, setHelp] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; cx: number; cy: number; key: string | null } | null>(null);
  const [wire, setWire] = useState<{ from: string; port: number; name: string; type: string; x: number; y: number } | null>(null);
  const [pick, setPick] = useState<{ sx: number; sy: number; wx: number; wy: number; wire?: { name: string; type: string } } | null>(null);
  const [noting, setNoting] = useState<string | null>(null);
  const last = useRef({ x: 200, y: 160 });
  const clip = useRef<{ text: string; at: { x: number; y: number }[] } | null>(null);

  // ---- view: written straight to the page, so panning and zooming never redraw React
  const view = useRef({ x: 16, y: 16, k: 1 });
  const look = (x: number, y: number, k: number) => {
    view.current = { x, y, k };
    if (worldEl.current) worldEl.current.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    if (host.current) { const g = 24 * (k < 0.5 ? 2 * k : k); host.current.style.backgroundPosition = `${x}px ${y}px`; host.current.style.backgroundSize = `${g}px ${g}px`; }
    if (zoomEl.current) zoomEl.current.textContent = `${Math.round(k * 100)}%`;
  };
  const world = (e: { clientX: number; clientY: number }) => { const b = host.current!.getBoundingClientRect(), v = view.current; return { x: (e.clientX - b.left - v.x) / v.k, y: (e.clientY - b.top - v.y) / v.k }; };
  const zoomTo = (k: number, cx?: number, cy?: number) => {
    const b = host.current!.getBoundingClientRect(), v = view.current; const x = cx ?? b.width / 2, y = cy ?? b.height / 2;
    const n = Math.min(2, Math.max(0.2, k)); look(x - ((x - v.x) / v.k) * n, y - ((y - v.y) / v.k) * n, n);
  };

  // ---- positions
  const saved = useMemo(() => { const o: Pos = {}; const pre = fn.name + '/'; for (const [k, v] of Object.entries(p.layout)) if (k.startsWith(pre)) o[k.slice(pre.length)] = v; return o; }, [p.layout, fn.name]);
  const still = useMemo(() => positions(nodes, wires, saved, cols), [nodes, wires, saved, cols]);
  const at = useMemo(() => (moving ? { ...still, ...moving } : still), [still, moving]);
  const paths = useMemo(() => routeWires(nodes, wires, at), [nodes, wires, at]);
  const pos = (key: string) => at[key] ?? { x: 0, y: 0 };
  // Once anything is placed by hand, remember where everything is, so nothing else jumps.
  const others = () => Object.fromEntries(Object.entries(p.layout).filter(([k]) => !k.startsWith(fn.name + '/')));
  const snapshot = (over: Pos = {}): Layout => ({ ...others(), ...Object.fromEntries(Object.entries({ ...still, ...over }).map(([k, v]) => [`${fn.name}/${k}`, v])) });

  const fit = (floor = 0.2, only: NodeV[] = nodes) => {
    const b = host.current!.getBoundingClientRect(); if (!only.length || !b.width) return;
    const g = bounds(only, still); const k = Math.min(1, Math.max(floor, Math.min((b.width - 48) / g.w, (b.height - 88) / g.h)));
    look(Math.max(24, (b.width - g.w * k) / 2) - g.x * k, (only === nodes ? 28 : Math.max(28, (b.height - g.h * k) / 2)) - g.y * k, k);
  };
  const arrange = () => { const b = host.current!.getBoundingClientRect(); if (b.width) setCols(bestCols(nodes, wires, b.width - 48, b.height - 88)); setArranged((n) => n + 1); };
  const tidy = () => { p.onLayout(others()); arrange(); };
  useLayoutEffect(() => { setPicked(new Set()); arrange(); }, [fn.name]);
  useLayoutEffect(() => { if (arranged) fit(0.6); }, [arranged]);

  // ---- selection
  const chosen = nodes.filter((n) => picked.has(n.key));
  const select = (keys: Iterable<string>) => { const s = new Set(keys); setPicked(s); p.onSel(s.size === 1 ? [...s][0]! : null); };
  useEffect(() => { if (p.sel) setPicked((s) => (s.size === 1 && s.has(p.sel!) ? s : new Set([p.sel!]))); else setPicked((s) => (s.size === 1 ? new Set() : s)); }, [p.sel]);
  const focus = () => host.current?.focus({ preventScroll: true });

  // ---- actions on the selection
  const remove = (list: NodeV[]) => { const ids = list.map((n) => n.idx).filter((i) => i >= 0).sort((a, b) => b - a); if (!ids.length || p.locked) return; edit((d) => ids.reduce((x, i) => removeNode(x, fn.name, i), d)); select([]); };
  const copies = (list: NodeV[]) => {
    if (p.locked) return; let made: string[] = []; const over: Pos = {};
    edit((d) => { const r = duplicate(d, fn.name, list.map((n) => n.idx)); if (typeof r === 'string') return r; made = r.keys; r.keys.forEach((k, i) => { const q = pos(r.from[i]!); over[k] = { x: q.x + 32, y: q.y + 32 }; }); return r.doc; });
    if (made.length) { p.onLayout(snapshot(over)); select(made); }
  };
  const take = (cut: boolean): string => {
    let text = ''; if (!chosen.length || p.locked) return text;
    edit((d) => { text = copyText(d, fn.name, chosen.map((n) => n.idx), lang); return ''; }); // reads only: '' changes nothing
    const lets = chosen.filter((n) => n.kind === 'let'); if (!text) { p.onNote('Only blocks that make a value can be copied'); return text; }
    const g = bounds(lets, still); clip.current = { text, at: lets.map((n) => ({ x: pos(n.key).x - g.x, y: pos(n.key).y - g.y })) };
    if (cut) remove(lets); else p.onNote(lets.length === 1 ? 'Copied 1 block' : `Copied ${lets.length} blocks`);
    return text;
  };
  const put = (text: string, o: { x: number; y: number }) => {
    let made: string[] = []; const over: Pos = {};
    edit((d) => { const r = pasteText(d, fn.name, text); if (typeof r === 'string') return r; made = r.keys; const known = clip.current?.text === text ? clip.current.at : null; r.keys.forEach((k, i) => { const q = known?.[i] ?? { x: i * 40, y: i * 60 }; over[k] = { x: Math.round(o.x + q.x), y: Math.round(o.y + q.y) }; }); return r.doc; });
    if (made.length) { p.onLayout(snapshot(over)); select(made); }
  };
  const toClipboard = (e: ClipboardEvent, cut: boolean) => { if (document.activeElement !== host.current || !e.clipboardData) return; const text = take(cut); if (text) { e.preventDefault(); e.clipboardData.setData('text/plain', text); } };
  const paste = (e: ClipboardEvent) => {
    if (document.activeElement !== host.current || !e.clipboardData || p.locked) return;
    const text = e.clipboardData.getData('text/plain'); if (!text) return; e.preventDefault();
    const v = view.current; put(text, { x: (last.current.x - v.x) / v.k, y: (last.current.y - v.y) / v.k });
  };
  const upstream = (from: string[]) => { const s = new Set(from); for (let grew = true; grew;) { grew = false; for (const w of wires) if (s.has(w.to) && !s.has(w.from)) { s.add(w.from); grew = true; } } return s; };
  const shift = (dx: number, dy: number) => p.onLayout(snapshot(Object.fromEntries(chosen.map((n) => [n.key, { x: pos(n.key).x + dx, y: pos(n.key).y + dy }]))));
  const align = (how: 'left' | 'top' | 'row' | 'column') => {
    const g = bounds(chosen, still); const over: Pos = {};
    if (how === 'left') { let y = -Infinity; for (const n of [...chosen].sort((a, b) => pos(a.key).y - pos(b.key).y)) { const q = Math.max(pos(n.key).y, y); over[n.key] = { x: g.x, y: q }; y = q + n.h + 16; } }
    if (how === 'top') { let x = -Infinity; for (const n of [...chosen].sort((a, b) => pos(a.key).x - pos(b.key).x)) { const q = Math.max(pos(n.key).x, x); over[n.key] = { x: q, y: g.y }; x = q + NODE_W + 24; } }
    if (how === 'row') { [...chosen].sort((a, b) => pos(a.key).x - pos(b.key).x).forEach((n, i) => { over[n.key] = { x: g.x + i * (NODE_W + 56), y: pos(n.key).y }; }); }
    if (how === 'column') { let y = g.y; for (const n of [...chosen].sort((a, b) => pos(a.key).y - pos(b.key).y)) { over[n.key] = { x: pos(n.key).x, y }; y += n.h + 24; } }
    p.onLayout(snapshot(over));
  };
  const openPick = (cx: number, cy: number, w?: { name: string; type: string }) => { if (p.locked) return; const b = host.current!.getBoundingClientRect(); const q = world({ clientX: cx, clientY: cy }); setPick({ sx: Math.min(cx - b.left, b.width - 372), sy: Math.min(cy - b.top, b.height - 390), wx: q.x, wy: q.y, wire: w }); };

  const openMenu = (cx: number, cy: number, target: Element | null) => {
    const b = host.current!.getBoundingClientRect(); const k = target?.closest<HTMLElement>('.node')?.dataset.key ?? null;
    if (k && !picked.has(k)) select([k]);
    setHelp(false); setPick(null); setMenu({ x: cx - b.left, y: cy - b.top, cx, cy, key: k });
  };

  // ---- pointer: one gesture at a time, always cleaned up
  const track = (e: React.PointerEvent, move: (m: PointerEvent) => void, done?: (m: PointerEvent, ok: boolean) => void) => {
    const id = e.pointerId; let raf = 0; let lastE: PointerEvent | null = null;
    const mv = (m: PointerEvent) => { if (m.pointerId !== id) return; lastE = m; if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (lastE) move(lastE); }); };
    const end = (m: PointerEvent | null, ok: boolean) => { cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); stopGesture.current = null; if (ok && lastE) move(lastE); done?.(m ?? lastE!, ok); };
    const up = (m: PointerEvent) => { if (m.pointerId === id) end(m, true); };
    const no = (m: PointerEvent) => { if (m.pointerId === id) end(m, false); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', no);
    stopGesture.current = () => end(null, false);
  };
  const stopGesture = useRef<(() => void) | null>(null);
  const space = useRef<'up' | 'down' | 'used'>('up');
  const startPan = (e: React.PointerEvent) => {
    const v = view.current, sx = e.clientX - v.x, sy = e.clientY - v.y; host.current!.classList.add('panning');
    track(e, (m) => look(m.clientX - sx, m.clientY - sy, view.current.k), () => host.current?.classList.remove('panning'));
  };
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  // Runs before any block sees the press: panning with Space or the middle button works from anywhere, and a second finger always means pinch.
  const capture = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.quick, .quick-veil, .graph-tools, .many, .keys, .menu, .menu-veil')) return;
    if (e.pointerType === 'touch') {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size === 2) { e.stopPropagation(); stopGesture.current?.(); pinch(); return; }
      if (fingers.current.size > 2) { e.stopPropagation(); return; }
    }
    if (e.button === 1 || (e.button === 0 && space.current !== 'up')) { e.preventDefault(); e.stopPropagation(); if (space.current === 'down') space.current = 'used'; focus(); startPan(e); }
    else if (e.button === 2) {
      // Right-drag moves the canvas from anywhere; a plain right-click opens our menu.
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      e.preventDefault(); e.stopPropagation(); focus(); const x = e.clientX, y = e.clientY, target = e.target as Element, v = view.current, sx = x - v.x, sy = y - v.y; let moved = false;
      track(e, (m) => { if (!moved && Math.hypot(m.clientX - x, m.clientY - y) < 5) return; if (!moved) { moved = true; host.current!.classList.add('panning'); } look(m.clientX - sx, m.clientY - sy, view.current.k); },
        (_m, ok) => { host.current?.classList.remove('panning'); if (ok && !moved) openMenu(x, y, target); });
    }
  };
  const pinch = () => {
    const b = host.current!.getBoundingClientRect(); const two = () => { const [a, c] = [...fingers.current.values()]; return { x: (a!.x + c!.x) / 2 - b.left, y: (a!.y + c!.y) / 2 - b.top, d: Math.hypot(a!.x - c!.x, a!.y - c!.y) || 1 }; };
    const s = two(), v = { ...view.current };
    const mv = () => { if (fingers.current.size < 2) return; const n = two(); const k = Math.min(2, Math.max(0.2, (v.k * n.d) / s.d)); look(n.x - ((s.x - v.x) / v.k) * k, n.y - ((s.y - v.y) / v.k) * k, k); };
    const up = () => { if (fingers.current.size < 2) { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  useEffect(() => {
    const mv = (e: PointerEvent) => { if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const up = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    const calm = () => { space.current = 'up'; host.current?.classList.remove('grab'); }; addEventListener('blur', calm);
    return () => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('blur', calm); stopGesture.current?.(); };
  }, []);

  const onEmpty = (t: EventTarget | null) => t === host.current || t === worldEl.current;
  const press = (e: React.PointerEvent) => {
    if (!onEmpty(e.target) || e.button !== 0) return;
    focus(); setHelp(false);
    if (!e.shiftKey) { let moved = false; const x = e.clientX, y = e.clientY; const v = view.current, sx = x - v.x, sy = y - v.y; host.current!.classList.add('panning'); track(e, (m) => { if (!moved && Math.hypot(m.clientX - x, m.clientY - y) < 3) return; moved = true; look(m.clientX - sx, m.clientY - sy, view.current.k); }, () => { host.current?.classList.remove('panning'); if (!moved) select([]); }); return; }
    const o = world(e), base = new Set(picked);
    const inside = (b: Box) => nodes.filter((n) => { const q = pos(n.key); return n.idx >= -1 && q.x < b.x1 && q.x + NODE_W > b.x0 && q.y < b.y1 && q.y + n.h > b.y0; }).map((n) => n.key);
    track(e, (m) => { const w = world(m); const b = { x0: Math.min(o.x, w.x), y0: Math.min(o.y, w.y), x1: Math.max(o.x, w.x), y1: Math.max(o.y, w.y) }; setBox(b); setPicked(new Set([...base, ...inside(b)])); }, (m, ok) => { setBox(null); if (!ok) { setPicked(base); return; } const w = world(m); select(new Set([...base, ...inside({ x0: Math.min(o.x, w.x), y0: Math.min(o.y, w.y), x1: Math.max(o.x, w.x), y1: Math.max(o.y, w.y) })])); });
  };
  const pressNode = (e: React.PointerEvent, n: NodeV, grab: boolean) => {
    if (e.button !== 0) return; e.stopPropagation(); if (!(e.target as HTMLElement).closest('input, select, textarea')) focus(); if (e.shiftKey) { e.preventDefault(); getSelection()?.removeAllRanges(); }
    if (e.shiftKey) { const s = new Set(picked); if (s.has(n.key)) s.delete(n.key); else s.add(n.key); select(s); if (!s.has(n.key)) return; }
    const group = e.shiftKey ? nodes.filter((m) => m.key === n.key || picked.has(m.key)) : picked.has(n.key) ? chosen : [n];
    if (!picked.has(n.key) && !e.shiftKey) select([n.key]);
    if (!grab) return;
    const s = world(e); const from = group.map((m) => ({ key: m.key, h: m.h, ...pos(m.key) })); const rest = nodes.filter((m) => !group.includes(m)).map((m) => ({ h: m.h, ...pos(m.key) }));
    const main = from.find((m) => m.key === n.key)!; let over: Pos | null = null;
    track(e, (m) => {
      const w = world(m); let dx = w.x - s.x, dy = w.y - s.y; if (!over && Math.hypot(dx, dy) * view.current.k < 3) return;
      // Line up with other blocks when close; hold Alt to move freely.
      const g: Guide = {}; const near = 6 / view.current.k;
      if (!m.altKey) {
        let bx = near, by = near; const x = main.x + dx, y = main.y + dy; let ax = 0, ay = 0;
        for (const r of rest) { if (Math.abs(r.x - x) < bx) { bx = Math.abs(r.x - x); ax = r.x - x; g.x = r.x; } if (Math.abs(r.y - y) < by) { by = Math.abs(r.y - y); ay = r.y - y; g.y = r.y; } }
        dx += ax; dy += ay;
      }
      over = Object.fromEntries(from.map((q) => [q.key, { x: Math.round(q.x + dx), y: Math.round(q.y + dy) }])); setMoving(over); setGuide(g);
    }, (_m, ok) => { setMoving(null); setGuide(null); if (over && ok) p.onLayout(snapshot(over)); else if (!over && ok && !e.shiftKey && group.length > 1) select([n.key]); });
  };
  const dragWire = (e: React.PointerEvent, n: NodeV, port: number) => {
    if (e.button !== 0) return; e.stopPropagation(); if (p.locked) return;
    const o = n.outs[port]!; setWire({ from: n.key, port, name: o.name, type: o.type ?? '?', ...world(e) });
    track(e, (m) => { const q = world(m); setWire((w) => (w ? { ...w, ...q } : w)); }, (m, ok) => {
      setWire(null); if (!ok) return;
      const el = document.elementFromPoint(m.clientX, m.clientY) as HTMLElement | null; const row = el?.closest<HTMLElement>('[data-slot]');
      if (row) edit((d) => connect(d, fn.name, o.name, +row.dataset.node!, row.dataset.slot!, row.dataset.type));
      else if (el && !el.closest('.node') && host.current!.contains(el) && o.type) openPick(m.clientX, m.clientY, { name: o.name, type: o.type });
    });
  };

  // Listened for on the page: browsers aim clipboard events at stray text selections, not at what has focus.
  const board = useRef({ toClipboard, paste }); board.current = { toClipboard, paste };
  useEffect(() => {
    const c = (e: ClipboardEvent) => board.current.toClipboard(e, false), x = (e: ClipboardEvent) => board.current.toClipboard(e, true), v = (e: ClipboardEvent) => board.current.paste(e);
    document.addEventListener('copy', c); document.addEventListener('cut', x); document.addEventListener('paste', v);
    return () => { document.removeEventListener('copy', c); document.removeEventListener('cut', x); document.removeEventListener('paste', v); };
  }, []);

  // ---- wheel: a mouse wheel zooms, a trackpad scrolls. Decided once per gesture so it never flips midway.
  useEffect(() => {
    const el = host.current!; let mode: 'zoom' | 'pan' = 'pan', at = 0;
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.quick, .keys')) return;
      e.preventDefault(); const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; const dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.timeStamp - at > 220) mode = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 80) ? 'zoom' : 'pan'; at = e.timeStamp;
      const b = el.getBoundingClientRect(), v = view.current; const cx = e.clientX - b.left, cy = e.clientY - b.top;
      const clamp = (n: number, m: number) => Math.min(m, Math.max(-m, n));
      if (e.ctrlKey || e.metaKey) zoomTo(v.k * Math.exp(-clamp(dy, 24) * 0.0095), cx, cy);
      else if (e.shiftKey) look(v.x - (dx || dy), v.y, v.k);
      else if (mode === 'zoom') zoomTo(v.k * Math.exp(-clamp(dy, 120) * 0.0013), cx, cy);
      else look(v.x - dx, v.y - dy, v.k);
    };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, []);

  // ---- keys
  const key = (e: React.KeyboardEvent) => {
    if (e.target !== host.current) return;
    const cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(); const did = () => e.preventDefault();
    if (e.key === ' ') { did(); if (!e.repeat && space.current === 'up') { space.current = 'down'; host.current!.classList.add('grab'); } return; }
    if (cmd && k === 'a') { did(); select(nodes.map((n) => n.key)); return; }
    if (cmd && k === 'd') { did(); if (chosen.length) copies(chosen); return; }
    if (cmd || e.altKey) return;
    if (e.key === 'Escape') { if (stopGesture.current) stopGesture.current(); else { setHelp(false); select([]); } return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && chosen.length) { did(); remove(chosen); return; }
    const step = e.shiftKey ? 40 : 8; const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (arrow) { did(); if (chosen.length) shift(arrow[0] * step, arrow[1] * step); else { const v = view.current; look(v.x - arrow[0] * 60, v.y - arrow[1] * 60, v.k); } return; }
    if (k === 'f') fit(0.2, chosen.length ? chosen : nodes); else if (k === 't') tidy(); else if (k === '0') zoomTo(1); else if (k === '+' || k === '=') zoomTo(view.current.k * 1.2); else if (k === '-') zoomTo(view.current.k / 1.2); else if (k === '?') setHelp((h) => !h); else return;
    did();
  };
  const keyUp = (e: React.KeyboardEvent) => {
    if (e.key !== ' ') return; const was = space.current; space.current = 'up'; host.current!.classList.remove('grab');
    if (was === 'down' && e.target === host.current) { e.preventDefault(); const b = host.current!.getBoundingClientRect(); openPick(b.left + last.current.x, b.top + last.current.y); }
  };
  const drop = (e: React.DragEvent) => { const b = BLOCKS[+e.dataTransfer.getData(DRAG_TYPE)]; if (!e.dataTransfer.types.includes(DRAG_TYPE) || !b || p.locked) return; e.preventDefault(); const w = world(e); p.onAdd(b, { x: Math.round(w.x - NODE_W / 2), y: Math.round(w.y - 20) }, undefined, snapshot()); };

  const keep = (e: React.MouseEvent) => { e.preventDefault(); focus(); }; // buttons on the canvas must not take the keyboard away from it
  const api = useRef<Api>(null!);
  api.current = { edit, lang, fnName: fn.name, locked: p.locked, press: pressNode, dragWire, note: (k) => { if (k) select([k]); setNoting(k); }, copy: (n) => copies([n]), remove: (n) => remove([n]) };

  return (
    <div className={`graph${p.locked ? ' locked' : ''}${chosen.length > 1 ? ' several' : ''}`} ref={host} tabIndex={0} onPointerDownCapture={capture} onPointerDown={press} onKeyDown={key} onKeyUp={keyUp}
      onPointerMove={(e) => { const b = host.current!.getBoundingClientRect(); last.current = { x: e.clientX - b.left, y: e.clientY - b.top }; }} onAuxClick={(e) => e.preventDefault()}
      onContextMenu={(e) => { if ((e.target as HTMLElement).closest('input, textarea')) return; e.preventDefault(); if ((e.nativeEvent as PointerEvent).pointerType === 'touch') { stopGesture.current?.(); openMenu(e.clientX, e.clientY, e.target as Element); } }}
      onDoubleClick={(e) => { if (onEmpty(e.target)) openPick(e.clientX, e.clientY); }} onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault(); }} onDrop={drop} aria-label={`Block graph for ${fn.name}`}>
      <div className="world" ref={worldEl}>
        <svg className="wires" aria-hidden="true">
          {wires.map((w, i) => <path key={i} d={paths[i]} className={picked.has(w.from) || picked.has(w.to) ? 'hot' : ''} />)}
          {wire && <path d={curve(outPoint(nodes.find((n) => n.key === wire.from)!, pos(wire.from), wire.port), wire)} className="hot" strokeDasharray="5 4" />}
          {guide?.x !== undefined && <path className="guide" d={`M${guide.x} -9999V9999`} />}
          {guide?.y !== undefined && <path className="guide" d={`M-9999 ${guide.y}H9999`} />}
        </svg>
        {nodes.map((n) => <NodeCard key={n.key} n={n} x={pos(n.key).x} y={pos(n.key).y} sel={picked.has(n.key)} noting={noting === n.key} wiring={wire ? wire.type : null} lang={lang} locked={p.locked} api={api} />)}
        {box && <div className="marquee" style={{ left: box.x0, top: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0 }} />}
      </div>
      {chosen.length > 1 && !box && !moving && <div className="many" role="toolbar" aria-label="Selected blocks" onMouseDown={keep} onClick={focus}>
        <span>{chosen.length} blocks</span><i />
        <button onClick={() => align('left')} aria-label="Line up in a column" title="Line up left edges"><AlignLeft size={16} /></button>
        <button onClick={() => align('top')} aria-label="Line up in a row" title="Line up top edges"><AlignTop size={16} /></button>
        <button onClick={() => align('row')} aria-label="Space out across" title="Even spacing across"><DotsThreeOutline size={16} /></button>
        <button onClick={() => align('column')} aria-label="Space out down" title="Even spacing down"><DotsThreeOutlineVertical size={16} /></button><i />
        <button onClick={() => copies(chosen)} aria-label="Duplicate selected" title="Duplicate"><CopySimple size={16} /></button>
        <button onClick={() => remove(chosen)} aria-label="Delete selected" title="Delete"><Trash size={16} /></button>
      </div>}
      {pick && <QuickAdd x={Math.max(8, pick.sx)} y={Math.max(8, pick.sy)} type={pick.wire?.type} onClose={() => { setPick(null); focus(); }}
        onPick={(b) => { p.onAdd(b, { x: Math.round(pick.wx), y: Math.round(pick.wy) }, pick.wire, snapshot()); setPick(null); focus(); }} />}
      {menu && <Menu x={menu.x} y={menu.y} host={host} onClose={() => { setMenu(null); focus(); }} items={((): Item[] => {
        const here = world({ clientX: menu.cx, clientY: menu.cy }); const one = chosen.length === 1 ? chosen[0]! : null; const edits = !p.locked;
        const pasteItem: Item = { label: 'Paste', keys: 'Ctrl V', off: !edits, run: () => { navigator.clipboard.readText().then((t) => put(t, here)).catch(() => p.onNote('Your browser blocked that. Press Ctrl V instead.')); } };
        const send = (cut: boolean) => { const t = take(cut); if (t) navigator.clipboard.writeText(t).catch(() => p.onNote(`Your browser blocked that. Press Ctrl ${cut ? 'X' : 'C'} instead.`)); };
        if (menu.key && chosen.length) return [
          ...(one && one.idx >= 0 ? [{ label: one.note ? 'Edit comment' : 'Add a comment', off: !edits, run: () => setNoting(one.key) }] : []),
          { label: 'Duplicate', keys: 'Ctrl D', off: !edits, run: () => copies(chosen) }, { label: 'Copy', keys: 'Ctrl C', off: !edits, run: () => send(false) }, { label: 'Cut', keys: 'Ctrl X', off: !edits, run: () => send(true) }, null,
          ...(chosen.length > 1 ? [{ label: 'Line up in a column', run: () => align('left') }, { label: 'Line up in a row', run: () => align('top') }, null] : []),
          { label: 'Select everything feeding it', run: () => select(upstream(chosen.map((n) => n.key))) }, { label: 'Zoom to selection', keys: 'F', run: () => fit(0.2, chosen) }, null,
          { label: chosen.length > 1 ? `Delete ${chosen.length} blocks` : 'Delete', keys: 'Del', off: !edits || chosen.every((n) => n.idx < 0), danger: true, run: () => remove(chosen) },
        ];
        return [{ label: 'Add a block', keys: 'Space', off: !edits, run: () => openPick(menu.cx, menu.cy) }, pasteItem, null, { label: 'Select all', keys: 'Ctrl A', run: () => select(nodes.map((n) => n.key)) }, null,
          { label: 'Fit everything', keys: 'F', run: () => fit() }, { label: 'Zoom to 100%', keys: '0', run: () => zoomTo(1, menu.x, menu.y) }, { label: 'Tidy up', keys: 'T', run: tidy }, null, { label: 'Shortcuts', keys: '?', run: () => setHelp(true) }];
      })()} />}
      {help && <div className="keys" role="dialog" aria-label="Shortcuts"><h2>Shortcuts</h2><dl>{SHORTCUTS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>}
      <div className="graph-hint">Double-click to add a block. Shift-drag to select several.</div>
      <div className="graph-tools" onMouseDown={keep}>
        <button onClick={() => zoomTo(view.current.k / 1.2)} aria-label="Zoom out"><Minus size={13} weight="bold" /></button>
        <span className="zoom" ref={zoomEl}>100%</span>
        <button onClick={() => zoomTo(view.current.k * 1.2)} aria-label="Zoom in"><Plus size={13} weight="bold" /></button>
        <i />
        <button onClick={() => fit()}><ArrowsIn size={14} />Fit</button>
        <button onClick={tidy}><MagicWand size={14} />Tidy</button>
        <button onClick={() => setHelp(!help)} aria-label="Shortcuts" aria-expanded={help} title="Shortcuts"><Keyboard size={16} /></button>
      </div>
    </div>
  );
}

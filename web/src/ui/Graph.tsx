import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { print, printStmt, parseExpr, type Doc, type Fn, type Lang } from '../lang/lang';
import { BY_NAME, BLOCKS, SAMPLERS, type Block } from '../lang/stdlib';
import { NODE_W, bestCols, bounds, connect, curve, disconnect, duplicate, fmtNum, noteH, outPoint, positions, pullOut, removeNode, routeWires, setNote, setSlot, viewFn, type NodeV, type Pos, type Slot } from '../lang/graph';
import type { Layout } from '../data/seeds';
import { BlockIcon } from './Icon';
import { DRAG_TYPE, QuickAdd } from './Blocks';
import { ArrowsIn, ChatText, CopySimple, MagicWand, Minus, Plus, X } from '@phosphor-icons/react';

type Edit = (f: (d: Doc) => Doc | string) => void;

// All three drags must also end when release happens outside the window.
function trackPointer(e: React.PointerEvent, move: (m: PointerEvent) => void, finish: (m?: PointerEvent) => void) {
  const el = e.currentTarget;
  const { pointerId } = e;
  const button = e.button === 2 ? 2 : e.button === 1 ? 4 : 1;
  const events = new AbortController();
  const options = { signal: events.signal };
  const stop = (m?: PointerEvent) => {
    events.abort();
    if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    finish(m);
  };
  el.setPointerCapture(pointerId);
  window.addEventListener('pointermove', m => {
    if (m.pointerId !== pointerId) return;
    if (m.buttons & button) move(m); else stop();
  }, options);
  window.addEventListener('pointerup', m => { if (m.pointerId === pointerId) stop(m); }, options);
  window.addEventListener('pointercancel', m => { if (m.pointerId === pointerId) stop(); }, options);
  el.addEventListener('lostpointercapture', ev => { if ((ev as PointerEvent).pointerId === pointerId) stop(); }, options);
  window.addEventListener('blur', () => stop(), options);
}

function SlotRow({ n, sl, fnName, lang, edit, wiring }: { n: NodeV; sl: Slot; fnName: string; lang: Lang; edit: Edit; wiring: string | null }) {
  const [typing, setTyping] = useState<string | null>(null);
  const original = useRef('');
  const drag = useRef<{ x: number; v: number; moved: boolean; raf: number } | null>(null);
  const set = (text: string) => { const e = parseExpr(text, lang); if (e) edit((d) => setSlot(d, fnName, n.idx, sl.key, e)); return !!e; };
  const numeric = (text: string) => original.current.includes('.') && /^-?\d+$/.test(text) ? text + '.0' : text;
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
    <div className="row"><input className="mono" autoFocus value={typing} aria-label={sl.label} onChange={(e) => {
        const text = e.target.value;
        setTyping(text);
        if (sl.kind === 'num' && /^-?\d+(?:\.\d+)?$/.test(text)) set(numeric(text));
      }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { if (set(numeric(typing))) setTyping(null); } else if (e.key === 'Escape') { set(original.current); setTyping(null); } }}
      onBlur={() => { set(numeric(typing)); setTyping(null); }} onPointerDown={(e) => e.stopPropagation()} /></div>
  );
  return (
    <div className={cls} data-node={n.idx} data-slot={sl.kind === 'self' ? undefined : sl.key} data-type={sl.type}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onLostPointerCapture={up} onPointerCancel={up} onDoubleClick={() => {
        if (sl.kind === 'self' || sl.kind === 'tex') return;
        original.current = sl.text;
        setTyping(sl.text);
      }}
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

export function Graph(p: { functions: Fn[]; texture?: (i: number) => React.ReactNode; inspect?: boolean; pin?: string; onPin?: () => void; fn: Fn; lang: Lang; layout: Layout; sel: string | null; locked: boolean; onSel: (key: string | null) => void; edit: Edit; onLayout: (l: Layout) => void; onAdd: (b: Block, at: { x: number; y: number }, wire?: { name: string; type: string }, base?: Layout) => void }) {
  const { fn, lang, edit } = p;
  const [detail, setDetail] = useState<NodeV | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const { nodes, wires } = useMemo(() => viewFn(fn, lang), [fn, lang]);
  const [cols, setCols] = useState(3);
  const [arranged, setArranged] = useState(0);
  const [view, setView] = useState({ x: 16, y: 16, k: 1 });
  const [moving, setMoving] = useState<{ key: string; x: number; y: number } | null>(null);
  const [wire, setWire] = useState<{ from: string; port: number; name: string; type: string; x: number; y: number } | null>(null);
  const [pick, setPick] = useState<{ sx: number; sy: number; wx: number; wy: number; wire?: { name: string; type: string } } | null>(null);
  const [noting, setNoting] = useState<string | null>(null);
  const last = useRef({ x: 200, y: 160 });
  const openPick = (cx: number, cy: number, wire?: { name: string; type: string }) => { if (p.locked) return; const b = host.current!.getBoundingClientRect(); const w = world({ clientX: cx, clientY: cy }); setPick({ sx: Math.min(cx - b.left, b.width - 372), sy: Math.min(cy - b.top, b.height - 390), wx: w.x, wy: w.y, wire }); };
  const saved = useMemo(() => { const o: Pos = {}; const pre = fn.name + '/'; for (const [k, v] of Object.entries(p.layout)) if (k.startsWith(pre)) o[k.slice(pre.length)] = v; return o; }, [p.layout, fn.name]);
  const still = useMemo(() => positions(nodes, wires, saved, cols), [nodes, wires, saved, cols]);
  const at = useMemo(() => (moving ? { ...still, [moving.key]: { x: moving.x, y: moving.y } } : still), [still, moving]);
  const paths = useMemo(() => routeWires(nodes, wires, at), [nodes, wires, at]);
  const pos = (key: string) => at[key] ?? { x: 0, y: 0 };
  // Once anything is placed by hand, remember where everything is, so nothing else jumps.
  const others = () => Object.fromEntries(Object.entries(p.layout).filter(([k]) => !k.startsWith(fn.name + '/')));
  const snapshot = (over: Pos = {}): Layout => ({ ...others(), ...Object.fromEntries(Object.entries({ ...still, ...over }).map(([k, v]) => [`${fn.name}/${k}`, v])) });
  const world = (e: { clientX: number; clientY: number }) => { const b = host.current!.getBoundingClientRect(); return { x: (e.clientX - b.left - view.x) / view.k, y: (e.clientY - b.top - view.y) / view.k }; };

  const fit = (floor = 0.15) => {
    const b = host.current!.getBoundingClientRect(); if (!nodes.length || !b.width) return;
    const g = bounds(nodes, still);
    const k = Math.min(1, Math.max(floor, Math.min((b.width - 48) / g.w, (b.height - 88) / g.h)));
    setView({ x: Math.max(24, (b.width - g.w * k) / 2) - g.x * k, y: 28 - g.y * k, k });
  };
  const arrange = () => { const b = host.current!.getBoundingClientRect(); if (b.width) setCols(bestCols(nodes, wires, b.width - 48, b.height - 88)); setArranged((n) => n + 1); };
  useLayoutEffect(arrange, [fn.name]);
  useLayoutEffect(() => { if (arranged) fit(p.inspect ? 0.35 : 0.6); }, [arranged]);

  const pan = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    const right = e.button === 2;
    if (!e.isPrimary || target.closest('.quick, .graph-tools, input, textarea, select, .tex-row')) return;
    if (!right && target !== e.currentTarget && !target.classList.contains('world')) return;
    e.stopPropagation();
    if (right) { e.preventDefault(); setPick(null); }
    else p.onSel(null);
    e.currentTarget.focus();
    const { clientX, clientY } = e;
    let dragged = false;
    trackPointer(e, m => {
      const dx = m.clientX - clientX, dy = m.clientY - clientY;
      if (right && !dragged && Math.hypot(dx, dy) < 5) return;
      dragged = true;
      setView({ ...view, x: view.x + dx, y: view.y + dy });
    }, m => {
      if (m && right && !dragged && Math.hypot(m.clientX - clientX, m.clientY - clientY) < 5) openPick(clientX, clientY);
    });
  };
  const zoom = (f: number, cx?: number, cy?: number) => setView((v) => {
    const b = host.current!.getBoundingClientRect(); const x = cx ?? b.width / 2, y = cy ?? b.height / 2;
    const k = Math.min(2, Math.max(0.25, v.k * f));
    return { k, x: x - ((x - v.x) / v.k) * k, y: y - ((y - v.y) / v.k) * k };
  });
  useEffect(() => {
    const el = host.current!;
    const wheel = (e: WheelEvent) => {
      const target = e.target as Element;
      const popup = target.closest('.quick');
      if (popup) {
        if (!target.closest('.quick-list')) {
          e.preventDefault();
          popup.querySelector('.quick-list')?.scrollBy(0, e.deltaY * (e.deltaMode === 1 ? 16 : 1));
        }
        return;
      }
      e.preventDefault(); const b = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.01), e.clientX - b.left, e.clientY - b.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const dragNode = (e: React.PointerEvent, n: NodeV) => {
    e.stopPropagation(); p.onSel(n.key); host.current!.focus();
    const s = world(e); const o = pos(n.key); let cur = { key: n.key, x: o.x, y: o.y }; let moved = false;
    const mv = (m: PointerEvent) => { const w = world(m); moved = true; cur = { key: n.key, x: Math.round(o.x + w.x - s.x), y: Math.round(o.y + w.y - s.y) }; setMoving(cur); };
    const up = (m?: PointerEvent) => {
      if (m && moved) p.onLayout(snapshot({ [n.key]: { x: cur.x, y: cur.y } }));
      setMoving(null);
    };
    trackPointer(e, mv, up);
  };
  const dragWire = (e: React.PointerEvent, n: NodeV, port: number) => {
    e.stopPropagation(); if (p.locked) return;
    const o = n.outs[port]!; const w0 = world(e);
    setWire({ from: n.key, port, name: o.name, type: o.type ?? '?', ...w0 });
    const mv = (m: PointerEvent) => setWire((w) => (w ? { ...w, ...world(m) } : w));
    const up = (m?: PointerEvent) => {
      setWire(null);
      if (!m) return;
      const el = document.elementFromPoint(m.clientX, m.clientY) as HTMLElement | null;
      const row = el?.closest<HTMLElement>('[data-slot]');
      if (row) edit((d) => connect(d, fn.name, o.name, +row.dataset.node!, row.dataset.slot!, row.dataset.type));
      else if (el && !el.closest('.node') && host.current!.contains(el) && o.type) openPick(m.clientX, m.clientY, { name: o.name, type: o.type });
    };
    trackPointer(e, mv, up);
  };
  const key = (e: React.KeyboardEvent) => {
    if (p.inspect) return;
    if (e.target === host.current && e.key.toLowerCase() === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); p.onPin?.(); return;
    }
    if (e.target === host.current && e.key === 'Enter' && p.sel) setDetail(nodes.find(n => n.key === p.sel) ?? null);
    if ((e.key === ' ' || e.key === 'Tab') && e.target === host.current) { e.preventDefault(); const b = host.current!.getBoundingClientRect(); openPick(b.left + last.current.x, b.top + last.current.y); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && p.sel && !p.locked) { const n = nodes.find((x) => x.key === p.sel); if (n && n.idx >= 0) { e.preventDefault(); edit((d) => duplicate(d, fn.name, n.idx)); } return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && p.sel && !p.locked) { const n = nodes.find((x) => x.key === p.sel); if (n && n.idx >= 0) { e.preventDefault(); edit((d) => removeNode(d, fn.name, n.idx)); p.onSel(null); } }
  };

  const drop = (e: React.DragEvent) => { const b = BLOCKS[+e.dataTransfer.getData(DRAG_TYPE)]; if (!e.dataTransfer.types.includes(DRAG_TYPE) || !b || p.locked) return; e.preventDefault(); const w = world(e); p.onAdd(b, { x: Math.round(w.x - NODE_W / 2), y: Math.round(w.y - 20) }, undefined, snapshot()); };

  return (
    <>
    <div className={`graph${p.locked && !p.inspect ? ' locked' : ''}`} ref={host} tabIndex={0} onPointerDownCapture={pan}
      onContextMenu={(e) => { if (!(e.target as Element).closest('input, textarea')) e.preventDefault(); }} onKeyDown={key} onPointerMove={(e) => { const b = host.current!.getBoundingClientRect(); last.current = { x: e.clientX - b.left, y: e.clientY - b.top }; }}
      onDoubleClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('world')) openPick(e.clientX, e.clientY); }} onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault(); }} onDrop={p.inspect ? undefined : drop} aria-label={`Block graph for ${fn.name}`}>
      <div className="world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
        <svg className="wires" aria-hidden="true">
          {wires.map((w, i) => <path key={i} d={paths[i]} className={p.sel === w.from || p.sel === w.to ? 'hot' : ''} />)}
          {wire && <path d={curve(outPoint(nodes.find((n) => n.key === wire.from)!, pos(wire.from), wire.port), wire)} className="hot" strokeDasharray="5 4" />}
        </svg>
        {nodes.map((n) => {
          const q = pos(n.key);
          return (
            <div key={n.key} className={`node${p.sel === n.key ? ' sel' : ''}${p.pin === n.key ? ' pinned' : ''}`} onDoubleClick={(e) => {
              if ((e.target as Element).closest('button, input, select, textarea, [data-slot]')) return;
              e.stopPropagation(); setDetail(n);
            }} style={{ left: q.x, top: q.y, width: NODE_W }} onPointerDown={(e) => { e.stopPropagation(); p.onSel(n.key); host.current!.focus(); }}>
              <div className="head" onPointerDown={(e) => dragNode(e, n)} title={[n.doc, 'Double-click to inspect'].filter(Boolean).join(' ')}>
                <BlockIcon cat={n.cat} name={n.icon} size={24} /><span className="title">{n.title}</span>
                {n.kind !== 'in' && n.outs[0] && <span className="out">{n.outs[0].name}</span>}
                {n.kind !== 'in' && n.outs[0] && <button className="port outp" aria-label={`Drag a wire from ${n.outs[0].name}`} onPointerDown={(e) => dragWire(e, n, 0)} />}
                {n.idx >= 0 && !p.locked && <div className="acts" onPointerDown={(e) => e.stopPropagation()}>
                  <button aria-label={`Comment on ${n.title}`} title="Comment" onClick={() => { p.onSel(n.key); setNoting(n.key); }}><ChatText size={14} /></button>
                  {n.kind === 'let' && <button aria-label={`Copy ${n.title}`} title="Copy" onClick={() => edit((d) => duplicate(d, fn.name, n.idx))}><CopySimple size={14} /></button>}
                  <button aria-label={`Delete ${n.title}`} title="Delete" onClick={() => { edit((d) => removeNode(d, fn.name, n.idx)); p.onSel(null); }}><X size={12} weight="bold" /></button>
                </div>}
              </div>
              {n.kind === 'in' && n.outs.map((o, i) => (
                <div className="row outrow" key={o.name}><span className="label">{o.type}</span><span className="val">{o.name}</span>
                  <button className="port outp" aria-label={`Drag a wire from ${o.name}`} onPointerDown={(e) => dragWire(e, n, i)} /></div>
              ))}
              {n.slots.map((sl) => p.inspect ?
                <div className="row" key={sl.key} title={sl.text}><i className={`port in${sl.refs.length ? ' on' : ''}`} /><span className="label">{sl.label}</span><span className="val">{sl.text}</span></div>
                : <SlotRow key={sl.key} n={n} sl={sl} fnName={fn.name} lang={lang} edit={edit} wiring={wire ? wire.type : null} />)}
              {p.texture && n.slots.map(s => s.kind === 'tex' && s.text.startsWith('iChannel') && <div key={s.key}>{p.texture!(Number(s.text.slice(8)))}</div>)}
              {n.raw.length > 0 && <pre className="raw mono">{n.raw.slice(0, 10).join('\n')}</pre>}
              <Note className="note" text={n.note} label={`Comment on ${n.title}`} editing={noting === n.key} style={n.note ? { height: noteH(n.note) } : undefined} onEdit={(on) => setNoting(on && !p.locked ? n.key : null)} onSave={(t) => edit((d) => setNote(d, fn.name, n.idx, t))} />
            </div>
          );
        })}
      </div>
      {pick && <QuickAdd x={Math.max(8, pick.sx)} y={Math.max(8, pick.sy)} type={pick.wire?.type} onClose={() => { setPick(null); host.current?.focus(); }}
        onPick={(b) => { p.onAdd(b, { x: Math.round(pick.wx), y: Math.round(pick.wy) }, pick.wire, snapshot()); setPick(null); host.current?.focus(); }} />}
      <div className="graph-hint">{p.inspect ? 'Double-click a block to inspect' : 'Right-click or Space to add'}</div>
      <div className="graph-tools">
        <button onClick={() => zoom(0.8)} aria-label="Zoom out"><Minus size={13} weight="bold" /></button>
        <span className="zoom">{Math.round(view.k * 100)}%</span>
        <button onClick={() => zoom(1.25)} aria-label="Zoom in"><Plus size={13} weight="bold" /></button>
        <i />
        <button onClick={() => fit()}><ArrowsIn size={14} />Fit</button>
        <button onClick={() => { p.onLayout(others()); arrange(); }}><MagicWand size={14} />Tidy</button>
      </div>
    </div>
    {detail && <Details node={detail} fn={fn} lang={lang} functions={p.functions} close={() => { setDetail(null); host.current?.focus(); }} />}
    </>
  );
}

function Details({ node, fn, lang, functions, close }: {
  node: NodeV; fn: Fn; lang: Lang; functions: Fn[]; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [layout, setLayout] = useState<Layout>({});
  const [sel, select] = useState<string | null>(null);
  useLayoutEffect(() => { dialog.current!.showModal(); }, []);
  const stmt = fn.body[node.idx];
  const expr = stmt && stmt.k !== 'raw' ? stmt.e : null;
  const callee = expr?.k === 'call' ? functions.find(f => f.name === expr.f) ?? BY_NAME.get(expr.f)?.fn : undefined;
  const source = callee ? print({ items: [callee] }, lang).text : stmt ? printStmt(stmt, lang) : print({ items: [fn] }, lang).text.split('{')[0];
  return (
    <dialog ref={dialog} className="composition" aria-label={node.title + ' details'} onClose={close}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <header><BlockIcon cat={node.cat} name={node.icon} size={24} /><strong>{node.title}</strong>
        <span>{node.doc}</span><button className="icon" aria-label="Close details" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </header>
      <div className="bindings">{node.slots.map((s, i) => <code key={s.key}>{callee?.params[i]?.name ?? s.label} = {s.text}</code>)}
        {node.outs.map(o => <code key={o.name}>→ {o.type} {o.name}</code>)}</div>
      {callee && <Graph inspect locked fn={callee} functions={functions} lang={lang} layout={layout} onLayout={setLayout}
        sel={sel} onSel={select} edit={() => {}} onAdd={() => {}} />}
      <pre className="mono">{source}</pre>
    </dialog>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { parseExpr, type Doc, type Fn, type Lang } from '../lang/lang';
import { CAT_COLOR, SAMPLERS, TYPE_COLOR, type Block } from '../lang/stdlib';
import { NODE_W, HEAD_H, ROW_H, autoLayout, connect, disconnect, fmtNum, removeNode, setSlot, viewFn, type NodeV, type Slot } from '../lang/graph';
import type { Layout } from '../data/seeds';
import { BlockIcon } from './Icon';
import { QuickAdd } from './Blocks';
import { X } from '@phosphor-icons/react';

const tc = (t?: string) => ({ color: TYPE_COLOR[t ?? ''] ?? '#6b7178' });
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
      {sl.kind === 'num' && ranged && <span className="fill" style={{ width: `calc((100% - 16px) * ${Math.min(1, Math.max(0, (v - sl.min!) / (sl.max! - sl.min!)))})` }} />}
      <button className={`port in${sl.refs.length ? ' on' : ''}`} style={tc(sl.type)} aria-label={sl.refs.length ? `Disconnect ${sl.label}` : `${sl.label} input`}
        onPointerDown={(e) => e.stopPropagation()} onClick={() => sl.kind === 'wire' && edit((d) => disconnect(d, fnName, n.idx, sl))} />
      <span className="label">{sl.label}</span>
      {sl.kind === 'color'
        ? <input type="color" value={hex()} aria-label={sl.label} onChange={(e) => fromHex(e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
        : sl.kind === 'tex'
          ? <select className="mono" value={sl.text} aria-label={sl.label} onChange={(e) => set(e.target.value)} onPointerDown={(e) => e.stopPropagation()}>{SAMPLERS.map((x) => <option key={x} value={x}>{x.replace('iChannel', 'Texture ').replace('iBuffer', 'Buffer ')}</option>)}</select>
          : <span className={sl.kind === 'wire' ? 'val mono ref' : 'val mono'}>{sl.text}</span>}
    </div>
  );
}

export function Graph(p: { fn: Fn; lang: Lang; layout: Layout; sel: string | null; locked: boolean; onSel: (key: string | null) => void; edit: Edit; onLayout: (l: Layout) => void; onAdd: (b: Block, at: { x: number; y: number }, wire?: { name: string; type: string }) => void }) {
  const { fn, lang, edit } = p;
  const host = useRef<HTMLDivElement>(null);
  const { nodes, wires } = useMemo(() => viewFn(fn, lang), [fn, lang]);
  const auto = useMemo(() => autoLayout(nodes, wires), [nodes, wires]);
  const [view, setView] = useState({ x: 16, y: 16, k: 1 });
  const [moving, setMoving] = useState<{ key: string; x: number; y: number } | null>(null);
  const [wire, setWire] = useState<{ from: string; port: number; name: string; type: string; x: number; y: number } | null>(null);
  const [pick, setPick] = useState<{ sx: number; sy: number; wx: number; wy: number; wire?: { name: string; type: string } } | null>(null);
  const last = useRef({ x: 200, y: 160 });
  const openPick = (cx: number, cy: number, wire?: { name: string; type: string }) => { if (p.locked) return; const b = host.current!.getBoundingClientRect(); const w = world({ clientX: cx, clientY: cy }); setPick({ sx: Math.min(cx - b.left, b.width - 340), sy: Math.min(cy - b.top, b.height - 380), wx: w.x, wy: w.y, wire }); };
  const pos = (key: string) => (moving?.key === key ? moving : p.layout[`${fn.name}/${key}`] ?? auto[key] ?? { x: 0, y: 0 });
  const world = (e: { clientX: number; clientY: number }) => { const b = host.current!.getBoundingClientRect(); return { x: (e.clientX - b.left - view.x) / view.k, y: (e.clientY - b.top - view.y) / view.k }; };

  const fit = (floor = 0.15) => {
    const b = host.current!.getBoundingClientRect(); if (!nodes.length || !b.width) return;
    const xs = nodes.map((n) => pos(n.key)); const w = Math.max(...xs.map((q) => q.x)) + NODE_W + 40; const h = Math.max(...nodes.map((n) => pos(n.key).y + n.h)) + 40;
    const k = Math.min(1, Math.max(floor, Math.min((b.width - 32) / (w - 40), (b.height - 32) / (h - 40))));
    setView({ x: 16, y: 16, k });
  };
  useEffect(() => fit(0.78), [fn.name]);

  const pan = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).classList.contains('world')) return;
    p.onSel(null); host.current!.focus();
    const s = { x: e.clientX - view.x, y: e.clientY - view.y };
    const mv = (m: PointerEvent) => setView((v) => ({ ...v, x: m.clientX - s.x, y: m.clientY - s.y }));
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const zoom = (f: number, cx?: number, cy?: number) => setView((v) => {
    const b = host.current!.getBoundingClientRect(); const x = cx ?? b.width / 2, y = cy ?? b.height / 2;
    const k = Math.min(2, Math.max(0.25, v.k * f));
    return { k, x: x - ((x - v.x) / v.k) * k, y: y - ((y - v.y) / v.k) * k };
  });
  useEffect(() => {
    const el = host.current!;
    const wheel = (e: WheelEvent) => {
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
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (moved) p.onLayout({ ...p.layout, [`${fn.name}/${n.key}`]: { x: cur.x, y: cur.y } });
      setMoving(null);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const dragWire = (e: React.PointerEvent, n: NodeV, port: number) => {
    e.stopPropagation(); if (p.locked) return;
    const o = n.outs[port]!; const w0 = world(e);
    setWire({ from: n.key, port, name: o.name, type: o.type ?? '?', ...w0 });
    const mv = (m: PointerEvent) => setWire((w) => (w ? { ...w, ...world(m) } : w));
    const up = (m: PointerEvent) => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setWire(null);
      const el = document.elementFromPoint(m.clientX, m.clientY) as HTMLElement | null;
      const row = el?.closest<HTMLElement>('[data-slot]');
      if (row) edit((d) => connect(d, fn.name, o.name, +row.dataset.node!, row.dataset.slot!, row.dataset.type));
      else if (el && !el.closest('.node') && host.current!.contains(el) && o.type) openPick(m.clientX, m.clientY, { name: o.name, type: o.type });
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const key = (e: React.KeyboardEvent) => {
    if ((e.key === ' ' || e.key === 'Tab') && e.target === host.current) { e.preventDefault(); const b = host.current!.getBoundingClientRect(); openPick(b.left + last.current.x, b.top + last.current.y); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && p.sel && !p.locked) { const n = nodes.find((x) => x.key === p.sel); if (n && n.idx >= 0) { e.preventDefault(); edit((d) => removeNode(d, fn.name, n.idx)); p.onSel(null); } }
  };

  const outAt = (key: string, port: number) => { const n = nodes.find((x) => x.key === key)!; const q = pos(key); return { x: q.x + NODE_W, y: q.y + (n.kind === 'in' ? HEAD_H + port * ROW_H + ROW_H / 2 : HEAD_H / 2) }; };
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => { const dx = Math.max(36, Math.abs(b.x - a.x) / 2); return `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`; };

  return (
    <div className={`graph${p.locked ? ' locked' : ''}`} ref={host} tabIndex={0} onPointerDown={pan} onKeyDown={key} onPointerMove={(e) => { const b = host.current!.getBoundingClientRect(); last.current = { x: e.clientX - b.left, y: e.clientY - b.top }; }}
      onDoubleClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('world')) openPick(e.clientX, e.clientY); }} aria-label={`Block graph for ${fn.name}`}>
      <div className="world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
        <svg className="wires" aria-hidden="true">
          {wires.map((w, i) => { const q = pos(w.to); const b = { x: q.x, y: q.y + (w.slot < 0 ? HEAD_H / 2 : HEAD_H + w.slot * ROW_H + ROW_H / 2) }; return <path key={i} d={curve(outAt(w.from, w.port), b)} stroke={TYPE_COLOR[w.type ?? ''] ?? '#6b7178'} className={p.sel === w.from || p.sel === w.to ? 'hot' : ''} />; })}
          {wire && <path d={curve(outAt(wire.from, wire.port), wire)} stroke={TYPE_COLOR[wire.type] ?? '#6b7178'} className="hot" strokeDasharray="5 4" />}
        </svg>
        {nodes.map((n) => {
          const q = pos(n.key);
          return (
            <div key={n.key} className={`node${p.sel === n.key ? ' sel' : ''}`} style={{ left: q.x, top: q.y, width: NODE_W, ['--c' as string]: CAT_COLOR[n.cat] ?? '#6b7178' }} onPointerDown={(e) => { e.stopPropagation(); p.onSel(n.key); host.current!.focus(); }}>
              <div className="head" onPointerDown={(e) => dragNode(e, n)} title={n.doc || undefined}>
                <BlockIcon cat={n.cat} name={n.icon} size={28} /><span className="names"><span className="title">{n.title}</span><span className="family">{n.cat}</span></span>
                {n.kind !== 'in' && n.outs[0] && <span className="out mono">{n.outs[0].name}</span>}
                {n.kind !== 'in' && n.outs[0] && <button className="port outp" style={tc(n.outs[0].type)} aria-label={`Drag a wire from ${n.outs[0].name}`} onPointerDown={(e) => dragWire(e, n, 0)} />}
                {n.idx >= 0 && !p.locked && <button className="del" aria-label={`Delete ${n.title}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => { edit((d) => removeNode(d, fn.name, n.idx)); p.onSel(null); }}><X size={10} weight="bold" /></button>}
              </div>
              {n.kind === 'in' && n.outs.map((o, i) => (
                <div className="row outrow" key={o.name}><span className="label mono">{o.type}</span><span className="val mono">{o.name}</span>
                  <button className="port outp" style={tc(o.type)} aria-label={`Drag a wire from ${o.name}`} onPointerDown={(e) => dragWire(e, n, i)} /></div>
              ))}
              {n.slots.map((sl) => <SlotRow key={sl.key} n={n} sl={sl} fnName={fn.name} lang={lang} edit={edit} wiring={wire ? wire.type : null} />)}
              {n.raw.length > 0 && <pre className="raw mono">{n.raw.slice(0, 10).join('\n')}</pre>}
            </div>
          );
        })}
      </div>
      {pick && <QuickAdd x={Math.max(8, pick.sx)} y={Math.max(8, pick.sy)} type={pick.wire?.type} onClose={() => { setPick(null); host.current?.focus(); }}
        onPick={(b) => { p.onAdd(b, { x: Math.round(pick.wx), y: Math.round(pick.wy) }, pick.wire); setPick(null); host.current?.focus(); }} />}
      <div className="graph-hint">Double-click or press Space to add a block</div>
      <div className="graph-tools">
        <button onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(0.8)} aria-label="Zoom out">−</button>
        <button onClick={() => fit()}>Fit</button>
        <button onClick={() => { p.onLayout(Object.fromEntries(Object.entries(p.layout).filter(([k]) => !k.startsWith(fn.name + '/')))); setTimeout(() => fit()); }}>Tidy</button>
      </div>
    </div>
  );
}

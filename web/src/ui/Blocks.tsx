// Finding blocks: a browsable sidebar and a quick-add menu that opens at the cursor.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollArea, TextField, Kbd } from '@radix-ui/themes';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { BLOCKS, CATS, type Block } from '../lang/stdlib';
import { BlockIcon, blockIconKey } from './Icon';

const VISIBLE = BLOCKS.filter((b) => b.cat);
export const DRAG_TYPE = 'application/x-shaddy-block';
const RECENT = 'shaddy:recent';
export const remember = (b: Block) => { try { const r = [b.label, ...recent().filter((x) => x !== b.label)].slice(0, 6); localStorage.setItem(RECENT, JSON.stringify(r)); } catch { /* ignore */ } };
const recent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) ?? '[]').map((label: string) => label.replace(/ \u00b7 /g, ' ')); } catch { return []; } };

/** Ranked search over name, family, function name and description. `type` keeps only blocks with an input of that type. */
export function searchBlocks(q: string, type?: string): Block[] {
  const pool = VISIBLE.filter((b) => !type || b.args.some((a) => a.type === type));
  const s = q.trim().toLowerCase();
  if (!s) { const r = recent(); return [...pool].sort((a, b) => (r.indexOf(a.label) + 1 || 99) - (r.indexOf(b.label) + 1 || 99)); }
  const terms = s.split(/\s+/);
  const score = (b: Block): number => {
    const l = b.label.toLowerCase();
    if (l === s) return 100;
    if (l.startsWith(s)) return 80;
    if (l.split(/[\s-]/).some((w) => w.startsWith(s))) return 65;
    if (l.includes(s)) return 50;
    if (b.name.toLowerCase().includes(s)) return 40;
    if (b.cat.toLowerCase().includes(s)) return 30;
    if (b.doc.toLowerCase().includes(s)) return 20;
    let i = 0; for (const ch of l) if (ch === s[i]) i++;
    if (terms.length > 1 && terms.every(word => (l + ' ' + b.cat + ' ' + b.doc).toLowerCase().includes(word))) return 18;
    return i === s.length ? 8 : 0;
  };
  return pool.map((b) => [score(b), b] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, b]) => b);
}

function Item({ b, active, detail, onPick, onHover }: { b: Block; active?: boolean; detail?: boolean; onPick: (b: Block) => void; onHover?: (b: Block) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest' }); }, [active]);
  return (
    <button ref={ref} draggable={!detail} onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, String(BLOCKS.indexOf(b))); e.dataTransfer.effectAllowed = 'copy'; }} className={`block-item${active ? ' active' : ''}`} onClick={() => onPick(b)} onPointerEnter={() => onHover?.(b)} onFocus={() => onHover?.(b)} title={detail ? undefined : b.doc}>
      <BlockIcon cat={b.cat} name={blockIconKey(b)} size={22} />
      <span className="block-text"><span className="block-name">{b.label}</span>{detail && <span className="block-doc">{b.doc}</span>}</span>
      {detail && <span className="block-cat">{b.cat}</span>}
    </button>
  );
}

export function Palette({ onAdd }: { onAdd: (b: Block) => void }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Light');
  const [treatment, setTreatment] = useState('');
  const family = VISIBLE.filter(b => b.cat === cat);
  const treatments = [...new Set(family.map(b => b.treatment).filter(Boolean))];
  const [hover, setHover] = useState<Block | null>(null);
  const found = useMemo(() => (q ? searchBlocks(q) : null), [q]);
  return (
    <aside className="palette">
      <div className="palette-search">
        <TextField.Root size="2" placeholder="Search blocks" aria-label="Search blocks" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && found?.[0]) { onAdd(found[0]); setQ(''); } }}>
          <TextField.Slot><MagnifyingGlass size={15} /></TextField.Slot>
        </TextField.Root>
      </div>
      <div className="palette-body">
        <nav className="rail" aria-label="Block families">
          {CATS.map((c) => <button key={c} className="cat" aria-pressed={!found && c === cat} onClick={() => { setCat(c); setQ(''); setTreatment(''); setHover(null); }}><BlockIcon cat={c} size={22} /><span>{c}</span></button>)}
        </nav>
        <div className="palette-side">
          {!found && treatments.length > 0 && <select className="treatment" aria-label="Filter effects" value={treatment} onChange={e => setTreatment(e.target.value)}>
            <option value="">All effects</option>
            {treatments.map(name => <option key={name}>{name}</option>)}
          </select>}
          <ScrollArea key={cat+treatment} scrollbars="vertical" className="palette-list">
            <h2>{found ? 'Results' : cat}</h2>
            {(found ?? family.filter(b => !treatment || b.treatment === treatment)).map((b) => <Item key={b.label + b.name} b={b} onPick={onAdd} onHover={setHover} />)}
            {found && !found.length && <p className="empty-note">No block matches “{q}”.</p>}
          </ScrollArea>
          <div className="palette-info">
            {hover ? <><strong>{hover.label}</strong><span>{hover.doc}</span></> : <span>Drag a block onto the graph, or click it to add it.</span>}
          </div>
        </div>
      </div>
    </aside>
  );
}

/** The menu that opens at the cursor: type, arrow keys, Enter. */
export function QuickAdd({ x, y, type, onPick, onClose }: { x: number; y: number; type?: string; onPick: (b: Block) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const list = useMemo(() => searchBlocks(q, type).slice(0, q.trim() ? 200 : 40), [q, type]);
  useEffect(() => setI(0), [q]);
  const key = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((n) => Math.min(list.length - 1, n + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(0, n - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (list[i]) onPick(list[i]!); }
    else if (e.key === 'Escape') onClose();
  };
  return (
    <>
      <div className="quick-veil" onPointerDown={(e) => { e.stopPropagation(); onClose(); }} />
      <div className="quick" style={{ left: x, top: y }} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} role="dialog" aria-label="Add a block">
        <TextField.Root autoFocus size="2" placeholder={type ? `Blocks that take a ${type}` : 'Add a block'} aria-label="Search blocks" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key}>
          <TextField.Slot><MagnifyingGlass size={15} /></TextField.Slot>
        </TextField.Root>
        <div className="quick-list">
          {list.length ? list.map((b, n) => <Item key={b.label + b.name} b={b} active={n === i} detail onPick={onPick} />) : <p className="empty-note">Nothing matches.</p>}
        </div>
        <div className="quick-foot"><Kbd>↑</Kbd><Kbd>↓</Kbd> choose <Kbd>Enter</Kbd> add <Kbd>Esc</Kbd> close</div>
      </div>
    </>
  );
}

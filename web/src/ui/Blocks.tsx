// Finding blocks: a browsable sidebar and a quick-add menu that opens at the cursor.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollArea, TextField, Kbd } from '@radix-ui/themes';
import { MagnifyingGlass, CaretRight } from '@phosphor-icons/react';
import { BLOCKS, CATS, type Block } from '../lang/stdlib';
import { BlockIcon, blockIconKey } from './Icon';

const VISIBLE = BLOCKS.filter((b) => b.cat);
const RECENT = 'shaddy:recent';
export const remember = (b: Block) => { try { const r = [b.label, ...recent().filter((x) => x !== b.label)].slice(0, 6); localStorage.setItem(RECENT, JSON.stringify(r)); } catch { /* ignore */ } };
const recent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) ?? '[]'); } catch { return []; } };

/** Ranked search over name, family, function name and description. `type` keeps only blocks with an input of that type. */
export function searchBlocks(q: string, type?: string): Block[] {
  const pool = VISIBLE.filter((b) => !type || b.args.some((a) => a.type === type));
  const s = q.trim().toLowerCase();
  if (!s) { const r = recent(); return [...pool].sort((a, b) => (r.indexOf(a.label) + 1 || 99) - (r.indexOf(b.label) + 1 || 99)); }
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
    return i === s.length ? 8 : 0;
  };
  return pool.map((b) => [score(b), b] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, b]) => b);
}

function Item({ b, active, detail, onPick, onHover }: { b: Block; active?: boolean; detail?: boolean; onPick: (b: Block) => void; onHover?: (b: Block) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest' }); }, [active]);
  return (
    <button ref={ref} className={`block-item${active ? ' active' : ''}`} onClick={() => onPick(b)} onPointerEnter={() => onHover?.(b)} onFocus={() => onHover?.(b)} title={detail ? undefined : b.doc}>
      <BlockIcon cat={b.cat} name={blockIconKey(b)} size={16} />
      <span className="block-text"><span className="block-name">{b.label}</span>{detail && <span className="block-doc">{b.doc}</span>}</span>
      {detail && <span className="block-cat">{b.cat}</span>}
    </button>
  );
}

export function Palette({ onAdd }: { onAdd: (b: Block) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({ Start: true, Light: true });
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
      <ScrollArea scrollbars="vertical" className="palette-list">
        {found ? (found.length ? found.map((b) => <Item key={b.label + b.name} b={b} onPick={onAdd} onHover={setHover} />) : <p className="empty-note">No block matches “{q}”.</p>)
          : CATS.map((c) => {
            const items = VISIBLE.filter((b) => b.cat === c);
            return (
              <section key={c}>
                <button className="cat" aria-expanded={!!open[c]} onClick={() => setOpen({ ...open, [c]: !open[c] })}>
                  <CaretRight size={11} weight="bold" className="caret" /><BlockIcon cat={c} size={16} bare /><span>{c}</span><span className="count">{items.length}</span>
                </button>
                {open[c] && items.map((b) => <Item key={b.label + b.name} b={b} onPick={onAdd} onHover={setHover} />)}
              </section>
            );
          })}
      </ScrollArea>
      <div className="palette-info">
        {hover ? <><strong>{hover.label}</strong><span>{hover.doc}</span>{hover.args.length > 0 && <span className="mono">{hover.args.map((a) => a.name).join(' · ')}</span>}</>
          : <span>Press <Kbd>Space</Kbd> on the graph to add a block right where you are.</span>}
      </div>
    </aside>
  );
}

/** The menu that opens at the cursor: type, arrow keys, Enter. */
export function QuickAdd({ x, y, type, onPick, onClose }: { x: number; y: number; type?: string; onPick: (b: Block) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const list = useMemo(() => searchBlocks(q, type).slice(0, 40), [q, type]);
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

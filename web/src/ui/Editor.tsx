import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, go } from '../main';
import { parse, print, fns, SyntaxErr, type Doc, type Lang, type Spans } from '../lang/lang';
import { assemble, exportSource } from '../lang/build';
import { addBlock, addBuffer, nodeKey, setSlot } from '../lang/graph';
import type { Block } from '../lang/stdlib';
import { BUILTIN_TEX, DEFAULT_TEX, builtinTexture, type GLError } from '../gl/renderer';
import { STARTER, type Layout } from '../data/seeds';
import { clearDraft, decodeShare, encodeShare, getShader, loadDraft, loadTexture, publish, saveDraft, saveTexture, supabase, unpublish } from '../data/store';
import { Button, Popover, SegmentedControl } from '@radix-ui/themes';
import { ArrowCounterClockwise, Check, Warning, DownloadSimple, ImageSquare, LinkSimple, Plus, UploadSimple, Trash } from '@phosphor-icons/react';
import { Graph } from './Graph';
import { Palette, remember } from './Blocks';
import { Logo } from './Icon';
import { Code } from './Code';
import { Preview } from './Preview';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shader';

export function Editor({ id }: { id: string | null }) {
  const store = id ?? 'new';
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('Untitled');
  const [code, setCode] = useState(STARTER);
  const [lang, setLang] = useState<Lang>('glsl');
  const [layout, setLayout] = useState<Layout>({});
  const [fnName, setFnName] = useState('mainImage');
  const [sel, setSel] = useState<string | null>(null);
  const [reveal, setReveal] = useState(0);
  const [glErr, setGlErr] = useState<GLError | null>(null);
  const [toast, setToast] = useState('');
  const [tex, setTex] = useState<string[]>(DEFAULT_TEX);
  const [files, setFiles] = useState<(HTMLImageElement | null)[]>([null, null, null, null]);
  const [right, setRight] = useState(() => +(localStorage.getItem('shaddy:right') ?? 0) || 440);
  const [owner, setOwner] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const base = useRef<{ title: string; code: string; layout: Layout } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const shared = location.hash.startsWith('#c=') ? decodeShare(location.hash.slice(3)) : null;
      const s = id ? await getShader(id) : null;
      if (!live) return;
      if (s) base.current = { title: s.title, code: s.code, layout: s.layout ?? {} };
      const d: { title: string; code: string; layout: Layout; tex?: string[] } | null = shared ?? loadDraft(store) ?? base.current;
      if (d) { setTitle(d.title); setCode(d.code); setLayout(d.layout ?? {}); if (d.tex) setTex(d.tex); }
      (d?.tex ?? []).forEach(async (t, i) => { if (t !== 'file') return; const blob = await loadTexture(store, i); if (blob && live) showFile(i, blob); });
      setHasDraft(!!loadDraft(store)); setReady(true);
    })();
    if (supabase) supabase.auth.getSession().then(({ data }) => live && setOwner(!!data.session));
    return () => { live = false; };
  }, [id]);

  const showFile = (i: number, blob: Blob) => { const img = new Image(); img.onload = () => setFiles((f) => f.map((x, j) => (j === i ? img : x))); img.src = URL.createObjectURL(blob); };
  const textures = useMemo(() => tex.map((t, i) => (t === 'file' ? files[i] ?? null : builtinTexture(t))), [tex, files]);
  const setChannel = (i: number, v: string) => setTex((t) => t.map((x, j) => (j === i ? v : x)));
  const importTexture = (i: number, e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (!f) return; saveTexture(store, i, f); showFile(i, f); setChannel(i, 'file'); };

  // code -> graph. The last program that parsed stays on screen while you type.
  const parsed = useMemo(() => { try { return { ...parse(code, lang), err: null as SyntaxErr | null }; } catch (e) { return { doc: null, spans: null, err: e as SyntaxErr }; } }, [code, lang]);
  const good = useRef<{ doc: Doc; spans: Spans }>({ doc: { items: [] }, spans: new WeakMap() });
  if (parsed.doc) good.current = { doc: parsed.doc, spans: parsed.spans! };
  const { doc, spans } = good.current;
  const built = useMemo(() => assemble(doc), [doc]);
  const list = fns(doc);
  const fn = list.find((f) => f.name === fnName) ?? list[list.length - 1];

  useEffect(() => { document.title = `${title} · Shaddy`; }, [title]);
  useEffect(() => {
    if (!ready || !parsed.doc) return;
    const glsl = print(parsed.doc, 'glsl').text;
    const b = base.current;
    const t = setTimeout(() => {
      const sameTex = tex.join() === DEFAULT_TEX.join();
      if (b && b.code === glsl && b.title === title && !Object.keys(layout).length && sameTex) return;
      if (!b && glsl === STARTER && title === 'Untitled' && sameTex) return;
      saveDraft(store, { title, code: glsl, layout, tex }); setHasDraft(true);
    }, 400);
    return () => clearTimeout(t);
  }, [parsed.doc, title, layout, ready, tex]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);

  // graph -> code. Every graph edit is a document edit, printed back as text.
  const edit = (f: (d: Doc) => Doc | string) => {
    if (!parsed.doc) return;
    const r = f(parsed.doc);
    if (typeof r === 'string') setToast(r); else setCode(print(r, lang).text);
  };
  const add = (b: Block, at?: { x: number; y: number }, wire?: { name: string; type: string }, base?: Layout) => {
    if (!parsed.doc || !fn) return;
    const r = addBlock(parsed.doc, fn.name, b); let d = r.doc;
    if (wire) {
      const body = fns(d).find((f) => f.name === fn.name)!.body;
      const idx = body.findIndex((s) => s.k === 'let' && s.id === r.key); const i = b.args.findIndex((a) => a.type === wire.type);
      if (idx >= 0 && i >= 0) d = setSlot(d, fn.name, idx, 'a' + i, { k: 'id', v: wire.name });
    }
    remember(b);
    setCode(print(d, lang).text); if (at) setLayout({ ...(base ?? layout), [`${fn.name}/${r.key}`]: at });
    setSel(r.key); setReveal((n) => n + 1);
  };
  const switchLang = (L: Lang) => {
    if (L === lang) return;
    if (!parsed.doc) { setToast('Fix the code first, then switch language.'); return; }
    setCode(print(parsed.doc, L).text); setLang(L);
  };

  // selection linking
  const selStmt = fn && sel ? fn.body.find((_, i) => nodeKey(fn.body, i) === sel) : undefined;
  const selRange = parsed.doc && selStmt ? spans.get(selStmt) ?? null : null;
  const onCursor = (pos: number) => {
    if (!parsed.doc) return;
    for (const f of fns(parsed.doc)) {
      const r = spans.get(f); if (!r || pos < r[0] || pos > r[1]) continue;
      setFnName(f.name);
      const i = f.body.findIndex((s) => { const q = spans.get(s); return !!q && pos >= q[0] && pos <= q[1]; });
      setSel(i >= 0 ? nodeKey(f.body, i) : null);
      return;
    }
  };
  // A GL error names a line of the canonical GLSL; map it to a statement, then to the text on screen.
  const errRange = useMemo((): [number, number] | null => {
    if (parsed.err) return [parsed.err.pos, parsed.err.pos + 1];
    if (!glErr || !parsed.doc) return null;
    const canon = print(parsed.doc, 'glsl');
    const offset = canon.text.split('\n').slice(0, Math.max(0, glErr.line - built.lineOffset - 1)).join('\n').length + 1;
    for (const f of fns(parsed.doc)) for (const s of f.body) { const r = canon.spans.get(s); if (r && offset >= r[0] && offset <= r[1]) return spans.get(s) ?? null; }
    return null;
  }, [glErr, parsed, built]);
  const status = parsed.err ? `Code: ${parsed.err.message}` : glErr ? `Shader: ${glErr.msg}` : '';

  const share = async () => {
    if (!parsed.doc) return;
    const url = `${location.origin}/new#c=${encodeShare({ title, code: print(parsed.doc, 'glsl').text, layout: {} })}`;
    try { await navigator.clipboard.writeText(url); setToast('Link copied.'); } catch { prompt('Copy this link', url); }
  };
  const download = () => {
    if (!parsed.doc) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportSource(parsed.doc, lang)], { type: 'text/plain' }));
    a.download = `${slug(title)}.${lang}`; a.click(); URL.revokeObjectURL(a.href);
  };
  const reset = () => { clearDraft(store); const b = base.current ?? { title: 'Untitled', code: STARTER, layout: {} }; setTitle(b.title); setLang('glsl'); setCode(b.code); setLayout(b.layout); setTex(DEFAULT_TEX); setHasDraft(false); };
  const doPublish = async () => {
    if (!parsed.doc) return;
    const pid = id ?? slug(title);
    const err = await publish({ id: pid, title, author: 'shaddy', code: print(parsed.doc, 'glsl').text, layout });
    setToast(err ? `Could not publish: ${err}` : 'Published to the library.');
    if (!err) { clearDraft(store); if (!id) go(`/s/${pid}`); }
  };
  const doUnpublish = async () => { if (!id || !confirm(`Remove "${title}" from the library?`)) return; const err = await unpublish(id); if (err) setToast(err); else go('/'); };

  const split = (e: React.PointerEvent) => {
    e.preventDefault();
    const mv = (m: PointerEvent) => { const w = Math.max(0, Math.min(innerWidth - 200, innerWidth - m.clientX)); setRight(w); localStorage.setItem('shaddy:right', String(w)); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };

  if (!ready) return <div className="editor" />;
  return (
    <div className="editor">
      <header className="bar">
        <Link to="/" className="logo"><Logo />shaddy</Link>
        <span className="slash" aria-hidden="true">/</span>
        <input className="title-input" value={title} aria-label="Shader title" onChange={(e) => setTitle(e.target.value)} />
        <span className="grow" />
        <SegmentedControl.Root size="1" value={lang} onValueChange={(v) => switchLang(v as Lang)} aria-label="Code language">
          <SegmentedControl.Item value="glsl">GLSL</SegmentedControl.Item>
          <SegmentedControl.Item value="hlsl">HLSL</SegmentedControl.Item>
        </SegmentedControl.Root>
        <Popover.Root>
          <Popover.Trigger><Button aria-label="Textures" size="2" variant="soft" color="gray"><ImageSquare size={16} /><span className="lbl">Textures</span></Button></Popover.Trigger>
          <Popover.Content width="372px" align="end">
            <div className="tex-list">
              {tex.map((t, i) => (
                <div className="tex-row" key={i}>
                  <img alt="" src={t === 'file' ? files[i]?.src : builtinTexture(t).toDataURL()} />
                  <div className="tex-meta"><strong>Texture {i}</strong><span className="mono dim">iChannel{i}</span></div>
                  <select value={t} aria-label={`Texture ${i} source`} onChange={(e) => setChannel(i, e.target.value)}>
                    {BUILTIN_TEX.map((n) => <option key={n} value={n}>{n}</option>)}
                    {(t === 'file' || files[i]) && <option value="file">imported</option>}
                  </select>
                  <label className="tex-import">Import<input type="file" accept="image/*" hidden onChange={(e) => importTexture(i, e)} /></label>
                </div>
              ))}
              <p className="dim">Imported pictures stay in this browser. Texture 0 is what the Picture blocks read; use Sample texture for the others.</p>
            </div>
          </Popover.Content>
        </Popover.Root>
        {hasDraft && <Button size="2" variant="soft" color="gray" onClick={reset} aria-label="Reset"><ArrowCounterClockwise size={16} /><span className="lbl">Reset</span></Button>}
        <Button size="2" variant="soft" color="gray" onClick={share} aria-label="Share"><LinkSimple size={16} /><span className="lbl">Share</span></Button>
        <Button size="2" variant="soft" color="gray" onClick={download} aria-label={`Export .${lang}`}><DownloadSimple size={16} /><span className="lbl">Export</span></Button>
        {owner && id && <Button size="2" variant="soft" color="red" onClick={doUnpublish}><Trash size={16} /><span className="lbl">Unpublish</span></Button>}
        {owner && <Button size="2" onClick={doPublish}><UploadSimple size={16} /><span className="lbl">Publish</span></Button>}
      </header>
      <div className="work" style={{ gridTemplateColumns: `256px minmax(0, 1fr) 9px ${right}px` }}>
        <Palette onAdd={(b) => add(b)} />
        <section className="graph-pane">
          <div className="tabs" role="tablist" aria-label="Functions">
            {list.map((f) => <button key={f.name} role="tab" aria-selected={f.name === fn?.name} onClick={() => { setFnName(f.name); setSel(null); }}>{f.name === 'mainImage' ? 'Image' : f.name.replace(/^buffer([A-D])$/, 'Buffer $1')}</button>)}
            {list.filter((f) => /^buffer[A-D]$/.test(f.name)).length < 4 && <button className="add-buffer" onClick={() => edit((d) => { const r = addBuffer(d); if (!r) return 'All four buffers are in use'; setFnName(r.name); setSel(null); return r.doc; })}><Plus size={12} weight="bold" />Buffer</button>}
            <span className="grow" />
            {parsed.err && <span className="paused">Paused until the code parses</span>}
          </div>
          {fn ? <Graph fn={fn} lang={lang} layout={layout} sel={sel} locked={!parsed.doc} onSel={(k) => { setSel(k); if (k) setReveal((n) => n + 1); }} edit={edit} onLayout={setLayout} onAdd={add} />
            : <div className="graph empty dim">Write a function in the code and it appears here.</div>}
        </section>
        <div className="split" onPointerDown={split} onDoubleClick={() => setRight(440)} role="separator" aria-orientation="vertical" aria-label="Resize graph and code" />
        <section className="right">
          <Preview passes={built.passes} textures={textures} onError={setGlErr} />
          <Code value={code} sel={selRange} err={errRange} reveal={reveal} onChange={setCode} onCursor={onCursor} />
          <div className={`status${status ? ' bad' : ''}`} role="status">{status ? <Warning size={14} weight="fill" /> : <Check size={13} weight="bold" />}<span>{status || 'Compiles'}</span></div>
        </section>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

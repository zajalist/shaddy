import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, go } from '../main';
import { parse, print, fns, SyntaxErr, type Doc, type Lang, type Spans } from '../lang/lang';
import { assemble, previewNode, exportSource } from '../lang/build';
import { addBlock, addBuffer, nodeKey, noteText, setNote, setSlot, shuffle } from '../lang/graph';
import type { Block } from '../lang/stdlib';
import { BUILTIN_TEX, DEFAULT_TEX, builtinTexture, type GLError, type Media } from '../gl/renderer';
import { STARTER, type Layout } from '../data/seeds';
import { clearDraft, decodeShare, encodeShare, getShader, loadDraft, loadTexture, publish, saveDraft, saveTexture, supabase, unpublish } from '../data/store';
import { Button, Popover, SegmentedControl } from '@radix-ui/themes';
import { ArrowCounterClockwise, ArrowUUpLeft, ArrowUUpRight, ChatText, Check, Warning, DownloadSimple, ImageSquare, LinkSimple, Plus, UploadSimple, Trash } from '@phosphor-icons/react';
import { Graph, Note } from './Graph';
import { Palette, remember } from './Blocks';
import { Logo } from './Icon';
import { Code } from './Code';
import { Preview } from './Preview';

const stopMedia = (m: Media | null) => {
  if (m?.src.startsWith('blob:')) URL.revokeObjectURL(m.src);
  if (m instanceof HTMLVideoElement) { m.pause(); (m.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop()); }
};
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
  const [files, setFiles] = useState<(Media | null)[]>(DEFAULT_TEX.map(() => null));
  const [right, setRight] = useState(() => +(localStorage.getItem('shaddy:right') ?? 0) || 440);
  const [owner, setOwner] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const base = useRef<{ title: string; code: string; layout: Layout; tex?: string[] } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const shared = location.hash.startsWith('#c=') ? decodeShare(location.hash.slice(3)) : null;
      const s = id ? await getShader(id) : null;
      if (!live) return;
      if (s) base.current = { title: s.title, code: s.code, layout: s.layout ?? {}, tex: s.tex };
      const d: { title: string; code: string; layout: Layout; tex?: string[] } | null = shared ?? loadDraft(store) ?? base.current;
      if (d) { setTitle(d.title); setCode(d.code); setLayout(d.layout ?? {}); if (d.tex) setTex(DEFAULT_TEX.map((fallback, i) => d.tex?.[i] === 'webcam' ? fallback : d.tex?.[i] ?? fallback)); }
      (d?.tex ?? []).forEach(async (t, i) => { if (t !== 'file' || i >= DEFAULT_TEX.length) return; const blob = await loadTexture(store, i); if (blob && live) showFile(i, blob); });
      setHasDraft(!!loadDraft(store)); setReady(true);
    })();
    if (supabase) supabase.auth.getSession().then(({ data }) => live && setOwner(!!data.session));
    return () => { live = false; };
  }, [id]);

  const setMedia = (i: number, m: Media | null) => setFiles((f) => f.map((x, j) => { if (j !== i) return x; stopMedia(x); return m; }));
  const showFile = (i: number, blob: Blob) => {
    const src = URL.createObjectURL(blob);
    if (blob.type.startsWith('video/')) { const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.src = src; void v.play().catch(() => undefined); setMedia(i, v); }
    else { const img = new Image(); img.onload = () => setMedia(i, img); img.src = src; }
  };
  const webcam = async (i: number) => {
    try {
      const v = document.createElement('video'); v.muted = v.playsInline = true;
      v.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }); await v.play(); setMedia(i, v); setChannel(i, 'webcam');
    } catch { setToast('The camera is blocked. Allow it in your browser to use it here.'); }
  };
  const openFiles = useRef(files); openFiles.current = files;
  useEffect(() => () => openFiles.current.forEach(stopMedia), []);
  const textures = useMemo(() => tex.map((t, i) => (t === 'file' || t === 'webcam' ? files[i] ?? null : builtinTexture(t))), [tex, files]);
  const texture = (i: number) => {
    const t = tex[i]!;
    return (<div className="tex-row" key={i} onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}
      onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); e.stopPropagation(); takeFile(i, e.dataTransfer.files[0]); } }}>
      <canvas width={64} height={64} ref={canvas => {
        const img = textures[i];
        if (canvas && img) {
          const paint = () => canvas.getContext('2d')?.drawImage(img, 0, 0, 64, 64);
          if (img instanceof HTMLVideoElement && img.readyState < 2) img.addEventListener('loadeddata', paint, { once: true });
          else paint();
        }
      }} />
      <div className="tex-meta"><strong>Texture {i}</strong><span className="mono dim">iChannel{i}</span></div>
      <select value={t} aria-label={`Texture ${i} source`} onChange={(e) => { if (e.target.value === 'webcam') void webcam(i); else setChannel(i, e.target.value); }}>
        {BUILTIN_TEX.map((n) => <option key={n} value={n}>{n}</option>)}
        <option value="webcam">webcam</option>
        {(t === 'file' || (files[i] && t !== 'webcam')) && <option value="file">imported</option>}
      </select>
      <label className="tex-import">Import<input type="file" accept="image/*,video/*" hidden onChange={(e) => { takeFile(i, e.target.files?.[0]); e.target.value = ""; }} /></label>
    </div>);
  };
  const setChannel = (i: number, v: string) => {
    const media = files[i];
    if (media instanceof HTMLVideoElement && v !== 'webcam' && v !== 'file') {
      if (media.srcObject) setMedia(i, null); else media.pause();
    }
    if (media instanceof HTMLVideoElement && v === 'file' && tex[i] !== 'file') void media.play().catch(() => undefined);
    setTex(t => t.map((x, j) => j === i ? v : x));
  };
  const takeFile = (i: number, f: File | undefined) => { if (!f || !/^(image|video)\//.test(f.type)) return; void saveTexture(store, i, f); showFile(i, f); setChannel(i, 'file'); };

  // code -> graph. The last program that parsed stays on screen while you type.
  const parsed = useMemo(() => { try { return { ...parse(code, lang), err: null as SyntaxErr | null }; } catch (e) { return { doc: null, spans: null, err: e as SyntaxErr }; } }, [code, lang]);
  const good = useRef<{ doc: Doc; spans: Spans }>({ doc: { items: [] }, spans: new WeakMap() });
  if (parsed.doc) good.current = { doc: parsed.doc, spans: parsed.spans! };
  const { doc, spans } = good.current;
  const built = useMemo(() => assemble(doc), [doc]);
  const list = fns(doc);
  const fn = list.find((f) => f.name === fnName) ?? list[list.length - 1];

  const [follow, setFollow] = useState(false);
  const [pin, setPin] = useState<{ pass: string; key: string } | null>(null);
  const pass = pin?.pass ?? fn?.name;
  const key = pin?.key ?? sel;
  const src = useMemo(() => pass && key ? previewNode(doc, pass, key, built) : null, [doc, pass, key, built]);
  useEffect(() => { if (pin && !src) setPin(null); }, [pin, src]);
  const preview = follow && src;
  const displayName = key?.startsWith('set:') ? (pass === 'mainImage' ? 'Screen' : 'Buffer ' + pass?.slice(-1)) : key;
  const passes = useMemo(() => preview && preview !== built.src ? [...built.passes.slice(0, -1), { name: 'image', src: preview }] : built.passes, [built, preview]);
  const togglePin = () => {
    if (pin) setPin(null);
    else if (src && pass && key) { setFollow(true); setPin({ pass, key }); }
    else setToast('Select a block with a numeric or colour output');
  };

  useEffect(() => { document.title = `${title} - Shaddy`; }, [title]);
  useEffect(() => {
    if (!ready || !parsed.doc) return;
    const glsl = print(parsed.doc, 'glsl').text;
    const b = base.current;
    const t = setTimeout(() => {
      const sameTex = tex.every((v, i) => v === (b?.tex?.[i] ?? DEFAULT_TEX[i]));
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
    if (b.name === 'textureSource') {
      const used = new Set(code.match(/\biChannel\d+\b/g));
      const i = tex.findIndex((_, n) => !used.has('iChannel' + n));
      if (i < 0) setToast('All 12 channels are in use. This node shares Texture 0.');
      if (i >= 0) b = { ...b, args: b.args.map(a => a.name === 'source' ? { ...a, def: 'iChannel' + i } : a) };
    }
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

  // One undo history for both sides. Quick runs of edits (a slider drag, typing) count as one step.
  const past = useRef<string[]>([]); const future = useRef<string[]>([]); const lastCode = useRef<string | null>(null); const lastAt = useRef(0); const jump = useRef(false); const typed = useRef(false);
  const [, bump] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const now = Date.now(); const prev = lastCode.current; lastCode.current = code;
    if (jump.current) { jump.current = false; return; }
    if (prev === null || prev === code) return;
    // Typing and slider drags merge; every other graph edit is its own step.
    const still = typed.current || (prev.length < 20000 && prev.replace(/[\d.-]+/g, '0') === code.replace(/[\d.-]+/g, '0')); typed.current = false;
    if (!still || now - lastAt.current > 500 || !past.current.length) past.current = [...past.current.slice(-199), prev];
    lastAt.current = now; future.current = []; bump((n) => n + 1);
  }, [code, ready]);
  const step = (from: { current: string[] }, to: { current: string[] }) => {
    const c = from.current.pop(); if (c === undefined) return;
    to.current.push(code); jump.current = true; lastAt.current = 0;
    if (/\bfloat[234]\b/.test(c) !== /\bvec[234]\b/.test(c)) setLang(/\bfloat[234]\b/.test(c) ? 'hlsl' : 'glsl');
    setCode(c); bump((n) => n + 1);
  };
  const undo = () => step(past, future); const redo = () => step(future, past);
  const keys = useRef({ undo, redo }); keys.current = { undo, redo };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (document.querySelector('dialog.composition[open]') || !(e.metaKey || e.ctrlKey) || (e.target as HTMLElement).tagName === 'INPUT') return;
      const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return;
      e.preventDefault(); e.stopPropagation(); if (k === 'y' || e.shiftKey) keys.current.redo(); else keys.current.undo();
    };
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true);
  }, []);

  const [noting, setNoting] = useState(false);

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

  // Your own files and camera never leave the browser, so others get a built-in picture in that slot.
  const publicTex = tex.map((t, i) => (t === 'file' || t === 'webcam' ? (base.current?.tex?.[i] ?? DEFAULT_TEX[i]!) : t));
  const share = async () => {
    if (!parsed.doc) return;
    const url = `${location.origin}/new#c=${encodeShare({ title, code: print(parsed.doc, 'glsl').text, layout: {}, tex: publicTex })}`;
    try { await navigator.clipboard.writeText(url); setToast('Link copied.'); } catch { prompt('Copy this link', url); }
  };
  const download = () => {
    if (!parsed.doc) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportSource(parsed.doc, lang)], { type: 'text/plain' }));
    a.download = `${slug(title)}.${lang}`; a.click(); URL.revokeObjectURL(a.href);
  };
  const reset = () => { clearDraft(store); const b = base.current ?? { title: 'Untitled', code: STARTER, layout: {}, tex: undefined }; setTitle(b.title); setLang('glsl'); setCode(b.code); setLayout(b.layout); setTex(DEFAULT_TEX.map((v, i) => b.tex?.[i] ?? v)); setHasDraft(false); };
  const doPublish = async () => {
    if (!parsed.doc) return;
    const pid = id ?? slug(title);
    const err = await publish({ id: pid, title, author: 'shaddy', code: print(parsed.doc, 'glsl').text, layout, tex: publicTex });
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
    <div className="editor" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); takeFile(0, f); } }}>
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
              {tex.map((_, i) => texture(i))}
              <p className="dim">Import a picture or a video, or drop one anywhere on this page. It all stays in your browser. Picture blocks read Texture 0; Look blocks can read any of them.</p>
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
            {fn && !noteText(fn.note) && !noting && parsed.doc && <button className="icon" onClick={() => setNoting(true)} aria-label="Describe this graph" title="Describe this graph"><ChatText size={16} /></button>}
            <button className="icon" onClick={undo} disabled={!past.current.length} aria-label="Undo" title="Undo"><ArrowUUpLeft size={16} /></button>
            <button className="icon" onClick={redo} disabled={!future.current.length} aria-label="Redo" title="Redo"><ArrowUUpRight size={16} /></button>
          </div>
          {fn && (noteText(fn.note) || noting) && <div className="about">
            <Note className="about-text" text={noteText(fn.note)} label="About this graph" editing={noting} onEdit={(on) => setNoting(on && !!parsed.doc)} onSave={(t) => edit((d) => setNote(d, fn.name, null, t))} />
          </div>}
          {fn ? <Graph texture={texture} functions={list} pin={pin?.pass === fn.name ? pin.key : undefined} onPin={togglePin} fn={fn} lang={lang} layout={layout} sel={sel} locked={!parsed.doc} onSel={(k) => { setSel(k); if (k) setReveal((n) => n + 1); }} edit={edit} onLayout={setLayout} onAdd={add} />
            : <div className="graph empty dim">Write a function in the code and it appears here.</div>}
        </section>
        <div className="split" onPointerDown={split} onDoubleClick={() => setRight(440)} role="separator" aria-orientation="vertical" aria-label="Resize graph and code" />
        <section className="right">
          <div className="preview-mode">
            <button aria-pressed={follow} onClick={() => { setFollow(!follow); setPin(null); }}>Node preview</button>
            <span>{preview ? displayName : follow && sel ? 'Full image (no preview)' : 'Full image'}</span>
            <button disabled={!src} aria-pressed={!!pin} onClick={togglePin} title="Pin the live output while editing other blocks">{pin ? 'Unpin' : 'Pin'} <kbd>F</kbd></button>
          </div>
          <Preview passes={passes} textures={textures} name={slug(title)} onError={setGlErr} onShuffle={() => edit((d) => shuffle(d))} onNote={setToast} />
          <Code value={code} sel={selRange} err={errRange} reveal={reveal} onChange={(v) => { typed.current = true; setCode(v); }} onCursor={onCursor} />
          <div className={`status${status ? ' bad' : ''}`} role="status">{status ? <Warning size={14} weight="fill" /> : <Check size={13} weight="bold" />}<span>{status || 'Compiles'}</span></div>
        </section>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

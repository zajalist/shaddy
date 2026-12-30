import { useEffect, useRef, useState } from 'react';
import { Button } from '@radix-ui/themes';
import { CaretLeft, CaretRight, Plus } from '@phosphor-icons/react';
import { Link, go } from '../nav';
import { listShaders, supabase } from '../data/store';
import { Logo } from './Icon';
import type { Shader } from '../data/seeds';
import { thumbUrl } from '../data/thumbs';

const PER_PAGE = 12;
// Bundled and published code has one statement per line, so this counts blocks without parsing.
const count = (code: string) => `${code.match(/;$/gm)?.length ?? 0} blocks`;

// Shaders with no ready-made picture are drawn one at a time, when the browser is idle.
let queue = Promise.resolve();
const whenIdle = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 60)));

function Card({ s }: { s: Shader }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState(() => thumbUrl(s));
  const [drawn, setDrawn] = useState(false);
  const [bad, setBad] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (src) return;
    let gone = false;
    queue = queue.then(whenIdle).then(async () => { if (gone) return; const { still } = await import('./live'); if (gone || !ref.current) return; if (still(s, ref.current)) setDrawn(true); else setBad(true); }).catch(() => undefined);
    return () => { gone = true; };
  }, [src, s]);
  // Play only after the pointer rests on a card, and only for a mouse: touch has no hover.
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let off = () => undefined as void; let left = false;
    const timer = setTimeout(async () => { const { play } = await import('./live'); if (!left && ref.current) off = play(s, ref.current, () => setDrawn(true)); }, 180);
    stop.current = () => { left = true; clearTimeout(timer); off(); if (src) setDrawn(false); };
  };
  const leave = () => { stop.current?.(); stop.current = null; };
  useEffect(() => leave, []);
  return (
    <Link to={`/s/${s.id}`} className="card">
      <span className="thumb" onPointerEnter={enter} onPointerLeave={leave}>
        {src && <img src={src} alt="" width={480} height={270} decoding="async" onError={() => setSrc(null)} />}
        <canvas ref={ref} width={480} height={270} aria-hidden="true" className={drawn ? 'on' : undefined} />
      </span>
      <span className="card-title">{s.title}</span>
      <span className="card-by">{bad ? 'could not render' : s.tutorial ? 'Tutorial' : [s.author !== 'shaddy' && s.author, count(s.code)].filter(Boolean).join(', ')}</span>
    </Link>
  );
}

const pageUrl = (n: number) => (n > 1 ? `/?page=${n}` : '/');
function Pages({ page, pages }: { page: number; pages: number }) {
  if (pages < 2) return null;
  return (
    <nav className="pages" aria-label="Library pages">
      {page > 1 && <Link to={pageUrl(page - 1)} className="page"><CaretLeft size={13} weight="bold" />Back</Link>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} to={pageUrl(n)} className="page num" label={`Page ${n}`} current={n === page}>{n}</Link>)}
      {page < pages && <Link to={pageUrl(page + 1)} className="page">Next<CaretRight size={13} weight="bold" /></Link>}
    </nav>
  );
}

function Owner() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setEmail(s?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!supabase) return null;
  if (email) return <span>Signed in as {email} · <button className="link" onClick={() => supabase!.auth.signOut()}>sign out</button></span>;
  if (!open) return <button className="link" onClick={() => setOpen(true)}>Owner sign in</button>;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) });
    setMsg(error?.message ?? '');
  };
  return (
    <form className="owner" onSubmit={submit}>
      <label>Email <input name="email" type="email" required autoComplete="username" /></label>
      <label>Password <input name="password" type="password" required autoComplete="current-password" /></label>
      <button>Sign in</button>{msg && <span role="alert">{msg}</span>}
    </form>
  );
}

export function Library() {
  const [list, setList] = useState<Shader[] | null>(null);
  useEffect(() => { document.title = 'Shaddy'; listShaders().then(setList); }, []);
  const read = () => Number(new URLSearchParams(location.search).get('page')) || 1;
  const [asked, setAsked] = useState(read);
  useEffect(() => { const f = () => { setAsked(read()); scrollTo(0, 0); }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const pages = Math.max(1, Math.ceil((list?.length ?? 0) / PER_PAGE)); const page = Math.min(pages, Math.max(1, Math.floor(asked)));
  return (
    <div className="library">
      <header className="bar">
        <span className="logo"><Logo />shaddy</span>
        <span className="dim tagline">Light and shaders, from blocks or code</span>
        <span className="grow" />
        <Button size="2" onClick={() => go('/new')}><Plus size={15} weight="bold" />New shader</Button>
      </header>
      <main className="grid">
        <h1 className="grid-title">Library</h1>
        {list?.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((s) => <Card key={s.id} s={s} />)}
        {list && <Pages page={page} pages={pages} />}
      </main>
      <footer className="foot dim"><Owner /></footer>
    </div>
  );
}

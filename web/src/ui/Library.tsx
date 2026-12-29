import { useEffect, useRef, useState } from 'react';
import { Button } from '@radix-ui/themes';
import { Plus } from '@phosphor-icons/react';
import { Link, go } from '../main';
import { listShaders, supabase } from '../data/store';
import { Logo } from './Icon';
import type { Shader } from '../data/seeds';
import { fns, parse } from '../lang/lang';
import { assemble } from '../lang/build';
import { renderThumb } from '../gl/renderer';

const count = (code: string) => { try { const n = fns(parse(code).doc).reduce((t, f) => t + f.body.length, 0); return `${n} blocks`; } catch { return ''; } };

function Card({ s, delay }: { s: Shader; delay: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let src: ReturnType<typeof assemble>['passes']; try { src = assemble(parse(s.code).doc).passes; } catch { setBad(true); return; }
    let raf = 0; let hover = false; const t0 = performance.now();
    const frame = () => { renderThumb(src, ref.current!, 3 + (performance.now() - t0) / 1000, s.tex); if (hover) raf = requestAnimationFrame(frame); };
    let first = 0;
    const seen = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; seen.disconnect(); first = window.setTimeout(() => { if (renderThumb(src, ref.current!, 3, s.tex)) setBad(true); }, delay); }, { rootMargin: '200px' });
    seen.observe(ref.current!);
    const el = ref.current!.parentElement!;
    const on = () => { hover = true; cancelAnimationFrame(raf); frame(); };
    const off = () => { hover = false; };
    el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off);
    return () => { seen.disconnect(); clearTimeout(first); cancelAnimationFrame(raf); el.removeEventListener('pointerenter', on); el.removeEventListener('pointerleave', off); };
  }, [s.code]);
  return (
    <Link to={`/s/${s.id}`} className="card">
      <canvas ref={ref} width={480} height={270} aria-hidden="true" />
      <span className="card-title">{s.title}</span>
      <span className="card-by">{bad ? 'could not render' : s.tutorial ? 'Tutorial' : [s.author !== 'shaddy' && s.author, count(s.code)].filter(Boolean).join(', ')}</span>
    </Link>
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
        {list?.map((s, i) => <Card key={s.id} s={s} delay={(i % 12) * 30} />)}
      </main>
      <footer className="foot dim"><Owner /></footer>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link } from '../main';
import { listShaders, supabase } from '../data/store';
import type { Shader } from '../data/seeds';
import { parse } from '../lang/lang';
import { assemble } from '../lang/build';
import { renderThumb } from '../gl/renderer';

function Card({ s, delay, n }: { s: Shader; delay: number; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let src = ''; try { src = assemble(parse(s.code).doc).src; } catch { setBad(true); return; }
    let raf = 0; let hover = false; const t0 = performance.now();
    const frame = () => { renderThumb(src, ref.current!, 3 + (performance.now() - t0) / 1000); if (hover) raf = requestAnimationFrame(frame); };
    const first = setTimeout(() => { if (renderThumb(src, ref.current!, 3)) setBad(true); }, delay);
    const el = ref.current!.parentElement!;
    const on = () => { hover = true; cancelAnimationFrame(raf); frame(); };
    const off = () => { hover = false; };
    el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off);
    return () => { clearTimeout(first); cancelAnimationFrame(raf); el.removeEventListener('pointerenter', on); el.removeEventListener('pointerleave', off); };
  }, [s.code]);
  return (
    <Link to={`/s/${s.id}`} className="card">
      <canvas ref={ref} width={480} height={270} aria-hidden="true" />
      <span className="card-title"><span className="mono dim">{String(n).padStart(2, '0')}</span>{s.title}</span>
      <span className="card-by mono dim">{bad ? 'could not render' : s.author}</span>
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
        <span className="logo">shaddy</span>
        <span className="dim">light &amp; shaders from blocks or code</span>
        <span className="grow" />
        <Link to="/new" className="btn primary">New shader</Link>
      </header>
      <main className="grid">
        {list?.map((s, i) => <Card key={s.id} s={s} n={i + 1} delay={i * 60} />)}
      </main>
      <footer className="foot dim"><Owner /></footer>
    </div>
  );
}

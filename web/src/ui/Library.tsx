import { useEffect, useRef, useState } from 'react';
import { Button } from '@radix-ui/themes';
import { Plus } from '@phosphor-icons/react';
import { Link, go } from '../main';
import { api, BUNDLED } from '../data/store';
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

export function Library() {
  const [recent, setRecent] = useState<Pick<Shader, 'id' | 'title' | 'author'>[]>([]);
  useEffect(() => { document.title = 'Shaddy'; api('library').then(setRecent).catch(() => {}); }, []);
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
        {recent.length > 0 && <><h2 className="grid-title">Recently published</h2>
          {recent.map(s => <Link key={s.id} to={'/s/' + s.id} className="card"><span className="card-title">{s.title}</span><span className="card-by">{s.author}</span></Link>)}
          <h2 className="grid-title">Examples</h2></>}
        {BUNDLED.map((s, i) => <Card key={s.id} s={s} delay={(i % 12) * 30} />)}
      </main>

    </div>
  );
}

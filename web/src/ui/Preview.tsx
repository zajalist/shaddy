import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@radix-ui/themes';
import { ArrowCounterClockwise, Pause, Play } from '@phosphor-icons/react';
import { Renderer, type GLError, type Pass } from '../gl/renderer';

export function Preview({ passes, textures, onError }: { passes: Pass[]; textures: (TexImageSource | null)[]; onError: (e: GLError | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const r = useRef<Renderer | null>(null);
  const good = useRef<Pass[]>([]);
  const clock = useRef({ base: 0, start: performance.now(), paused: false });
  const mouse = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const [paused, setPaused] = useState(false);
  const [info, setInfo] = useState({ fps: 0, t: 0, w: 0, h: 0 });

  useEffect(() => {
    const c = canvas.current!; const ren = new Renderer(c); r.current = ren;
    let raf = 0; let frames = 0; let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.round(c.clientWidth * dpr)), h = Math.max(2, Math.round(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const k = clock.current; const t = k.paused ? k.base : k.base + (now - k.start) / 1000;
      if (good.current.length) ren.frame(good.current, t, mouse.current);
      frames++;
      if (now - last > 500) { setInfo({ fps: Math.round((frames * 1000) / (now - last)), t, w, h }); frames = 0; last = now; }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ren.dispose(); };
  }, []);
  useEffect(() => {
    let err: GLError | null = null;
    for (const p of passes) { err = r.current!.compile(p.src); if (err) break; }
    if (!err) good.current = passes; onError(err);
  }, [passes]);
  useEffect(() => { textures.forEach((t, i) => { if (t) r.current?.setChannel(i, t); }); }, [textures]);

  const toggle = () => {
    const k = clock.current; const now = performance.now();
    if (k.paused) k.start = now; else k.base += (now - k.start) / 1000;
    k.paused = !k.paused; setPaused(k.paused);
  };
  const restart = () => { clock.current.base = 0; clock.current.start = performance.now(); };
  const move = (e: React.PointerEvent) => {
    const c = canvas.current!; const b = c.getBoundingClientRect(); const s = c.width / b.width;
    mouse.current = [(e.clientX - b.left) * s, (b.bottom - e.clientY) * s, e.buttons ? 1 : 0, 0];
  };
  return (
    <div className="preview">
      <canvas ref={canvas} onPointerMove={move} aria-label="Live preview of the shader" />
      <div className="preview-bar">
        <IconButton size="1" variant="soft" color="gray" onClick={toggle} aria-label={paused ? 'Play' : 'Pause'}>{paused ? <Play size={14} weight="fill" /> : <Pause size={14} weight="fill" />}</IconButton>
        <IconButton size="1" variant="soft" color="gray" onClick={restart} aria-label="Restart"><ArrowCounterClockwise size={14} /></IconButton>
        <span className="mono dim">{info.t.toFixed(1)} s · {info.w}×{info.h} · {info.fps} fps</span>
      </div>
    </div>
  );
}

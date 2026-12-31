import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@radix-ui/themes';
import { ArrowCounterClockwise, Camera, CornersOut, DiceFive, Microphone, Pause, Play, Record, Stop } from '@phosphor-icons/react';
import { Mic } from '../gl/sound';
import { Renderer, cover, type GLError, type Pass } from '../gl/renderer';

export function Preview({ passes, textures, name, onError, onShuffle, onNote }: { passes: Pass[]; textures: (TexImageSource | null)[]; name: string; onError: (e: GLError | null) => void; onShuffle: () => void; onNote: (msg: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const r = useRef<Renderer | null>(null);
  const good = useRef<Pass[]>([]);
  const live = useRef(textures);
  const uploaded = useRef<(TexImageSource | null)[]>([]);
  const clock = useRef({ base: 0, start: performance.now(), paused: false });
  const mouse = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const mic = useRef<Mic | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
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
      live.current.forEach((v, i) => { if (v instanceof HTMLVideoElement && v.readyState >= 2) { const f = cover(v); if (f) ren.setChannel(i, f); } });
      if (good.current.length) ren.frame(good.current, t, mouse.current, mic.current?.read());
      frames++;
      if (now - last > 500) { setInfo({ fps: Math.round((frames * 1000) / (now - last)), t, w, h }); frames = 0; last = now; }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); mic.current?.close(); mic.current = null; if (rec.current?.state === 'recording') rec.current.stop(); ren.dispose(); };
  }, []);
  useEffect(() => {
    let err: GLError | null = null;
    for (const p of passes) { err = r.current!.compile(p.src); if (err) break; }
    if (!err) good.current = passes; onError(err);
  }, [passes]);
  useEffect(() => {
    const channels = new Set(passes.flatMap(p => p.src.replace(/uniform sampler2D iChannel\d+;/g, '').match(/\biChannel\d+\b/g) ?? []));
    live.current = textures.map((t, i) => channels.has('iChannel' + i) ? t : null);
    live.current.forEach((t, i) => {
      if (!t || t === uploaded.current[i]) return;
      uploaded.current[i] = t;
      if (t instanceof HTMLVideoElement) return;
      const f = t instanceof HTMLImageElement ? cover(t) : t;
      if (f) r.current?.setChannel(i, f);
    });
  }, [textures, passes]);

  const toggle = () => {
    const k = clock.current; const now = performance.now();
    if (k.paused) k.start = now; else k.base += (now - k.start) / 1000;
    k.paused = !k.paused; setPaused(k.paused);
  };
  const restart = () => { clock.current.base = 0; clock.current.start = performance.now(); };
  const save = (blob: Blob | null, ext: string) => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const snap = () => canvas.current!.toBlob((b) => save(b, 'png'));
  const record = () => {
    if (rec.current?.state === 'recording') { rec.current.stop(); return; }
    const type = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
    if (!type) { onNote('This browser cannot record video.'); return; }
    const parts: Blob[] = []; const m = new MediaRecorder(canvas.current!.captureStream(60), { mimeType: type, videoBitsPerSecond: 12_000_000 });
    m.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    m.onstop = () => { setRecording(false); save(new Blob(parts, { type }), type.includes('mp4') ? 'mp4' : 'webm'); };
    m.start(); rec.current = m; setRecording(true);
  };
  const listen = async () => {
    if (mic.current) { mic.current.close(); mic.current = null; setListening(false); return; }
    try { mic.current = await Mic.open(); setListening(true); } catch { onNote('The microphone is blocked. Allow it in your browser to react to sound.'); }
  };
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
        <i />
        <IconButton size="1" variant="soft" onClick={onShuffle} aria-label="Shuffle the sliders" title="Shuffle the sliders"><DiceFive size={15} /></IconButton>
        <IconButton size="1" variant="soft" onClick={listen} aria-label="React to sound" title="React to sound" aria-pressed={listening}><Microphone size={15} /></IconButton>
        <IconButton size="1" variant="soft" onClick={snap} aria-label="Save a picture" title="Save a picture"><Camera size={15} /></IconButton>
        <IconButton size="1" variant="soft" onClick={record} aria-label={recording ? 'Stop recording' : 'Record a video'} title={recording ? 'Stop recording' : 'Record a video'} aria-pressed={recording}>{recording ? <Stop size={13} weight="fill" /> : <Record size={15} />}</IconButton>
        <IconButton size="1" variant="soft" onClick={() => canvas.current!.requestFullscreen?.()} aria-label="Full screen" title="Full screen"><CornersOut size={15} /></IconButton>
        <span>{info.t.toFixed(1)} s, {info.fps} fps</span>
      </div>
    </div>
  );
}

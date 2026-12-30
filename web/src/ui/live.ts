// Runs shaders on library cards. Loaded only when a card needs it.
import { parse } from '../lang/lang';
import { assemble } from '../lang/build';
import { renderThumb } from '../gl/renderer';
import type { Shader } from '../data/seeds';

const START = 3;
const passesOf = (s: Shader) => assemble(parse(s.code).doc).passes;

/** One still frame, for shaders published without a ready-made picture. */
export function still(s: Shader, target: HTMLCanvasElement): boolean {
  try { return !renderThumb(passesOf(s), target, START, s.tex); } catch { return false; }
}

/** Play on a canvas until the returned function is called. At most 30 frames a second. */
export function play(s: Shader, target: HTMLCanvasElement, onFirst: () => void): () => void {
  let raf = 0, last = 0, first = true; const t0 = performance.now();
  let passes: ReturnType<typeof passesOf>; try { passes = passesOf(s); } catch { return () => undefined; }
  const step = (now: number) => {
    raf = requestAnimationFrame(step);
    if (now - last < 32) return; last = now;
    if (renderThumb(passes, target, START + (now - t0) / 1000, s.tex, first)) { cancelAnimationFrame(raf); return; }
    if (first) { first = false; onFirst(); }
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

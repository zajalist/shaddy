// Library pictures are rendered ahead of time (npm run thumbs), so the library
// page never has to run shaders just to show itself. The name carries a hash of
// the shader, so an edited shader can never show a stale picture.
import { BUNDLED } from './store';
import type { Shader } from './seeds';

export const thumbName = (s: Pick<Shader, 'id' | 'code' | 'tex'>): string => {
  let h = 2166136261; const t = s.code + (s.tex ?? []).join();
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return `${s.id}-${(h >>> 0).toString(36)}.webp`;
};
const ready = new Set(BUNDLED.map(thumbName));
export const thumbUrl = (s: Shader): string | null => { const n = thumbName(s); return ready.has(n) ? `/thumbs/${n}` : null; };

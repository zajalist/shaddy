// Supabase holds the library the site owner publishes. Without it configured,
// the site still works from the shaders bundled in seeds.ts.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SEEDS as GALLERY, type Layout, type Shader } from './seeds';
import { TUTORIALS } from './tutorials';

/** The bundled library: a tutorial after every two pieces, so teaching sits among the art. */
export const BUNDLED: Shader[] = [];
for (let g = 0, t = 0; g < GALLERY.length || t < TUTORIALS.length;) { BUNDLED.push(...GALLERY.slice(g, g + 2), ...TUTORIALS.slice(t, t + 1)); g += 2; t += 1; }
const SEEDS = BUNDLED;

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

let cache: Promise<Shader[]> | null = null;
export function listShaders(): Promise<Shader[]> {
  cache ??= (async () => {
    if (!supabase) return SEEDS;
    const { data, error } = await supabase.from('shaders').select('id,title,author,code,layout,tex').eq('published', true).order('created_at', { ascending: false });
    if (error || !data) return SEEDS;
    const ids = new Set(data.map((d) => d.id));
    return [...(data as Shader[]), ...SEEDS.filter((s) => !ids.has(s.id))];
  })();
  return cache;
}
export const getShader = async (id: string) => (await listShaders()).find((s) => s.id === id) ?? null;

export async function publish(s: Shader): Promise<string | null> {
  if (!supabase) return 'Supabase is not configured';
  const { error } = await supabase.from('shaders').upsert({ id: s.id, title: s.title, author: s.author, code: s.code, layout: s.layout ?? {}, tex: s.tex ?? null, published: true });
  cache = null;
  return error?.message ?? null;
}
export async function unpublish(id: string): Promise<string | null> {
  if (!supabase) return 'Supabase is not configured';
  const { error } = await supabase.from('shaders').delete().eq('id', id);
  cache = null;
  return error?.message ?? null;
}

export interface Draft { title: string; code: string; layout: Layout; tex?: string[] }
export const loadDraft = (id: string): Draft | null => { try { return JSON.parse(localStorage.getItem('shaddy:' + id) ?? 'null'); } catch { return null; } };
export const saveDraft = (id: string, d: Draft) => { try { localStorage.setItem('shaddy:' + id, JSON.stringify(d)); } catch { /* storage full or blocked */ } };
export const clearDraft = (id: string) => localStorage.removeItem('shaddy:' + id);

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
export const encodeShare = (d: Draft) => b64(JSON.stringify([d.title, d.code, d.tex]));
export const decodeShare = (h: string): Draft | null => { try { const [title, code, tex] = JSON.parse(unb64(h)); return { title, code, layout: {}, tex: Array.isArray(tex) ? tex : undefined }; } catch { return null; } };

// Imported textures never leave the browser: they are kept in IndexedDB, per shader and channel.
const idb = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const r = indexedDB.open('shaddy', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tex');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await idb();
  return new Promise((res, rej) => { const q = f(db.transaction('tex', mode).objectStore('tex')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
};
export const saveTexture = (id: string, ch: number, file: Blob) => tx('readwrite', (s) => s.put(file, `${id}/${ch}`)).catch(() => undefined);
export const loadTexture = (id: string, ch: number) => tx<Blob | undefined>('readonly', (s) => s.get(`${id}/${ch}`)).catch(() => undefined);

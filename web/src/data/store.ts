import { SEEDS as GALLERY, type Layout, type Shader } from './seeds';
import { TUTORIALS } from './tutorials';

/** The bundled library: a tutorial after every two pieces, so teaching sits among the art. */
export const BUNDLED: Shader[] = [];
for (let g = 0, t = 0; g < GALLERY.length || t < TUTORIALS.length;) { BUNDLED.push(...GALLERY.slice(g, g + 2), ...TUTORIALS.slice(t, t + 1)); g += 2; t += 1; }
const SEEDS = BUNDLED;

export async function api(action: string, params: object = {}) {
  const res = await fetch('/api/shaders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...params }) });
  const data = await res.json().catch(() => { throw Error('Sharing requires a connected server.'); });
  if (!res.ok) throw Error(data.error || 'Request failed.');
  return data;
}

export async function signIn(create: boolean) {
  const { startRegistration, startAuthentication } = await import('@simplewebauthn/browser');
  const optionsJSON = await api(create ? 'register' : 'login');
  const response = create ? await startRegistration({ optionsJSON }) : await startAuthentication({ optionsJSON });
  return api(create ? 'signup' : 'signin', { response });
}

export async function getShader(id: string): Promise<(Draft & { owner?: string; expires?: number }) | null> {
  const bundled = SEEDS.find(s => s.id === id);
  if (bundled) return { ...bundled, layout: bundled.layout ?? {} };
  return api('open', { id });
}

export interface Draft { title: string; code: string; layout: Layout; tex?: string[] }
export const loadDraft = (id: string): Draft | null => { try { return JSON.parse(localStorage.getItem('shaddy:' + id) ?? 'null'); } catch { return null; } };
export const saveDraft = (id: string, d: Draft) => { try { localStorage.setItem('shaddy:' + id, JSON.stringify(d)); } catch { /* storage full or blocked */ } };
export const clearDraft = (id: string) => localStorage.removeItem('shaddy:' + id);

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

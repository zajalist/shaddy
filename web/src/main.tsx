import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Library } from './ui/Library';
import { Editor } from './ui/Editor';
import '@fontsource/fragment-mono/400.css';
import '@fontsource/stix-two-text/400-italic.css';
import '@fontsource/stix-two-text/600-italic.css';
import './styles.css';

export function go(to: string) { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }
export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const click = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); };
  return <a href={to} className={className} onClick={click}>{children}</a>;
}

function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => { const f = () => setPath(location.pathname); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const m = /^\/s\/([\w-]+)/.exec(path);
  if (m) return <Editor key={m[1]} id={m[1]!} />;
  if (path.startsWith('/new')) return <Editor key="new" id={null} />;
  return <Library />;
}

createRoot(document.getElementById('root')!).render(<App />);

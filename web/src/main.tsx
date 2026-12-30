import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Library } from './ui/Library';
import { Theme } from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/martian-mono/standard.css';
import '@fontsource-variable/open-sans';
import './styles.css';

// The editor (code pane, compiler, graph) is a separate download, fetched when a shader is opened.
const Editor = lazy(() => import('./ui/Editor').then((m) => ({ default: m.Editor })));

function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => { const f = () => setPath(location.pathname); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const m = /^\/s\/([\w-]+)/.exec(path);
  const blank = <div className="editor"><header className="bar" /></div>;
  if (m) return <Suspense fallback={blank}><Editor key={m[1]} id={m[1]!} /></Suspense>;
  if (path.startsWith('/new')) return <Suspense fallback={blank}><Editor key="new" id={null} /></Suspense>;
  return <Library />;
}

createRoot(document.getElementById('root')!).render(
  <Theme appearance="light" accentColor="ruby" grayColor="sand" radius="large" panelBackground="solid"><App /></Theme>,
);

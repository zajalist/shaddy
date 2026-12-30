import type { MouseEvent, ReactNode } from 'react';

export function go(to: string) { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }
export function Link({ to, className, children, label, current }: { to: string; className?: string; children: ReactNode; label?: string; current?: boolean }) {
  const click = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); };
  return <a href={to} className={className} aria-label={label} aria-current={current ? 'page' : undefined} onClick={click}>{children}</a>;
}

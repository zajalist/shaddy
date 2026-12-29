import { useEffect, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { Annotation, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet } from '@codemirror/view';
import { cpp } from '@codemirror/lang-cpp';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

const ink = [
  EditorView.theme({
    '&': { backgroundColor: '#ffffff', color: '#23282d' },
    '.cm-gutters': { backgroundColor: '#ffffff', color: '#a3a8ae', border: 'none' },
    '.cm-activeLine': { backgroundColor: 'rgba(35,40,45,0.035)' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#23282d' },
    '.cm-cursor': { borderLeftColor: '#6a2428' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(207,149,85,0.3) !important' },
    '.cm-matchingBracket': { backgroundColor: 'rgba(207,149,85,0.3)', outline: 'none' },
  }),
  syntaxHighlighting(HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword, t.modifier], color: '#6a2428', fontWeight: '600' },
    { tag: [t.typeName, t.standard(t.typeName)], color: '#a8431f' },
    { tag: [t.number, t.bool], color: '#b06a1c' },
    { tag: [t.comment, t.lineComment, t.blockComment], color: '#8a9098', fontStyle: 'italic' },
    { tag: [t.operator, t.punctuation, t.bracket], color: '#6f767e' },
    { tag: t.processingInstruction, color: '#a8431f' },
  ])),
];

interface Marks { sel: [number, number] | null; err: [number, number] | null }
const setMarks = StateEffect.define<Marks>();
const External = Annotation.define<boolean>();
const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) if (e.is(setMarks)) {
      const out: Range<Decoration>[] = []; const doc = tr.state.doc;
      const lines = (r: [number, number] | null, cls: string) => {
        if (!r) return;
        const a = doc.lineAt(Math.min(r[0], doc.length)).number, b = doc.lineAt(Math.min(Math.max(r[0], r[1] - 1), doc.length)).number;
        for (let n = a; n <= b; n++) out.push(Decoration.line({ class: cls }).range(doc.line(n).from));
      };
      lines(e.value.sel, 'cm-node'); lines(e.value.err, 'cm-bad');
      deco = Decoration.set(out, true);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export function Code(p: { value: string; sel: [number, number] | null; err: [number, number] | null; reveal: number; onChange: (v: string) => void; onCursor: (pos: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cb = useRef(p); cb.current = p;

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!, doc: p.value,
      extensions: [basicSetup, cpp(), ink, marks, EditorView.lineWrapping, EditorView.updateListener.of((u) => {
        const ext = u.transactions.some((t) => t.annotation(External));
        if (u.docChanged && !ext) cb.current.onChange(u.state.doc.toString());
        if ((u.selectionSet || u.docChanged) && !ext && u.view.hasFocus) cb.current.onCursor(u.state.selection.main.head);
      })],
    });
    view.current = v;
    return () => v.destroy();
  }, []);

  useEffect(() => {
    const v = view.current!; const cur = v.state.doc.toString();
    if (cur === p.value) return;
    let a = 0; const max = Math.min(cur.length, p.value.length);
    while (a < max && cur[a] === p.value[a]) a++;
    let b = 0;
    while (b < max - a && cur[cur.length - 1 - b] === p.value[p.value.length - 1 - b]) b++;
    v.dispatch({ changes: { from: a, to: cur.length - b, insert: p.value.slice(a, p.value.length - b) }, annotations: External.of(true) });
  }, [p.value]);

  useEffect(() => { view.current!.dispatch({ effects: setMarks.of({ sel: p.sel, err: p.err }), annotations: External.of(true) }); }, [p.sel?.[0], p.sel?.[1], p.err?.[0], p.err?.[1], p.value]);
  useEffect(() => { if (p.sel && p.reveal) view.current!.dispatch({ effects: EditorView.scrollIntoView(Math.min(p.sel[0], view.current!.state.doc.length), { y: 'center' }), annotations: External.of(true) }); }, [p.reveal]);

  return <div className="code" ref={host} />;
}

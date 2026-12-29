// Helpers for writing the bundled shaders: one statement per line, with an optional comment.
export type Line = [code: string, note?: string];
const wrap = (t: string, pad: string) => {
  const out: string[] = []; let line = '';
  for (const w of t.split(' ')) { if (line && line.length + 1 + w.length > 56) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; }
  return [...out, line].map((l) => `${pad}// ${l}\n`).join('');
};
export const fnText = (head: string, about: string, body: Line[]) => `${about ? wrap(about, '') : ''}${head} {\n${body.map(([c, n]) => (n ? wrap(n, '  ') : '') + `  ${c};\n`).join('')}}\n`;
export const image = (about: string, body: Line[]) => fnText('void mainImage(out vec4 fragColor, in vec2 fragCoord)', about, body);
export const scene = (about: string, body: Line[]) => fnText('float scene(vec3 p)', about, body) + '\n';
export const buffer = (l: string, about: string, body: Line[]) => fnText(`void buffer${l}(out vec4 fragColor, in vec2 fragCoord)`, about, body) + '\n';

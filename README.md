# Shaddy

Scratch for shaders. Two screens: a **library** of hosted shaders and an **editor** where a block graph and the code are the same program, shown side by side.

- Drag blocks, wire them, scrub sliders: the code rewrites itself.
- Type GLSL or HLSL: the graph rebuilds itself.
- Comment any node or graph: comments are the code's own `//` lines.
- Feed it a video, a picture or the webcam (Textures), or music (microphone). Nothing leaves the browser.
- Save a picture or record a video of the result.
- Switch GLSL ⇄ HLSL at any time; nothing is lost in either direction.

## How the two-way compiler works

`web/src/lang/lang.ts` has one document model and two syntaxes.

- `parse(text, lang)` → `Doc`, `print(Doc, lang)` → text. On canonical text they are exact inverses, and GLSL → Doc → HLSL → Doc → GLSL is the identity (tested on every hosted shader and every library block in `lang.test.ts`).
- Each statement in a function body is one node: `type name = f(a, b);` is a block named `f` with output `name`; an argument that is a variable is a wire, a number is a slider.
- Anything outside that grammar (loops, branches, structs, `#define`) is kept as an exact token run and shown as a code node, so no program is rejected or changed.
- Node positions are the only thing not in the code; they are stored next to it as `layout`.

Known limits: comments are kept only when they sit on their own line before a statement or function; code is re-formatted to the canonical style when you edit from the graph; matrix `*` is not rewritten to `mul()` for HLSL; HLSL output has not been run through an HLSL compiler.

## Layout

| Path | What |
|---|---|
| `web/src/lang/` | compiler (`lang.ts`), block library (`stdlib.ts`), shader assembly/export (`build.ts`), graph view + edits (`graph.ts`) |
| `web/src/gl/` | WebGL2 runner and thumbnails |
| `web/src/ui/` | `Library`, `Editor`, `Graph`, `Code`, `Preview` |
| `web/src/data/` | bundled shaders (`seeds.ts`, `tutorials.ts`), Supabase + drafts (`store.ts`) |
| `supabase/schema.sql` | library table and access rules |

## Run

```
cd web && npm install && npm run dev      # http://localhost:5173
npm test                                  # compiler round-trip tests
```

## Deploy (Vercel + Supabase)

1. Supabase: create a project, run `supabase/schema.sql`, add your user and insert it into `owners` (see the end of that file).
2. Vercel: works with the project root at the repository or at `web/`; set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Sign in from the library footer ("Owner sign in"); the editor then shows **Publish**, which adds the open shader to the public library.

Shaders in `web/src/data/seeds.ts` are always in the library, with or without Supabase.

`backend/`, `docs/` and `handoff/` belong to the previous version of the site and are not used by this one.

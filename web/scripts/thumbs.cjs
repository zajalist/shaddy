// Renders the library pictures into public/thumbs. Run after changing a bundled
// shader: npm run thumbs (needs Playwright: npx playwright install chromium).
const { spawn } = require('node:child_process'); const fs = require('node:fs'); const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = path.join(root, 'public/thumbs'), PORT = 5197, TABS = 4;
(async () => {
  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  let browser;
  try {
    const url = `http://localhost:${PORT}/favicon.svg`;
    for (let i = 0; ; i++) { try { await fetch(url); break; } catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 250)); } }
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const work = async (tab) => {
      const p = await browser.newPage(); await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForTimeout(1500);
      return p.evaluate(async ({ tab, TABS }) => {
        const { BUNDLED } = await import('/src/data/store.ts'); const { thumbName } = await import('/src/data/thumbs.ts'); const { still } = await import('/src/ui/live.ts');
        const done = [];
        for (let i = tab; i < BUNDLED.length; i += TABS) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; if (!still(BUNDLED[i], c)) throw new Error(BUNDLED[i].id + ' did not render'); done.push([thumbName(BUNDLED[i]), c.toDataURL('image/webp', 0.82).split(',')[1]]); }
        return done;
      }, { tab, TABS });
    };
    const all = (await Promise.all(Array.from({ length: TABS }, (_, i) => work(i)))).flat();
    fs.mkdirSync(out, { recursive: true });
    const keep = new Set(all.map((a) => a[0])); for (const f of fs.readdirSync(out)) if (f.endsWith('.webp') && !keep.has(f)) fs.unlinkSync(path.join(out, f));
    let kb = 0; for (const [name, data] of all) { const b = Buffer.from(data, 'base64'); kb += b.length / 1024; fs.writeFileSync(path.join(out, name), b); }
    console.log(`${all.length} pictures, ${Math.round(kb)} KB`);
  } finally { await browser?.close(); vite.kill(); }
})().catch((e) => { console.error(e.message); process.exit(1); });

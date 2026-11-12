// Genera los banners de un post (cover-es.webp y cover-en.webp, 1200x630, <= 150 KB)
// a partir de una spec JSON y un SVG con el arte del lado derecho.
// Estándar y cómo dibujar el arte: scripts/banners/README.md y docs/CONTENT.md.
//
// Uso: node scripts/banners/generate.mjs scripts/banners/specs/<slug>.json
//
// Necesita `sharp` (dependencia del repo) y un Chromium: lo busca en
// CHROME_PATH o en /opt/pw-browsers/chromium-*/chrome-linux/chrome, y usa
// `playwright-core` (si no está instalado, se prueba /opt/node-tools).

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const MAX_BYTES = 150 * 1024;
const LANGS = ['es', 'en'];

async function loadPlaywright() {
  for (const spec of ['playwright-core', pathToFileURL('/opt/node-tools/node_modules/playwright-core/index.mjs').href]) {
    try {
      return await import(spec);
    } catch {
      // se prueba la siguiente ubicación
    }
  }
  throw new Error('No se encontró playwright-core (npm i -D playwright-core, o PLAYWRIGHT en /opt/node-tools).');
}

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  if (existsSync(base)) {
    for (const dir of readdirSync(base).filter((d) => d.startsWith('chromium')).sort().reverse()) {
      for (const sub of ['chrome-linux/chrome', 'chrome-linux64/chrome']) {
        const candidate = path.join(base, dir, sub);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  throw new Error('No se encontró Chromium (define CHROME_PATH).');
}

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function page({ svg, chip, title, font, logo }) {
  const art = svg.replace('<svg ', '<svg style="width:100%;height:100%" ');
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#1b1f28;position:relative;overflow:hidden;font-family:Inter,sans-serif}
.art{position:absolute;top:0;bottom:0;left:640px;width:560px}
.wrap{position:absolute;inset:0;padding:60px;display:flex;flex-direction:column;justify-content:space-between}
.chip{align-self:flex-start;font:600 18px ui-monospace,monospace;letter-spacing:.18em;color:#407bff;border:2px solid #407bff;padding:8px 16px}
h1{font-weight:800;font-size:68px;line-height:1.05;letter-spacing:-.035em;color:#fff;max-width:560px;text-wrap:balance}
.brand{display:flex;align-items:center;gap:14px;color:#a1a5ad;font:500 20px ui-monospace,monospace;letter-spacing:.08em}
.brand img{height:34px}
</style><div class="art">${art}</div>
<div class="wrap"><div class="chip">${esc(chip)}</div><h1>${esc(title)}</h1>
<div class="brand"><img src="data:image/png;base64,${logo}"> LÚMINA W · BLOG</div></div>`;
}

async function main() {
  const specPath = process.argv[2];
  if (!specPath) throw new Error('Uso: node scripts/banners/generate.mjs <spec.json>');
  const spec = JSON.parse(readFileSync(specPath, 'utf8'));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(spec.slug ?? '')) throw new Error('spec.slug debe ser un slug (el del original).');
  for (const lang of LANGS) {
    if (!spec[lang]?.chip || !spec[lang]?.title) throw new Error(`spec.${lang} necesita chip y title.`);
    if (spec[lang].title.split(/\s+/).length > 6) throw new Error(`spec.${lang}.title: máximo 6 palabras.`);
  }
  const svg = readFileSync(path.resolve(path.dirname(specPath), spec.art), 'utf8');
  if (!svg.includes('viewBox="0 0 560 630"')) throw new Error('El arte debe ser un <svg viewBox="0 0 560 630">.');

  const font = readFileSync(path.join(HERE, 'inter.woff2')).toString('base64');
  const logo = readFileSync(path.join(ROOT, 'public', 'brand', 'logo-mark.png')).toString('base64');
  const outDir = path.join(ROOT, 'public', 'images', 'posts', spec.slug);
  mkdirSync(outDir, { recursive: true });

  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
  try {
    const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    for (const lang of LANGS) {
      await tab.setContent(page({ svg, chip: spec[lang].chip, title: spec[lang].title, font, logo }));
      await tab.evaluate(() => document.fonts.ready);
      const png = await tab.screenshot({ type: 'png' });
      let quality = 84;
      let out;
      do {
        out = await sharp(png).webp({ quality }).toBuffer();
        quality -= 6;
      } while (out.length > MAX_BYTES && quality > 40);
      const file = path.join(outDir, `cover-${lang}.webp`);
      writeFileSync(file, out);
      console.log(`${path.relative(ROOT, file)} ${Math.round(out.length / 1024)} KB`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

// Builds www/: the whole app, self-contained and minified. Runs with no internet (except YouTube videos),
// inside the native apps (Capacitor serves www/) and opened straight from disk (file://index.html).
// file:// rules out ES modules and fetch(), so: classic scripts only, and the wasm + model also as base64 scripts.
// Usage: node build.mjs            everything, incl. the file:// copies (npm run www)
//        node build.mjs --dev      DEV skip buttons on (dev preview)
//        node build.mjs --app      for the native apps: they serve over https, so no base64 copies (~19 MB less)
import { build, transform } from 'esbuild';
import fs from 'node:fs/promises';

const APP = process.argv.includes('--app'), DEV = process.argv.includes('--dev');
const OUT = 'www', target = ['chrome91', 'safari16.4'];
const define = { __BUNDLED__: 'true' };
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(`${OUT}/mp/wasm`, { recursive: true });
await fs.mkdir(`${OUT}/dans/css`, { recursive: true });

const iife = (entryPoints, outfile, globalName) =>
  build({ entryPoints, outfile, globalName, bundle: true, format: 'iife', minify: true, target, define, legalComments: 'eof', logLevel: 'warning' });
await Promise.all([
  iife(['cam.mjs'], `${OUT}/cam.js`, 'Cam'),
  iife(['mp/vision_bundle.mjs'], `${OUT}/mp/vision.js`, 'MPVision'),
  iife(['dans/src/main.js'], `${OUT}/dans/main.js`),
]);

const copy = (a, b = a) => fs.copyFile(a, `${OUT}/${b}`);
await Promise.all([
  copy('mp/wasm/vision_wasm_internal.js'), copy('mp/wasm/vision_wasm_internal.wasm'), copy('mp/pose_landmarker_lite.task'),
  copy('mp/LICENSE'), copy('mp/MODEL-README.txt'), copy('manifest.json'), copy('icon-512.png'), copy('LICENSE'),
  copy('dans/LICENSE'), copy('dans/THIRD_PARTY_NOTICES.md'),
]);
const b64 = async (src, out, key) => fs.writeFile(`${OUT}/${out}`, `globalThis.${key}="${(await fs.readFile(src)).toString('base64')}";`);
if (!APP) await Promise.all([
  b64('mp/wasm/vision_wasm_internal.wasm', 'mp/wasm.b64.js', '__MP_WASM'),
  b64('mp/pose_landmarker_lite.task', 'mp/model.b64.js', '__MP_MODEL'),
]);

const js = async (code) => (await transform(code, { loader: 'js', minify: true, target })).code.trim();
const css = async (code) => (await transform(code, { loader: 'css', minify: true, target })).code.trim();
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('build: marker missing: ' + a); return s.replace(a, b); };

// hub page: flip BUNDLED, minify the inline script and style
let hub = await fs.readFile('index.html', 'utf8');
hub = swap(hub, 'const BUNDLED=false;', 'const BUNDLED=true;');
if (DEV) hub = swap(hub, 'const DEV=false;', 'const DEV=true;');
hub = await replaceAsync(hub, /<style>([\s\S]*?)<\/style>/g, async (_, c) => `<style>${await css(c)}</style>`);
hub = await replaceAsync(hub, /<script>([\s\S]*?)<\/script>/g, async (_, c) => `<script>${await js(c)}</script>`);
await fs.writeFile(`${OUT}/index.html`, hub);
await fs.writeFile(`${OUT}/pack.js`, await js(await fs.readFile('pack.js', 'utf8')));

// dance page: the bundled classic script instead of the module graph
let dans = await fs.readFile('dans/index.html', 'utf8');
dans = swap(dans, '<script type="module" src="src/main.js"></script>', '<script src="main.js"></script>');
await fs.writeFile(`${OUT}/dans/index.html`, dans);
await fs.writeFile(`${OUT}/dans/css/style.css`, await css(await fs.readFile('dans/css/style.css', 'utf8')));

async function replaceAsync(s, re, f) {
  const parts = await Promise.all([...s.matchAll(re)].map((m) => f(...m)));
  let i = 0;
  return s.replace(re, () => parts[i++]);
}
const size = async (d) => { let n = 0; for (const e of await fs.readdir(d, { withFileTypes: true, recursive: true })) if (e.isFile()) n += (await fs.stat(`${e.parentPath}/${e.name}`)).size; return n; };
console.log(`www/ built: ${(await size(OUT) / 1e6).toFixed(1)} MB`);

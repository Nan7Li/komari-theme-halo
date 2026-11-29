// Zips komari-theme.json, preview.png and dist/ into komari-theme-halo-<version>.zip,
// the layout Komari's theme upload expects. Keeps the manifest version in step with package.json.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(root, 'komari-theme.json'), 'utf8'));
if (manifest.version !== pkg.version) {
  manifest.version = pkg.version;
  writeFileSync(join(root, 'komari-theme.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`komari-theme.json version → ${pkg.version}`);
}

const files = {};
const add = (abs) => { files[relative(root, abs).split(sep).join('/')] = readFileSync(abs); };
const walk = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); statSync(p).isDirectory() ? walk(p) : add(p); } };

if (!existsSync(join(root, 'dist', 'index.html'))) throw new Error('dist/ is missing: run npm run build first');
add(join(root, 'komari-theme.json'));
if (existsSync(join(root, 'preview.png'))) add(join(root, 'preview.png'));
else console.warn('preview.png not found; the zip will have no preview');
walk(join(root, 'dist'));

const out = join(root, `komari-theme-halo-${pkg.version}.zip`);
writeFileSync(out, zipSync(files, { level: 9 }));
console.log(`${relative(root, out)}: ${Object.keys(files).length} files, ${(statSync(out).size / 1024).toFixed(0)} KB`);

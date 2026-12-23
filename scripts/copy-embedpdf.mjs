/**
 * Copies the pinned @embedpdf/viewer runtime into public/vendor/embedpdf so the
 * PDF reader loads the viewer from this origin instead of a third-party CDN.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'node_modules', '@embedpdf', 'viewer', 'dist');
const dest = path.join(root, 'public', 'vendor', 'embedpdf');

if (!fs.existsSync(src)) {
  console.warn('[copy-embedpdf] @embedpdf/viewer is not installed; skipping.');
  process.exit(0);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

let copied = 0;
const walk = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) {
      walk(s, d);
    } else if (/\.(js|wasm|json|css|woff2?|ttf)$/.test(entry.name)) {
      fs.copyFileSync(s, d);
      copied += 1;
    }
  }
};
walk(src, dest);
console.log(`[copy-embedpdf] Copied ${copied} files to public/vendor/embedpdf`);

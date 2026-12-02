import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'node_modules', 'onnxruntime-web', 'dist');
const destDir = path.join(rootDir, 'public', 'ort');

if (!fs.existsSync(srcDir)) {
  console.warn(`[copy-ort-wasm] Source directory not found: ${srcDir}`);
  process.exit(0);
}

fs.mkdirSync(destDir, { recursive: true });

const files = fs.readdirSync(srcDir).filter((file) => {
  return /^ort-wasm-.*\.(wasm|mjs)$/.test(file);
});

let copied = 0;
for (const file of files) {
  const srcPath = path.join(srcDir, file);
  const destPath = path.join(destDir, file);
  fs.copyFileSync(srcPath, destPath);
  copied += 1;
}

console.log(`[copy-ort-wasm] Copied ${copied} ORT runtime files to public/ort/`);

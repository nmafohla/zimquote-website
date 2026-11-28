import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MAX_LINES = 400;
const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9]{16,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z\-_]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /npg_[A-Za-z0-9]{12,}/,
  /postgres:\/\/[^\s'"]+/,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/,
];

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.mp4', '.ico', '.woff2']);

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name) || entry.name === '.DS_Store') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else {
      files.push(full);
    }
  }
  return files;
}

const allFiles = await walk(ROOT);
const errors = [];

for (const file of allFiles) {
  const rel = path.relative(ROOT, file);
  if (BINARY_EXTS.has(path.extname(file).toLowerCase())) continue;
  const content = await fs.readFile(file, 'utf8');
  const lineCount = content.split('\n').length;

  if (lineCount > MAX_LINES) {
    errors.push(`${rel}: ${lineCount} lines exceeds ${MAX_LINES}-line limit`);
  }

  if (rel !== 'scripts/check-standards.mjs') {
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        errors.push(`${rel}: matched forbidden secret pattern ${pattern}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Standards check failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`Checked ${allFiles.length} files: all <= ${MAX_LINES} lines and zero secret matches.`);

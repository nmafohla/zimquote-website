import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..', 'site');
const PORT = Number(process.env.PORT || 8080);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

async function fileExists(target) {
  try {
    const stat = await fs.stat(target);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function resolveSitePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0] || '/');
  const normalized = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, '');
  const candidate = path.join(SITE_ROOT, normalized);
  if (!candidate.startsWith(SITE_ROOT)) return null;

  if (await fileExists(candidate)) return { filePath: candidate, status: 200 };
  const indexCandidate = path.join(candidate, 'index.html');
  if (await fileExists(indexCandidate)) return { filePath: indexCandidate, status: 200 };
  const htmlCandidate = `${candidate}.html`;
  if (await fileExists(htmlCandidate)) return { filePath: htmlCandidate, status: 200 };

  const notFound = path.join(SITE_ROOT, '404.html');
  if (await fileExists(notFound)) return { filePath: notFound, status: 404 };
  return null;
}

const server = http.createServer(async (req, res) => {
  const resolved = await resolveSitePath(req.url || '/');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (!resolved) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(resolved.filePath).toLowerCase();
  const body = await fs.readFile(resolved.filePath);
  res.writeHead(resolved.status, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });
  res.end(body);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ZimQuote preview server listening on http://127.0.0.1:${PORT}`);
});

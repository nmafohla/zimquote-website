import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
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
  '.mp4': 'video/mp4',
};

async function statFile(target) {
  try {
    const stat = await fsp.stat(target);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

async function resolveSitePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0] || '/');
  const normalized = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, '');
  const candidate = path.join(SITE_ROOT, normalized);
  if (!candidate.startsWith(SITE_ROOT)) return null;

  const direct = await statFile(candidate);
  if (direct) return { filePath: candidate, stat: direct, status: 200 };

  const indexPath = path.join(candidate, 'index.html');
  const indexStat = await statFile(indexPath);
  if (indexStat) return { filePath: indexPath, stat: indexStat, status: 200 };

  const htmlPath = `${candidate}.html`;
  const htmlStat = await statFile(htmlPath);
  if (htmlStat) return { filePath: htmlPath, stat: htmlStat, status: 200 };

  const notFound = path.join(SITE_ROOT, '404.html');
  const nfStat = await statFile(notFound);
  if (nfStat) return { filePath: notFound, stat: nfStat, status: 404 };
  return null;
}

const server = http.createServer(async (req, res) => {
  const resolved = await resolveSitePath(req.url || '/');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Accept-Ranges', 'bytes');

  if (!resolved) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(resolved.filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const total = resolved.stat.size;
  const range = req.headers.range;

  if (range && resolved.status === 200) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match && match[1] ? Number(match[1]) : 0;
    const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
    if (start >= total || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
    });
    fs.createReadStream(resolved.filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(resolved.status, {
    'Content-Length': total,
    'Content-Type': contentType,
  });
  fs.createReadStream(resolved.filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ZimQuote preview server listening on http://127.0.0.1:${PORT}`);
});

import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { HEADER_POLICY } from './csp.js';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const isInside = (root, target) => {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};
const isPublic = filename => (filename === 'index.html' || filename === 'favicon.svg' || /^(?:src|styles|assets|docs\/images|docs\/examples)\//.test(filename)) &&
  !filename.includes('\\') && !filename.split('/').some(segment => segment === '..' || segment.startsWith('.'));

export function createServer({ root = repositoryRoot } = {}) {
  return http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Security-Policy', HEADER_POLICY);
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return;
    }
    let filename;
    try {
      filename = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\/+/, '') || 'index.html';
    } catch { response.writeHead(400); response.end('Invalid URL'); return; }
    if (!isPublic(filename)) {
      response.writeHead(404); response.end('Not found'); return;
    }
    try {
      const resolvedRoot = await realpath(root);
      const target = await realpath(path.resolve(root, filename));
      if (!isInside(resolvedRoot, target) || !isPublic(path.relative(resolvedRoot, target).split(path.sep).join('/')) || !(await stat(target)).isFile()) throw new Error('Not a public file');
      const body = await readFile(target);
      response.writeHead(200, { 'Content-Type': types[path.extname(target)] ?? 'application/octet-stream', 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch { response.writeHead(404); response.end('Not found'); }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  const root = process.argv.includes('--dist') ? path.join(repositoryRoot, 'dist') : repositoryRoot;
  const server = createServer({ root });
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`RunDiff: http://127.0.0.1:${server.address().port}`));
}

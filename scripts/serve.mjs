// scripts/serve.mjs: a static server for site/. `node scripts/serve.mjs [port]`; `serve(port)` for the e2e test.
// Unknown paths answer 404 with an HTML body, like a static host: the pointer check must read the body.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../site', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function locate(pathname) {
  const file = normalize(join(ROOT, decodeURIComponent(pathname)));
  if (!file.startsWith(ROOT)) return null;
  try {
    const s = statSync(file);
    if (s.isDirectory()) return locate(join(pathname, 'index.html'));
    return s.isFile() ? file : null;
  } catch {
    return null;
  }
}

export function serve(port = 3030) {
  const server = createServer((req, res) => {
    const file = locate(new URL(req.url ?? '/', 'http://x').pathname);
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/html' }).end('<!doctype html><title>Not found</title>');
      return;
    }
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    createReadStream(file).pipe(res);
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 3030);
  await serve(port);
  console.log(`testbed on http://127.0.0.1:${port}/ (?pattern=P0|P1|P2|P3)`);
}

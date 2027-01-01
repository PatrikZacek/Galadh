// Serves dist/ under /Galadh/, the same path as GitHub Pages. Usage: node tools/serve.mjs [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { ROOT } from '../lib/dataset.mjs';

const DIST = path.join(ROOT, 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8' };

export function serve(port = 0) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    let file = pathname.startsWith('/Galadh/') ? path.join(DIST, decodeURIComponent(pathname.slice(8))) : '';
    if (file && existsSync(file) && statSync(file).isDirectory()) {
      if (!pathname.endsWith('/')) { response.writeHead(301, { location: `${pathname}/` }).end(); return; }
      file = path.join(file, 'index.html');
    }
    const found = file.startsWith(DIST) && existsSync(file);
    const target = found ? file : path.join(DIST, '404.html');
    response.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(target)] ?? 'application/octet-stream' });
    createReadStream(target).pipe(response);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/Galadh/`, close: () => server.close() })));
}

if (process.argv[1]?.endsWith('serve.mjs')) console.log(`Preview: ${(await serve(Number(process.argv[2] ?? 4173))).url}`);

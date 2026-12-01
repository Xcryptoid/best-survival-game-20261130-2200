// A tiny static server for playing Lanternwood on this machine while it is
// being built: it serves the game directory on 127.0.0.1:8080 and nothing
// else. The game itself loads no network resources — every file it needs
// lives under game/ — so this server is only a convenience, never a
// dependency of the entry.
//
// Run: node serve.ts, then open http://localhost:8080/ in a browser.
// Add ?shot=start|play|night|end&seed=1 to stage a screenshot scene.

import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(join(fileURLToPath(new URL('.', import.meta.url)), 'game'));
const port = Number(process.env.PORT || '8080');
const host = process.env.HOST || '127.0.0.1';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8',
};

const server = createServer(async (request, response) => {
  try {
    const raw = decodeURIComponent(new URL(request.url || '/', `http://${host}`).pathname);
    const path = raw === '/' ? '/index.html' : raw;
    const resolved = resolve(join(root, normalize(path)));
    if (!resolved.startsWith(root)) {
      response.writeHead(403, { 'content-type': 'text/plain' });
      response.end('forbidden\n');
      return;
    }
    const info = await stat(resolved);
    if (info.isDirectory()) {
      response.writeHead(403, { 'content-type': 'text/plain' });
      response.end('forbidden\n');
      return;
    }
    response.writeHead(200, { 'content-type': types[extname(resolved)] || 'application/octet-stream' });
    createReadStream(resolved).pipe(response);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found\n');
  }
});

server.listen(port, host, () => {
  console.log(`Lanternwood serving at http://${host}:${port}/`);
});

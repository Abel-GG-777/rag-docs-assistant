import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';

const site = new URL('../.cache/site/', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
};

createServer((request, response) => {
  const path = request.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  const contentType = types[extname(file)];
  if (request.method !== 'GET' || !contentType || !/^(?:vendor\/)?[\w.-]+$/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  const stream = createReadStream(new URL(file, site));
  stream.on('open', () => {
    response.writeHead(200, { 'Content-Type': contentType });
    stream.pipe(response);
  });
  stream.on('error', () => {
    if (response.headersSent) response.destroy();
    else response.writeHead(404).end();
  });
}).listen(7860, '127.0.0.1', () => console.log('Asistente en http://localhost:7860'));

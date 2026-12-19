// A tiny web server for trying the app on your own computer: node serve.js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 5173;
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
// Only share with other devices when asked: node serve.js --phone
const share = process.argv.includes('--phone');

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(root, path);
    const type = types[extname(file)];
    // Serve only the app's own kinds of files, only from this folder, and no hidden files.
    if (
      !type ||
      !file.startsWith(root) ||
      file
        .slice(root.length)
        .split(sep)
        .some((p) => p.startsWith('.'))
    )
      throw 0;
    const body = await readFile(file);
    // permissions-policy lets this site ask for location, but nothing embedded in it.
    res
      .writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'permissions-policy': 'geolocation=(self)' })
      .end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, share ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`TidalDash is running at http://localhost:${port}`);
  if (share)
    for (const i of Object.values(networkInterfaces()).flat())
      if (i.family === 'IPv4' && !i.internal) console.log(`On your phone (same Wi-Fi): http://${i.address}:${port}`);
});

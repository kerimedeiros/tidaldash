import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the service worker saves every script and stylesheet, so the app opens offline', () => {
  const worker = read('sw.js');
  for (const folder of ['js', 'css']) {
    const files = readdirSync(new URL(`../${folder}`, import.meta.url), { recursive: true });
    for (const file of files.filter((name) => /\.(js|css)$/.test(name))) {
      const path = `${folder}/${file.replaceAll('\\', '/')}`;
      assert.ok(worker.includes(`'${path}'`), `${path} is missing from FILES in sw.js`);
    }
  }
});

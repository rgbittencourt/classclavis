import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('link do e-mail abre o desafio e a interface remove o identificador da URL', () => {
  const worker = readFileSync(new URL('../cloudflare/worker.mjs', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app/public/app.js', import.meta.url), 'utf8');
  assert.match(worker, /\?owner_challenge=\$\{encodeURIComponent\(challengeId\)\}/);
  assert.match(app, /get\("owner_challenge"\)/);
  assert.match(app, /history\.replaceState\(null, "", location\.pathname\)/);
});

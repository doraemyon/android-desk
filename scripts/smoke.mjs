// Integration checks against a local D1 instance (or an explicitly supplied URL).
import assert from 'node:assert/strict';
import { login } from './auth-client.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8787';
const session = await login(base);
const one = await fetch(`${base}/api/library`, { headers: { Cookie: session } });
assert.equal(one.status, 200);
const cookie = session + '; ' + one.headers.get('set-cookie').split(';')[0];
const headers = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };
const meta = { id: crypto.randomUUID().replaceAll('-', '').repeat(2), name: 'integration-test.apk', package: 'dev.test.integration', version: '1', size: 1234 };
try {
  const add = await fetch(`${base}/api/apps`, { method: 'POST', headers, body: JSON.stringify(meta) });
  assert.equal(add.status, 201, await add.text());
  const own = await (await fetch(`${base}/api/library`, { headers })).json();
  assert.ok(own.apps.some(a => a.id === meta.id));
  const other = await (await fetch(`${base}/api/library`, { headers: { Cookie: session } })).json();
  assert.ok(!other.apps.some(a => a.id === meta.id), 'browser libraries must be isolated');
  const csrf = await fetch(`${base}/api/preferences`, { method: 'PUT', headers: { ...headers, Origin: 'https://evil.example' }, body: '{}' });
  assert.equal(csrf.status, 403);
  const invalid = await fetch(`${base}/api/apps`, { method: 'POST', headers, body: JSON.stringify({ ...meta, size: -1 }) });
  assert.equal(invalid.status, 400);
  const preferences = { cpus: 'auto', profile: 'phone-light', theme: 'light' };
  assert.equal((await fetch(`${base}/api/preferences`, { method: 'PUT', headers, body: JSON.stringify(preferences) })).status, 200);
  const wasm = await fetch(`${base}/engine/wasm/vetro_wasm.wasm`, { headers });
  assert.equal(wasm.headers.get('content-type'), 'application/wasm');
  assert.equal(wasm.headers.get('cross-origin-embedder-policy'), 'require-corp');
  assert.ok(WebAssembly.validate(await wasm.arrayBuffer()));
  assert.equal((await fetch(`${base}/system/other/file`, { headers })).status, 404);
  console.log('PASS: D1 persistence, browser isolation, CSRF, validation, WASM and isolation headers');
} finally {
  await fetch(`${base}/api/apps/${meta.id}`, { method: 'DELETE', headers, body: '{}' });
}

import assert from 'node:assert/strict';
import { login } from './auth-client.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8787';
const root = await fetch(base, { redirect: 'manual' });
assert.equal(root.status, 302); assert.equal(root.headers.get('location'), '/login');
const page = await fetch(`${base}/login`);
assert.equal(page.status, 200); assert.match(await page.text(), /id="login-form"/);
for (const path of ['/api/library', '/api/health', '/gateway/session', '/gateway/lane', '/system/aosp/manifest.json', '/engine/app/', '/engine/wasm/vetro_wasm.wasm']) {
  const response = await fetch(`${base}${path}`, { headers: { Cookie: `desk_session=${'a'.repeat(64)}` } });
  assert.equal(response.status, 401, path);
}
const headers = { Origin: base, 'Content-Type': 'application/json' };
const csrf = await fetch(`${base}/auth/login`, { method: 'POST', headers: { ...headers, Origin: 'https://evil.example' }, body: '{}' });
assert.equal(csrf.status, 403);
const wrong = await fetch(`${base}/auth/login`, { method: 'POST', headers, body: JSON.stringify({ username: 'unregistered-test-user', password: 'test-invalid' }) });
if (process.argv.includes('--unconfigured')) {
  assert.equal(wrong.status, 503);
  console.log('PASS: unset login secrets deny login and all protected resources');
  process.exit(0);
}
assert.equal(wrong.status, 401);
const cookie = await login(base);
assert.equal((await fetch(`${base}/api/library`, { headers: { Cookie: cookie } })).status, 200);
const logout = await fetch(`${base}/auth/logout`, { method: 'POST', headers: { Origin: base, Cookie: cookie } });
assert.equal(logout.status, 200); assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
assert.equal((await fetch(`${base}/api/library`, { headers: { Cookie: cookie } })).status, 401);
console.log('PASS: login redirect, all private routes, forged cookie, CSRF, unknown user, valid login, logout and session revocation');

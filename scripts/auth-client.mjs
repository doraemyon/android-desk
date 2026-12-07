import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
export async function login(base) {
  const local = /^http:\/\/(127\.0\.0\.1|localhost):/.test(base);
  const credentials = JSON.parse(readFileSync(process.env.DESK_CREDENTIALS_FILE || `.local/owner.${local ? 'local' : 'remote'}.json`, 'utf8'));
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ username: credentials.username, password: credentials.password }) });
  assert.equal(response.status, 200, `Login failed (${response.status})`);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  if (!local) assert.match(cookie, /; Secure/);
  return cookie.split(';')[0];
}

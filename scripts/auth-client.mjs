import assert from 'node:assert/strict';
export async function login(base) {
  const local = /^http:\/\/(127\.0\.0\.1|localhost):/.test(base);
  const username = process.env.DESK_TEST_USERNAME, password = process.env.DESK_TEST_PASSWORD;
  if (!username || !password) throw new Error('Set DESK_TEST_USERNAME and DESK_TEST_PASSWORD for an authenticated integration check.');
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
  assert.equal(response.status, 200, `Login failed (${response.status})`);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  if (!local) assert.match(cookie, /; Secure/);
  return cookie.split(';')[0];
}

const enc = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, '0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g), n => parseInt(n, 16));
export const ITERATIONS = 100000;
export const SESSION_SECONDS = 12 * 60 * 60;
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async value => hex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
export async function passwordHash(password, salt, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations }, key, 256));
}
export function equalHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
function tokenFor(request) { return /(?:^|;\s*)desk_session=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('Cookie') || '')?.[1]; }
function cookie(request, token, maxAge) { return `desk_session=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`; }
export async function authenticated(request, env) {
  const token = tokenFor(request);
  if (!token) return false;
  const session = await env.DB.prepare('SELECT expires_at FROM auth_sessions WHERE token_hash=? AND expires_at>?').bind(await digest(token), Math.floor(Date.now() / 1000)).first();
  return !!session;
}
export function publicAsset(path) {
  return ['/login', '/login.html', '/login.mjs', '/theme.mjs', '/style.css', '/favicon.svg'].includes(path) || /^\/fonts\/ibm-plex-sans-kr\/[A-Za-z0-9.-]+$/.test(path);
}
export async function authRoute(request, env, path) {
  if (request.method !== 'POST') return json({ error: '허용되지 않은 요청입니다.' }, 405);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: '허용되지 않은 요청입니다.' }, 403);
  if (path === '/auth/logout') {
    const token = tokenFor(request);
    if (token) await env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await digest(token)).run();
    const response = json({ ok: true }); response.headers.set('Set-Cookie', cookie(request, '', 0)); return response;
  }
  if (path !== '/auth/login') return json({ error: '요청한 경로를 찾을 수 없습니다.' }, 404);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'JSON 요청이 필요합니다.' }, 415);
  if (Number(request.headers.get('Content-Length')) > 2048) return json({ error: '요청이 너무 큽니다.' }, 413);
  const ipKey = await digest(request.headers.get('CF-Connecting-IP') || 'local');
  if (env.AUTH_LIMITER && !(await env.AUTH_LIMITER.limit({ key: ipKey })).success) return json({ error: '요청이 많습니다. 잠시 후 다시 시도해 주세요.' }, 429);
  const reader = request.body?.getReader();
  let text = '', length = 0;
  const decoder = new TextDecoder();
  if (reader) for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 2048) { await reader.cancel(); return json({ error: '요청이 너무 큽니다.' }, 413); }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  let body; try { body = JSON.parse(text); } catch { return json({ error: '입력 내용을 확인해 주세요.' }, 400); }
  if (!body || typeof body.username !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(body.username) || typeof body.password !== 'string' || body.password.length < 1 || body.password.length > 128) return json({ error: '아이디와 비밀번호를 확인해 주세요.' }, 400);
  const keys = [ipKey, await digest(`user:${ipKey}:${body.username.toLowerCase()}`)];
  const now = Math.floor(Date.now() / 1000);
  const attempts = await env.DB.prepare('SELECT blocked_until FROM auth_attempts WHERE attempt_key IN (?,?) AND blocked_until>?').bind(...keys, now).first();
  if (attempts) return json({ error: '로그인 시도가 많아 15분 동안 잠겼습니다. 잠시 후 다시 시도해 주세요.' }, 429);
  const user = await env.DB.prepare('SELECT username,password_hash,salt,iterations FROM auth_owner WHERE id=1').first();
  // Use the same derivation for an unknown username to avoid timing-based enumeration.
  const hash = await passwordHash(body.password, user?.salt || '0'.repeat(64), user?.iterations || ITERATIONS);
  if (!user || body.username !== user.username || !equalHash(hash, user.password_hash)) {
    await env.DB.batch(keys.map(key => env.DB.prepare(`INSERT INTO auth_attempts(attempt_key,window_start,failures,blocked_until) VALUES(?,?,1,0)
      ON CONFLICT(attempt_key) DO UPDATE SET
      failures=CASE WHEN window_start<? THEN 1 ELSE failures+1 END,
      blocked_until=CASE WHEN window_start>=? AND failures>=4 THEN ? ELSE 0 END,
      window_start=CASE WHEN window_start<? THEN ? ELSE window_start END`).bind(key, now, now - 60, now - 60, now + 900, now - 60, now)));
    return json({ error: '아이디 또는 비밀번호가 맞지 않습니다.' }, 401);
  }
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(now),
    env.DB.prepare('DELETE FROM auth_attempts WHERE attempt_key IN (?,?) OR (window_start<? AND blocked_until<?)').bind(...keys, now - 86400, now),
    env.DB.prepare('INSERT INTO auth_sessions(token_hash,expires_at) VALUES(?,?)').bind(await digest(token), now + SESSION_SECONDS),
  ]);
  const response = json({ ok: true }); response.headers.set('Set-Cookie', cookie(request, token, SESSION_SECONDS)); return response;
}

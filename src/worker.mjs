import { appInput, preferenceInput } from './validation.mjs';
import { network } from './network.mjs';
import { systemAsset } from './system.mjs';
import { authenticated, authRoute, publicAsset } from './auth.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const defaults = { cpus: 'auto', profile: 'phone-light', theme: 'light', display: 'galaxy-s26', quality: 'fast', orientation: 'natural' };
const encoder = new TextEncoder();
async function ownerFor(request) {
  let token = /(?:^|;\s*)desk=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('Cookie') || '')?.[1];
  const fresh = !token;
  token ||= [...crypto.getRandomValues(new Uint8Array(32))].map(v => v.toString(16).padStart(2, '0')).join('');
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(token));
  const owner = [...new Uint8Array(hash)].map(v => v.toString(16).padStart(2, '0')).join('');
  return { owner, token, fresh };
}

export function secure(response, path) {
  if (response.webSocket) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Strict-Transport-Security', 'max-age=31536000');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), cross-origin-isolated=(self), fullscreen=(self)');
  headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://*.r2.dev https://1vcian.me https://raw.githubusercontent.com https://api.github.com http://127.0.0.1:* ws://127.0.0.1:*; worker-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
  if (path.endsWith('.wasm')) headers.set('Content-Type', 'application/wasm');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function api(request, env, path) {
  if (path === '/api/health' && request.method === 'GET') {
    await env.DB.prepare('SELECT 1').first();
    return json({ ok: true, storage: 'D1', engine: 'Vetro', runtime: 'browser' });
  }
  const { owner, token, fresh } = await ownerFor(request);
  if (env.API_LIMITER) {
    const { success } = await env.API_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    if (!success) return json({ error: '요청이 많습니다. 잠시 후 다시 시도해 주세요.' }, 429);
  }
  if (request.method !== 'GET') {
    if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: '허용되지 않은 요청입니다.' }, 403);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'JSON 요청이 필요합니다.' }, 415);
    if (Number(request.headers.get('Content-Length')) > 4096) return json({ error: '요청 크기를 초과했습니다.' }, 413);
  }
  let result;
  if (path === '/api/library' && request.method === 'GET') {
    const [apps, preferences] = await Promise.all([
      env.DB.prepare('SELECT id,name,package,version,size,created_at,last_opened_at FROM apps WHERE owner=? ORDER BY created_at DESC LIMIT 50').bind(owner).all(),
      env.DB.prepare('SELECT cpus,profile,theme,display,quality,orientation FROM preferences WHERE owner=?').bind(owner).first(),
    ]);
    result = json({ apps: apps.results, preferences: preferences || defaults });
  } else if (path === '/api/apps' && request.method === 'POST') {
    const text = await request.text();
    if (text.length > 4096) return json({ error: '요청 크기를 초과했습니다.' }, 413);
    const app = appInput(JSON.parse(text));
    const count = await env.DB.prepare('SELECT count(*) AS n FROM apps WHERE owner=?').bind(owner).first();
    if (count.n >= 50 && !await env.DB.prepare('SELECT id FROM apps WHERE owner=? AND id=?').bind(owner, app.id).first()) return json({ error: '앱은 최대 50개까지 보관할 수 있습니다.' }, 409);
    await env.DB.prepare('INSERT INTO apps(owner,id,name,package,version,size) VALUES(?,?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET name=excluded.name,version=excluded.version').bind(owner, app.id, app.name, app.package, app.version, app.size).run();
    result = json({ app }, 201);
  } else if (/^\/api\/apps\/[a-f0-9]{64}$/.test(path) && request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM apps WHERE owner=? AND id=?').bind(owner, path.split('/')[3]).run();
    result = json({ ok: true });
  } else if (/^\/api\/apps\/[a-f0-9]{64}\/opened$/.test(path) && request.method === 'POST') {
    await env.DB.prepare("UPDATE apps SET last_opened_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE owner=? AND id=?").bind(owner, path.split('/')[3]).run();
    result = json({ ok: true });
  } else if (path === '/api/preferences' && request.method === 'PUT') {
    const text = await request.text();
    if (text.length > 4096) return json({ error: '요청 크기를 초과했습니다.' }, 413);
    const p = preferenceInput(JSON.parse(text));
    await env.DB.prepare("INSERT INTO preferences(owner,cpus,profile,theme,display,quality,orientation) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET cpus=excluded.cpus,profile=excluded.profile,theme=excluded.theme,display=excluded.display,quality=excluded.quality,orientation=excluded.orientation,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(owner, p.cpus, p.profile, p.theme, p.display, p.quality, p.orientation).run();
    result = json({ preferences: p });
  } else result = json({ error: '요청한 경로를 찾을 수 없습니다.' }, 404);
  if (fresh) result.headers.set('Set-Cookie', `desk=${token}; Path=/api; Max-Age=31536000; HttpOnly; SameSite=Strict${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`);
  return result;
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    try {
      if (path.startsWith('/auth/')) return secure(await authRoute(request, env, path), path);
      if (publicAsset(path)) {
        return secure(await env.ASSETS.fetch(request), path);
      }
      if (!await authenticated(request, env)) {
        const protectedResource = path.startsWith('/api/') || path.startsWith('/gateway/') || path.startsWith('/system/') || path.startsWith('/engine/');
        return secure(protectedResource ? json({ error: '로그인이 필요합니다.' }, 401) : new Response(null, { status: 302, headers: { Location: '/login', 'Cache-Control': 'no-store' } }), path);
      }
      const response = path.startsWith('/gateway/') ? await network(request, env)
        : path.startsWith('/system/') ? await systemAsset(request)
        : path.startsWith('/api/') ? await api(request, env, path) : await env.ASSETS.fetch(request);
      return secure(response, path);
    } catch (error) {
      console.error('request-failed', path, error.message);
      const invalid = error instanceof SyntaxError || (error instanceof Error && /올바르지|확인해|최대/.test(error.message));
      return secure(json({ error: invalid ? error.message : '서버 연결에 문제가 있습니다. 잠시 후 다시 시도해 주세요.' }, invalid ? 400 : 500), path);
    }
  },
};

// Only immutable, pinned Android distribution assets are served here.
// Never accept an arbitrary upstream URL (this is not an open HTTP proxy).
const ORIGIN = 'https://pub-06e88fdd7f374fffb06844d60083f2ae.r2.dev';
export async function systemAsset(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
  const url = new URL(request.url);
  const path = url.pathname.slice('/system'.length);
  if (!/^\/(aosp|catalog)\/[A-Za-z0-9_./-]+$/.test(path) || path.includes('..')) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  for (const key of ['range', 'if-none-match', 'if-modified-since']) if (request.headers.has(key)) headers.set(key, request.headers.get(key));
  const upstream = await fetch(`${ORIGIN}${path}`, { method: request.method, headers, redirect: 'manual' });
  if (upstream.status >= 300 && upstream.status < 400 && upstream.status !== 304) return new Response('Unexpected upstream redirect', { status: 502 });
  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete('Set-Cookie');
  responseHeaders.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (path.endsWith('.json') && upstream.ok && request.method !== 'HEAD') {
    const text = (await upstream.text()).replaceAll(ORIGIN, `${url.origin}/system`);
    responseHeaders.delete('content-length'); responseHeaders.delete('content-encoding');
    responseHeaders.set('content-type', 'application/json');
    return new Response(text, { status: upstream.status, headers: responseHeaders });
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

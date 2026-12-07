// Cloudflare adapter for the browser machine's virtio-net uplink.
// TCP runs at the edge; the Android CPU and OS remain in the browser.
import { authenticated } from './auth.mjs';
import { connect } from 'cloudflare:sockets';
import { handleHttp, checkLane } from './relay/gateway.mjs';
import { Lane } from './relay/lane.mjs';
import { Ledger } from './relay/ledger.mjs';
import { dohResolver } from './relay/dns.mjs';

const limits = { conns: 4, lanes: 1, rate: 2 * 1024 * 1024, burst: 4 * 1024 * 1024, bytes: Number.MAX_SAFE_INTEGER, dnsRate: 8, dnsBurst: 30 };
export async function network(request, env) {
  const url = new URL(request.url);
  if (!env.NETWORK_SECRET) return Response.json({ error: 'network-not-configured' }, { status: 503 });
  const cfg = { enabled: true, secret: env.NETWORK_SECRET, origins: [url.origin], laneConns: 4 };
  url.pathname = url.pathname.slice('/gateway'.length) || '/';
  const req = new Request(url, request);
  if (url.pathname !== '/lane') {
    if (env.API_LIMITER) {
      const { success } = await env.API_LIMITER.limit({ key: `gateway:${request.headers.get('CF-Connecting-IP') || 'local'}` });
      if (!success) return Response.json({ error: 'rate-limit' }, { status: 429 });
    }
    return handleHttp(req, cfg, { lanes: 1 });
  }
  const auth = await checkLane(req, cfg, { lanes: 1 });
  if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
  if (env.API_LIMITER) {
    const { success } = await env.API_LIMITER.limit({ key: `lane:${request.headers.get('CF-Connecting-IP') || 'local'}` });
    if (!success) return new Response('Too many connections', { status: 429 });
  }
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.binaryType = 'arraybuffer';
  const ledger = new Ledger(limits);
  ledger.openLane(auth.lane);
  server.accept();
  const lane = new Lane({
    send: data => server.send(data),
    close: (code, reason) => server.close(code, reason),
    connect: ({ hostname, port }) => connect({ hostname, port }, { allowHalfOpen: true }),
    resolver: dohResolver(), ledger, lane: auth.lane, laneConns: 4, limits,
    platform: 'cloudflare', log: () => {},
    // No emulator session time limit. Individual idle TCP connections expire.
    maxLifeMs: Number.MAX_SAFE_INTEGER,
  });
  server.addEventListener('message', event => lane.onMessage(event.data).catch(() => lane.end('protocol')));
  server.addEventListener('close', () => lane.onClose());
  server.addEventListener('error', () => lane.onClose());
  const authTimer = setInterval(() => { authenticated(request, env).then(valid => { if (!valid) { clearInterval(authTimer); lane.end('authentication'); } }).catch(() => { clearInterval(authTimer); lane.end('authentication'); }); }, 60000);
  server.addEventListener('close', () => clearInterval(authTimer));
  server.addEventListener('error', () => clearInterval(authTimer));
  lane.start();
  return new Response(null, { status: 101, webSocket: client });
}

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { encode, decode } from '../src/relay/protocol.mjs';
import { buildQuery, answerAddrs } from '../src/relay/dns.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8787';
const host = process.argv[3] || 'www.google.com';
const response = await fetch(`${base}/gateway/session`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: '{}' });
assert.equal(response.status, 200, await response.clone().text());
const session = await response.json();
await new Promise((resolve, reject) => {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/gateway/lane?token=${encodeURIComponent(session.token)}&lane=0`, { headers: { Origin: base } });
  let http = '';
  const timeout = setTimeout(() => { ws.close(); reject(new Error('Gateway smoke timed out')); }, 25000);
  let dns = false, web = false;
  const finish = () => { if (dns && web) { clearTimeout(timeout); ws.close(); resolve(); } };
  ws.on('error', error => { clearTimeout(timeout); reject(error); });
  ws.on('open', () => console.log('WebSocket connected'));
  ws.on('close', (code, reason) => console.log('WebSocket closed', code, reason.toString()));
  ws.on('message', (bytes, binary) => {
    if (!binary) {
      const control = JSON.parse(bytes.toString());
      console.log('control', control.type, control.reason || '');
      if (control.type === 'hello') {
        ws.send(encode.dns(1, buildQuery(host)));
        ws.send(encode.connectName(2, host, 80));
      }
      return;
    }
    const frame = decode(new Uint8Array(bytes));
    console.log('frame', frame?.type, frame?.id, frame?.reason || '');
    if (frame?.type === 'dnsAnswer') { dns = answerAddrs(frame.msg).length > 0; finish(); }
    if (frame?.type === 'connected') ws.send(encode.data(2, new TextEncoder().encode(`GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`), false));
    if (frame?.type === 'data') { http += new TextDecoder().decode(frame.data); ws.send(encode.ack(frame.id, frame.data.length, false)); web = /^HTTP\/1\.[01] [23]\d\d/.test(http); finish(); }
    if (frame?.type === 'refused') { clearTimeout(timeout); ws.close(); reject(new Error(`TCP refused: ${frame.reason}`)); }
  });
});
console.log('PASS: install-free gateway DNS + public TCP/HTTP over WebSocket');

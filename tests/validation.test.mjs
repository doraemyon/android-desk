import test from 'node:test';
import assert from 'node:assert/strict';
import { appInput, preferenceInput, MAX_APK } from '../src/validation.mjs';
import { addressBlocked, checkDestination } from '../src/relay/policy.mjs';
import { issue, verify } from '../src/relay/token.mjs';
import { encode, decode } from '../src/relay/protocol.mjs';

const good = { id: 'a'.repeat(64), name: 'hello.apk', package: 'dev.example.hello', version: '1.0', size: 1024 };
test('APK metadata rejects malformed ids, package names and oversize binaries', () => {
  assert.deepEqual(appInput(good), good);
  for (const invalid of [{ id: '../other' }, { package: 'com.x;rm' }, { size: MAX_APK + 1 }, { size: -1 }, { name: '' }]) assert.throws(() => appInput({ ...good, ...invalid }));
});
test('preferences only accept supported snapshot profiles and CPU values', () => {
  assert.equal(preferenceInput({ cpus: 'auto', profile: 'phone-light', theme: 'light' }).cpus, 'auto');
  assert.throws(() => preferenceInput({ cpus: '32', profile: 'phone-light', theme: 'light' }));
  assert.throws(() => preferenceInput({ cpus: '2', profile: '../../private', theme: 'dark' }));
});
test('gateway refuses private, metadata, loopback, multicast and alternate port destinations', () => {
  for (const ip of ['127.0.0.1', '10.2.3.4', '192.168.1.1', '172.16.0.1', '169.254.169.254', '100.100.100.200', '224.0.0.1', '::1', '010.0.0.1']) assert.ok(addressBlocked(ip), ip);
  assert.equal(checkDestination('8.8.8.8', 22), 'port');
  assert.equal(checkDestination('8.8.8.8', 443), null);
});
test('network sessions are signed, origin-bound and expire', async () => {
  const secret = 'secret-for-testing-only'.repeat(3), origin = 'https://app.example';
  const token = await issue(secret, { sid: 'session', origin, now: 100 });
  assert.equal((await verify(secret, token, { origin, now: 101 })).sid, 'session');
  assert.ok((await verify(secret, token, { origin: 'https://evil.example', now: 101 })).error);
  assert.ok((await verify(secret, token + 'x', { origin, now: 101 })).error);
  assert.ok((await verify(secret, token, { origin, now: 10000 })).error);
});
test('network framing round-trips and rejects corrupted frames', () => {
  assert.deepEqual(decode(encode.connectName(42, 'example.com', 443)), { type: 'connectName', id: 42, fromGateway: false, name: 'example.com', port: 443 });
  assert.equal(decode(Uint8Array.of(1, 2)), null);
  const data = encode.data(2, Uint8Array.of(1, 2, 3), false);
  assert.deepEqual([...decode(data).data], [1, 2, 3]);
});

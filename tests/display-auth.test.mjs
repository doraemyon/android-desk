import test from 'node:test';
import assert from 'node:assert/strict';
import { displayFor, displayCommand, DISPLAY_PRESETS, checkedDisplayReport, displayCrop } from '../public/display-presets.mjs';
import { preferenceInput } from '../src/validation.mjs';
import { credentialsMatch, credentialTag, authenticated, authRoute, digest, randomToken, publicAsset } from '../src/auth.mjs';
test('all display presets preserve proportions, rotate and scale density with pixels', () => {
  for (const preset of DISPLAY_PRESETS) {
    const native = displayFor({ display: preset.id, quality: 'native' });
    assert.equal(native.width, preset.width);
    assert.equal(native.height, preset.height);
    const half = displayFor({ display: preset.id, quality: 'fast' });
    assert.ok(Math.abs(half.ratio - native.ratio) < 0.003);
    assert.ok(Math.abs(half.density / native.density - .5) < .01);
    const landscape = displayFor({ display: preset.id, orientation: 'landscape' });
    assert.ok(landscape.width >= landscape.height);
    assert.match(displayCommand(native), /^\/system\/bin\/cmd window size /);
  }
  assert.throws(() => displayCommand({ width: '1080;id', height: 2340, density: 480 }));
  assert.throws(() => preferenceInput({ cpus: 'auto', profile: 'phone-light', theme: 'light', display: 'arbitrary' }));
});
test('Worker secrets authenticate the chosen account and rotating a secret changes the session version', async () => {
  const env = { LOGIN_USERNAME: 'fixture-owner', LOGIN_PASSWORD: 'fixture-test-password', NETWORK_SECRET: 'n'.repeat(64) };
  assert.ok(await credentialsMatch(env, 'fixture-owner', 'fixture-test-password'));
  assert.ok(!await credentialsMatch(env, 'other-owner', 'fixture-test-password'));
  assert.ok(!await credentialsMatch(env, 'fixture-owner', 'wrong-password'));
  const tag = await credentialTag(env);
  assert.equal(tag.length, 64);
  for (const update of [{ LOGIN_USERNAME: 'new-owner' }, { LOGIN_PASSWORD: 'new-password' }, { NETWORK_SECRET: 'z'.repeat(64) }]) assert.notEqual(tag, await credentialTag({ ...env, ...update }));
  assert.equal((await digest(randomToken())).length, 64);
  assert.notEqual(randomToken(), randomToken());
});
test('unset login secrets fail closed without querying old account or session tables', async () => {
  const env = { DB: { prepare() { throw new Error('must not query credentials'); } } };
  const request = new Request('https://desk.example/auth/login', { method: 'POST', headers: { Origin: 'https://desk.example', 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal((await authRoute(request, env, '/auth/login')).status, 503);
  const session = new Request('https://desk.example/api/library', { headers: { Cookie: `desk_session=${'a'.repeat(64)}` } });
  assert.equal(await authenticated(session, env), false);
});
test('only login dependencies can be served without authentication', () => {
  for (const path of ['/login', '/style.css', '/theme.mjs', '/fonts/ibm-plex-sans-kr/IBMPlexSansKR-Regular.woff2']) assert.ok(publicAsset(path));
  for (const path of ['/', '/api/library', '/gateway/session', '/gateway/lane', '/system/aosp/manifest.json', '/engine/app/', '/app.mjs', '/fonts/../engine/app/']) assert.ok(!publicAsset(path));
});

test('logical display verification rejects unconfirmed settings and crop keeps pixels proportional', () => {
  assert.ok(checkedDisplayReport('Physical size: 540x960\nOverride size: 540x1170\nPhysical density: 240', { width: 540, height: 1170, density: 240 }));
  assert.ok(!checkedDisplayReport('Physical size: 540x960\nPhysical density: 240', { width: 540, height: 1170, density: 240 }));
  for (const preset of DISPLAY_PRESETS) {
    const crop = displayCrop(540, 960, preset.width, preset.height);
    assert.ok(crop.x >= 0 && crop.y >= 0 && crop.width <= 540 && crop.height <= 960);
    assert.ok(Math.abs(crop.width / crop.height - preset.width / preset.height) < 1e-10);
  }
});

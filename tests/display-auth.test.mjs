import test from 'node:test';
import assert from 'node:assert/strict';
import { displayFor, displayCommand, DISPLAY_PRESETS, checkedDisplayReport, displayCrop } from '../public/display-presets.mjs';
import { preferenceInput } from '../src/validation.mjs';
import { passwordHash, equalHash, digest, randomToken, publicAsset } from '../src/auth.mjs';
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
test('password derivation is salted and cookies use independent random tokens', async () => {
  const salt = randomToken();
  const hash = await passwordHash('test-only-password', salt);
  assert.ok(equalHash(hash, await passwordHash('test-only-password', salt)));
  assert.ok(!equalHash(hash, await passwordHash('different-password', salt)));
  assert.ok(!equalHash(hash, await passwordHash('test-only-password', randomToken())));
  assert.equal((await digest(randomToken())).length, 64);
  assert.notEqual(randomToken(), randomToken());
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

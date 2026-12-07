import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
const targetRoot = process.platform === 'win32' ? resolve(tmpdir(), 'android-desk-build') : resolve('engine-src/target');
const local = resolve('.local/cargo/bin/cargo.exe');
const cargo = existsSync(local) ? local : 'cargo';
const env = existsSync(local) ? { ...process.env, RUSTUP_HOME: resolve('.local/rustup'), CARGO_HOME: resolve('.local/cargo'), RUSTUP_TOOLCHAIN: 'nightly-2026-09-15-x86_64-pc-windows-gnu', CARGO_TARGET_DIR: targetRoot } : { ...process.env, CARGO_TARGET_DIR: targetRoot };
function run(args, more = {}) {
  const r = spawnSync(cargo, args, { cwd: resolve('engine-src'), env: { ...env, ...more }, stdio: 'inherit' });
  console.log('Cargo result:', r.status, r.signal || '');
  if (r.status) process.exit(r.status);
  if (r.error) throw r.error;
}
run(['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown', '-p', 'vetro-wasm']);
run(['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown', '-p', 'vetro-wasm', '-Z', 'build-std=std,panic_abort', '--target-dir', `${targetRoot}/threads`], {
  VETRO_WASM_THREADS: '1',
  CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS: '-C target-feature=+atomics,+bulk-memory,+mutable-globals -C link-arg=--shared-memory -C link-arg=--import-memory -C link-arg=--initial-memory=33554432 -C link-arg=--max-memory=4294967296 -C link-arg=--export=__wasm_init_tls -C link-arg=--export=__tls_size -C link-arg=--export=__tls_align -C link-arg=--export=__tls_base -C link-arg=--export=__stack_pointer',
});
for (const [src, dest] of [['wasm32-unknown-unknown/release/vetro_wasm.wasm', 'vetro_wasm.wasm'], ['threads/wasm32-unknown-unknown/release/vetro_wasm.wasm', 'vetro_wasm_threads.wasm']]) writeFileSync(`public/engine/wasm/${dest}`, readFileSync(`${targetRoot}/${src}`));
const version = JSON.parse(readFileSync('public/engine/version.json', 'utf8'));
version.build = 'Compiled from included source with nightly-2026-09-15';
for (const file of ['wasm/vetro_wasm.wasm', 'wasm/vetro_wasm_threads.wasm', 'app/android-prebuilt.json']) version.hashes[file] = createHash('sha256').update(readFileSync(`public/engine/${file}`)).digest('hex');
writeFileSync('public/engine/version.json', JSON.stringify(version, null, 2));
console.log('Browser engine built from included source');

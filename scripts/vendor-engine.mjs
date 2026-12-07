// Reproducible vendoring: original source is pinned, prebuilt wasm must match
// the published browser app. SHA-256s are tracked in public/engine/version.json.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const base = '.upstream/Vetro';
const commit = execFileSync('git', ['-C', base, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
await mkdir('public/engine', { recursive: true });
for (const part of ['app', 'node']) await cp(`${base}/web/${part}`, `public/engine/${part}`, { recursive: true });
await cp(`${base}/LICENSE`, 'LICENSE');
await cp(`${base}/NOTICE`, 'public/engine/NOTICE');
const hashes = {};
for (const file of ['wasm/vetro_wasm.wasm', 'wasm/vetro_wasm_threads.wasm', 'app/android-prebuilt.json']) {
  const res = await fetch(`https://1vcian.me/Vetro/${file}`);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  await mkdir(`public/engine/${file.split('/')[0]}`, { recursive: true });
  await writeFile(`public/engine/${file}`, bytes);
  hashes[file] = createHash('sha256').update(bytes).digest('hex');
}
// Check exact source parity with the published build: never mix wasm and JS.
const remote = await (await fetch('https://1vcian.me/Vetro/app/main.mjs')).text();
const source = await readFile(`${base}/web/app/main.mjs`, 'utf8');
if (remote.replace(/\r\n/g, '\n') !== source.replace(/\r\n/g, '\n')) throw new Error('Upstream source differs from published main.mjs. Pin the deployed source before continuing.');
await writeFile('public/engine/version.json', JSON.stringify({ project: 'Vetro', source: `https://github.com/1vcian/Vetro/tree/${commit}`, commit, license: 'AGPL-3.0-only', hashes }, null, 2));
console.log('Engine vendored at', commit);

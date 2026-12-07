// Uses the user's existing Git Credential Manager entry, never writes a token.
import { spawnSync } from 'node:child_process';
const result = spawnSync('git', ['credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } });
const credential = Object.fromEntries(result.stdout.trim().split('\n').map(line => { const n = line.indexOf('='); return [line.slice(0, n), line.slice(n + 1)]; }));
if (!credential.password) throw new Error('Existing GitHub credentials unavailable');
const headers = { Authorization: `Bearer ${credential.password}`, 'User-Agent': 'Android-Desk-Deploy', 'Content-Type': 'application/json', Accept: 'application/vnd.github+json' };
const user = await (await fetch('https://api.github.com/user', { headers })).json();
if (user.login !== 'doraemyon') throw new Error('Wrong GitHub owner');
const existing = await fetch('https://api.github.com/repos/doraemyon/android-desk', { headers });
if (existing.status === 404) {
  const r = await fetch('https://api.github.com/user/repos', { method: 'POST', headers, body: JSON.stringify({ name: 'android-desk', description: 'Browser-native Android workspace. WASM ARM64 runtime, local APK storage, Cloudflare Workers networking and D1 metadata.', private: false, homepage: 'https://app.doraemyon.workers.dev', auto_init: false }) });
  const data = await r.json();
  if (!r.ok) throw new Error(`Repository creation failed: ${r.status} ${data.message}`);
  console.log(data.html_url);
} else if (existing.ok) console.log((await existing.json()).html_url);
else throw new Error(`GitHub status ${existing.status}`);

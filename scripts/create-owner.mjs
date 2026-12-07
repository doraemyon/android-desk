// Local administration only: there is deliberately no public registration endpoint.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { passwordHash, ITERATIONS } from '../src/auth.mjs';
const remote = process.argv.includes('--remote'), name = remote ? 'remote' : 'local';
const username = process.env.DESK_USERNAME || 'doraemyon';
const password = process.env.DESK_PASSWORD || randomBytes(24).toString('base64url');
if (!/^[A-Za-z0-9_.-]{1,64}$/.test(username) || password.length < 10 || password.length > 128) throw new Error('Use a valid username and a 10–128 character password.');
mkdirSync('.local', { recursive: true });
const credentials = `.local/owner.${name}.json`;
if (existsSync(credentials)) throw new Error(`${credentials} already exists; refusing to replace an owner credential.`);
const salt = randomBytes(32).toString('hex'), hash = await passwordHash(password, salt);
const sql = `.local/owner.${name}.sql`;
writeFileSync(sql, `INSERT INTO auth_owner(id,username,password_hash,salt,iterations) VALUES(1,'${username}','${hash}','${salt}',${ITERATIONS});\n`);
const result = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'android-desk', remote ? '--remote' : '--local', '--profile', 'doraemyon', '--file', sql], { encoding: 'utf8' });
if (result.status !== 0) throw new Error(`Owner creation failed. ${result.stdout} ${result.stderr}`);
writeFileSync(credentials, JSON.stringify({ url: remote ? 'https://app.doraemyon.workers.dev/login' : 'http://127.0.0.1:8787/login', username, password }, null, 2), { mode: 0o600 });
console.log(`Owner created. Credentials are saved only in ${credentials} (gitignored).`);

import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
await mkdir('.local/rust', { recursive: true });
const r = await fetch('https://win.rustup.rs/x86_64');
if (!r.ok) throw new Error(`Rust bootstrap ${r.status}`);
await writeFile('.local/rust/rustup-init.exe', Buffer.from(await r.arrayBuffer()));
const child = spawn(resolve('.local/rust/rustup-init.exe'), ['-y', '--no-modify-path', '--profile', 'minimal', '--default-toolchain', 'nightly-2026-09-15', '--component', 'rust-src', '--target', 'wasm32-unknown-unknown'], { stdio: 'inherit', env: { ...process.env, RUSTUP_HOME: resolve('.local/rustup'), CARGO_HOME: resolve('.local/cargo') } });
child.on('exit', code => process.exit(code || 0));

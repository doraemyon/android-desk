# Android Desk

[Open Android Desk](https://app.doraemyon.workers.dev)

Android 15 runs in the browser through an ARM64 WebAssembly emulator. Visitors do not install Android Studio, a desktop emulator, an extension, Vetro Connect, or an agent. The execution core is based on the open-source Vetro project and is compiled from the included source. This is a modified distribution, not a newly authored CPU emulator.

## Features

- APK import, manifest and architecture checks, local browser storage; up to **512 MiB per APK**.
- Actual Android installation and launch, pointer/keyboard interaction, Back/Home/Recents, screenshots and machine snapshots.
- Phone and landscape profiles; automatic or selected 1/2/4-core execution.
- D1 stores app metadata and preferences. APK bytes and Android state stay in browser IndexedDB/OPFS.
- Cloudflare Workers carries guest DNS and TCP HTTP/HTTPS traffic over WebSocket. No local connectivity program is required.
- Browser libraries are separated by a random HttpOnly cookie. There is no cross-device account synchronisation.

## Requirements and limits

Use desktop Chrome or Edge and a computer with at least 8 GB RAM. The first phone snapshot download is about 700 MiB; later starts reuse browser storage. The emulator is slower than a hardware-accelerated Android device. A 512 MiB limit is an import ceiling, not a guarantee that every app of that size runs successfully; large apps consume additional browser and guest memory.

First app installation and launch can take several minutes on a slower host. Android Desk leaves full machine snapshots to the explicit save control during app installation, avoiding a multi-gigabyte background snapshot competing with an app's first launch.

ARM64 and pure Java/Kotlin APKs are supported. Play Store, original Google Play Services, Play Integrity, 32-bit-only native APKs and heavy 3D workloads are outside the supported scope. iOS browsers are not supported by the engine. AAB/XAPK/split APK archives are not accepted by this interface.

Guest networking allows public IPv4 TCP ports 80/443 and DNS. Private addresses and metadata endpoints are refused. Cloudflare's socket platform refuses some destinations, including Cloudflare addresses; not every app or web service can be reached. UDP beyond DNS and arbitrary TCP ports are not exposed.

Browser execution has no imposed monthly or session duration limit. Workers and D1 are subject to the account's Cloudflare quotas. Android image bytes currently come from Vetro's pinned public distribution store through a same-origin route. Image SHA-256 checks remain enabled. This artifact dependency is separate from execution and is recorded in [THIRD_PARTY.md](THIRD_PARTY.md).

## Development

Requires Node 22+ and npm. The checked-in WASM files allow development without installing Rust.

```sh
npm ci
npm run db:local
# For local guest networking, create .dev.vars containing NETWORK_SECRET=<random 64 hex chars>
npm run dev
```

Open `http://127.0.0.1:8787` and start Android. Upload an APK using the left-side control or choose a sample. Machine data persists within this origin. Save state before ending a session; deleting browser data removes local APKs and Android state.

### Rebuild the execution core

The complete pinned Vetro source is in `engine-src/`. Install its pinned Rust nightly `nightly-2026-09-15`, the `rust-src` component and the `wasm32-unknown-unknown` target. Then run:

```sh
node scripts/build-engine.mjs
```

On Windows, `node scripts/install-rust.mjs` can prepare an isolated development toolchain in `.local/`. Install the GNU variant of the same nightly and use GCC/MinGW when MSVC is unavailable. The build script uses an ASCII temp target directory on Windows to accommodate GNU linkers. These are developer tools, not visitor requirements.

The build produces both `vetro_wasm.wasm` and `vetro_wasm_threads.wasm` and records their SHA-256 in `public/engine/version.json`. Changes to the engine snapshot format or guest configuration require compatible phone snapshots; the included upstream tools document that process.

### Checks

```sh
npm test
npm run check
node scripts/smoke.mjs
node scripts/network-smoke.mjs https://app.doraemyon.workers.dev
```

## Cloudflare deployment

This project uses Worker `app`, D1 `android-desk`, and the `doraemyon` profile. Supply your own account and database IDs when deploying a fork. No Cloudflare or GitHub token is stored in the repository.

```sh
npm run db:remote
npx wrangler secret put NETWORK_SECRET --profile doraemyon
npm run deploy
```

The secret signs short-lived, origin-bound network tokens. It is never sent to the browser. The rate limiter protects metadata and network session creation. Do not commit `.dev.vars`, `.env`, `.wrangler`, `.local` or user APKs.

## Licence and attribution

**AGPL-3.0-only.** Copyright (c) 2026 Lucian Medrihan for Vetro. Android Desk modifications copyright (c) 2026 doraemyon. Original notices, third-party licences and complete corresponding engine sources are preserved. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [THIRD_PARTY.md](THIRD_PARTY.md). The website offers its corresponding source through the visible source link.

Android is a trademark of Google LLC. This project is independent of Google and of the Vetro maintainer.

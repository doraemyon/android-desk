# Third-party code and image sources

## Vetro

- Author: Lucian Medrihan and contributors.
- Pinned revision: [`c636fa27069154620ced8bdb59333621b3d71832`](https://github.com/1vcian/Vetro/tree/c636fa27069154620ced8bdb59333621b3d71832).
- Licence: AGPL-3.0-only. Original licence and required notice are preserved.
- Complete original source is included in `engine-src/`. Modified runtime sources are in `public/engine/` and the Cloudflare adapter is in `src/`.
- Source-based WebAssembly build: `node scripts/build-engine.mjs`.
- The pinned version uses AGPL-3.0. Versions released before December 1, 2026 used a different licence; they are not the basis of this distribution.

The current licence permits modified public deployments under AGPL-3.0, including commercial deployments. The combined source must remain available under that licence, notices must be preserved, modifications identified, and users of the network service must be offered the corresponding source. This repository and the visible source link provide that offer. A closed version would require a separate agreement with the original maintainer.

## Android image

The service relays the published AOSP 15 distribution as immutable, range-readable artifacts. Execution takes place in the visitor's browser, not at the artifact origin.

- [Current image manifest](https://pub-06e88fdd7f374fffb06844d60083f2ae.r2.dev/aosp/android-15.0.0_r36-BP1A.250505.005.D1-c60d1ad/manifest.json).
- [Exact source and licence index](https://pub-06e88fdd7f374fffb06844d60083f2ae.r2.dev/aosp/android-15.0.0_r36-BP1A.250505.005.D1-c60d1ad/sources/README).
- AOSP contains Apache-2.0 and other components; the Linux kernel is GPL-2.0. Their own licences remain in effect.
- Corresponding build configuration and image scripts are included in `engine-src/guest/` and `engine-src/tools/`.

The service currently depends on the pinned upstream artifact store for image bytes. It does not depend on an external cloud emulator or paid execution API.

## Sample apps

Sample APKs are fetched from the pinned public catalog and verified with SHA-256 by the engine.

| App | Version | Licence | Corresponding source |
| --- | --- | --- | --- |
| Flowit | 4.3 / 403 | GPL-3.0-only | [Source archive](https://f-droid.org/repo/com.bytehamster.flowitgame_403_src.tar.gz) |
| Privacy Friendly Minesweeper | 1.2.3 / 100 | GPL-3.0-or-later | [Source archive](https://f-droid.org/repo/org.secuso.privacyfriendlyminesweeper_100_src.tar.gz) |

## Other notices

`coi-serviceworker.js` is MIT-licensed code by Guido Zuidhof and contributors. Its original notice is preserved under `public/engine/app/vendor/`. Other dependencies retain the licences distributed with their packages and recorded by `package-lock.json`.

## IBM Plex Sans KR

IBM Plex Sans KR is distributed under the SIL Open Font License 1.1. The original OFL text is preserved in `public/fonts/ibm-plex-sans-kr/LICENSE.txt`. The four unmodified WOFF2 weights come from IBM's official `@ibm/plex-sans-kr` npm package, recorded in `package-lock.json`.

## Display specification references

The screen presets use the published [Galaxy S26 specifications](https://www.samsung.com/uk/smartphones/galaxy-s26/specs/) and [Galaxy Z Fold8 / Fold8 Ultra comparison](https://www.samsung.com/fr/support/mobile-devices/what-is-the-difference-between-the-galaxy-z-fold8-ultra-and-z-fold8/). Preset density is an emulator UI setting. Android remains AOSP 15, independent of Samsung firmware.

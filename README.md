# Android Desk

브라우저에서 ARM64 Android 15를 실행하는 코드입니다. Vetro 실행 엔진을 수정한 배포본이며, CPU 에뮬레이터를 처음부터 작성한 프로젝트는 아닙니다. 방문자 PC에 별도 프로그램을 설치하지 않습니다.

## 기술 스택

| 영역 | 구성 |
| --- | --- |
| 실행 엔진 | Rust → WebAssembly, Vetro ARM64, AOSP 15 |
| 웹 | JavaScript ES Modules, HTML, CSS, IBM Plex Sans KR |
| 로컬 저장 | IndexedDB의 APK, OPFS의 Android 디스크·상태 |
| 서버 | Cloudflare Workers, D1, WebSocket, Workers TCP sockets |
| 인증 | Cloudflare Workers Secrets, D1 세션 |

## 코드 구성

- `public/app.mjs`: APK 검사·보관, 기기 제어, 화면 크기 맞춤.
- `public/display-presets.mjs`: Android 논리 화면 크기·밀도·방향 프리셋. 기기 이름은 화면 설정이며 Samsung 펌웨어를 실행하는 것은 아닙니다.
- `public/theme.mjs`, `public/style.css`: 기본 다크 테마와 해·달 전환 버튼. 로그인·메인 화면에서 직접 고른 테마만 공유하고, 전환 애니메이션은 동작 줄이기 설정을 따릅니다.
- `public/engine/`: 수정한 Vetro 웹 런타임과 빌드한 WASM.
- `engine-src/`: 고정한 Vetro 원본 전체 소스.
- `src/worker.mjs`, `src/auth.mjs`: 라우팅, 인증, 앱 메타데이터 API.
- `src/network.mjs`, `src/relay/`: 게스트 DNS·HTTP/HTTPS 네트워크 중계.
- `src/system.mjs`: 고정한 Android 배포 저장소의 이미지 전송.
- `migrations/`, `tests/`, `scripts/`: D1 스키마, 검사, 빌드·운영 도구.

APK는 최대 512 MiB이며 파일 본문은 서버에 업로드하지 않습니다. 로그인 아이디와 비밀번호는 Cloudflare Workers Secret에서만 읽습니다. D1에는 앱 메타데이터와 설정, 만료 시간이 있는 세션 토큰의 해시와 키가 있는 자격 증명 버전 태그를 저장합니다. 앱 보관함은 브라우저별 쿠키로 분리됩니다.

## 로컬 실행

Node 22 이상이 필요합니다. WASM이 포함되어 있어 일반적인 웹 개발에는 Rust 설치가 필요 없습니다.

```sh
npm ci
npm run db:local
# .dev.vars에 LOGIN_USERNAME, LOGIN_PASSWORD, NETWORK_SECRET 설정
npm run dev
```

`http://127.0.0.1:8787/login`에서 로그인합니다. `.dev.vars`에 직접 정한 `LOGIN_USERNAME`, `LOGIN_PASSWORD`, 무작위 64자리 hex인 `NETWORK_SECRET`을 넣습니다. 기본 계정과 공개 회원가입 경로는 없습니다.

## 검사와 배포

```sh
npm test
npm run check
node scripts/auth-smoke.mjs
node scripts/smoke.mjs
node scripts/network-smoke.mjs
```

Cloudflare에 배포할 때는 `wrangler.jsonc`의 계정·D1 ID와 스크립트의 프로젝트 이름을 자신의 값으로 바꿉니다. 현재 프로젝트는 `doraemyon` Wrangler 프로필을 사용합니다.

```sh
npm run db:remote
npx wrangler secret put LOGIN_USERNAME --profile doraemyon
npx wrangler secret put LOGIN_PASSWORD --profile doraemyon
npx wrangler secret put NETWORK_SECRET --profile doraemyon
npm run deploy
```

대시보드에서는 **Workers & Pages → app → Settings → Variables and Secrets → Add**에서 Type을 **Secret**으로 선택하고 `LOGIN_USERNAME`, `LOGIN_PASSWORD`를 직접 등록한 뒤 Deploy합니다. 값을 공개 코드나 일반 환경변수 `vars`에 넣지 않습니다. 두 로그인 Secret이 없으면 로그인과 기존 세션을 거부합니다. Secret을 변경하면 기존 세션이 무효화됩니다.

`.local`, `.dev.vars`, `.env`, `.wrangler`, APK와 자격 증명을 커밋하지 않습니다. 인증 통합 검사는 `DESK_TEST_USERNAME`, `DESK_TEST_PASSWORD` 환경변수로 검사할 계정을 전달합니다. 아직 로그인 Secret을 등록하지 않은 배포본은 `node scripts/auth-smoke.mjs https://your-worker.example --unconfigured`로 차단 상태를 검사할 수 있습니다.

## 실행 엔진 빌드

Vetro는 `c636fa27069154620ced8bdb59333621b3d71832`에 고정되어 있습니다. Rust `nightly-2026-09-15`, `rust-src`, `wasm32-unknown-unknown` 타깃이 필요합니다.

```sh
node scripts/build-engine.mjs
```

Windows에서는 `node scripts/install-rust.mjs`로 `.local`에 개발용 도구를 준비할 수 있습니다. GNU nightly와 MinGW/GCC 조합을 지원하며, 빌드 경로는 한글 경로의 링커 문제를 피하도록 ASCII 임시 경로를 사용합니다. 결과 WASM 두 개와 해시는 `public/engine/version.json`에 기록됩니다.

## 제약

첫 시작에 약 700 MiB의 상태를 받으며 PC용 Chrome·Edge와 RAM 8 GB 이상을 권장합니다. ARM64와 네이티브 코드가 없는 APK를 대상으로 하며, Play Store·Play Integrity·32비트 전용 APK·고성능 3D 앱은 지원하지 않거나 정상 동작하지 않을 수 있습니다. AAB·XAPK·분할 APK는 가져오지 않습니다. 기기 데이터는 브라우저 저장소를 지우면 사라집니다.

기본 화면은 S26 비율과 50% 논리 해상도를 사용합니다. 75%·100%도 선택할 수 있으며 높은 해상도는 느립니다. 현재 고정 시스템 이미지의 물리 프레임버퍼는 540×960을 유지합니다. `cmd window`로 Android가 앱에 제공하는 실제 논리 해상도와 밀도를 바꾸고, 그 결과 생기는 바깥 여백만 잘라 비율을 유지합니다. 원본 기기의 픽셀 수와 같은 선명도를 보장하지 않습니다.

게이트웨이는 공개 IPv4의 TCP 80/443과 DNS만 허용합니다. 사설·메타데이터 주소를 차단하고 Cloudflare의 목적지 제한을 따릅니다. 시스템 이미지 파일은 고정한 Vetro 공개 배포 저장소에 의존합니다. 에뮬레이터 자체의 시간 제한은 없으며 Workers와 D1 할당량은 적용됩니다. 공개 배포 시 확인한 위험과 적용한 보호는 [SECURITY.md](SECURITY.md)에 정리했습니다.

## 라이선스

**AGPL-3.0-only.** Vetro © 2026 Lucian Medrihan. 수정본 © 2026 doraemyon. [LICENSE](LICENSE), [NOTICE](NOTICE), [THIRD_PARTY.md](THIRD_PARTY.md)에 원본 고지와 소스·이미지·폰트 라이선스를 보존했습니다. 웹 화면에서도 대응 소스 링크를 제공합니다.

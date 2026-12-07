import { apkInfo, zipEntries } from '/engine/node/apk.mjs';
import { DISPLAY_PRESETS, displaySettings, displayFor, displayKey } from '/display-presets.mjs';
import { initTheme, setTheme, getTheme } from '/theme.mjs';

const paths = {
  android: '<path d="m7 4 2 3m8-3-2 3M4 18a8 8 0 0 1 16 0Z"/><path d="M4 18h16"/><circle cx="8.5" cy="13.5" r=".7" fill="currentColor" stroke="none"/><circle cx="15.5" cy="13.5" r=".7" fill="currentColor" stroke="none"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  package:'<path d="m12 3 9 5v9l-9 5-9-5V8Zm0 10 9-5M12 13 3 8m9 5v9M7.5 5.5l9 5"/>',
  upload:'<path d="M12 15V3m-4 4 4-4 4 4M4 15v5h16v-5"/>',
  'hard-drive':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 13h18m-5 3h2"/>',
  settings:'<path d="m9 3-1 3-3 1-2 3 2 3 1 3 3 1 1 4h4l1-4 3-1 1-3 2-3-2-3-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  github:'<path d="M8 21v-3c-4 1-4-2-5-3m13 6v-4c0-1-.3-2-1-2 4-.5 6-2 6-5 0-2-1-3-1-3 0-1 0-3-1-3-2 0-3 1-3 1-3-1-5-1-8 0 0 0-2-1-3-1-1 1-1 2-1 3 0 0-1 1-1 3 0 3 2 4 6 5-.7.5-1 1-1 2"/>',
  monitor:'<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-4 0h8"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.8-2.5 2-2.5 4M12 17h.01"/>',
  smartphone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4m-3 14h2"/>',
  play:'<path d="m8 4 12 8-12 8Z"/>',
  back:'<path d="m15 5-9 7 9 7Z"/>',
  home:'<circle cx="12" cy="12" r="7"/>',
  recents:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  camera:'<path d="m8 5 1-2h6l1 2h4v15H4V5Z"/><circle cx="12" cy="12" r="4"/>',
  maximize:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  save:'<path d="M4 3h13l4 4v14H3V3Z"/><path d="M7 3v6h9V3M7 21v-8h10v8"/>',
  flag:'<path d="M5 21V3c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  power:'<path d="M12 2v10M6 5a9 9 0 1 0 12 0"/>',
};
function icon(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.package}</svg>`; }
function hydrate(root = document) { root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); }); }
hydrate();
const $ = id => document.getElementById(id);
let apps = [], preferences = { cpus: 'auto', profile: 'phone-light', theme: getTheme(), ...displaySettings() };
let frame = null, engine = null, poll = null, starting = false, pending = null, selected = null, importing = false, saving = false;
let appliedDisplay = null, displayTask = null, displayFailure = null, displayedRatio = displayFor(preferences).ratio;
function fillDisplayOptions(select) {
  select.replaceChildren();
  for (const group of [...new Set(DISPLAY_PRESETS.map(p => p.group))]) {
    const optgroup = document.createElement('optgroup'); optgroup.label = group;
    for (const preset of DISPLAY_PRESETS.filter(p => p.group === group)) {
      const option = document.createElement('option'); option.value = preset.id; option.textContent = `${preset.name} · ${preset.width} × ${preset.height}`; optgroup.append(option);
    }
    select.append(optgroup);
  }
}
fillDisplayOptions($('display-select'));
fillDisplayOptions($('settings-form').elements.display);
function fitPhone() {
  const stage = $('stage'), shell = $('phone-shell'), toolbar = stage.querySelector('.device-toolbar');
  const style = getComputedStyle(stage);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const gap = parseFloat(style.gap) || 20, border = 16;
  const width = Math.max(1, stage.clientWidth - padX - toolbar.offsetWidth - gap - border);
  const height = Math.max(1, Math.min(stage.clientHeight - padY, document.fullscreenElement ? 1200 : 720) - border);
  const innerWidth = Math.min(width, height * displayedRatio);
  shell.style.width = `${innerWidth + border}px`;
  shell.style.height = `${innerWidth / displayedRatio + border}px`;
  shell.classList.toggle('landscape', displayedRatio > 1);
}
new ResizeObserver(fitPhone).observe($('stage'));
let toastTimer;
function toast(message, long = false) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, long ? 11000 : 5000); }
function banner(message) { $('connection-banner').textContent = message; $('connection-banner').hidden = !message; }
async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  if (response.status === 401) { location.replace('/login'); throw new Error('로그인이 만료됐습니다. 다시 로그인해 주세요.'); }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '서버에 연결할 수 없습니다.');
  return data;
}
const dbPromise = new Promise((resolve, reject) => {
  const req = indexedDB.open('android-desk', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(new Error('브라우저 저장소를 열 수 없습니다. 시크릿 모드나 저장소 설정을 확인해 주세요.'));
});
async function files(op, value) {
  const db = await dbPromise;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', op === 'get' || op === 'getAll' ? 'readonly' : 'readwrite');
    const req = tx.objectStore('files')[op](value);
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(new Error('파일 보관에 실패했습니다. 브라우저 저장 공간을 확인해 주세요.'));
    tx.onabort = () => reject(new Error('브라우저 저장 공간이 부족하거나 저장이 중단됐습니다.'));
  });
}
function renderApps() {
  $('app-list').replaceChildren();
  $('app-count').textContent = apps.length;
  $('library-empty').hidden = apps.length > 0;
  for (const app of apps) {
    const row = document.createElement('div'); row.className = `app-row${selected === app.id ? ' active' : ''}`;
    const open = document.createElement('button'); open.className = 'app-select'; open.title = `${app.name}\n${app.package}`;
    const badge = document.createElement('span'); badge.className = 'app-letter'; badge.textContent = app.name.charAt(0).toUpperCase();
    const label = document.createElement('span'), name = document.createElement('strong'), meta = document.createElement('small');
    name.textContent = app.name.replace(/\.apk$/i, ''); meta.textContent = `${(app.size / 1048576).toFixed(1)}MB${app.version ? ` · ${app.version}` : ''}`;
    label.append(name, meta); open.append(badge, label); open.addEventListener('click', () => runApp(app).catch(report));
    const remove = document.createElement('button'); remove.className = 'icon-button'; remove.setAttribute('aria-label', `${app.name} 보관함에서 삭제`); remove.title = '보관함에서 삭제'; remove.innerHTML = icon('x');
    remove.addEventListener('click', () => deleteApp(app).catch(report)); row.append(open, remove); $('app-list').append(row);
  }
}
function report(error) { console.error(error); toast(error.message || '작업을 완료하지 못했습니다. 다시 시도해 주세요.', true); }
async function init() {
  let local = [];
  try { local = await files('getAll'); } catch (e) { banner(e.message); }
  try {
    const data = await api('/library');
    apps = data.apps;
    preferences = { ...preferences, ...data.preferences, ...displaySettings(data.preferences) };
    for (const item of local) if (!apps.some(a => a.id === item.id)) apps.push(item.meta);
  } catch (e) {
    apps = local.map(item => item.meta);
    banner('앱 목록 서버에 연결하지 못했습니다. 이 브라우저에 보관한 파일로 계속 사용할 수 있습니다.');
    try { preferences = { ...preferences, ...JSON.parse(localStorage.getItem('desk-preferences') || '{}') }; } catch {}
  }
  applyPreferences(); renderApps();
  const ua = navigator.userAgent;
  if (!/(Chrome|Edg)\//.test(ua) || /Android|iPhone|iPad/.test(ua)) {
    $('compat-notice').textContent = 'Android 실행에는 PC용 Chrome 또는 Edge를 권장합니다. 현재 브라우저에서는 실행이 느리거나 지원되지 않을 수 있습니다.'; $('compat-notice').hidden = false;
  }
  if (navigator.storage?.estimate) {
    const { quota, usage } = await navigator.storage.estimate();
    if (quota && quota - usage < 1500000000) { $('compat-notice').textContent = '첫 실행과 상태 저장을 위해 브라우저 저장 공간을 1.5GB 이상 확보해 주세요.'; $('compat-notice').hidden = false; }
  }
}
function applyPreferences() {
  // A late D1 response or cached device preference must never change the theme.
  preferences.theme = getTheme();
  const screen = displayFor(preferences);
  $('spec-resolution').textContent = `${screen.width} × ${screen.height}`;
  $('device-label').textContent = screen.name;
  $('device-spec').textContent = `Android 15 · ${screen.width} × ${screen.height}`;
  $('display-select').value = screen.display;
  $('quality-select').value = screen.quality;
  $('orientation-select').value = screen.orientation;
  $('spec-cpus').textContent = preferences.cpus === 'auto' ? '자동' : `${preferences.cpus}코어`;
  displayedRatio = screen.ratio; fitPhone();
}
async function importFile(file) {
  if (importing) return toast('현재 파일 처리가 끝난 뒤 추가해 주세요.');
  if (!file || !/\.apk$/i.test(file.name)) throw new Error('Android APK 파일을 선택해 주세요. AAB·XAPK·APKS는 지원하지 않습니다.');
  if (file.size > 512 * 1048576 || file.size < 22) throw new Error('APK는 최대 512MB까지 추가할 수 있습니다.');
  if (apps.length >= 50) throw new Error('앱은 최대 50개까지 보관할 수 있습니다.');
  importing = true; toast(`${file.name} 확인 중…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entries = zipEntries(bytes);
    const manifest = entries.get('AndroidManifest.xml');
    if (!manifest || manifest.size > 4 * 1048576) throw new Error('올바른 Android APK 파일이 아닙니다.');
    const info = await apkInfo(bytes);
    if (info.abis?.length && !info.abis.includes('arm64-v8a')) throw new Error('이 APK는 ARM64를 지원하지 않습니다. arm64-v8a 또는 범용 APK를 추가해 주세요.');
    if (Number(info.minSdk) > 35) throw new Error('이 APK는 Android 15보다 높은 시스템 버전이 필요합니다.');
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const id = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
    const meta = { id, name: file.name, package: info.package, version: String(info.versionName || info.versionCode || ''), size: file.size, created_at: new Date().toISOString() };
    await files('put', { id, meta, blob: file });
    try { await api('/apps', { method: 'POST', body: JSON.stringify(meta) }); } catch { banner('파일은 브라우저에 보관했습니다. 앱 목록의 서버 저장은 완료하지 못했습니다.'); }
    apps = [meta, ...apps.filter(a => a.id !== id)]; selected = id; renderApps(); toast('APK를 추가했습니다. 목록에서 선택해 실행하세요.');
  } finally { importing = false; $('apk-file').value = ''; }
}
async function deleteApp(app) {
  if (!confirm(`보관함에서 “${app.name}” 파일을 삭제할까요? Android에 설치한 앱은 그대로 유지됩니다.`)) return;
  await api(`/apps/${app.id}`, { method: 'DELETE', body: '{}' });
  await files('delete', app.id); apps = apps.filter(a => a.id !== app.id); if (selected === app.id) selected = null; renderApps(); toast('보관함에서 삭제했습니다.');
}
function start(sample = null) {
  if (frame) return;
  starting = true; setSession('loading', '준비 중', '실행 엔진을 준비하고 있습니다.');
  $('idle-screen').hidden = true;
  appliedDisplay = null; displayFailure = null; displayTask = null;
  const p = new URLSearchParams({ embed: '1', profile: 'phone-light', cpus: preferences.cpus, gateway: `${location.origin}/gateway`, desk: '1', rotate: '0' });
  if (sample) pending = async () => {
    toast('샘플 앱을 설치하고 여는 중입니다…', true);
    await engine.sample(sample);
    toast('샘플 앱을 실행했습니다.');
  };
  frame = document.createElement('iframe'); frame.title = '실제 Android 15 화면'; frame.allow = 'cross-origin-isolated; fullscreen'; frame.src = `/engine/app/?${p}`;
  $('phone-screen').append(frame); $('phone-screen').append($('display-overlay')); $('display-overlay').hidden = false; $('display-overlay-text').textContent = 'Android 준비 중…'; $('stop-button').hidden = false; $('fullscreen-button').disabled = false;
  poll = setInterval(updateEngine, 600);
}
function setSession(kind, label, message) {
  $('session-status').className = `status-pill ${kind}`; $('session-status').textContent = label;
  $('session-dot').className = `session-dot ${kind}`; $('session-dot').hidden = !message; $('progress-label').textContent = message;
}
let previousLog = '', logLines = [], lastError = '';
async function applyEngineDisplay() {
  if (displayTask || !engine?.status().ready) return;
  const currentFrame = frame, currentEngine = engine, key = displayKey(preferences), screen = displayFor(preferences);
  $('display-overlay').hidden = false; $('display-overlay-text').textContent = `${screen.width} × ${screen.height} 적용 중…`;
  document.querySelectorAll('[data-command]').forEach(b => b.disabled = true);
  let displayTimer;
  const task = Promise.race([currentEngine.configureDisplay(screen), new Promise((_, reject) => { displayTimer = setTimeout(() => reject(new Error('화면 설정 응답이 지연되고 있습니다. 종료 후 다시 시작하거나 해상도를 낮춰 주세요.')), 600000); })]);
  displayTask = task;
  try {
    await task;
    if (frame !== currentFrame) return;
    appliedDisplay = key; displayFailure = null;
    if (displayKey(preferences) === key) { displayedRatio = screen.ratio; fitPhone(); $('display-overlay').hidden = true; }
  } catch (error) {
    if (frame !== currentFrame) return;
    displayFailure = key;
    $('display-overlay-text').textContent = error.message;
    setSession('error', '화면 설정 확인', error.message); report(error);
  } finally { clearTimeout(displayTimer); if (displayTask === task) displayTask = null; }
}
function updateEngine() {
  if (!frame) return;
  try {
    engine = frame.contentWindow?.deskEngine;
    if (!engine) return;
    const state = engine.status();
    $('network-status').textContent = ({ online: '인터넷 연결됨', connecting: '연결 중', unreachable: '연결 확인 필요', idle: '연결 대기' })[state.network] || '연결 대기';
    const detail = `${state.text}\n${state.detail}${state.operation ? `\n${state.operation}` : ''}${state.catalog?.length ? `\n${state.catalog.map(a => `${a.id}: ${a.phase}${a.error ? ` (${a.error})` : ''}`).join(', ')}` : ''}`;
    if (detail !== previousLog) { logLines.push(`${new Date().toLocaleTimeString('ko-KR', { hour12: false })} ${detail}`); logLines = logLines.slice(-15); $('engine-log').textContent = logLines.join('\n\n'); previousLog = detail; }
    if (state.error || state.stopped) {
      setSession('error', '확인 필요', '실행 중 문제가 발생했습니다. 실행 상태를 확인해 주세요.');
      if (lastError !== detail) { lastError = detail; toast('Android를 실행하지 못했습니다. 오른쪽 실행 상태에서 원인을 확인할 수 있습니다.', true); }
    } else if (state.ready) {
      if (appliedDisplay !== displayKey(preferences)) {
        if (displayFailure !== displayKey(preferences)) { setSession('loading', '화면 적용 중', 'Android 화면 해상도를 변경하고 있습니다…'); applyEngineDisplay(); }
        return;
      }
      setSession('running', '실행 중', saving ? '상태 저장 중…' : '');
      starting = false; $('download-progress').hidden = true;
      document.querySelectorAll('[data-command]').forEach(b => b.disabled = false);
      if (pending) { const task = pending; pending = null; task().catch(report); }
    } else {
      let message = 'Android를 준비하고 있습니다. 잠시 기다려 주세요.';
      if (/download|fetch|MiB|MB\/s/i.test(state.text)) message = `Android 다운로드 중${state.fraction != null ? ` · ${Math.round(state.fraction * 100)}%` : ''} · 첫 실행에만 시간이 걸립니다.`;
      else if (/restor|resum/i.test(state.text) || state.boot) message = '저장한 Android 상태를 불러오고 있습니다…';
      else if (/cold|boot/i.test(state.text)) message = 'Android 부팅 중 · 첫 부팅은 오래 걸릴 수 있습니다.';
      setSession('loading', '준비 중', message);
      $('download-progress').hidden = state.fraction == null;
      $('download-fill').style.width = `${Math.round((state.fraction || 0) * 100)}%`;
    }
  } catch (error) { $('engine-log').textContent = error.message; }
}
async function runApp(app) {
  if (pending) return toast('이전 앱 실행을 준비하고 있습니다. 잠시 기다려 주세요.');
  const file = await files('get', app.id);
  if (!file) { $('apk-file').click(); return toast('이 브라우저에 APK 파일이 없습니다. 같은 파일을 다시 추가해 주세요.', true); }
  selected = app.id; renderApps();
  const run = async () => {
    toast(`${app.name} 설치 및 실행 중…`, true);
    await engine.install(await file.blob.arrayBuffer(), app.name);
    toast('앱을 설치하고 실행했습니다.');
    try { await api(`/apps/${app.id}/opened`, { method: 'POST', body: '{}' }); } catch {}
  };
  if (!frame) { pending = run; start(); }
  else if (engine?.status().ready && appliedDisplay === displayKey(preferences) && !displayTask) await run();
  else { pending = run; toast('Android가 준비되면 앱을 실행합니다.'); }
}
async function sampleApp(id) {
  if (!frame) { start(id); return; }
  const run = async () => { toast('샘플 앱을 설치하고 여는 중입니다…', true); await engine.sample(id); toast('샘플 앱을 실행했습니다.'); };
  if (engine?.status().ready && appliedDisplay === displayKey(preferences) && !displayTask) await run();
  else { pending = run; toast('Android가 준비되면 샘플 앱을 엽니다.'); }
}
async function command(name) {
  if (!engine?.status().ready) return toast('Android가 준비된 뒤 사용할 수 있습니다.');
  if (name === 'screenshot') {
    const blob = await engine.screenshot(), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `android-${new Date().toISOString().replace(/[:.]/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast('스크린샷을 저장했습니다.');
  } else if (name === 'save') {
    if (saving) return toast('이미 상태를 저장하고 있습니다.');
    saving = true; toast('기기 상태를 저장하고 있습니다. 잠시 기다려 주세요.', true);
    try { await engine.save(); toast('기기 상태를 브라우저에 저장했습니다.'); } finally { saving = false; }
  } else await engine.key(name);
}
function stop() {
  clearInterval(poll); frame?.remove(); frame = engine = null; pending = null; starting = false; saving = false;
  $('idle-screen').hidden = false; $('stop-button').hidden = true; $('download-progress').hidden = true; $('fullscreen-button').disabled = true;
  appliedDisplay = null; displayFailure = null; displayTask = null; $('display-overlay').hidden = true;
  document.querySelectorAll('[data-command]').forEach(b => b.disabled = true);
  $('stop-dialog').close(); setSession('', '대기 중', ''); applyPreferences();
}
['add-app', 'add-app-small', 'upload-top'].forEach(id => $(id).addEventListener('click', () => $('apk-file').click()));
$('apk-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f).catch(report); });
const drop = $('add-app');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag-over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag-over'); if (e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]).catch(report); });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => e.preventDefault());
$('start-button').addEventListener('click', () => start());
document.querySelectorAll('[data-command]').forEach(b => b.addEventListener('click', () => command(b.dataset.command).catch(report)));
document.querySelectorAll('[data-sample]').forEach(b => b.addEventListener('click', () => sampleApp(b.dataset.sample).catch(report)));
['help-button', 'limits-button'].forEach(id => $(id).addEventListener('click', () => $('help-dialog').showModal()));
function openSettings() { for (const [k, v] of Object.entries(preferences)) if ($('settings-form').elements[k]) $('settings-form').elements[k].value = v; $('settings-dialog').showModal(); }
['settings-button', 'device-settings'].forEach(id => $(id).addEventListener('click', openSettings));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$('settings-form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = { ...preferences, ...Object.fromEntries(new FormData(e.target)) };
  setTheme(data.theme, true);
  preferences.theme = getTheme();
  try { await api('/preferences', { method: 'PUT', body: JSON.stringify(data) }); preferences = { ...data, theme: getTheme() }; displayFailure = null; localStorage.setItem('desk-preferences', JSON.stringify(preferences)); applyPreferences(); $('settings-dialog').close(); toast(frame ? '설정을 저장했습니다. CPU 설정은 다음 실행부터 적용됩니다.' : '설정을 저장했습니다.'); } catch (error) { report(error); }
});
let preferenceQueue = Promise.resolve();
for (const [id, key] of [['display-select', 'display'], ['quality-select', 'quality'], ['orientation-select', 'orientation']]) {
  $(id).addEventListener('change', event => {
    preferences = { ...preferences, [key]: event.target.value };
    const next = { ...preferences };
    displayFailure = null; localStorage.setItem('desk-preferences', JSON.stringify(next)); applyPreferences();
    preferenceQueue = preferenceQueue.catch(() => {}).then(() => api('/preferences', { method: 'PUT', body: JSON.stringify(next) }));
    preferenceQueue.catch(report);
  });
}
$('stop-button').addEventListener('click', () => $('stop-dialog').showModal());
$('confirm-stop').addEventListener('click', stop);
$('save-stop').addEventListener('click', async () => { $('save-stop').disabled = true; try { await command('save'); if (engine?.status().ready && !saving) stop(); } catch (e) { report(e); } finally { $('save-stop').disabled = false; } });
$('fullscreen-button').addEventListener('click', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await $('stage').requestFullscreen(); } catch { toast('이 브라우저에서 전체 화면을 사용할 수 없습니다.'); } });
$('library-nav').addEventListener('click', () => $('app-list').scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
initTheme(async theme => {
  preferences.theme = theme;
  localStorage.setItem('desk-preferences', JSON.stringify(preferences));
  try { await api('/preferences', { method: 'PUT', body: JSON.stringify(preferences) }); } catch (error) { report(error); }
});
init().catch(report);

$('logout-button').addEventListener('click', async () => {
  if (frame && !confirm('저장하지 않은 Android 상태는 사라집니다. 로그아웃할까요?')) return;
  try { const response = await fetch('/auth/logout', { method: 'POST' }); if (!response.ok) throw new Error('로그아웃하지 못했습니다.'); location.replace('/login'); } catch (error) { report(error); }
});

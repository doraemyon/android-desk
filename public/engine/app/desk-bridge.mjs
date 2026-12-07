// Android Desk integration. Original engine: Vetro, AGPL-3.0-only.
// This same-origin bridge exposes a small set of controls to our workspace.
const $ = id => document.getElementById(id);
let logicalScreen = null;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
import { displayCommand, checkedDisplayReport, displayCrop } from '/display-presets.mjs';
if (new URLSearchParams(location.search).get('desk') === '1') document.documentElement.classList.add('desk-host');
async function ready() {
  if (window.vetroAndroid?.state().adb.state !== 'ready') throw new Error('Android가 아직 준비 중입니다. 잠시 기다려 주세요.');
}
window.deskEngine = {
  status() {
    const s = window.vetroState;
    const a = window.vetroAndroid?.state();
    const p = $('progress-bar');
    return {
      ready: a?.adb.state === 'ready',
      boot: s?.boot?.mode || null,
      stopped: !!s?.stopped,
      support: s?.support,
      text: $('progress-text')?.textContent || '엔진을 준비하고 있습니다.',
      error: $('progress-line')?.dataset.kind === 'error',
      fraction: p && !p.hidden && p.hasAttribute('value') ? p.value / p.max : null,
      detail: $('status')?.textContent || '',
      operation: $('apk-status')?.textContent || '',
      catalog: window.vetroCatalog?.state()?.apps?.map(a => ({ id: a.id, phase: a.phase, error: a.error })) || [],
      screen: { width: $('screen')?.width || 0, height: $('screen')?.height || 0 },
      cpus: s?.stats?.cpus || null,
      network: s?.stats?.gateway?.state || (/network: online/.test($('status')?.textContent || '') ? 'online' : 'idle'),
      frames: s?.perf?.frames || 0,
    };
  },
  async install(buffer, name) { await ready(); return window.vetroAndroid.install(buffer, name); },
  async configureDisplay(screen) {
    await ready();
    const command = displayCommand(screen);
    $('adb-out').textContent += `$ ${command}\n`;
    const result = await window.vetroAndroid.shell(command);
    $('adb-out').textContent += `${result.stdout}${result.stderr}\n`;
    $('adb-out').dataset.displayResult = JSON.stringify(result);
    if (result.exitCode && result.exitCode !== 0) throw new Error(`화면 설정 실패: ${result.stderr || result.stdout}`);
    if (!checkedDisplayReport(result.stdout, screen)) throw new Error('Android 화면 설정 결과가 요청한 해상도와 다릅니다. 다시 시도해 주세요.');
    logicalScreen = { ...screen };
    const root = document.documentElement;
    root.style.setProperty('--desk-ratio', screen.width / screen.height);
    const canvas = $('screen');
    root.dataset.deskCrop = screen.width / screen.height < canvas.width / canvas.height ? 'horizontal' : 'vertical';
    return { width: screen.width, height: screen.height, density: screen.density, physicalWidth: canvas.width, physicalHeight: canvas.height, report: result.stdout };

  },
  async sample(id) {
    await ready();
    if (!['minesweeper', 'flowit'].includes(id)) throw new Error('지원하지 않는 샘플입니다.');
    const catalog = window.vetroCatalog;
    const installed = await catalog.install(id);
    if (installed.phase !== 'installed') throw new Error(installed.error || '샘플 앱을 설치하지 못했습니다.');
    await catalog.open(id);
    return { opened: true };
  },
  async key(key) {
    await ready();
    if (!['back', 'home', 'recents'].includes(key)) throw new Error('지원하지 않는 키입니다.');
    $(`nav-${key}`).click();
  },
  async screenshot() {
    await ready();
    const canvas = $('screen');
    const output = document.createElement('canvas');
    output.width = logicalScreen?.width || canvas.width; output.height = logicalScreen?.height || canvas.height;
    const crop = displayCrop(canvas.width, canvas.height, output.width, output.height);
    output.getContext('2d').drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, output.width, output.height);
    return new Promise((resolve, reject) => output.toBlob(b => b ? resolve(b) : reject(new Error('스크린샷을 만들 수 없습니다.')), 'image/png'));
  },
  async save() {
    await ready();
    const state = window.vetroState;
    const before = state.snapshots.length;
    const previousRefusal = state.saveRefused;
    $('save').click();
    for (let n = 0; n < 240; n++) {
      await delay(500);
      if (state.saveRefused && state.saveRefused !== previousRefusal) throw new Error('현재 상태를 저장할 수 없습니다. Android가 안정된 뒤 다시 시도해 주세요.');
      const snapshot = state.snapshots.slice(before).find(s => s.type === 'snapshot' && s.size > 0);
      if (snapshot) return snapshot;
      const text = $('status')?.textContent || '';
      if (/snapshot saved|saved snapshot/i.test(text) && state.snapshots.length > before) return { saved: true };
      if (/save failed|snapshot.*error/i.test(text)) throw new Error(text);
    }
    throw new Error('저장 완료를 아직 확인하지 못했습니다. 실행 상태를 확인해 주세요.');
  },
};

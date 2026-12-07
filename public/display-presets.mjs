// Screen dimensions from Samsung's published specification sheets.
// These are display profiles, not emulation of Samsung firmware or hardware.
export const DISPLAY_PRESETS = Object.freeze([
  { id: 'galaxy-s26', name: 'Galaxy S26', width: 1080, height: 2340, density: 480, group: 'Galaxy S26' },
  { id: 'galaxy-s26-plus', name: 'Galaxy S26+', width: 1440, height: 3120, density: 560, group: 'Galaxy S26' },
  { id: 'galaxy-s26-ultra', name: 'Galaxy S26 Ultra', width: 1440, height: 3120, density: 560, group: 'Galaxy S26' },
  { id: 'fold8-cover', name: 'Galaxy Z Fold8 · 커버', width: 1248, height: 1972, density: 480, group: 'Galaxy Z Fold8' },
  { id: 'fold8-main', name: 'Galaxy Z Fold8 · 펼침', width: 2448, height: 1848, density: 400, group: 'Galaxy Z Fold8' },
  { id: 'fold8-ultra-cover', name: 'Galaxy Z Fold8 Ultra · 커버', width: 1080, height: 2520, density: 420, group: 'Galaxy Z Fold8 Ultra' },
  { id: 'fold8-ultra-main', name: 'Galaxy Z Fold8 Ultra · 펼침', width: 2256, height: 2504, density: 420, group: 'Galaxy Z Fold8 Ultra' },
  { id: 'phone-hd', name: '휴대폰 HD+', width: 720, height: 1560, density: 320, group: '기본 화면' },
  { id: 'tablet', name: '태블릿', width: 1920, height: 1200, density: 240, group: '기본 화면' },
]);
export const DISPLAY_QUALITIES = Object.freeze({ native: 1, balanced: 0.75, fast: 0.5 });
export const DEFAULT_DISPLAY = 'galaxy-s26';
export function displaySettings(input = {}) {
  return {
    display: DISPLAY_PRESETS.some(p => p.id === input.display) ? input.display : DEFAULT_DISPLAY,
    quality: Object.hasOwn(DISPLAY_QUALITIES, input.quality) ? input.quality : 'fast',
    orientation: ['natural', 'portrait', 'landscape'].includes(input.orientation) ? input.orientation : 'natural',
  };
}
const even = value => Math.round(value / 2) * 2;
export function displayFor(input = {}) {
  const settings = displaySettings(input);
  const preset = DISPLAY_PRESETS.find(p => p.id === settings.display);
  const scale = DISPLAY_QUALITIES[settings.quality];
  let width = even(preset.width * scale), height = even(preset.height * scale);
  if ((settings.orientation === 'portrait' && width > height) || (settings.orientation === 'landscape' && height > width)) [width, height] = [height, width];
  return { ...preset, ...settings, width, height, density: Math.max(120, even(preset.density * scale)), ratio: width / height };
}
export function displayKey(input) {
  const p = displayFor(input);
  return `${p.display}:${p.quality}:${p.orientation}`;
}
export function displayCommand({ width, height, density }) {
  if (![width, height].every(n => Number.isInteger(n) && n >= 320 && n <= 3840 && n % 2 === 0) || !Number.isInteger(density) || density < 120 || density > 640) throw new Error('지원하지 않는 해상도입니다.');
  return `/system/bin/cmd window size ${width}x${height} && /system/bin/cmd window density ${density} && /system/bin/cmd window size && /system/bin/cmd window density`;
}

// WindowManager's logical display can differ from the pinned image's physical scanout.
export function checkedDisplayReport(report, expected) {
  const sizes = [...report.matchAll(/(?:Physical|Override) size:\s*(\d+)x(\d+)/g)];
  const densities = [...report.matchAll(/(?:Physical|Override) density:\s*(\d+)/g)];
  const size = sizes.at(-1), density = densities.at(-1);
  return !!size && !!density && +size[1] === expected.width && +size[2] === expected.height && +density[1] === expected.density;
}
export function displayCrop(physicalWidth, physicalHeight, logicalWidth, logicalHeight) {
  const ratio = logicalWidth / logicalHeight;
  const width = Math.min(physicalWidth, physicalHeight * ratio);
  const height = Math.min(physicalHeight, physicalWidth / ratio);
  return { x: (physicalWidth - width) / 2, y: (physicalHeight - height) / 2, width, height };
}

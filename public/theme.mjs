const key = 'desk-theme';
let activeTransition = null;
export function setTheme(theme, animate = false) {
  const next = theme === 'dark' ? 'dark' : 'light';
  const apply = () => {
    document.body.dataset.theme = next;
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    localStorage.setItem(key, next);
    const button = document.getElementById('theme-toggle');
    if (button) { button.setAttribute('aria-label', next === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'); button.setAttribute('aria-pressed', String(next === 'dark')); }
    const label = document.getElementById('theme-label');
    if (label) label.textContent = next === 'dark' ? '라이트 모드' : '다크 모드';
  };
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.startViewTransition) {
    try { activeTransition?.skipTransition(); const transition = document.startViewTransition(apply); activeTransition = transition; transition.ready.catch(() => {}); transition.finished.catch(() => {}).finally(() => { if (activeTransition === transition) activeTransition = null; }); } catch { apply(); }
  } else apply();
}
export function initTheme(onChange = () => {}) {
  const stored = localStorage.getItem(key);
  setTheme(stored || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next, true); onChange(next);
  });
}

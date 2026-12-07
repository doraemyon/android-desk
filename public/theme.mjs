const key = 'desk-theme';
let activeTransition = null;
let currentTheme = document.documentElement.dataset.theme || 'light';
export function setTheme(theme, animate = false) {
  const next = theme === 'dark' ? 'dark' : 'light';
  currentTheme = next;
  const apply = () => {
    document.body.dataset.theme = next;
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try { localStorage.setItem(key, next); } catch {}
    const button = document.getElementById('theme-toggle');
    if (button) { button.setAttribute('aria-label', next === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'); button.setAttribute('title', next === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'); }
    const label = document.getElementById('theme-label');
    if (label) label.textContent = next === 'dark' ? '라이트 모드' : '다크 모드';
  };
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.startViewTransition) {
    try { activeTransition?.skipTransition(); const transition = document.startViewTransition(apply); activeTransition = transition; transition.ready.catch(() => {}); transition.finished.catch(() => {}).finally(() => { if (activeTransition === transition) activeTransition = null; }); } catch { apply(); }
  } else apply();
}
export function initTheme(onChange = () => {}) {
  let stored; try { stored = localStorage.getItem(key); } catch {}
  setTheme(stored || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(next, true); onChange(next);
  });
}

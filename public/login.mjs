import { initTheme } from '/theme.mjs';
const form = document.getElementById('login-form'), error = document.getElementById('login-error');
let submitting = false;
form.elements.password.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (!submitting && !event.repeat) form.requestSubmit();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitting) return;
  submitting = true; error.hidden = true;
  const button = form.querySelector('button'); button.disabled = true; button.textContent = '확인 중…';
  try {
    const response = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '로그인하지 못했습니다.');
    location.replace('/');
  } catch (e) { error.textContent = e.message; error.hidden = false; }
  finally { submitting = false; button.disabled = false; button.textContent = '로그인'; }
});
initTheme();

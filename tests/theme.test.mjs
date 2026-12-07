import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const theme = readFileSync(new URL('../public/theme.mjs', import.meta.url), 'utf8').replace(/^export /gm, '');
const app = readFileSync(new URL('../public/app.mjs', import.meta.url), 'utf8');
const applyPreferences = app.slice(app.indexOf('function applyPreferences('), app.indexOf('async function importFile('));

function page(name, storage = new Map(), { systemDark = false, blocked = false, reduced = false, deferred = false } = {}) {
  const elements = new Map(), listeners = new Map();
  const updates = [];
  let transitions = 0;
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      textContent: '', value: '',
      setAttribute(key, value) { this[key] = value; },
      addEventListener(type, handler) { listeners.set(`${id}:${type}`, handler); },
    });
    return elements.get(id);
  };
  const document = {
    documentElement: { dataset: {}, style: {} }, body: { dataset: {} }, getElementById: element,
    startViewTransition(apply) { transitions++; if (deferred) updates.push(apply); else apply(); return { ready: Promise.resolve(), finished: Promise.resolve(), skipTransition() {} }; },
  };
  const context = vm.createContext({
    document,
    localStorage: {
      getItem(key) { if (blocked) throw new Error('storage blocked'); return storage.get(key) ?? null; },
      setItem(key, value) { if (blocked) throw new Error('storage blocked'); storage.set(key, value); },
    },
    matchMedia: query => ({ matches: query.includes('reduced-motion') ? reduced : systemDark }),
    preferences: { cpus: 'auto', theme: 'light' },
    $: element, fitPhone() {},
    displayFor: () => ({ width: 540, height: 1170, ratio: 540 / 1170, name: 'Galaxy S26', display: 'galaxy-s26', quality: 'fast', orientation: 'natural' }),
  });
  const html = readFileSync(new URL(`../public/${name}.html`, import.meta.url), 'utf8');
  const early = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];
  assert.ok(early, `${name} must choose its theme before the first paint`);
  vm.runInContext(early, context);
  vm.runInContext(theme + '\ninitTheme();\n' + applyPreferences, context);
  return { context, document, storage, paint: () => updates.splice(0).forEach(apply => apply()), transitions: () => transitions, toggle: () => listeners.get('theme-toggle:click')(), apply: () => vm.runInContext('applyPreferences()', context) };
}

test('login and main default to dark on either OS theme and ignore the old forced-light value', () => {
  for (const name of ['login', 'index']) for (const systemDark of [true, false]) {
    const instance = page(name, new Map([['desk-theme', 'light']]), { systemDark });
    assert.equal(instance.document.documentElement.dataset.theme, 'dark');
    instance.apply(); // A late D1 response contains the old light preference.
    assert.equal(instance.document.body.dataset.theme, 'dark');
    assert.equal(instance.context.preferences.theme, 'dark');
    assert.equal(instance.storage.has('desk-theme-choice'), false, 'startup is not a manual choice');
  }
});

test('manual choice and animation carry from login to main despite saved server preferences', () => {
  const login = page('login', new Map(), { deferred: true });
  login.toggle();
  assert.equal(login.storage.get('desk-theme-choice'), 'light');
  assert.equal(login.transitions(), 1);
  // Navigate before the login page's transition callback gets to paint.
  const main = page('index', login.storage);
  main.context.preferences.theme = 'dark';
  main.apply();
  assert.equal(main.document.body.dataset.theme, 'light');
  login.paint();
  assert.equal(login.document.body.dataset.theme, 'light');
  main.toggle();
  main.context.preferences.theme = 'light';
  main.apply();
  assert.equal(main.document.body.dataset.theme, 'dark');
  assert.equal(main.storage.get('desk-theme-choice'), 'dark');
  assert.equal(main.transitions(), 1);
});

test('blocked storage still defaults dark, and reduced motion keeps switching without animation', () => {
  const instance = page('login', new Map(), { blocked: true, reduced: true });
  assert.equal(instance.document.documentElement.dataset.theme, 'dark');
  instance.toggle();
  assert.equal(instance.document.body.dataset.theme, 'light');
  assert.equal(instance.transitions(), 0);
});

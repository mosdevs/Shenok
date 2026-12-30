const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

function fixture(listPages) {
  const hooks = createHooks();
  const timers = new Map();
  let timerId = 0;
  const { SearchScreen } = loadTS('src/screens/SearchScreen.tsx', {
    react: hooks.React, 'react-native': native,
    '../api/client': { api: { listPages }, messageFor: (error) => error.message },
    '../components/ui': Object.fromEntries(['Badge', 'EmptyNotice', 'Field', 'InlineMessage', 'SectionTitle'].map((name) => [name, name])),
    '../components/home/ListRows': { PageCardRow: 'PageCardRow' },
    '../demo/catalog': { searchTestPages: () => [] },
    '../demo/DemoPages': { DemoSearchResults: 'DemoSearchResults' },
  }, { setTimeout: (callback) => { timers.set(++timerId, callback); return timerId; }, clearTimeout: (id) => timers.delete(id) });
  return {
    hooks,
    render: () => hooks.render(SearchScreen, { onOpenPage() {} }),
    run() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach((callback) => callback()); },
  };
}

const field = (tree, label) => findAll(tree, (node) => node.type === 'Field' && node.props.label === label)[0];
const tick = () => new Promise(setImmediate);

test('پاسخ دیررس جست‌وجوی قبلی نتیجهٔ جدید را جایگزین نمی‌کند', async () => {
  const requests = [];
  const app = fixture((query) => new Promise((resolve, reject) => requests.push({ query, resolve, reject })));
  app.render(); app.hooks.flushEffects(); app.run();
  field(app.render(), 'جست‌وجو').props.onChangeText('آزمایش');
  app.render(); app.hooks.flushEffects(); app.run();
  requests[1].resolve([{ id: 'new', title: 'آزمایش پخش' }]);
  await tick();
  requests[0].resolve([{ id: 'old', title: 'پاسخ قدیمی' }]);
  await tick();
  assert.deepEqual(findAll(app.render(), (node) => node.type === 'PageCardRow').map((node) => node.props.page.id), ['new']);
  assert.equal(field(app.render(), 'مرتب‌سازی').props.value, 'جدیدترین‌ها');
  app.hooks.cleanup();
});

test('سال با رقم فارسی به عدد معتبر تبدیل و سال نامعتبر پیش از ارسال رد می‌شود', async () => {
  const requests = [];
  const app = fixture(async (...args) => { requests.push(args); return []; });
  app.render(); app.hooks.flushEffects(); app.run(); await tick();
  field(app.render(), 'سال انتشار (میلادی)').props.onChangeText('۲۰۲۶');
  app.render(); app.hooks.flushEffects(); app.run(); await tick();
  assert.equal(requests.at(-1)[2], 2026);
  const count = requests.length;
  field(app.render(), 'سال انتشار (میلادی)').props.onChangeText('۱۴۰۰');
  app.render(); app.hooks.flushEffects(); app.run(); await tick();
  assert.equal(requests.length, count);
  assert.ok(findAll(app.render(), (node) => node.props?.error && node.props?.message?.includes('۱۹۰۰')).length);
  app.hooks.cleanup();
});

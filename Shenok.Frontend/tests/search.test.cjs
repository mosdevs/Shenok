const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

function fixture(listPages, publicProfile) {
  const hooks = createHooks();
  const timers = new Map();
  let timerId = 0;
  const { SearchScreen } = loadTS('src/screens/SearchScreen.tsx', {
    react: hooks.React, 'react-native': native,
    '../api/client': { api: { listPages, publicProfile }, messageFor: (error) => error.message },
    '../components/ui': Object.fromEntries(['Badge', 'EmptyNotice', 'Field', 'InlineMessage', 'SectionTitle'].map((name) => [name, name])),
    '../components/home/BrowseTopics': { BrowseTopics: 'BrowseTopics' },
    '../components/home/ListRows': { PageCardRow: 'PageCardRow' },
    '../demo/catalog': { searchTestPages: () => [] },
    '../demo/DemoPages': { DemoSearchResults: 'DemoSearchResults' },
  }, { setTimeout: (callback) => { timers.set(++timerId, callback); return timerId; }, clearTimeout: (id) => timers.delete(id) });
  return {
    hooks,
    render: (props = {}) => hooks.render(SearchScreen, { onOpenPage() {}, ...props }),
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
  findAll(app.render(), n => n.props.label === 'فیلتر جستجو')[0].props.onPress();
  assert.equal(findAll(app.render(), n => n.props.accessibilityLabel === 'جدیدترین‌ها')[0].props.accessibilityState.selected, true);
  app.hooks.cleanup();
});

test('سال با رقم فارسی به عدد معتبر تبدیل و سال نامعتبر پیش از ارسال رد می‌شود', async () => {
  const requests = [];
  const app = fixture(async (...args) => { requests.push(args); return []; });
  app.render(); app.hooks.flushEffects(); app.run(); await tick();
  findAll(app.render(), n => n.props.label === 'فیلتر جستجو')[0].props.onPress();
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

test('جستجوی کاربر با @ فقط پس از کامل شدن نام، سراغ پروفایل عمومی می‌رود', async () => {
  const queries = [];
  const app = fixture(async () => { queries.push('pages'); return []; }, async name => {
    queries.push(name); return { username: name, displayName: 'شنونده', bio: 'آزمون' };
  });
  app.render(); app.hooks.flushEffects();
  for (const text of ['@', '@s', '@se', '@sea_3']) {
    field(app.render(), 'جست‌وجو').props.onChangeText(text);
    app.render(); app.hooks.flushEffects(); app.run(); await tick();
  }
  assert.deepEqual(queries, ['sea_3']);
  assert.equal(findAll(app.render(), n => n.props.children === 'شنونده').length, 1);
  app.hooks.cleanup();
});

test('ورود دوباره از موضوع خانه، عبارت تازه و ترتیب جدید را در صفحهٔ جستجوی باز اعمال می‌کند', async () => {
  const requests = [];
  const app = fixture(async (query, sort) => { requests.push({ query, sort }); return []; });
  const first = { initialQuery: 'داستان', initialSort: 'newest' };
  app.render(first); app.hooks.flushEffects(); app.run(); await tick();
  const next = { initialQuery: 'معماری', initialSort: 'popular' };
  app.render(next); app.hooks.flushEffects();
  assert.equal(field(app.render(next), 'جست‌وجو').props.value, 'معماری');
  app.hooks.flushEffects(); app.run(); await tick();
  assert.deepEqual(requests.at(-1), { query: 'معماری', sort: 'popular' });
  assert.equal(findAll(app.render(next), n => n.props.accessibilityLabel === 'محبوب‌ترین‌ها')[0].props.accessibilityState.selected, true);
  app.hooks.cleanup();
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const tick = () => new Promise(setImmediate);
const ui = Object.fromEntries(['ActionButton', 'Card', 'ScreenHeader', 'AsyncState', 'Field', 'SectionTitle', 'EmptyNotice', 'InlineMessage', 'PageArt'].map((name) => [name, name]));
const button = (tree, label) => findAll(tree, (node) => node.props?.label === label)[0];
const state = (tree) => findAll(tree, (node) => node.type === 'AsyncState')[0].props;
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
};

function libraryFixture(api) {
  const hooks = createHooks();
  const { LibraryScreen } = loadTS('src/screens/LibraryScreen.tsx', {
    react: hooks.React, 'react-native': native,
    '../api/client': { api, messageFor: (error) => error.message },
    '../components/ui': ui, '../components/home/ListRows': { PageCardRow: 'PageCardRow' },
  });
  return { hooks, render: () => hooks.render(LibraryScreen, { onOpenPage() {}, onOpenPlaylist() {}, onPlay() {} }) };
}

test('پاسخ ناموفق تب قبلی، فهرست‌های دریافت‌شده را به وضعیت خطا نمی‌برد', async () => {
  const previousTab = deferred();
  const fixture = libraryFixture({ listFollowing: () => previousTab.promise, listPlaylists: async () => [{ id: 'list', name: 'مسیر آرام', voiceCount: 1 }] });
  let tree = fixture.render();
  fixture.hooks.flushEffects();
  button(tree, 'فهرست‌ها').props.onPress();
  fixture.render(); fixture.hooks.flushEffects(); await tick();
  previousTab.reject(new Error('خطای تب قبلی'));
  await tick();
  tree = fixture.render();
  assert.equal(state(tree).error, '');
  assert.equal(state(tree).loading, false);
  assert.ok(findAll(tree, (node) => node.props?.children === 'مسیر آرام').length);
  fixture.hooks.cleanup();
});

test('لمس هم‌زمان ساخت فهرست، فقط یک درخواست می‌فرستد و خطا نام واردشده را حفظ می‌کند', async () => {
  const creation = deferred();
  let calls = 0;
  const fixture = libraryFixture({
    listFollowing: async () => [], listPlaylists: async () => [],
    createPlaylist: () => { calls++; return creation.promise; },
  });
  let tree = fixture.render(); fixture.hooks.flushEffects(); await tick();
  tree = fixture.render(); button(tree, 'فهرست‌ها').props.onPress();
  fixture.render(); fixture.hooks.flushEffects(); await tick();
  tree = fixture.render(); button(tree, 'نام فهرست').props.onChangeText('مسیر آرام');
  tree = fixture.render();
  const create = button(tree, 'ساخت فهرست');
  const first = create.props.onPress();
  const second = create.props.onPress();
  assert.equal(calls, 1);
  tree = fixture.render();
  assert.equal(button(tree, 'ساخت فهرست').props.loading, true);
  creation.reject(new Error('ثبت انجام نشد'));
  await Promise.all([first, second]);
  tree = fixture.render();
  assert.equal(button(tree, 'نام فهرست').props.value, 'مسیر آرام');
  assert.equal(state(tree).error, '');
  assert.ok(findAll(tree, (node) => node.type === 'InlineMessage' && node.props.message === 'ثبت انجام نشد').length);
  fixture.hooks.cleanup();
});

test('خطای دریافت جزئیات فهرست پایان بارگذاری و تلاش دوباره دارد', async () => {
  const hooks = createHooks();
  let calls = 0;
  const { PlaylistScreen } = loadTS('src/screens/PlaylistScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../content/editorial': { persianNumber: String },
    '../api/client': { api: { getPlaylist: async () => {
      if (++calls === 1) throw new Error('دریافت ممکن نیست');
      return { id: 'list', name: 'مسیر آرام', voices: ['voice'] };
    } }, messageFor: (error) => error.message },
  });
  const props = { playlistId: 'list', onBack() {}, onPlay() {} };
  hooks.render(PlaylistScreen, props); hooks.flushEffects(); await tick();
  let tree = hooks.render(PlaylistScreen, props);
  assert.equal(state(tree).loading, false);
  assert.equal(state(tree).error, 'دریافت ممکن نیست');
  state(tree).onRetry(); await tick();
  tree = hooks.render(PlaylistScreen, props);
  assert.equal(calls, 2);
  assert.equal(state(tree).error, '');
  assert.equal(state(tree).loading, false);
  assert.ok(findAll(tree, (node) => node.props?.accessibilityLabel === 'پخش قسمت 1').length);
  hooks.cleanup();
});

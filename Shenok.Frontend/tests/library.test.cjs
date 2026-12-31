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
    '../content/format': { persianNumber: String },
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

test('ویرایش فهرست پس از انصراف کنار گذاشته می‌شود و پس از قطع ارتباط قابل تکرار است', async () => {
  const hooks = createHooks();
  const writes = [];
  const { PlaylistScreen } = loadTS('src/screens/PlaylistScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../api/client': { api: {
      getPlaylist: async id => ({ id, name: 'فهرست من', voices: ['a', 'b', 'c'] }),
      replacePlaylistVoices: async (id, voices) => { writes.push({id, voices}); if (writes.length === 1) throw new Error('قطع ارتباط'); },
    }, messageFor: e => e.message },
  });
  const render = () => hooks.render(PlaylistScreen, { playlistId: 'list', titles: {a: 'یک', b: 'دو', c: 'سه'}, onPlay() {}, onBack() {} });
  const edit = () => findAll(render(), n => n.props.action === 'ویرایش قسمت‌ها')[0].props.onAction();
  const press = label => findAll(render(), n => n.props.accessibilityLabel === label || n.props.label === label)[0].props.onPress();
  const names = () => findAll(render(), n => n.props.accessibilityLabel?.startsWith('پخش ')).map(n => n.props.accessibilityLabel);
  render(); hooks.flushEffects(); await tick();
  edit(); press('حذف دو از فهرست'); press('انصراف');
  assert.equal(writes.length, 0);
  assert.deepEqual(names(), ['پخش یک', 'پخش دو', 'پخش سه']);
  edit(); press('انتقال دو به بالا'); press('حذف سه از فهرست');
  await press('ذخیره تغییرات');
  assert.ok(findAll(render(), n => n.props.message === 'قطع ارتباط').length);
  await press('ذخیره تغییرات');
  assert.deepEqual(writes, [{id: 'list', voices: ['b', 'a']}, {id: 'list', voices: ['b', 'a']}]);
  assert.deepEqual(names(), ['پخش دو', 'پخش یک']);
  hooks.cleanup();
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const screens = ['HomeScreen', 'SearchScreen', 'PageDetailScreen', 'LibraryScreen', 'ProfileScreen', 'PlayerScreen', 'ScanScreen', 'SettingsScreen', 'PlaylistScreen', 'StoreScreen', 'CreatorScreen'];
const mocks = Object.fromEntries(screens.map((name) => [`./${name}`, { [name]: name }]));

test('playlist picker exposes every page of lists, supports cancellation and keeps unique voice IDs', async () => {
  const hooks = createHooks();
  const requests = [];
  let replaced;
  const lists = Array.from({ length: 23 }, (_, index) => ({ id: `list-${index}`, name: `فهرست ${index}`, voiceCount: 1 }));
  const { MainApp } = loadTS('src/screens/MainApp.tsx', {
    ...mocks, react: hooks.React, 'react-native': native,
    '../api/client': {
      api: {
        me: async () => null,
        listPlaylists: async (_query, limit, offset) => { requests.push({ limit, offset }); return lists.slice(offset, offset + limit); },
        getPlaylist: async (id) => ({ id, name: id, voices: ['existing', 'voice-new'] }),
        replacePlaylistVoices: async (id, voices) => { replaced = { id, voices }; },
      }, messageFor: (error) => error.message,
    },
    '../demo/DemoPages': { DemoPageScreen: 'DemoPageScreen' },
    '../demo/catalog': { findDemoPage: () => undefined },
    '../components/BottomDock': { BottomDock: 'BottomDock' },
    '../components/ui': { ActionButton: 'ActionButton', InlineMessage: 'InlineMessage' },
    '../content/format': { persianNumber: String },
  });
  const render = () => hooks.render(MainApp);
  findAll(render(), (item) => item.type === 'HomeScreen')[0].props.onOpenPage('page-1');
  await findAll(render(), (item) => item.type === 'PageDetailScreen')[0].props.onAddToPlaylist('voice-new');
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, true);
  assert.equal(findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel?.startsWith('انتخاب فهرست')).length, 20);
  findAll(render(), (item) => item.type === 'ActionButton' && item.props.label === 'نمایش فهرست‌های بیشتر')[0].props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(requests, [{ limit: 20, offset: 0 }, { limit: 20, offset: 20 }]);
  assert.equal(findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel?.startsWith('انتخاب فهرست')).length, 23);
  findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel === 'انتخاب فهرست فهرست 22')[0].props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(replaced, { id: 'list-22', voices: ['existing', 'voice-new'] });
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, false);
  await findAll(render(), (item) => item.type === 'PageDetailScreen')[0].props.onAddToPlaylist('voice-next');
  findAll(render(), (item) => item.type === 'Modal')[0].props.onRequestClose();
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, false);
});

test('نوار پایین در موبایل و تبلت پنج گزینهٔ راست‌به‌چپ با اسکن در وسط دارد', () => {
  const { React } = createHooks();
  for (const width of [320, 390, 768]) {
    const { BottomDock } = loadTS('src/components/BottomDock.tsx', {
      react: React, 'react-native': { ...native, Pressable: 'Pressable', View: 'View', Text: 'Text', useWindowDimensions: () => ({ width }) },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) }, './AppIcon': { AppIcon: 'AppIcon' },
    });
    const selected = [];
    const tree = BottomDock({ active: 'scan', onSelect: t => selected.push(t) });
    assert.equal(findAll(tree, n => n.props.accessibilityRole === 'tablist')[0].props.style.flexDirection, 'row-reverse');
    const tabs = findAll(tree, n => n.props.accessibilityRole === 'tab');
    assert.deepEqual(tabs.map(n => n.props.accessibilityLabel), ['خانه', 'جستجو', 'اسکن', 'کتابخانه من', 'فروشگاه']);
    assert.deepEqual(tabs.map(n => n.props.accessibilityState.selected), [false, false, true, false, false]);
    assert.equal(tabs[4].props.disabled, true);
    assert.equal(tabs[4].props.accessibilityState.disabled, true);
    assert.equal(tabs[4].props.onPress, undefined);
    tabs.slice(0, 4).forEach(t => t.props.onPress());
    assert.deepEqual(selected, ['home', 'search', 'scan', 'library']);
    const itemStyles = tabs.map(t => t.props.style({ pressed: false }));
    assert.ok(itemStyles.every(styles => styles[0].flex === 1));
  }
});

test('پروفایل از آواتار خانه باز می‌شود و خانه از نوار پایین در دسترس می‌ماند', () => {
  const hooks = createHooks();
  const { MainApp } = loadTS('src/screens/MainApp.tsx', {
    ...mocks, react: hooks.React, 'react-native': native,
    '../api/client': { api: {}, messageFor: e => e.message },
    '../demo/DemoPages': { DemoPageScreen: 'DemoPageScreen' },
    '../demo/catalog': { findDemoPage: () => undefined },
    '../components/BottomDock': { BottomDock: 'BottomDock' },
    '../components/ui': { ActionButton: 'ActionButton', InlineMessage: 'InlineMessage' },
  });
  const get = type => findAll(hooks.render(MainApp), n => n.type === type)[0]?.props;
  get('HomeScreen').onProfile();
  assert.ok(get('ProfileScreen'));
  assert.equal(get('BottomDock').active, 'profile');
  get('BottomDock').onSelect('home');
  assert.ok(get('HomeScreen'));
  assert.equal(get('ProfileScreen'), undefined);
});

test('پخش دیررس پس از بازگشت باز نمی‌شود و نتیجهٔ اسکن با کوچک‌شدن پخش‌کننده باقی می‌ماند', async () => {
  const hooks = createHooks();
  let resolveStart;
  let playbackSession = 0;
  const startPlayback = () => new Promise(resolve => { resolveStart = resolve; });
  const { MainApp } = loadTS('src/screens/MainApp.tsx', {
    ...mocks, react: hooks.React, 'react-native': native,
    '../api/client': { api: { startPlayback }, makeClientId: () => String(++playbackSession), messageFor: e => e.message },
    '../components/ui': {}, '../components/BottomDock': { BottomDock: 'BottomDock' }, '../demo/DemoPages': {}, '../demo/catalog': {},
  });
  const get = type => findAll(hooks.render(MainApp), n => n.type === type)[0]?.props;
  get('HomeScreen').onOpenPage('page');
  const waiting = get('PageDetailScreen').onPlay({ id: 'other', title: 'صدای قدیمی' }, { title: 'صفحه' });
  get('PageDetailScreen').onBack();
  resolveStart({ audioUrl: '/ignored', duration: 15 }); await waiting;
  assert.equal(get('PlayerScreen'), undefined);
  get('BottomDock').onSelect('scan');
  const scanned = { page: { id: 'page', title: 'صفحه' }, voice: { id: 'v', title: 'صدا', audioUrl: '/direct', duration: 60 }, resumePositionSeconds: 12 };
  await get('ScanScreen').onPlay(scanned);
  const first = get('PlayerScreen');
  assert.equal(first.route.resumeAt, 12);
  assert.equal(get('ScanScreen').active, false);
  const retry = first.onRetry(25);
  resolveStart({audioUrl: '/new', duration: 60}); await retry;
  assert.equal(get('PlayerScreen').route.playSessionId, first.route.playSessionId);
  assert.equal(get('PlayerScreen').route.resumeAt, 25);
  get('PlayerScreen').onBack();
  assert.equal(get('ScanScreen').active, true);
  assert.equal(get('PlayerScreen').minimized, true);
  await get('ScanScreen').onPlay(scanned);
  assert.notEqual(get('PlayerScreen').route.playSessionId, first.route.playSessionId);
  get('PlayerScreen').onClose();
  assert.equal(get('PlayerScreen'), undefined);
  hooks.cleanup();
});

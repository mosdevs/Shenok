const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const tick = () => new Promise(setImmediate);
const screenProps = { onBack() {}, onOpenPage() {}, onPlay() {} };
const ui = Object.fromEntries(['ActionButton', 'Card', 'ScreenHeader', 'AsyncState', 'Field', 'SectionTitle', 'EmptyNotice', 'InlineMessage', 'PageArt'].map((name) => [name, name]));
const button = (tree, label) => findAll(tree, (node) => node.props?.label === label)[0];

function scanFixture(permission = 'granted', overrides = {}) {
  const hooks = createHooks();
  const timers = new Map();
  let timerId = 0;
  let id = 0;
  const calls = [];
  const picker = {
    requestMediaLibraryPermissionsAsync: async () => ({ granted: true }),
    requestCameraPermissionsAsync: async () => { throw new Error('Wrong permission requested'); },
    launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///wave.jpg', fileName: 'wave.jpg', mimeType: 'image/jpeg' }] }),
    ...overrides.picker,
  };
  const scan = overrides.scan || (async () => ({ voice: { id: 'v', title: 'صدای پیدا‌شده' }, page: { id: 'p', title: 'صفحه' }, resumePositionSeconds: 0, promptFollow: false }));
  const { ScanScreen } = loadTS('src/screens/ScanScreen.tsx', {
    react: hooks.React,
    'react-native': native,
    'expo-camera': { CameraView: 'CameraView', useCameraPermissions: () => [{ status: permission }, async () => ({ granted: true })] },
    'expo-image-picker': picker,
    '../components/ui': ui,
    '../api/client': { api: { scan: async (...args) => { calls.push(args); return scan(...args); } }, makeClientId: () => 'scan-' + ++id, messageFor: (e) => e.message },
  }, { setTimeout: (callback) => { timers.set(++timerId, callback); return timerId; }, clearTimeout: (id) => timers.delete(id) });
  return { hooks, calls, timers, render: (props = screenProps) => hooks.render(ScanScreen, props) };
}

for (const permission of ['granted', 'denied', 'undetermined']) {
  test('صفحه اسکن با نتیجه خالی در وضعیت ' + permission + ' رندر می‌شود', () => {
    const fixture = scanFixture(permission);
    assert.doesNotThrow(() => fixture.render());
    assert.ok(button(fixture.render(), 'انتخاب از گالری'));
  });
}

test('گالری با مجوز تصاویر و بدون دسترسی دوربین هم اسکن و پخش می‌کند', async () => {
  let permissions = 0;
  let played;
  const fixture = scanFixture('denied', { picker: { requestMediaLibraryPermissionsAsync: async () => { permissions++; return { granted: true }; } } });
  let tree = fixture.render({ ...screenProps, onPlay: (value) => { played = value; } });
  await button(tree, 'انتخاب از گالری').props.onPress();
  tree = fixture.render({ ...screenProps, onPlay: (value) => { played = value; } });
  assert.equal(permissions, 1);
  assert.equal(fixture.calls.length, 1);
  button(tree, 'پخش قسمت').props.onPress();
  assert.equal(played.voice.id, 'v');
});

test('شکست اسکن باعث تکرار خودکار نمی‌شود و retry شناسه قبلی را حفظ می‌کند', async () => {
  const fixture = scanFixture('granted', { scan: async () => { throw new Error('شبکه قطع است'); } });
  let tree = fixture.render();
  const camera = findAll(tree, (node) => node.type === 'CameraView')[0];
  camera.props.ref.current = { takePictureAsync: async () => ({ uri: 'file:///capture.jpg' }) };
  camera.props.onCameraReady();
  tree = fixture.render();
  fixture.hooks.flushEffects();
  assert.equal(fixture.timers.size, 1);
  const callback = [...fixture.timers.values()][0];
  fixture.timers.clear();
  callback();
  await tick();
  tree = fixture.render();
  fixture.hooks.flushEffects();
  assert.equal(fixture.calls.length, 1);
  assert.equal(fixture.timers.size, 0);
  await button(tree, 'تلاش دوباره با همین تصویر').props.onPress();
  assert.equal(fixture.calls.length, 2);
  assert.equal(fixture.calls[0][0], fixture.calls[1][0]);
  fixture.hooks.cleanup();
});

test('دوبار لمس گالری فقط یک درخواست باز می‌کند', async () => {
  let permissions = 0;
  let release;
  const fixture = scanFixture('granted', { picker: { requestMediaLibraryPermissionsAsync: () => { permissions++; return new Promise((resolve) => { release = resolve; }); } } });
  const tree = fixture.render();
  const first = button(tree, 'انتخاب از گالری').props.onPress();
  await button(tree, 'انتخاب از گالری').props.onPress();
  assert.equal(permissions, 1);
  release({ granted: true });
  await first;
  assert.equal(fixture.calls.length, 1);
});

test('Skeleton از Animated.View و opacity استفاده می‌کند و چرخه را هنگام خروج متوقف می‌کند', () => {
  const hooks = createHooks();
  const timings = [];
  let started = 0;
  let stopped = 0;
  class Value { constructor(value) { this.value = value; } interpolate() { throw new Error('Color interpolation is not supported by the native driver'); } }
  const Animated = { Value, View: 'Animated.View', timing(value, options) { timings.push(options); return {}; }, sequence: (items) => items, loop: () => ({ start() { started++; }, stop() { stopped++; } }) };
  const { Skeleton } = loadTS('src/components/ui.tsx', { react: hooks.React, 'react-native': { ...native, Animated }, './AppIcon': { AppIcon: 'AppIcon' } });
  const tree = hooks.render(Skeleton, { width: 100, height: 30 });
  assert.equal(tree.type, 'Animated.View');
  assert.ok(tree.props.style[1].opacity instanceof Value);
  hooks.flushEffects();
  assert.equal(started, 1);
  assert.ok(timings.every((item) => item.useNativeDriver && item.isInteraction === false));
  hooks.cleanup();
  assert.equal(stopped, 1);
});

test('موضوع‌های نمایشی پس از نبود endpoint به عنوان دسته زنده باز نمی‌شوند', async () => {
  const hooks = createHooks();
  let opened;
  const { FiltersScreen } = loadTS('src/screens/FiltersScreen.tsx', {
    react: hooks.React, 'react-native': native,
    '../api/client': { api: { listCategories: async () => { throw new Error('Missing endpoint'); } } },
    '../components/ui': ui,
    '../components/home/HomeCards': { CategoryTile: 'CategoryTile' },
    '../content/editorial': { homeCategories: [{ id: 'art', title: 'هنر' }], persianNumber: String },
  });
  const props = { onBack() {}, onOpenCategory: (category, live) => { opened = { category, live }; } };
  hooks.render(FiltersScreen, props);
  hooks.flushEffects();
  await tick();
  const tree = hooks.render(FiltersScreen, props);
  findAll(tree, (node) => node.type === 'CategoryTile')[0].props.onPress();
  assert.equal(opened.live, false);
  assert.equal(opened.category.id, 'art');
});

test('عکس بزرگ‌تر از سقف سرور قبل از ارسال رد می‌شود', async () => {
  const fixture = scanFixture('granted', { picker: { launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///large.jpg', mimeType: 'image/jpeg', fileSize: 8 * 1024 * 1024 + 1 }] }) } });
  await button(fixture.render(), 'انتخاب از گالری').props.onPress();
  const tree = fixture.render();
  assert.equal(fixture.calls.length, 0);
  assert.ok(findAll(tree, (node) => node.props?.children === 'حجم عکس باید حداکثر ۸ مگابایت باشد.').length);
});

for (const statusCode of [404, 501, 500]) {
  test('فهرست خبرخوان در وضعیت ' + statusCode + ' فقط در نبود endpoint به صفحات قدیمی برمی‌گردد', async () => {
    const hooks = createHooks();
    let legacyCalls = 0;
    class ApiError extends Error { constructor(status) { super('Server error'); this.status = status; } }
    const { CatalogFeedPages } = loadTS('src/components/home/CatalogCategoryPages.tsx', {
      react: hooks.React, 'react-native': native,
      '../../api/client': { ApiError, api: { getHomeFeed: async () => { throw new ApiError(statusCode); }, listPages: async () => { legacyCalls++; return [{ id: 'real-page', title: 'صفحه واقعی', cover: null, subscriberCount: 2 }]; } } },
      '../../content/editorial': { persianNumber: String },
      '../AppIcon': { AppIcon: 'AppIcon' }, '../ui': { SkeletonCircle: 'SkeletonCircle', SkeletonLine: 'SkeletonLine' },
    });
    const window = CatalogFeedPages({ sectionKey: 'popular', onOpenPage() {} });
    hooks.render(window.type, window.props);
    hooks.flushEffects();
    await tick();
    const tree = hooks.render(window.type, window.props);
    assert.equal(legacyCalls, statusCode === 500 ? 0 : 1);
    if (statusCode !== 500) {
      assert.ok(findAll(tree, (node) => node.props?.page?.pageId === 'real-page').length);
      assert.ok(findAll(tree, (node) => typeof node.props?.children === 'string' && node.props.children.includes('رتبه‌بندی این بخش در دسترس نیست')).length);
    } else {
      assert.ok(findAll(tree, (node) => node.props?.accessibilityRole === 'alert').length);
    }
    hooks.cleanup();
  });
}

for (const screen of ['PageDetailScreen', 'StoreScreen']) {
  test(screen + ' داده دریافت‌نشده و خطای دریافت را بدون crash نشان می‌دهد', async () => {
    const hooks = createHooks();
    const fail = async () => { throw new Error('خطای آزمایشی سرور'); };
    const Component = loadTS('src/screens/' + screen + '.tsx', {
      react: hooks.React, 'react-native': native,
      '../api/client': { api: { getPage: fail, isFavorite: async () => false, getStoreProduct: fail }, messageFor: (error) => error.message },
      '../components/ui': ui, '../components/home/ListRows': { VoiceRow: 'VoiceRow' },
    })[screen];
    const props = { pageId: 'p', onBack() {} };
    assert.doesNotThrow(() => hooks.render(Component, props));
    hooks.flushEffects();
    await tick();
    const tree = hooks.render(Component, props);
    assert.ok(findAll(tree, (node) => node.props?.message === 'خطای آزمایشی سرور' || node.props?.error === 'خطای آزمایشی سرور').length);
    hooks.cleanup();
  });
}

test('کتابخانه، بخش فهرست را با خالی بودن صفحه‌های دنبال‌شده مخفی نمی‌کند', async () => {
  const hooks = createHooks();
  const { LibraryScreen } = loadTS('src/screens/LibraryScreen.tsx', {
    react: hooks.React, 'react-native': native,
    '../api/client': { api: { listFollowing: async () => [], listPlaylists: async () => [{ id: 'list', name: 'فهرست من', voiceCount: 1 }] }, messageFor: (e) => e.message },
    '../components/ui': ui, '../components/home/ListRows': { PageCardRow: 'PageCardRow' },
  });
  const props = { onOpenPage() {}, onOpenPlaylist() {}, onPlay() {} };
  let tree = hooks.render(LibraryScreen, props);
  hooks.flushEffects(); await tick();
  tree = hooks.render(LibraryScreen, props);
  button(tree, 'فهرست‌ها').props.onPress();
  tree = hooks.render(LibraryScreen, props);
  hooks.flushEffects(); await tick();
  tree = hooks.render(LibraryScreen, props);
  const state = findAll(tree, (node) => node.type === 'AsyncState')[0];
  assert.equal(state.props.empty, false);
  assert.ok(findAll(state, (node) => node.props?.children === 'فهرست من').length);
  hooks.cleanup();
});

test('پخش پس از تکمیل seek ادامه می‌یابد و خطای seek روی صفحه دیده می‌شود', async () => {
  const hooks = createHooks();
  let release;
  let plays = 0;
  let rejectSeek = false;
  const player = { seekTo: () => rejectSeek ? Promise.reject(new Error('seek failed')) : new Promise((resolve) => { release = resolve; }), play() { plays++; }, pause() {}, setPlaybackRate() {} };
  const status = { isLoaded: true, playing: false, duration: 60, currentTime: 20, didJustFinish: false };
  const { PlayerScreen } = loadTS('src/screens/PlayerScreen.tsx', {
    react: hooks.React, 'react-native': native,
    'expo-audio': { useAudioPlayer: () => player, useAudioPlayerStatus: () => status, setAudioModeAsync: async () => {} },
    '../api/client': { api: { sessionGeneration: (() => 0), reportProgress: async () => {} }, messageFor: (error) => error.message },
    '../components/ui': ui,
  });
  const props = { route: { voiceId: 'v', audioUrl: 'https://example.test/audio', title: 'صدا', resumeAt: 20, duration: 60 }, onBack() {}, onStore() {}, onDownload() {} };
  let tree = hooks.render(PlayerScreen, props);
  hooks.flushEffects();
  assert.equal(plays, 0);
  release(); await tick();
  assert.equal(plays, 1);
  rejectSeek = true;
  const forward = findAll(tree, (node) => node.type === 'Pressable' && findAll(node.props.children, (child) => child.type === 'Text' && child.props.children === '+۱۵').length)[0];
  await forward.props.onPress();
  tree = hooks.render(PlayerScreen, props);
  assert.ok(findAll(tree, (node) => typeof node.props?.message === 'string' && node.props.message.includes('seek failed')).length);
  hooks.cleanup();
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const tick = () => new Promise(setImmediate);
const control = (tree, label) => findAll(tree, (node) => node.type === 'Pressable' && node.props.accessibilityLabel === label)[0];
const elapsed = (tree) => findAll(tree, (node) => node.props?.accessibilityRole === 'progressbar')[0].props.accessibilityValue.text;
const ui = Object.fromEntries(['ActionButton', 'Card', 'InlineMessage', 'ScreenHeader'].map((name) => [name, name]));

function fixture(options = {}) {
  const hooks = createHooks();
  const reports = [];
  const seeks = [];
  const rates = [];
  const intervals = new Set();
  let plays = 0;
  let pauses = 0;
  let backs = 0;
  const status = { isLoaded: true, playing: true, duration: 60, currentTime: 0, didJustFinish: false, ...options.status };
  const player = {
    seekTo: async (target) => { seeks.push(target); if (options.seekTo) await options.seekTo(target); status.currentTime = target; },
    play: () => { plays++; }, pause: () => { pauses++; }, setPlaybackRate: (value) => { rates.push(value); },
  };
  const props = {
    route: { kind: 'player', playSessionId: 'single-session', voiceId: 'voice', title: 'صدای آزمایشی', audioUrl: 'https://example.test/playlist.m3u8', duration: 60, resumeAt: 0, pageId: 'page', ...options.route },
    onBack: () => { backs++; }, onStore() {}, onDownload() {},
  };
  const { PlayerScreen } = loadTS('src/screens/PlayerScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    'expo-audio': { useAudioPlayer: () => player, useAudioPlayerStatus: () => status, setAudioModeAsync: async () => {} },
    '../api/client': { api: { sessionGeneration: options.sessionGeneration ?? (() => 0), reportProgress: async (voiceId, body) => { reports.push({ voiceId, ...body }); if (options.reportProgress) await options.reportProgress(body); } }, messageFor: (error) => error.message },
  }, { setInterval: (callback) => { intervals.add(callback); return callback; }, clearInterval: (callback) => intervals.delete(callback) });
  return {
    hooks, status, player, reports, seeks, rates, intervals, props,
    get plays() { return plays; }, get pauses() { return pauses; }, get backs() { return backs; },
    render: () => hooks.render(PlayerScreen, props),
    async start() { this.render(); hooks.flushEffects(); await tick(); const tree = this.render(); hooks.flushEffects(); return tree; },
  };
}

test('ادامهٔ پخش قبل از seek نمایش داده می‌شود و رفتن به صفر زمان قدیمی را برنمی‌گرداند', async () => {
  let release;
  const screen = fixture({ route: { resumeAt: 12 }, seekTo: () => new Promise((resolve) => { release = resolve; }) });
  let tree = screen.render();
  assert.equal(elapsed(tree), '۰:۱۲ از ۱:۰۰');
  screen.hooks.flushEffects();
  assert.equal(screen.plays, 0);
  release(); await tick();
  tree = screen.render();
  assert.equal(screen.plays, 1);
  assert.equal(elapsed(tree), '۰:۱۲ از ۱:۰۰');
  const backward = control(tree, '۱۵ ثانیه عقب').props.onPress();
  release(); await backward;
  tree = screen.render();
  assert.equal(elapsed(tree), '۰:۰۰ از ۱:۰۰');
  assert.deepEqual(screen.seeks, [12, 0]);
  screen.hooks.cleanup();
});

test('مکث در ثانیهٔ هفت و خروج، پیشرفت را پیش از آستانهٔ پانزده ثانیه ذخیره می‌کنند', async () => {
  const screen = fixture();
  await screen.start();
  screen.status.currentTime = 7;
  let tree = screen.render();
  await control(tree, 'مکث').props.onPress();
  await tick();
  assert.equal(screen.reports.at(-1).positionSeconds, 7);
  assert.equal(screen.reports.at(-1).isSeek, false);
  screen.status.currentTime = 9;
  tree = screen.render();
  findAll(tree, (node) => node.type === 'ScreenHeader')[0].props.onBack();
  await tick();
  assert.equal(screen.backs, 1);
  assert.equal(screen.reports.at(-1).positionSeconds, 9);
  screen.hooks.cleanup();
  await tick();
  assert.deepEqual(screen.reports.map((report) => report.positionSeconds), [7, 9]);
});

test('خروج با دکمهٔ سیستم نیز از cleanup پیشرفت کوتاه را ذخیره می‌کند', async () => {
  const screen = fixture();
  await screen.start();
  screen.status.currentTime = 4;
  screen.render();
  screen.hooks.cleanup();
  await tick();
  assert.equal(screen.reports.length, 1);
  assert.equal(screen.reports[0].positionSeconds, 4);
  assert.ok(screen.pauses > 0);
});

test('تغییر وضعیت به مکث از بیرون پلیر نیز پیشرفت را ذخیره می‌کند', async () => {
  const screen = fixture();
  await screen.start();
  screen.status.currentTime = 6;
  screen.status.playing = false;
  screen.render(); screen.hooks.flushEffects();
  await tick();
  assert.equal(screen.reports.at(-1).positionSeconds, 6);
  screen.hooks.cleanup();
});

test('پخش دوباره پس از پایان از صفر شروع و با isSeek ذخیره می‌شود', async () => {
  const screen = fixture({ route: { resumeAt: 20 } });
  await screen.start();
  screen.status.currentTime = 60;
  screen.status.playing = false;
  screen.status.didJustFinish = true;
  let tree = screen.render(); screen.hooks.flushEffects();
  await tick();
  assert.ok(screen.reports.some((report) => report.completed && report.positionSeconds === 60));
  await control(tree, 'پخش').props.onPress();
  await tick();
  tree = screen.render();
  assert.equal(elapsed(tree), '۰:۰۰ از ۱:۰۰');
  assert.equal(screen.seeks.at(-1), 0);
  assert.equal(screen.reports.at(-1).positionSeconds, 0);
  assert.equal(screen.reports.at(-1).isSeek, true);
  assert.equal(screen.reports.at(-1).completed, false);
  screen.hooks.cleanup();
});

test('پس از جابه‌جایی به عقب، ذخیرهٔ دوره‌ای از موقعیت تازه ادامه پیدا می‌کند', async () => {
  const screen = fixture();
  await screen.start();
  screen.status.currentTime = 18;
  let tree = screen.render();
  [...screen.intervals][0](); await tick();
  assert.equal(screen.reports.at(-1).positionSeconds, 18);
  await control(tree, '۱۵ ثانیه عقب').props.onPress(); await tick();
  assert.equal(screen.reports.at(-1).positionSeconds, 3);
  assert.equal(screen.reports.at(-1).isSeek, true);
  screen.status.currentTime = 19;
  screen.render(); [...screen.intervals][0](); await tick();
  assert.equal(screen.reports.at(-1).positionSeconds, 19);
  screen.hooks.cleanup();
});

test('گزارش جابه‌جایی پس از گزارش در حال ارسال و با همان نشست فرستاده می‌شود', async () => {
  let release;
  const screen = fixture({ reportProgress: () => new Promise((resolve) => { release = resolve; }) });
  await screen.start();
  screen.status.currentTime = 18;
  let tree = screen.render();
  [...screen.intervals][0](); await tick();
  assert.equal(screen.reports.length, 1);
  await control(tree, '۱۵ ثانیه عقب').props.onPress();
  assert.equal(screen.reports.length, 1);
  release(); await tick();
  assert.deepEqual(screen.reports.map((report) => report.positionSeconds), [18, 3]);
  assert.equal(screen.reports[0].playSessionId, screen.reports[1].playSessionId);
  release(); await tick();
  screen.hooks.cleanup();
});

test('سرعت فارسی، کنترل‌های دسترس‌پذیر و فونت وزیرمتن در تمام متن‌های پلیر اعمال می‌شوند', async () => {
  const screen = fixture();
  let tree = await screen.start();
  for (const text of findAll(tree, (node) => node.type === 'Text')) {
    assert.ok(['Vazirmatn', 'VazirmatnBold'].includes(text.props.style.fontFamily));
  }
  for (const button of findAll(tree, (node) => node.type === 'Pressable')) {
    assert.equal(button.props.accessibilityRole, 'button');
    assert.ok(button.props.accessibilityLabel);
    assert.ok((button.props.style.minHeight || button.props.style.height) >= 44);
    assert.ok((button.props.style.minWidth || button.props.style.width) >= 44);
  }
  for (const label of ['سرعت پخش ۱ برابر', 'سرعت پخش ۱٫۲۵ برابر', 'سرعت پخش ۱٫۵ برابر']) {
    control(tree, label).props.onPress();
    tree = screen.render();
  }
  assert.deepEqual(screen.rates, [1.25, 1.5, 1]);
  assert.ok(control(tree, 'سرعت پخش ۱ برابر'));
  screen.hooks.cleanup();
});

test('فایل نمونه در مکث، جابه‌جایی، پایان و خروج گزارشی به سرور نمی‌فرستد', async () => {
  const screen = fixture({ route: { demoAudioSource: 1 } });
  let tree = await screen.start();
  await control(tree, '۱۵ ثانیه جلو').props.onPress();
  tree = screen.render();
  await control(tree, 'مکث').props.onPress();
  screen.status.currentTime = 60; screen.status.didJustFinish = true;
  screen.render(); screen.hooks.flushEffects();
  screen.hooks.cleanup(); await tick();
  assert.equal(screen.reports.length, 0);
});

test('درخواست گزارش در صف پس از خروج از حساب دوباره ارسال نمی‌شود', async () => {
  let generation = 1;
  let release;
  const screen = fixture({ sessionGeneration: () => generation, reportProgress: () => new Promise(resolve => { release = resolve; }) });
  const first = await screen.start();
  control(first, 'مکث').props.onPress();
  await tick();
  control(screen.render(), '۱۵ ثانیه جلو').props.onPress();
  await tick();
  generation++;
  screen.hooks.cleanup(); release(); await tick();
  assert.equal(screen.reports.length, 1);
  assert.equal(screen.reports[0].playSessionId, 'single-session');
});

test('پخش‌کنندهٔ کوچک در خطای دریافت امکان تمدید لینک از محل توقف را دارد', async () => {
  const screen = fixture({ status: { isLoaded: false, playing: false, error: 'خطای پخش' }, route: { resumeAt: 21 } });
  let retry;
  let expanded = false;
  Object.assign(screen.props, { minimized: true, onRetry: position => { retry = position; }, onExpand: () => { expanded = true; } });
  const tree = await screen.start();
  control(tree, 'تلاش دوباره برای پخش').props.onPress();
  control(tree, 'باز کردن پخش‌کننده صدای آزمایشی').props.onPress();
  assert.equal(retry, 21);
  assert.equal(expanded, true);
  assert.equal(screen.plays, 0);
  screen.hooks.cleanup();
});

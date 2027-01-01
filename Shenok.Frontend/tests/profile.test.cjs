const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const tick = () => new Promise(setImmediate);
const ui = Object.fromEntries(['ActionButton', 'AsyncState', 'Avatar', 'Badge', 'Card', 'EmptyNotice', 'Field', 'InlineMessage', 'ListItem', 'ScreenHeader', 'SectionTitle', 'StatTile'].map((name) => [name, name]));
const number = (value) => String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
const props = { profile: { displayName: 'نام نمایشی', username: 'listener', bio: 'دربارهٔ من', roles: ['ContentCreator'] }, onUpdated() {}, onSettings() {}, onCreator() {} };

function fixture(badges, overrides = {}) {
  const hooks = createHooks();
  const { ProfileScreen } = loadTS('src/screens/ProfileScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../api/client': { api: {
      listeningStats: async () => ({ totalPlays: 12, totalListeningSeconds: 75, completedVoices: 3, lastPlayedAt: '2026-12-30T08:00:00Z' }),
      badges: async () => badges,
      weeklyGoal: async () => ({ weekStart: '2026-12-28T00:00:00Z', targetSeconds: 3600, listenedSeconds: 1800, isMet: false }),
      updateMe: async () => { throw new Error('ذخیره انجام نشد'); },
      ...overrides,
    }, messageFor: (error) => error.message },
  });
  return { hooks, render: () => hooks.render(ProfileScreen, props), async load() { this.render(); hooks.flushEffects(); await tick(); return this.render(); } };
}

test('تمام نشان‌های انگلیسی سرور در پروفایل فارسی می‌شوند و متن‌های اختصاصی فونت اصلی دارند', async () => {
  const ids = ['first_play', 'weekly_listener', 'dedicated_listener', 'completionist', 'super_fan'];
  const profile = fixture(ids.map((badgeId) => ({ badgeId, name: 'English name', description: 'English description', isEarned: badgeId === 'first_play', progress: 1, target: 5 })));
  const tree = await profile.load();
  const texts = findAll(tree, (node) => node.type === 'Text');
  assert.ok(texts.length > 15);
  for (const text of texts) {
    assert.ok(['Vazirmatn', 'VazirmatnBold'].includes(text.props.style.fontFamily));
    assert.doesNotMatch(JSON.stringify(text.props.children), /English/);
  }
  const names = findAll(tree, (node) => node.type === 'ListItem').map((node) => node.props.accessibilityLabel);
  assert.deepEqual(names, ['اولین شنیدن', 'شنوندهٔ هفته', 'شنوندهٔ پیگیر', 'تا آخر شنیدن', 'هوادار پرشور']);
  const labels = findAll(tree, (node) => node.type === 'Badge').map((node) => node.props.children);
  assert.deepEqual(labels, ['دریافت شده', '۲۰٪', '۲۰٪', '۲۰٪', '۲۰٪']);
  assert.ok(texts.some((node) => JSON.stringify(node.props.children).includes('۱۴۰۵')));
  assert.ok(texts.some((node) => JSON.stringify(node.props.children).includes('دی')));
  // A user's own Latin handle is content, so keep it intact.
  assert.ok(texts.some((node) => JSON.stringify(node.props.children).includes('listener')));
  profile.hooks.cleanup();
});

test('نشان‌های تازهٔ فارسی حفظ می‌شوند و درصد نامعتبر یا بزرگ‌تر از هدف نمایش داده نمی‌شود', async () => {
  const profile = fixture([
    { badgeId: 'future_badge', name: 'نشان تازه', description: 'توضیح فارسی تازه', isEarned: false, progress: 2, target: 0 },
    { badgeId: 'unknown_english', name: 'New badge', description: 'New description', isEarned: false, progress: 50, target: 10 },
  ]);
  const tree = await profile.load();
  const rows = findAll(tree, (node) => node.type === 'ListItem');
  assert.deepEqual(rows.map((node) => node.props.accessibilityLabel), ['نشان تازه', 'نشان شنیدن']);
  assert.deepEqual(findAll(tree, (node) => node.type === 'Badge').map((node) => node.props.children), ['۰٪', '۱۰۰٪']);
  profile.hooks.cleanup();
});

test('خطای ذخیرهٔ پروفایل در پیام فارسی داخل صفحه با ویرایش باز باقی می‌ماند', async () => {
  const profile = fixture([]);
  let tree = await profile.load();
  findAll(tree, (node) => node.props?.label === 'ویرایش پروفایل')[0].props.onPress();
  tree = profile.render();
  await findAll(tree, (node) => node.props?.label === 'ذخیره تغییرات')[0].props.onPress();
  tree = profile.render();
  assert.equal(findAll(tree, (node) => node.type === 'InlineMessage' && node.props.error)[0].props.message, 'ذخیره انجام نشد');
  assert.equal(findAll(tree, (node) => node.type === 'Field').length, 4);
  profile.hooks.cleanup();
});

test('متن‌های تنظیمات پروفایل فونت فارسی دارند و شناسهٔ فنی به کاربر نشان داده نمی‌شود', () => {
  const hooks = createHooks();
  const { SettingsScreen } = loadTS('src/screens/SettingsScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../api/client': { api: {}, messageFor: (error) => error.message },
  });
  const tree = hooks.render(SettingsScreen, { onBack() {}, onSignOut() {} });
  for (const text of findAll(tree, (node) => node.type === 'Text')) {
    assert.ok(['Vazirmatn', 'VazirmatnBold'].includes(text.props.style.fontFamily));
  }
  assert.doesNotMatch(JSON.stringify(tree), /API/);
});

test('ذخیرهٔ هم‌زمان پروفایل فقط یک درخواست می‌فرستد', async () => {
  let calls = 0;
  let finish;
  const profile = fixture([], { updateMe: () => { calls++; return new Promise(resolve => { finish = resolve; }); } });
  await profile.load();
  findAll(profile.render(), n => n.props?.label === 'ویرایش پروفایل')[0].props.onPress();
  const save = findAll(profile.render(), n => n.props?.label === 'ذخیره تغییرات')[0].props.onPress;
  const first = save();
  await save();
  assert.equal(calls, 1);
  finish(props.profile); await first;
  profile.hooks.cleanup();
});

test('رمز ضعیف پیش از ارسال رد و ذخیرهٔ هم‌زمان رمز یک‌بار اجرا می‌شود', async () => {
  const hooks = createHooks();
  let calls = 0;
  let finish;
  const { SettingsScreen } = loadTS('src/screens/SettingsScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../api/client': { api: { changePassword: () => { calls++; return new Promise(resolve => { finish = resolve; }); } }, messageFor: e => e.message },
  });
  const render = () => hooks.render(SettingsScreen, { onBack() {} });
  findAll(render(), n => n.type === 'Field' && n.props.label === 'رمز جدید')[0].props.onChangeText('weak');
  await findAll(render(), n => n.props?.label === 'ذخیره رمز جدید')[0].props.onPress();
  assert.equal(calls, 0);
  assert.ok(findAll(render(), n => n.type === 'InlineMessage' && n.props.error).length);
  findAll(render(), n => n.type === 'Field' && n.props.label === 'رمز جدید')[0].props.onChangeText('StrongPass42');
  const save = findAll(render(), n => n.props?.label === 'ذخیره رمز جدید')[0].props.onPress;
  const first = save(); await save();
  assert.equal(calls, 1);
  finish(); await first;
  assert.equal(findAll(render(), n => n.type === 'Field' && n.props.label === 'رمز جدید')[0].props.value, '');
});

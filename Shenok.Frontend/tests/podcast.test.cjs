const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');
const tick = () => new Promise(setImmediate);
const button = (tree, label) => findAll(tree, n => n.props?.accessibilityRole === 'button' && n.props.accessibilityLabel === label)[0];
const textContent = node => Array.isArray(node) ? node.map(textContent).join('') : node && typeof node === 'object' ? textContent(node.props?.children) : node ?? '';

function fixture(overrides = {}) {
  const hooks = createHooks();
  let profileUpdates = 0;
  const calls = [];
  const liked = new Set();
  const page = id => ({ page: { id, title: 'پادکست ' + id, coverUrl: null, subscriberCount: 42 }, isFollowing: false,
    voices: [{ id: id + '-voice', title: 'گفت‌وگوی اول', duration: 81, positionSeconds: 0, isCompleted: false }] });
  const api = { getPage: async id => page(id), isFavorite: async () => false,
    followPage: async id => { calls.push(['follow', id]); }, unfollowPage: async id => { calls.push(['unfollow', id]); },
    ...overrides };
  const { PageDetailScreen } = loadTS('src/screens/PageDetailScreen.tsx', {
    react: hooks.React, 'react-native': { ...native, Share: { share: async () => {} } },
    '../api/client': { api, messageFor: e => e.message },
    '../components/ui': { ActionButton: 'ActionButton', AsyncState: 'AsyncState', InlineMessage: 'InlineMessage', PageArt: 'PageArt', SectionTitle: 'SectionTitle' },
    '../components/home/ListRows': { VoiceRow: 'VoiceRow' },
    '../components/AppIcon': { AppIcon: 'AppIcon' }, '../components/PodcastIcon': { PodcastIcon: 'PodcastIcon' },
    '../engagement/episodeLikes': { useEpisodeLikes: () => ({ ready: true, error: '', isLiked: id => liked.has(id), toggle: async id => { liked.has(id) ? liked.delete(id) : liked.add(id); } }) },
  });
  let props = { pageId: 'one', onBack() {}, onPlay() {}, onAddToPlaylist() {}, onRequestDownload() {}, onProfileUpdate: () => profileUpdates++ };
  return { hooks, calls, liked, profileUpdates: () => profileUpdates,
    render(next) { if (next) props = { ...props, ...next }; return hooks.render(PageDetailScreen, props); } };
}

test('دنبال‌کردن موفق فقط یک بار ثبت و تعداد دنبال‌کننده به‌روز می‌شود', async () => {
  let resolveFollow;
  let requests = 0;
  const f = fixture({ followPage: () => { requests++; return new Promise(resolve => { resolveFollow = resolve; }); } });
  f.render(); f.hooks.flushEffects(); await tick();
  const follow = button(f.render(), 'دنبال کردن');
  const pending = follow.props.onPress();
  await follow.props.onPress();
  assert.equal(requests, 1);
  resolveFollow(); await pending;
  const followed = f.render();
  assert.ok(button(followed, 'لغو دنبال کردن'));
  assert.match(textContent(followed), /۴۳ دنبال‌کننده/);
  assert.equal(f.profileUpdates(), 1);
  await button(followed, 'لغو دنبال کردن').props.onPress();
  assert.match(textContent(f.render()), /۴۲ دنبال‌کننده/);
  f.hooks.cleanup();
});

test('خطای دنبال‌کردن شمارنده و حالت دنبال‌کردن را تغییر نمی‌دهد', async () => {
  const f = fixture({ followPage: async () => { throw new Error('اتصال قطع است'); } });
  f.render(); f.hooks.flushEffects(); await tick();
  await button(f.render(), 'دنبال کردن').props.onPress();
  const tree = f.render();
  assert.ok(button(tree, 'دنبال کردن'));
  assert.match(textContent(tree), /۴۲ دنبال‌کننده/);
  assert.ok(findAll(tree, n => n.props?.message === 'اتصال قطع است').length);
  assert.equal(f.profileUpdates(), 0);
  f.hooks.cleanup();
});

test('پاسخ دیررس دنبال‌کردن صفحهٔ قبلی روی صفحهٔ جدید اعمال نمی‌شود', async () => {
  let resolveFollow;
  const f = fixture({ followPage: () => new Promise(resolve => { resolveFollow = resolve; }) });
  f.render(); f.hooks.flushEffects(); await tick();
  const pending = button(f.render(), 'دنبال کردن').props.onPress();
  f.render({ pageId: 'two' }); f.hooks.flushEffects(); await tick();
  resolveFollow(); await pending;
  const tree = f.render();
  assert.match(textContent(tree), /پادکست two/);
  assert.ok(button(tree, 'دنبال کردن'));
  assert.match(textContent(tree), /۴۲ دنبال‌کننده/);
  assert.equal(f.profileUpdates(), 0);
  f.hooks.cleanup();
});

test('پسند مستقل هر اپیزود به دکمهٔ همان ردیف متصل است', async () => {
  const f = fixture();
  f.render(); f.hooks.flushEffects(); await tick();
  let row = findAll(f.render(), n => n.type === 'VoiceRow')[0];
  assert.equal(row.props.liked, false);
  assert.equal(row.props.likeDisabled, false);
  await row.props.onLike();
  row = findAll(f.render(), n => n.type === 'VoiceRow')[0];
  assert.equal(row.props.liked, true);
  assert.ok(f.liked.has('one-voice'));
  await row.props.onLike();
  assert.equal(findAll(f.render(), n => n.type === 'VoiceRow')[0].props.liked, false);
  f.hooks.cleanup();
});

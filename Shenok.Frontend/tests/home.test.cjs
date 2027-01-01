const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');
const tick = () => new Promise(setImmediate);

function fixture(api) {
  const hooks = createHooks();
  const { HomeScreen } = loadTS('src/screens/HomeScreen.tsx', {
    react: hooks.React,
    'react-native': { ...native, useWindowDimensions: () => ({ width: 390 }) },
    '../api/client': { api, messageFor: e => e.message },
    '../components/AppIcon': { AppIcon: 'AppIcon' },
    '../components/ui': Object.fromEntries(['ActionButton', 'InlineMessage', 'PageArt', 'RoundAction', 'Skeleton'].map(name => [name, name])),
    '../components/home/Shelves': { CoverCard: 'CoverCard', Rail: 'Rail' },
    '../components/home/BrowseTopics': { BrowseTopics: 'BrowseTopics' },
    '../components/home/FeaturedCarousel': { FeaturedCarousel: 'FeaturedCarousel' },
    '../components/home/CatalogShelf': { CatalogShelf: 'CatalogShelf' },
    '../demo/catalog': { DEMO_CONTENT_ENABLED: false, demoPages: [] },
  });
  const props = { recent: [], onOpenPage() {}, onOpenDemoPage() {}, onSearch() {}, onLibrary() {}, onScan() {}, onProfile() {} };
  return { hooks, render: () => hooks.render(HomeScreen, props) };
}
const filter = (tree, label) => findAll(tree, n => n.props.accessibilityRole === 'tab' && n.props.accessibilityLabel === label)[0];
const cards = tree => findAll(tree, n => n.type === 'CoverCard').map(n => n.props.title);

test('تغییر فیلتر خانه دادهٔ قبلی را فوراً پاک می‌کند و پاسخ دیررس فهرست قبلی را نادیده می‌گیرد', async () => {
  let releaseLatest;
  let releaseFollowing;
  const f = fixture({
    listPages: () => new Promise(resolve => { releaseLatest = resolve; }),
    listFollowing: () => new Promise(resolve => { releaseFollowing = resolve; }),
  });
  let tree = f.render(); f.hooks.flushEffects();
  filter(tree, 'دنبال‌شده‌ها').props.onPress();
  tree = f.render(); f.hooks.flushEffects();
  releaseFollowing([{ id: 'followed', title: 'فقط دنبال‌شده', cover: null, subscriberCount: 12 }]); await tick();
  assert.deepEqual(cards(f.render()), ['فقط دنبال‌شده']);
  releaseLatest([{ id: 'late', title: 'پاسخ قدیمی', cover: null, subscriberCount: 2 }]); await tick();
  assert.deepEqual(cards(f.render()), ['فقط دنبال‌شده']);
  filter(f.render(), 'برای شما').props.onPress();
  assert.deepEqual(cards(f.render()), []);
  f.hooks.cleanup();
});

test('خطای دنبال‌شده‌ها با تلاش دوباره همان فیلتر بازیابی می‌شود و اعلان خطای قبلی باقی نمی‌ماند', async () => {
  let attempts = 0;
  const f = fixture({
    listPages: async () => [],
    listFollowing: async () => {
      attempts++;
      if (attempts === 1) throw new Error('اتصال قطع شد');
      return [{ id: 'followed', title: 'دنبال‌شدهٔ بازیابی‌شده', cover: null, subscriberCount: 4 }];
    },
  });
  f.render(); f.hooks.flushEffects(); await tick();
  filter(f.render(), 'دنبال‌شده‌ها').props.onPress();
  f.render(); f.hooks.flushEffects(); await tick();
  assert.equal(findAll(f.render(), n => n.type === 'InlineMessage')[0].props.message, 'اتصال قطع شد');
  await findAll(f.render(), n => n.type === 'ActionButton' && n.props.label === 'تلاش دوباره')[0].props.onPress();
  assert.deepEqual(cards(f.render()), ['دنبال‌شدهٔ بازیابی‌شده']);
  assert.equal(findAll(f.render(), n => n.type === 'InlineMessage').length, 0);
  assert.equal(attempts, 2);
  f.hooks.cleanup();
});

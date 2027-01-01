const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');
const tick = () => new Promise(setImmediate);

test('کاروسل فارسی شاخص و فاصلهٔ فیزیکی را در عرض‌های مختلف درست نگه می‌دارد', () => {
  const { carouselOffset, carouselIndex } = loadTS('src/components/home/carouselState.ts');
  for (const width of [288, 358, 648]) {
    assert.equal(carouselOffset(0, 3, width), width * 2);
    for (const index of [0, 1, 2]) assert.equal(carouselIndex(carouselOffset(index, 3, width), 3, width), index);
    assert.equal(carouselIndex(-500, 3, width), 2);
    assert.equal(carouselIndex(width * 9, 3, width), 0);
  }
  assert.equal(carouselIndex(30, 0, 0), 0);
});

function carouselFixture(reduceMotion) {
  const hooks = createHooks(); const timers = new Map(); let nextTimer = 0; let appState;
  const scrolls = []; const actions = [];
  const { FeaturedCarousel } = loadTS('src/components/home/FeaturedCarousel.tsx', {
    react: hooks.React,
    'react-native': new Proxy({ ...native, useWindowDimensions: () => ({ width: 390 }), AppState: { currentState: 'active', addEventListener: (_name, listener) => { appState = listener; return { remove() {} }; } }, AccessibilityInfo: { isReduceMotionEnabled: async () => reduceMotion, addEventListener: () => ({ remove() {} }) } }, { get: (target, key) => key in target ? target[key] : key }),
    '../AppIcon': { AppIcon: 'AppIcon' },
    '../../../assets/carousel/studio.webp': 1, '../../../assets/carousel/listening.webp': 2, '../../../assets/carousel/waveform.webp': 3,
  }, { setInterval: callback => { timers.set(++nextTimer, callback); return nextTimer; }, clearInterval: id => timers.delete(id) });
  const props = { onDiscover: () => actions.push('discover'), onLibrary: () => actions.push('library'), onScan: () => actions.push('scan') };
  const render = () => { const tree = hooks.render(FeaturedCarousel, props); findAll(tree, n => n.type === 'ScrollView')[0].props.ref.current = { scrollTo: value => scrolls.push(value) }; return tree; };
  return { hooks, render, scrolls, timers, actions, appState: value => appState(value) };
}

test('کاروسل در حالت کاهش حرکت خودکار نمی‌چرخد و دکمه‌هایش مسیر واقعی را اجرا می‌کنند', async () => {
  const f = carouselFixture(true); f.render(); f.hooks.flushEffects(); await tick();
  let tree = f.render(); f.hooks.flushEffects();
  assert.equal(f.timers.size, 0);
  assert.equal(f.scrolls.at(-1).x, 716);
  findAll(tree, n => n.props.accessibilityLabel === 'اسلاید بعدی')[0].props.onPress();
  tree = f.render();
  assert.equal(f.scrolls.at(-1).x, 358);
  findAll(tree, n => n.props.accessibilityLabel === 'رفتن به کتابخانه')[0].props.onPress();
  assert.deepEqual(f.actions, ['library']);
  assert.equal(findAll(tree, n => n.type === 'View' && n.props['aria-hidden'] === false).length, 1);
  f.hooks.cleanup();
});

test('چرخش خودکار کاروسل در پس‌زمینه و پس از تعامل کاربر متوقف می‌شود', async () => {
  const f = carouselFixture(false); f.render(); f.hooks.flushEffects(); await tick();
  f.render(); f.hooks.flushEffects(); assert.equal(f.timers.size, 1);
  f.appState('background'); f.render(); f.hooks.flushEffects(); assert.equal(f.timers.size, 0);
  f.appState('active'); let tree = f.render(); f.hooks.flushEffects(); assert.equal(f.timers.size, 1);
  findAll(tree, n => n.type === 'ScrollView')[0].props.onScrollBeginDrag();
  f.render(); f.hooks.flushEffects(); assert.equal(f.timers.size, 0);
  f.hooks.cleanup();
});

test('قفسهٔ خانه مرتب‌سازی واقعی API و retry همان بخش را حفظ می‌کند', async () => {
  const hooks = createHooks(); const calls = []; let fail = true; let opened;
  const { CatalogShelf } = loadTS('src/components/home/CatalogShelf.tsx', {
    react: hooks.React, 'react-native': native,
    '../../api/client': { api: { listPages: async (...args) => { calls.push(args); if (fail) throw new Error('خطای اتصال'); return [{ id: 'real', title: 'صدای واقعی', subscriberCount: 3 }]; } }, messageFor: e => e.message },
    './Shelves': { CoverCard: 'CoverCard', Rail: 'Rail' }, '../ui': { Skeleton: 'Skeleton' },
  });
  const props = { title: 'بیشتر شنیده‌شده‌ها', sort: 'most-listened', width: 150, onOpen: id => { opened = id; }, onMore() {} };
  const render = () => hooks.render(CatalogShelf, props);
  render(); hooks.flushEffects(); await tick();
  assert.ok(findAll(render(), n => n.props.accessibilityRole === 'alert').length);
  fail = false;
  await findAll(render(), n => n.type === 'Pressable' && findAll(n.props.children, x => x.props.children === 'تلاش دوباره').length)[0].props.onPress();
  findAll(render(), n => n.type === 'CoverCard')[0].props.onPress();
  assert.equal(opened, 'real');
  assert.ok(calls.every(args => args[1] === 'most-listened' && args[3] === 8));
  hooks.cleanup();
});

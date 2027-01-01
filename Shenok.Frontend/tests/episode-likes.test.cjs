const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadTS, createHooks, native } = require('./helpers/render-harness.cjs');

function fixture({ storage = new Map(), getItem, setItem } = {}) {
  let account = 'user-a';
  let generation = 0;
  const events = new Set();
  const hooks = createHooks();
  const deps = {
    storage: {
      getItem: getItem ?? (async key => storage.get(key) ?? null),
      setItem: setItem ?? (async (key, value) => { storage.set(key, value); }),
    },
    account: async () => account,
    generation: () => generation,
    subscribeSession(listener) { events.add(listener); return () => events.delete(listener); },
  };
  const { createEpisodeLikeStore } = loadTS('src/engagement/episodeLikes.ts', {
    react: hooks.React, 'react-native': native, 'expo-secure-store': {},
    '../api/client': { api: { sessionGeneration: () => generation }, subscribeToSession() {} },
  });
  return {
    store: createEpisodeLikeStore(deps), storage,
    freshStore: () => createEpisodeLikeStore(deps),
    switchAccount(next) { account = next; generation++; events.forEach(listener => listener()); },
  };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test('پسند قسمت‌ها بعد از بازکردن دوباره از ذخیره‌ساز خوانده می‌شود', async () => {
  const { store, freshStore, storage } = fixture();
  await store.load('page');
  await store.toggle('page', 'episode');
  assert.equal(store.snapshot('page').liked.has('episode'), true);
  const fresh = freshStore();
  await fresh.load('page');
  assert.equal(fresh.snapshot('page').liked.has('episode'), true);
  assert.match([...storage.keys()][0], /^[A-Za-z0-9._-]+$/);
});

test('لمس‌های سریع همزمان قسمت‌ها را بدون گم‌شدن تغییرها ذخیره می‌کند', async () => {
  const { store, freshStore } = fixture();
  await store.load('page');
  await Promise.all([store.toggle('page', 'a'), store.toggle('page', 'b'), store.toggle('page', 'a')]);
  assert.deepEqual([...store.snapshot('page').liked], ['b']);
  const fresh = freshStore();
  await fresh.load('page');
  assert.deepEqual([...fresh.snapshot('page').liked], ['b']);
});

test('خطای نوشتن، لایک ذخیره‌نشده را موفق نشان نمی‌دهد و تلاش بعدی کار می‌کند', async () => {
  let fail = true;
  const storage = new Map();
  const { store } = fixture({ storage, setItem: async (key, value) => {
    if (fail) throw new Error('Full storage');
    storage.set(key, value);
  } });
  await store.load('page');
  await store.toggle('page', 'episode');
  assert.equal(store.snapshot('page').liked.has('episode'), false);
  assert.match(store.snapshot('page').error, /ذخیرهٔ پسند/);
  fail = false;
  await store.toggle('page', 'episode');
  assert.equal(store.snapshot('page').liked.has('episode'), true);
  assert.equal(store.snapshot('page').error, '');
});

test('حساب دیگر پسندهای حساب قبلی را نمی‌بیند و بازگشت حساب پسندهای خودش را دارد', async () => {
  const { store, switchAccount } = fixture();
  const stop = store.subscribe('page', () => {});
  await store.load('page');
  await store.toggle('page', 'episode-a');
  switchAccount('user-b');
  assert.equal(store.snapshot('page').liked.has('episode-a'), false);
  await store.load('page');
  await store.toggle('page', 'episode-b');
  switchAccount('user-a');
  await store.load('page');
  assert.deepEqual([...store.snapshot('page').liked], ['episode-a']);
  stop();
});

test('تغییر حساب هنگام ذخیره، نتیجهٔ قدیمی را در حساب تازه نمایش نمی‌دهد', async () => {
  const storage = new Map();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const { store, switchAccount } = fixture({ storage, setItem: async (key, value) => { await gate; storage.set(key, value); } });
  const stop = store.subscribe('page', () => {});
  await store.load('page');
  const toggle = store.toggle('page', 'old-episode');
  await tick();
  switchAccount('user-b');
  await store.load('page');
  release();
  await toggle;
  assert.equal(store.snapshot('page').ready, true);
  assert.equal(store.snapshot('page').liked.has('old-episode'), false);
  stop();
});

test('بدون شنونده هم اولین snapshot حساب تازه اطلاعات قبلی را مخفی می‌کند', async () => {
  const { store, switchAccount } = fixture();
  await store.load('page');
  await store.toggle('page', 'episode');
  switchAccount('user-b');
  assert.equal(store.snapshot('page').ready, false);
  assert.equal(store.snapshot('page').liked.size, 0);
  await store.load('page');
  assert.equal(store.snapshot('page').liked.size, 0);
});

test('دادهٔ خراب حافظه با خطای فارسی نمایش داده می‌شود', async () => {
  const { store } = fixture({ getItem: async () => '{broken' });
  await store.load('page');
  assert.equal(store.snapshot('page').ready, false);
  assert.match(store.snapshot('page').error, /خواندن پسند/);
});

test('خطای ذخیره حساب را پس از خروج و ورود دوباره در حالت بارگذاری نگه نمی‌دارد', async () => {
  const { store, switchAccount } = fixture({ setItem: async () => { throw new Error('Unavailable'); } });
  const stop = store.subscribe('page', () => {});
  await store.load('page');
  await store.toggle('page', 'episode');
  switchAccount('user-b');
  await store.load('page');
  switchAccount('user-a');
  await store.load('page');
  assert.equal(store.snapshot('page').ready, true);
  assert.equal(store.snapshot('page').error, '');
  assert.equal(store.snapshot('page').liked.size, 0);
  stop();
});

test('hook تا پایان خواندن غیرفعال است و فقط قسمت‌های همین صفحه را تغییر می‌دهد', async () => {
  const hooks = createHooks();
  const storage = new Map();
  const { useEpisodeLikes } = loadTS('src/engagement/episodeLikes.ts', {
    react: hooks.React, 'react-native': native,
    'expo-secure-store': { getItemAsync: async key => storage.get(key) ?? null, setItemAsync: async (key, value) => { storage.set(key, value); } },
    '../api/client': { api: { sessionGeneration: () => 0, me: async () => ({ userId: 'account' }) }, subscribeToSession: () => () => {} },
  });
  const render = () => hooks.render(() => useEpisodeLikes('page', ['episode']));
  assert.equal(render().ready, false);
  hooks.flushEffects();
  await tick();
  assert.equal(render().ready, true);
  await render().toggle('unknown');
  assert.equal(storage.size, 0);
  await render().toggle('episode');
  assert.equal(render().isLiked('episode'), true);
  assert.equal(render().isLiked('unknown'), false);
  hooks.cleanup();
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, native } = require('./helpers/render-harness.cjs');
const tick = () => new Promise(setImmediate);
const PAGE = '10000000-0000-4000-8000-000000000001';
const VOICE_A = '20000000-0000-4000-8000-000000000001';
const VOICE_B = '20000000-0000-4000-8000-000000000002';

function fixture(overrides = {}) {
  let generation = 0; let user = 'a';
  const events = new Set(); const likes = new Map(); const calls = [];
  const { createServerEpisodeLikeStore } = loadTS('src/engagement/serverEpisodeLikes.ts');
  const deps = {
    generation: () => generation,
    subscribeSession: listener => { events.add(listener); return () => events.delete(listener); },
    list: async ids => { calls.push({ method: 'GET', ids }); return [...(likes.get(user) ?? [])].filter(id => ids.includes(id)).map(voiceId => ({ voiceId })); },
    setLiked: async (id, liked) => { calls.push({ method: liked ? 'POST' : 'DELETE', id }); const saved = likes.get(user) ?? new Set(); if (liked) saved.add(id); else saved.delete(id); likes.set(user, saved); },
    ...overrides,
  };
  return { store: createServerEpisodeLikeStore(deps), fresh: () => createServerEpisodeLikeStore(deps), likes, calls,
    switchAccount(next) { user = next; generation++; events.forEach(listener => listener()); } };
}

test('لایک سروری از API واقعی‌قرارداد خوانده و بدون حافظهٔ دستگاه بازیابی می‌شود', async () => {
  const f = fixture();
  await f.store.load(PAGE, [VOICE_A, VOICE_B]);
  await f.store.toggle(PAGE, [VOICE_A, VOICE_B], VOICE_A);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A, VOICE_B]).liked.has(VOICE_A), true);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A, VOICE_B]).liked.has(VOICE_B), false);
  const fresh = f.fresh(); await fresh.load(PAGE, [VOICE_A, VOICE_B]);
  assert.equal(fresh.snapshot(PAGE, [VOICE_A, VOICE_B]).liked.has(VOICE_A), true);
  assert.equal(f.calls.filter(call => call.method === 'POST').length, 1);
});

test('لایک سروری فقط پس از پاسخ موفق تغییر می‌کند و لمس سریع ترتیب درخواست‌ها را حفظ می‌کند', async () => {
  const pending = [];
  const f = fixture({ setLiked: (id, liked) => new Promise(resolve => pending.push({ id, liked, resolve })) });
  await f.store.load(PAGE, [VOICE_A, VOICE_B]);
  const first = f.store.toggle(PAGE, [VOICE_A, VOICE_B], VOICE_A); await tick();
  assert.equal(f.store.snapshot(PAGE, [VOICE_A, VOICE_B]).liked.size, 0);
  const second = f.store.toggle(PAGE, [VOICE_A, VOICE_B], VOICE_A);
  const third = f.store.toggle(PAGE, [VOICE_A, VOICE_B], VOICE_B);
  assert.equal(pending.length, 1);
  pending[0].resolve(); await first; await tick();
  assert.equal(pending[1].liked, false);
  pending[1].resolve(); await second; await tick();
  assert.equal(pending[2].id, VOICE_B); pending[2].resolve(); await third;
  assert.deepEqual([...f.store.snapshot(PAGE, [VOICE_A, VOICE_B]).liked], [VOICE_B]);
});

test('خطای سرور موفقیت ساختگی ندارد و تکرار بعدی صف معیوب نمی‌سازد', async () => {
  let fail = true;
  const f = fixture({ setLiked: async () => { if (fail) throw new Error('Unavailable'); } });
  await f.store.load(PAGE, [VOICE_A]); await f.store.toggle(PAGE, [VOICE_A], VOICE_A);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).liked.size, 0);
  assert.match(f.store.snapshot(PAGE, [VOICE_A]).error, /در سرور انجام نشد/);
  fail = false; await f.store.toggle(PAGE, [VOICE_A], VOICE_A);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).liked.has(VOICE_A), true);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).error, '');
});

test('پاسخ دیررس حساب قبلی پسند حساب تازه را عوض نمی‌کند', async () => {
  let release; let first = true;
  const f = fixture({ list: async () => {
    if (first) { first = false; await new Promise(resolve => { release = resolve; }); return [{ voiceId: VOICE_A }]; }
    return [{ voiceId: VOICE_B }];
  } });
  const stop = f.store.subscribe(PAGE, [VOICE_A, VOICE_B], () => {});
  await tick(); f.switchAccount('b'); await f.store.load(PAGE, [VOICE_A, VOICE_B]);
  release(); await tick();
  assert.deepEqual([...f.store.snapshot(PAGE, [VOICE_A, VOICE_B]).liked], [VOICE_B]); stop();
});

test('انتخاب قسمت تازه و خطای خواندن به snapshot قبلی برنمی‌گردد و retry کار می‌کند', async () => {
  let fail = true;
  const f = fixture({ list: async () => { if (fail) throw new Error('Network'); return [{ voiceId: VOICE_A }, { voiceId: 'not-on-page' }]; } });
  await f.store.load(PAGE, []); assert.equal(f.store.snapshot(PAGE, []).ready, true);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).ready, false);
  await f.store.load(PAGE, [VOICE_A]);
  assert.match(f.store.snapshot(PAGE, [VOICE_A]).error, /خواندن پسند/);
  fail = false; await f.store.load(PAGE, [VOICE_A], true);
  assert.deepEqual([...f.store.snapshot(PAGE, [VOICE_A]).liked], [VOICE_A]);
  await f.store.toggle(PAGE, [VOICE_A], VOICE_B);
  assert.equal(f.calls.length, 0);
});

test('خروج از حساب حتی بدون اشتراک snapshot سروری قبلی را فوراً پنهان می‌کند', async () => {
  const f = fixture(); await f.store.load(PAGE, [VOICE_A]); await f.store.toggle(PAGE, [VOICE_A], VOICE_A);
  f.switchAccount('b');
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).ready, false);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).liked.size, 0);
  await f.store.load(PAGE, [VOICE_A]);
  assert.equal(f.store.snapshot(PAGE, [VOICE_A]).liked.size, 0);
});

test('hook صفحه UUID را سروری و نمونهٔ بومی را دستگاهی نگه می‌دارد', async () => {
  const hooks = createHooks(); const calls = []; const storage = new Map();
  const { useEpisodeLikes } = loadTS('src/engagement/episodeLikes.ts', {
    react: hooks.React, 'react-native': native,
    'expo-secure-store': { getItemAsync: async key => storage.get(key) ?? null, setItemAsync: async (key, value) => { storage.set(key, value); } },
    '../api/client': { api: { sessionGeneration: () => 0, me: async () => ({ userId: 'a' }), listVoiceLikes: async ids => { calls.push(['GET', ids]); return []; }, likeVoice: async id => { calls.push(['POST', id]); }, unlikeVoice: async id => { calls.push(['DELETE', id]); } }, subscribeToSession: () => () => {} },
  });
  const remote = () => hooks.render(() => useEpisodeLikes(PAGE, [VOICE_A]));
  assert.equal(remote().ready, false); hooks.flushEffects(); await tick();
  await remote().toggle(VOICE_A);
  assert.equal(remote().isLiked(VOICE_A), true); assert.equal(storage.size, 0);
  assert.deepEqual(calls.map(call => call[0]), ['GET', 'POST']);
  const local = () => hooks.render(() => useEpisodeLikes('quiet-beginning', ['demo-voice']));
  local(); hooks.flushEffects(); await tick(); await local().toggle('demo-voice');
  assert.equal(local().isLiked('demo-voice'), true); assert.equal(storage.size, 1);
  assert.equal(calls.length, 2); hooks.cleanup();
});

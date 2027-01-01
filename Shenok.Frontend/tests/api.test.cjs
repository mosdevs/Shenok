const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

const apiDirectory = path.join(__dirname, '../src/api');
const tokens = (expires = Date.now() + 3_600_000) => ({ accessToken: 'access', refreshToken: 'refresh', accessTokenExpiresAt: new Date(expires).toISOString() });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function harness({ platform = 'android', hostUri = '192.168.1.4:8081', storageFails = false, storageWriteGate, timers, responses = [] } = {}) {
  const calls = [];
  const storage = new Map();
  const queue = [...responses];
  const read = async (key) => { if (storageFails) throw new Error('storage unavailable'); return storage.get(key) ?? null; };
  const write = async (key, value) => { if (storageWriteGate) await storageWriteGate; if (storageFails) throw new Error('storage unavailable'); storage.set(key, value); };
  const remove = async (key) => { if (storageFails) throw new Error('storage unavailable'); storage.delete(key); };
  const context = vm.createContext({
    URL, URLSearchParams, AbortController, FormData, Blob, setTimeout: timers?.setTimeout ?? setTimeout, clearTimeout: timers?.clearTimeout ?? clearTimeout, process: { env: {} },
    fetch: async (url, options) => {
      calls.push({ url, options });
      const next = queue.shift();
      assert.ok(next !== undefined, `Unexpected request: ${url}`);
      if (next instanceof Error) throw next;
      return typeof next === 'function' ? next(url, options) : next;
    },
  });
  const cache = new Map();
  const mocks = { 'react-native': { Platform: { OS: platform } }, 'expo-constants': { expoConfig: { hostUri } }, 'expo-secure-store': { getItemAsync: read, setItemAsync: write, deleteItemAsync: remove } };
  function load(filename) {
    const absolute = path.resolve(filename);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const compiled = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    const module = { exports: {} };
    cache.set(absolute, module);
    const execute = vm.runInContext('(function(require, module, exports) {' + compiled + String.fromCharCode(10) + '})', context, { filename: absolute });
    execute((id) => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      if (id.startsWith('.')) return load(path.resolve(path.dirname(absolute), `${id}.ts`));
      throw new Error(`Unexpected import: ${id}`);
    }, module, module.exports);
    return module.exports;
  }
  return { client: load(path.join(apiDirectory, 'client.ts')), urls: load(path.join(apiDirectory, 'urls.ts')), calls, queue, storage };
}

test('API address follows Expo LAN host, browser host, explicit overrides and simulator fallback', () => {
  const { resolveApiBaseUrl } = harness().urls;
  assert.equal(resolveApiBaseUrl({ platform: 'android', expoHostUri: '192.168.10.2:8081' }), 'http://192.168.10.2:5080');
  assert.equal(resolveApiBaseUrl({ platform: 'web', browserHostname: '192.168.10.3' }), 'http://192.168.10.3:5080');
  assert.equal(resolveApiBaseUrl({ platform: 'ios', expoHostUri: '[fd00::1]:8081' }), 'http://[fd00::1]:5080');
  assert.equal(resolveApiBaseUrl({ platform: 'android', configuredUrl: ' https://api.example/gateway/// ' }), 'https://api.example/gateway');
  assert.equal(resolveApiBaseUrl({ platform: 'android' }), 'http://10.0.2.2:5080');
  assert.equal(resolveApiBaseUrl({ platform: 'ios' }), 'http://localhost:5080');
});

test('media URLs preserve signed paths and queries while making local playback reachable', () => {
  const { resolveMediaUrl } = harness().urls;
  const signed = '/audio/id/playlist.m3u8?waveformId=abc&exp=123&sig=a%2Bb';
  assert.equal(resolveMediaUrl(`http://localhost:5080${signed}`, 'http://192.168.1.4:5080'), `http://192.168.1.4:5080${signed}`);
  assert.equal(resolveMediaUrl(signed, 'http://10.0.2.2:5080'), `http://10.0.2.2:5080${signed}`);
  assert.equal(resolveMediaUrl('http://localhost:10000/covers/a.png', 'http://192.168.1.4:5080'), 'http://192.168.1.4:10000/covers/a.png');
  assert.equal(resolveMediaUrl('https://cdn.example/art.jpg', 'http://192.168.1.4:5080'), 'https://cdn.example/art.jpg');
});

test('Android Metro loopback hosts resolve to the emulator host while explicit forwarding wins', () => {
  const { resolveApiBaseUrl } = harness().urls;
  for (const expoHostUri of ['localhost:8081', '127.0.0.1:8081', '[::1]:8081', '0.0.0.0:8081']) {
    assert.equal(resolveApiBaseUrl({ platform: 'android', expoHostUri }), 'http://10.0.2.2:5080');
  }
  assert.equal(resolveApiBaseUrl({ platform: 'android', expoHostUri: 'localhost:8081', configuredUrl: 'http://localhost:5080' }), 'http://localhost:5080');
  assert.equal(resolveApiBaseUrl({ platform: 'ios', expoHostUri: 'localhost:8081' }), 'http://localhost:5080');
});

test('playlist envelopes, voiceIds and empty mutation responses match the Gateway', async () => {
  const { client, calls } = harness({ responses: [json({ items: [{ id: 'list', name: 'فهرست', voiceCount: 1 }] }), json({ playlist: { id: 'list', name: 'فهرست', voiceIds: ['voice'] } }), new Response(null, { status: 200 }), json({ playlist: { id: 'list', name: 'نام تازه', voiceIds: ['voice'] } }), json({ playlistId: 'new-list' }), new Response(null, { status: 200 })] });
  assert.equal((await client.api.listPlaylists())[0].id, 'list');
  assert.equal((await client.api.getPlaylist('list')).voices[0], 'voice');
  assert.equal((await client.api.renamePlaylist('list', 'نام تازه')).name, 'نام تازه');
  assert.equal((await client.api.createPlaylist('تازه')).playlistId, 'new-list');
  assert.equal(await client.api.replacePlaylistVoices('list', ['voice']), undefined);
  assert.equal(calls[2].options.method, 'PUT');
  assert.equal(calls[3].options.method, 'GET');
});

test('خطای سرویس به فارسی نمایش داده می‌شود و جزئیات فارسی اعتبارسنجی حفظ می‌شوند', () => {
  const { client } = harness();
  for (const status of [502, 503, 504]) {
    const error = new client.ApiError(status, { title: 'Engagement unavailable' });
    assert.equal(client.messageFor(error), 'سرویس موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.');
  }
  assert.equal(client.messageFor(new client.ApiError(400, { errors: { name: ['نام فهرست را بنویسید.'] } })), 'نام فهرست را بنویسید.');
  assert.equal(client.messageFor(new client.ApiError(404, { title: 'Not Found' })), 'محتوای درخواستی پیدا نشد.');
  assert.match(client.messageFor(new TypeError('Failed to fetch')), /اتصال اینترنت/);
});

test('download and store envelopes are unwrapped; missing resources become errors', async () => {
  const download = { voiceId: 'voice', status: 'Pending', requestedAt: '2026-12-30' };
  const { client } = harness({ responses: [json({ items: [download] }), json({ download }), json({ download: { ...download, status: 'Completed' } }), json({ product: { pageId: 'page', title: 'عنوان', available: false } }), json({ product: null }), json({ playlist: null })] });
  assert.equal((await client.api.listDownloads())[0].voiceId, 'voice');
  assert.equal((await client.api.requestDownload('voice')).status, 'Pending');
  assert.equal((await client.api.completeDownload('voice')).status, 'Completed');
  assert.equal((await client.api.getStoreProduct('page')).title, 'عنوان');
  await assert.rejects(client.api.getStoreProduct('missing'), { status: 404 });
  await assert.rejects(client.api.getPlaylist('missing'), { status: 404 });
});

test('saved library references resolve their own page details and retain unavailable entries', async () => {
  const { client, calls } = harness({ responses: [json({ items: [{ pageId: 'outside-first-catalog-page' }, { pageId: 'locked' }] }), json({ page: { id: 'outside-first-catalog-page', title: 'صفحه من', coverUrl: '/covers/a.jpg', subscriberCount: 8 }, voices: [], isFollowing: true }), json({ title: 'Forbidden' }, 403)] });
  const pages = await client.api.listFavorites();
  assert.equal(pages.length, 2);
  assert.equal(pages[0].title, 'صفحه من');
  assert.equal(pages[0].cover, 'http://192.168.1.4:5080/covers/a.jpg');
  assert.equal(pages[1].id, 'locked');
  assert.equal(pages[1].unavailable, true);
  assert.ok(calls[1].url.endsWith('/pages/outside-first-catalog-page'));
});

test('expired sessions refresh anonymously before protected requests and notify the app', async () => {
  const refreshed = { ...tokens(), accessToken: 'new-access', refreshToken: 'new-refresh' };
  const { client, calls } = harness({ responses: [json(refreshed), json({ username: 'tester', avatarUrl: null })] });
  const events = [];
  const unsubscribe = client.subscribeToSession((value) => events.push(value));
  await client.saveSession(tokens(Date.now() - 1000));
  await client.api.me();
  assert.ok(calls[0].url.endsWith('/refresh'));
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[1].options.headers.Authorization, 'Bearer new-access');
  assert.equal(events.at(-1).refreshToken, 'new-refresh');
  unsubscribe();
  await client.clearSession();
  assert.equal(events.length, 2);
});

test('temporary refresh failures preserve sessions; rejected refresh signs the app out', async () => {
  for (const temporary of [new TypeError('Network request failed'), json({ detail: 'unavailable' }, 503)]) {
    const { client } = harness({ responses: [temporary] });
    const events = [];
    client.subscribeToSession((value) => events.push(value));
    await client.saveSession(tokens(Date.now() - 1000));
    await assert.rejects(client.api.me());
    assert.notEqual(events.at(-1), null);
    assert.ok(await client.loadStoredSession());
  }
  const { client } = harness({ responses: [json({}, 401)] });
  const events = [];
  client.subscribeToSession((value) => events.push(value));
  await client.saveSession(tokens(Date.now() - 1000));
  await assert.rejects(client.api.me(), { status: 401 });
  assert.equal(events.at(-1), null);
  assert.equal(await client.loadStoredSession(), null);
});

test('concurrent requests share refresh, which cannot restore a logged-out session', async () => {
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const { client, calls } = harness({ responses: [() => pending, json({ avatarUrl: null }), json({ avatarUrl: null })] });
  await client.saveSession(tokens(Date.now() - 1000));
  const first = client.api.me();
  const second = client.api.me();
  release(json(tokens()));
  await Promise.all([first, second]);
  assert.equal(calls.filter((call) => call.url.endsWith('/refresh')).length, 1);
  let finish;
  const stale = harness({ responses: [() => new Promise((resolve) => { finish = resolve; })] });
  const events = [];
  stale.client.subscribeToSession((value) => events.push(value));
  await stale.client.saveSession(tokens(Date.now() - 1000));
  const request = stale.client.api.me();
  await stale.client.clearSession();
  finish(json(tokens()));
  await assert.rejects(request, { status: 401 });
  assert.equal(events.at(-1), null);
  assert.equal(await stale.client.loadStoredSession(), null);
});

test('secure storage failures keep successful logins usable in memory', async () => {
  const { client, calls } = harness({ storageFails: true, responses: [json({ avatarUrl: null })] });
  await client.saveSession(tokens());
  assert.match(client.lastStorageErrorSnapshot().message, /storage unavailable/);
  await client.api.me();
  assert.equal(calls[0].options.headers.Authorization, 'Bearer access');
});

test('logout revokes the rotated refresh token and clears local state even offline', async () => {
  const renewed = { ...tokens(), accessToken: 'renewed-access', refreshToken: 'rotated-refresh' };
  const { client, calls } = harness({ responses: [json(renewed), new Response(null, { status: 200 })] });
  await client.saveSession(tokens(Date.now() - 1000));
  await client.api.logout();
  assert.equal(JSON.parse(calls[1].options.body).refreshToken, 'rotated-refresh');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer renewed-access');
  assert.equal(await client.loadStoredSession(), null);
  const offline = harness({ responses: [new TypeError('Network request failed')] });
  await offline.client.saveSession(tokens());
  await assert.rejects(offline.client.api.logout());
  assert.equal(await offline.client.loadStoredSession(), null);
});

test('a delayed secure-storage write cannot restore the session after logout', async () => {
  let release;
  const storageWriteGate = new Promise((resolve) => { release = resolve; });
  const { client } = harness({ storageWriteGate });
  const saving = client.saveSession(tokens());
  await Promise.resolve();
  const signingOut = client.clearSession();
  release();
  await Promise.all([saving, signingOut]);
  assert.equal(await client.loadStoredSession(), null);
});

test('web multipart uploads append a Blob with its original filename', async () => {
  const { client, calls } = harness({ platform: 'web', responses: [new Response(new Blob(['image'], { type: 'image/png' })), json({ voice: { id: 'v', audioUrl: '/audio/v/playlist.m3u8', title: 'قسمت', duration: 10 }, page: { id: 'p', title: 'صفحه' }, promptFollow: false, resumePositionSeconds: 0 })] });
  const result = await client.api.scan('scan-id', { uri: 'blob:test', name: 'scan.png', type: 'image/png' });
  const form = calls[1].options.body;
  assert.equal(form.get('scanId'), 'scan-id');
  assert.equal(form.get('image').name, 'scan.png');
  assert.equal(await form.get('image').text(), 'image');
  assert.ok(result.voice.audioUrl.startsWith('http://192.168.1.4:5080/audio/'));
});

function fakeTimers() {
  const pending = new Map();
  const durations = [];
  let nextId = 0;
  return {
    pending, durations,
    setTimeout(callback, duration) {
      const id = ++nextId;
      durations.push(duration);
      pending.set(id, callback);
      return id;
    },
    clearTimeout(id) { pending.delete(id); },
    expireNext() {
      const entry = pending.entries().next().value;
      assert.ok(entry, 'Expected a pending request timeout');
      pending.delete(entry[0]);
      entry[1]();
    },
  };
}

test('voice uploads allow 120 seconds while regular requests use 20 seconds and release timers', async () => {
  const timers = fakeTimers();
  const { client, calls } = harness({ timers, responses: [json({ status: 'Healthy' }), json({ voiceId: 'voice' }, 201)] });
  await client.api.health();
  await client.api.uploadVoice('page', 'عنوان', { uri: 'file:///voice.mp3', name: 'voice.mp3', type: 'audio/mpeg' });
  assert.deepEqual(timers.durations, [20_000, 120_000]);
  assert.equal(timers.pending.size, 0);
  assert.equal(calls[0].options.signal.aborted, false);
  assert.equal(calls[1].options.signal.aborted, false);
  assert.equal(calls[1].options.method, 'POST');
});

test('an expired request aborts its fetch, reports a timeout, and releases its timer', async () => {
  const timers = fakeTimers();
  const { client, calls } = harness({ timers, responses: [(_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
  })] });
  const request = client.api.health();
  assert.equal(calls[0].options.signal.aborted, false);
  timers.expireNext();
  await assert.rejects(request, (error) => error.status === 0 && error.message.includes('بیش از حد طول کشید'));
  assert.equal(calls[0].options.signal.aborted, true);
  assert.equal(timers.pending.size, 0);
});

test('leaving a scan aborts its upload without converting cancellation to a timeout', async () => {
  const timers = fakeTimers();
  const controller = new AbortController();
  const reason = new DOMException('Scan screen closed', 'AbortError');
  let start;
  const started = new Promise(resolve => { start = resolve; });
  const { client, calls } = harness({ timers, responses: [(_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    start();
  })] });
  const request = client.api.scan('cancelled-scan', { uri: 'file:///scan.png', name: 'scan.png', type: 'image/png' }, controller.signal);
  const cancelled = assert.rejects(request, error => error === reason);
  await started;
  controller.abort(reason);
  await cancelled;
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/scans'));
  assert.equal(calls[0].options.signal.aborted, true);
  assert.equal(timers.pending.size, 0);
});

test('web scan cancellation stops reading the image before an upload is sent', async () => {
  const controller = new AbortController();
  const reason = new DOMException('Scan screen closed', 'AbortError');
  let start;
  const started = new Promise(resolve => { start = resolve; });
  const { client, calls } = harness({ platform: 'web', responses: [(_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    start();
  })] });
  const request = client.api.scan('cancelled-scan', { uri: 'blob:scan', name: 'scan.png', type: 'image/png' }, controller.signal);
  const cancelled = assert.rejects(request, error => error === reason);
  await started;
  controller.abort(reason);
  await cancelled;
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'blob:scan');
  assert.equal(calls[0].options.signal, controller.signal);
});

test('an already cancelled scan does not read its file or contact the API', async () => {
  const controller = new AbortController();
  controller.abort(new DOMException('Scan screen closed', 'AbortError'));
  const { client, calls } = harness({ platform: 'web' });
  await assert.rejects(client.api.scan('cancelled-scan', { uri: 'blob:scan', name: 'scan.png', type: 'image/png' }, controller.signal), error => error.name === 'AbortError');
  assert.equal(calls.length, 0);
});

test('وضعیت علاقه‌مندی در صفحهٔ بعدی بدون بارگذاری جزئیات صفحه‌ها پیدا می‌شود', async () => {
  const first = Array.from({ length: 50 }, (_, i) => ({ pageId: 'a' + i }));
  const { client, calls } = harness({ responses: [json({items: first}), json({items: [{pageId: 'target'}]}), json({items: []})] });
  assert.equal(await client.api.isFavorite('target'), true);
  assert.equal(await client.api.isFavorite('absent'), false);
  assert.deepEqual(calls.map(({url}) => new URL(url).pathname + new URL(url).search), [
    '/favorites?limit=50&offset=0', '/favorites?limit=50&offset=50', '/favorites?limit=50&offset=0',
  ]);
});

test('پیام اسکن بی‌نتیجه و صفحهٔ قفل‌شده با خطای عمومی تفاوت دارد', () => {
  const { client: { messageFor, ApiError } } = harness();
  assert.match(messageFor(new ApiError(404, { detail: 'No waveform matched.' })), /شناسایی نشد/);
  assert.match(messageFor(new ApiError(403, { detail: 'The page is locked.' })), /اسکن/);
  assert.doesNotMatch(messageFor(new ApiError(403, { detail: 'Forbidden' })), /اسکن/);
});

test('درخواست معطل از حساب قبلی برای حساب جدید ارسال نمی‌شود', async () => {
  let resolveFirst;
  const { client, calls } = harness({ responses: [() => new Promise(resolve => { resolveFirst = resolve; }), json({ username: 'new' })] });
  await client.saveSession(tokens());
  const pending = client.api.addFavorite('page-id');
  await client.clearSession();
  await client.saveSession({ ...tokens(), accessToken: 'current-login' });
  resolveFirst(json({}, 401));
  await assert.rejects(pending, { status: 401 });
  assert.equal((await client.api.me()).username, 'new');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.headers.Authorization, 'Bearer current-login');
});

test('نوسازی توکن در همان حساب، شناسهٔ ورود را تغییر نمی‌دهد', async () => {
  const { client } = harness({ responses: [json(tokens()), json({ username: 'same' })] });
  await client.saveSession(tokens(Date.now() - 1));
  const before = client.api.sessionGeneration();
  await client.api.me();
  assert.equal(client.api.sessionGeneration(), before);
  await client.clearSession();
  assert.notEqual(client.api.sessionGeneration(), before);
});

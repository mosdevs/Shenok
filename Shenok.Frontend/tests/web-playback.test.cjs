const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadTS, createHooks } = require('./helpers/render-harness.cjs');
const tick = () => new Promise(setImmediate);

function fixture({ nativeHls = 'maybe', mse = true } = {}) {
  const hooks = createHooks();
  const media = [], streams = [];
  class Audio {
    readyState = 0; paused = true; ended = false; duration = NaN; currentTime = 0; error = null; src = '';
    events = new Map();
    constructor() { media.push(this); }
    canPlayType() { return nativeHls; }
    addEventListener(name, listener) { this.events.set(name, listener); }
    removeEventListener(name) { this.events.delete(name); }
    pause() { this.paused = true; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    load() { this.released = true; }
  }
  class Hls {
    static isSupported() { return mse; }
    static Events = { ERROR: 'error' };
    constructor() { streams.push(this); }
    on() {}
    loadSource(url) { this.url = url; }
    attachMedia(audio) { this.audio = audio; }
    destroy() { this.destroyed = true; }
  }
  const { usePlayback } = loadTS('src/screens/usePlayback.web.ts', {
    react: hooks.React, 'expo-asset': { Asset: { fromModule: id => ({ uri: 'asset:' + id }) } }, 'hls.js': Hls,
  }, { Audio });
  return { hooks, media, streams, render: source => hooks.render(() => usePlayback(source)) };
}

test('Chromium که HLS بومی را maybe اعلام می‌کند از مسیر MSE استفاده می‌کند و منبع آزاد می‌شود', async () => {
  const f = fixture();
  f.render('https://example.test/audio/playlist.m3u8?signature=value');
  f.hooks.flushEffects(); await tick();
  assert.equal(f.streams.length, 1);
  assert.equal(f.streams[0].url, 'https://example.test/audio/playlist.m3u8?signature=value');
  assert.equal(f.streams[0].audio, f.media[0]);
  assert.equal(f.media[0].src, '');
  f.hooks.cleanup();
  assert.equal(f.streams[0].destroyed, true);
  assert.equal(f.media[0].events.size, 0);
  assert.equal(f.media[0].released, true);
});

test('مرورگر بدون MSE با پشتیبانی بومی HLS همچنان پخش می‌کند', async () => {
  const f = fixture({ mse: false, nativeHls: 'probably' });
  const url = 'https://example.test/audio/playlist.m3u8';
  f.render(url); f.hooks.flushEffects(); await tick();
  assert.equal(f.streams.length, 0);
  assert.equal(f.media[0].src, url);
  assert.equal(f.render(url).status.error, '');
  f.hooks.cleanup();
});

test('مرورگر فاقد هر دو روش HLS خطای فارسی می‌گیرد و خروج زودهنگام stream نمی‌سازد', async () => {
  const f = fixture({ mse: false, nativeHls: '' });
  const url = 'https://example.test/audio/playlist.m3u8';
  f.render(url); f.hooks.flushEffects(); await tick();
  assert.match(f.render(url).status.error, /پشتیبانی نمی‌کند/);
  f.hooks.cleanup();
  const closed = fixture();
  closed.render(url); closed.hooks.flushEffects(); closed.hooks.cleanup(); await tick();
  assert.equal(closed.streams.length, 0);
});

test('منبع MP3 معمولی بدون ساخت HLS مستقیماً در media باز می‌شود', async () => {
  const f = fixture();
  const url = 'https://example.test/spoken.mp3';
  f.render(url); f.hooks.flushEffects(); await tick();
  assert.equal(f.media[0].src, url);
  assert.equal(f.streams.length, 0);
  f.hooks.cleanup();
});

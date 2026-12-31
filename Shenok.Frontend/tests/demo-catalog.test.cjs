const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTS } = require('./helpers/render-harness.cjs');

function catalog(enabled = true) {
  const filename = path.resolve(__dirname, '../src/demo/samples.ts');
  const assets = [...fs.readFileSync(filename, 'utf8').matchAll(/require[(]'([^']+)'[)]/g)].map((match, index) => [match[1], index + 1]);
  return loadTS('src/demo/catalog.ts', Object.fromEntries(assets), { __DEV__: true, process: { env: { EXPO_PUBLIC_ENABLE_DEMO_CONTENT: String(enabled) } } });
}

test('شش ویس گفتاری محلی با جست‌وجوی فارسی و عربی و نام قسمت پیدا می‌شوند', () => {
  const { searchTestPages, findDemoPage } = catalog();
  const pages = searchTestPages('تستی');
  assert.equal(pages.length, 3);
  assert.equal(pages.flatMap((page) => page.episodes).length, 6);
  for (const page of pages) {
    assert.equal(findDemoPage(page.id), page);
    assert.ok(page.episodes.every((episode) => episode.spoken && episode.audioSource > 0 && episode.duration > 20));
  }
  assert.equal(searchTestPages('مكث')[0].id, 'demo-test-playback');
  assert.equal(searchTestPages('  جابه جایی   سرعت ')[0].id, 'demo-test-controls');
  assert.equal(searchTestPages('صدای آزمایشی چهار')[0].id, 'demo-test-controls');
  assert.equal(searchTestPages('عنوانی که وجود ندارد').length, 0);
});

test('غیرفعال‌کردن نمونه‌ها نتیجهٔ محلی یا مسیر بازکردن نمونه در خروجی واقعی باقی نمی‌گذارد', () => {
  const { searchTestPages, findDemoPage, demoPages, testPages } = catalog(false);
  assert.deepEqual(demoPages, []);
  assert.deepEqual(testPages, []);
  assert.deepEqual(searchTestPages('تستی'), []);
  assert.equal(findDemoPage('demo-test-playback'), undefined);
});

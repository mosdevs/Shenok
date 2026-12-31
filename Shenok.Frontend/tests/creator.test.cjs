const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

const pageId = '00000000-0000-4012-9000-000000000001';
const voiceId = '00000000-0000-4012-9000-000000000002';
const waveformId = '00000000-0000-4012-9000-000000000003';
const waveform = { waveformId, layoutVersion: 1, bars: Array.from({ length: 24 }, (_, i) => i % 8) };
const ui = Object.fromEntries(['ActionButton', 'Card', 'Field', 'InlineMessage', 'SectionTitle', 'ScreenHeader'].map(n => [n, n]));
function creator(api, asset = { uri: 'file:///song.mp3', name: 'song.mp3', size: 4000 }) {
  const hooks = createHooks();
  const { CreatorScreen } = loadTS('src/screens/CreatorScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../components/WaveformCard': { WaveformCard: 'WaveformCard' },
    'expo-document-picker': { getDocumentAsync: async () => ({ canceled: false, assets: [asset] }) },
    '../api/client': { api, messageFor: e => e.message },
  });
  const render = () => hooks.render(CreatorScreen, { onBack() {} });
  const get = label => findAll(render(), n => n.props.label === label || n.props.accessibilityLabel === label)[0]?.props;
  return {
    render, get,
    field: (name, value) => get(name).onChangeText(value),
    press(label) {
      const button = get(label);
      assert.ok(button && !button.disabled, label);
      return button.onPress();
    },
  };
}

test('سازنده پیش‌نویس را می‌سازد، صدا بارگذاری می‌کند و کارت را به مقصد درست متصل می‌کند', async () => {
  const requests = [];
  const app = creator({
    createPage: async data => { requests.push(data); return {pageId}; },
    updatePage: async (id, data) => { requests.push({id, ...data}); },
    uploadVoice: async (id, title, asset) => { requests.push({id, title, asset}); return {voiceId, title}; },
    getPage: async () => ({voices: [{id: voiceId, title: 'قسمت اول', duration: 62}]}),
    registerWaveform: async body => { requests.push(body); return {...waveform, ...body}; },
    revokeWaveform: async id => { requests.push({revoke: id}); },
    publishPage: async id => { requests.push({publish: id}); },
    archivePage: async id => { requests.push({archive: id}); },
  });
  app.field('عنوان صفحه', '  شنوک  ');
  app.field('نشانی تصویر جلد', 'نشانی نامعتبر');
  await app.press('ایجاد پیش‌نویس');
  assert.deepEqual(requests, []);
  app.field('نشانی تصویر جلد', 'https://example.test/cover.jpg');
  await app.press('ایجاد پیش‌نویس');
  assert.equal(requests[0].title, 'شنوک');
  assert.equal(app.get('انتشار صفحه').disabled, true);
  app.field('توضیحات', 'دربارهٔ صدا');
  await app.press('ذخیرهٔ مشخصات صفحه');
  assert.deepEqual(requests[1], {id: pageId, title: 'شنوک', description: 'دربارهٔ صدا', coverImageUrl: 'https://example.test/cover.jpg'});
  app.field('عنوان قسمت', 'قسمت اول');
  await app.press('انتخاب فایل صوتی');
  await app.press('بارگذاری فایل');
  assert.deepEqual(requests[2], {id: pageId, title: 'قسمت اول', asset: {uri: 'file:///song.mp3', name: 'song.mp3', type: 'audio/mpeg'}});
  await app.press('ثبت موج برای قسمت انتخابی');
  assert.deepEqual(requests[3], {targetType: 'Voice', targetId: voiceId});
  assert.equal(findAll(app.render(), n => n.type === 'WaveformCard').length, 1);
  app.press('ابطال کارت'); app.press('انصراف');
  assert.equal(requests.length, 4);
  app.press('ابطال کارت'); await app.press('تأیید ابطال کارت');
  assert.equal(findAll(app.render(), n => n.type === 'WaveformCard').length, 0);
  await app.press('ثبت موج برای صفحه');
  await app.press('انتشار صفحه');
  app.press('بایگانی صفحه');
  assert.equal(requests.length, 7);
  await app.press('تأیید بایگانی صفحه');
  assert.deepEqual(requests.slice(4), [{revoke: waveformId}, {targetType: 'Page', targetId: pageId}, {publish: pageId}, {archive: pageId}]);
});

test('باز کردن صفحهٔ موجود، توضیحات دریافت‌نشده را پاک نمی‌کند و ترتیب را با شناسه‌ها می‌فرستد', async () => {
  const secondId = '00000000-0000-4012-9000-000000000004';
  let order;
  const app = creator({
    getPage: async id => ({page: {id, title: 'صفحه'}, voices: [{id: voiceId, title: 'یک'}, {id: secondId, title: 'دو'}]}),
    reorderPageVoices: async (id, ids) => { order = {id, ids}; },
  }, { name: 'large.wav', size: 100 * 1024 * 1024 + 1, uri: 'file:///large.wav' });
  app.press('باز کردن صفحه با شناسه');
  assert.equal(app.get('باز کردن صفحه').disabled, true);
  app.field('شناسهٔ صفحه', pageId);
  await app.press('باز کردن صفحه');
  assert.equal(app.get('ذخیرهٔ مشخصات صفحه'), undefined);
  await app.press('انتخاب فایل صوتی');
  assert.equal(app.get('بارگذاری فایل').disabled, true);
  app.press('انتقال یک به پایین');
  await app.press('ذخیرهٔ ترتیب قسمت‌ها');
  assert.deepEqual(order, {id: pageId, ids: [secondId, voiceId]});
});

test('کارت شنوک ۲۴ میله و نشان مرجع چپ‌به‌راست را مطابق نسخهٔ یک ترسیم می‌کند', () => {
  const hooks = createHooks();
  const { WaveformCard } = loadTS('src/components/WaveformCard.tsx', {
    react: hooks.React, 'react-native': native, './ui': ui,
    './saveWaveform': { saveWaveform: async () => {} },
    'react-native-svg': { __esModule: true, default: 'Svg', Rect: 'Rect' },
  });
  const card = hooks.render(WaveformCard, {waveform});
  assert.equal(card.props.style.direction, 'ltr');
  assert.equal(findAll(card, n => n.type === 'Svg')[0].props.viewBox, '0 0 107 40');
  const shapes = findAll(card, n => n.type === 'Rect').map(({props: {x, y, width, height}}) => [x,y,width,height]);
  assert.equal(shapes.length, 29);
  assert.deepEqual(shapes.shift(), [0, 0, 107, 40]);
  assert.deepEqual(shapes.slice(0, 5), [[4,4,24,24], [7,7,18,18], [10,10,12,12], [20,22,2,2], [32,32,2,4]]);
  assert.deepEqual(shapes.at(-1), [101,4,2,32]);
  for (const invalid of [{layoutVersion: 2}, {bars: []}, {bars: new Array(24).fill(8)}]) {
    assert.equal(hooks.render(WaveformCard, {waveform: {...waveform, ...invalid}}).type, 'InlineMessage');
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { loadTS } = require('./helpers/render-harness.cjs');
const { captureRect, findWaveformCandidate, guideRect, sampleGuide, stableCandidate } = loadTS('src/scanning/waveformCandidate.ts');
const { encodeGuidePng } = loadTS('src/scanning/pixelPng.ts');

// هندسه از قرارداد عمومی layout v1؛ هیچ رمزگشایی شناسه در کلاینت انجام نمی‌شود.
function card({ width = 428, height = 160, left = 0, top = 0, scale = 4, anchor = true, bars = true, rotate = false } = {}) {
  const data = new Uint8Array(width * height * 4); data.fill(255);
  function ink(x, y) {
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const sx = left + x * scale + dx; const sy = top + y * scale + dy;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
      const pixel = ((rotate ? height - 1 - sy : sy) * width + (rotate ? width - 1 - sx : sx)) * 4;
      data[pixel] = data[pixel + 1] = data[pixel + 2] = 0;
    }
  }
  if (anchor) for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const ring = Math.min(x, y, 23 - x, 23 - y); if (ring <= 2 || ring >= 6 || (x >= 16 && x <= 17 && y >= 18 && y <= 19)) ink(x + 4, y + 4); }
  if (bars) for (let bar = 0; bar < 24; bar++) { const h = (bar % 8 + 1) * 4; for (let y = 36 - h; y < 36; y++) for (let x = 32 + bar * 3; x < 34 + bar * 3; x++) ink(x, y); }
  return { width, height, data };
}

test('کارت دارای anchor و ۲۴ میله در دو جهت افقی candidate می‌شود', () => {
  for (const rotate of [false, true]) assert.ok(findWaveformCandidate(card({ rotate })), 'layout v1 باید تشخیص داده شود');
});

test('عکس خالی، تاریک، نشان بدون میله و میله بدون نشان ارسال‌پذیر نمی‌شوند', () => {
  const blank = card({ anchor: false, bars: false });
  const black = { ...blank, data: new Uint8Array(blank.data.length) };
  for (const frame of [blank, black, card({ bars: false }), card({ anchor: false })]) assert.equal(findWaveformCandidate(frame), null);
});

test('نگاشت کادر cover قسمت‌های cropشدهٔ پیش‌نمایش را درست حساب می‌کند', () => {
  const guide = guideRect({ width: 350, height: 350 });
  assert.ok(Math.abs(guide.width / guide.height - 107 / 40) < 0.001);
  const rect = captureRect({ width: 1600, height: 900 }, { width: 350, height: 350 });
  assert.ok(rect.x > 350 && rect.x + rect.width < 1250);
  assert.ok(Math.abs(rect.width / rect.height - 107 / 40) < 0.001);
});

test('کارت بیرون کادر پیش‌نمایش candidate نمی‌شود', () => {
  const frame = card({ width: 1200, height: 900, left: 0, top: 0, scale: 2 });
  assert.equal(findWaveformCandidate(sampleGuide(frame, { width: 350, height: 350 })), null);
});

test('ثبات دو فریم فقط تغییر محدود fingerprint بصری را می‌پذیرد', () => {
  const candidate = findWaveformCandidate(card());
  assert.equal(stableCandidate(null, candidate), false);
  assert.equal(stableCandidate(candidate, candidate), true);
  assert.equal(stableCandidate(candidate, { score: 1, signature: '9'.repeat(24) }), false);
});

test('PNG کادر دقیقاً با پیکسل‌های ROI و بدون EXIF/پیکسل اضافه ساخته می‌شود', () => {
  const frame = card();
  const output = encodeGuidePng(frame);
  assert.deepEqual([...output.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = []; let offset = 8; const parts = [];
  while (offset < output.length) {
    const view = new DataView(output.buffer, output.byteOffset + offset); const length = view.getUint32(0);
    const type = Buffer.from(output.subarray(offset + 4, offset + 8)).toString('ascii'); chunks.push(type);
    if (type === 'IHDR') { assert.equal(view.getUint32(8), frame.width); assert.equal(view.getUint32(12), frame.height); }
    if (type === 'IDAT') parts.push(output.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND']);
  const raw = zlib.inflateSync(Buffer.concat(parts));
  for (let y = 0; y < frame.height; y++) {
    assert.equal(raw[y * (frame.width * 4 + 1)], 0);
    assert.deepEqual([...raw.subarray(y * (frame.width * 4 + 1) + 1, (y + 1) * (frame.width * 4 + 1))], [...frame.data.subarray(y * frame.width * 4, (y + 1) * frame.width * 4)]);
  }
});

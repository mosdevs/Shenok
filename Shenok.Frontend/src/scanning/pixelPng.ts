import type { PixelFrame } from './waveformCandidate';

// Minimal lossless PNG writer. The cropped guide has no camera EXIF or pixels outside it.
export function encodeGuidePng(frame: PixelFrame): Uint8Array {
  const { width, height, data } = frame;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 1_000_000 || data.length < width * height * 4) throw new Error('اندازهٔ تصویر کارت معتبر نیست.');
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) for (let x = 0; x < width * 4; x++) raw[y * (width * 4 + 1) + 1 + x] = data[y * width * 4 + x];
  const compressed: number[] = [0x78, 0x01];
  for (let start = 0; start < raw.length; start += 65535) {
    const length = Math.min(65535, raw.length - start);
    compressed.push(start + length === raw.length ? 1 : 0, length & 255, length >> 8, (~length) & 255, ((~length) >> 8) & 255);
    for (let index = start; index < start + length; index++) compressed.push(raw[index]);
  }
  let a = 1; let b = 0;
  for (const byte of raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  compressed.push(b >> 8, b & 255, a >> 8, a & 255);
  function chunk(type: string, bytes: ArrayLike<number>) {
    const output = new Uint8Array(bytes.length + 12);
    const view = new DataView(output.buffer); view.setUint32(0, bytes.length);
    for (let index = 0; index < 4; index++) output[4 + index] = type.charCodeAt(index);
    for (let index = 0; index < bytes.length; index++) output[8 + index] = bytes[index];
    let crc = 0xffffffff;
    for (let index = 4; index < output.length - 4; index++) { crc ^= output[index]; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
    view.setUint32(output.length - 4, (crc ^ 0xffffffff) >>> 0);
    return output;
  }
  const header = new Uint8Array(13); const view = new DataView(header.buffer); view.setUint32(0, width); view.setUint32(4, height); header[8] = 8; header[9] = 6;
  const chunks = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', compressed), chunk('IEND', [])];
  const output = new Uint8Array(chunks.reduce((total, item) => total + item.length, 0));
  let at = 0; for (const item of chunks) { output.set(item, at); at += item.length; }
  return output;
}

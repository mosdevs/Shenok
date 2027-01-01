import { File, Paths } from 'expo-file-system';
import { decode } from 'jpeg-js';
import type { PixelFrame } from './waveformCandidate';
import { encodeGuidePng } from './pixelPng';

export type CapturedFrame = { uri: string; base64?: string; width: number; height: number };
export async function readFrame(photo: CapturedFrame): Promise<PixelFrame> {
  if (!photo.base64) throw new Error('فریم دوربین برای بررسی آماده نشد. دوباره شروع کنید.');
  const input = photo.base64.replace(/^data:image\/[^;]+;base64,/, '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const output = new Uint8Array(Math.floor(input.length * 3 / 4));
  let bits = 0; let value = 0; let length = 0;
  for (let index = 0; index < input.length; index++) {
    const digit = alphabet.indexOf(input[index]);
    if (digit < 0) continue;
    value = (value << 6) | digit; bits += 6;
    if (bits >= 8) { bits -= 8; output[length++] = (value >> bits) & 255; }
  }
  // The camera is configured below 2MP; fail closed if a device ignores that size.
  return decode(output.subarray(0, length), { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 4, maxMemoryUsageInMB: 64 });
}
export async function releaseFrame(uri: string): Promise<void> {
  if (!uri.startsWith('file:')) return;
  try { const file = new File(uri); if (file.exists) file.delete(); } catch { /* A discarded frame may already have been removed by the camera cache. */ }
}
export async function saveGuide(frame: PixelFrame, id: string): Promise<string> {
  const file = new File(Paths.cache, 'shenok-scan-' + id + '.png');
  await file.write(encodeGuidePng(frame));
  return file.uri;
}

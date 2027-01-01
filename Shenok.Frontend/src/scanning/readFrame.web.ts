import type { PixelFrame } from './waveformCandidate';
import type { CapturedFrame } from './readFrame';
import { encodeGuidePng } from './pixelPng';

export async function readFrame(photo: CapturedFrame): Promise<PixelFrame> {
  const image = new Image();
  const source = photo.uri.startsWith('data:') || photo.uri.startsWith('blob:') ? photo.uri : 'data:image/jpeg;base64,' + (photo.base64 || photo.uri);
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('خواندن فریم دوربین انجام نشد.')); image.src = source; });
  const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('این مرورگر از بررسی زندهٔ تصویر پشتیبانی نمی‌کند.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return { width: pixels.width, height: pixels.height, data: pixels.data };
}
export async function releaseFrame(uri: string): Promise<void> { if (uri.startsWith('blob:')) URL.revokeObjectURL(uri); }
export async function saveGuide(frame: PixelFrame, _id: string): Promise<string> {
  return URL.createObjectURL(new Blob([encodeGuidePng(frame) as Uint8Array<ArrayBuffer>], { type: 'image/png' }));
}

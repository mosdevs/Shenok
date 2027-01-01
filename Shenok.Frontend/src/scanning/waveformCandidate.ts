// این بررسی فقط وجود هندسهٔ کارت را می‌سنجد. کد موج و مجوز پخش در سرور خوانده می‌شوند.
export type PixelFrame = { width: number; height: number; data: ArrayLike<number> };
export type GuideLayout = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Candidate = { signature: string; score: number };
export const CARD_ASPECT = 107 / 40;

export function guideRect(layout: GuideLayout): Rect {
  const width = layout.width * 0.88;
  const height = width / CARD_ASPECT;
  return { x: (layout.width - width) / 2, y: (layout.height - height) / 2, width, height };
}

/** CameraView uses cover. Map the visible guide back into the oriented capture. */
export function captureRect(frame: Pick<PixelFrame, 'width' | 'height'>, layout: GuideLayout): Rect {
  if (frame.width <= 0 || frame.height <= 0 || layout.width <= 0 || layout.height <= 0) throw new Error('اندازهٔ کادر دوربین معتبر نیست.');
  const guide = guideRect(layout);
  const scale = Math.max(layout.width / frame.width, layout.height / frame.height);
  const visibleWidth = layout.width / scale;
  const visibleHeight = layout.height / scale;
  return {
    x: (frame.width - visibleWidth) / 2 + guide.x / scale,
    y: (frame.height - visibleHeight) / 2 + guide.y / scale,
    width: guide.width / scale, height: guide.height / scale,
  };
}

export function sampleGuide(frame: PixelFrame, layout: GuideLayout): PixelFrame {
  const crop = captureRect(frame, layout);
  const width = 428;
  const height = 160;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sx = Math.min(frame.width - 1, Math.max(0, Math.floor(crop.x + (x + 0.5) * crop.width / width)));
    const sy = Math.min(frame.height - 1, Math.max(0, Math.floor(crop.y + (y + 0.5) * crop.height / height)));
    const from = (sy * frame.width + sx) * 4;
    const to = (y * width + x) * 4;
    data[to] = frame.data[from]; data[to + 1] = frame.data[from + 1]; data[to + 2] = frame.data[from + 2]; data[to + 3] = 255;
  }
  return { width, height, data };
}

const probes: readonly [number, number, boolean][] = [
  [1, 1, true], [12, 1, true], [22, 1, true], [1, 12, true], [22, 12, true],
  [1, 22, true], [12, 22, true], [22, 22, true], [12, 12, true],
  [4, 8, false], [8, 4, false], [19, 8, false], [8, 19, false],
];
function anchorInk(x: number, y: number) {
  const ring = Math.min(x, y, 23 - x, 23 - y);
  return ring <= 2 || (x >= 16 && x <= 17 && y >= 18 && y <= 19) || ring >= 6;
}

export function findWaveformCandidate(frame: PixelFrame): Candidate | null {
  const { width, height, data } = frame;
  if (width < 160 || height < 60 || data.length < width * height * 4) return null;
  const gray = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
    histogram[gray[i]]++;
  }
  function percentile(ratio: number) {
    let sum = 0;
    for (let value = 0; value < 256; value++) { sum += histogram[value]; if (sum >= gray.length * ratio) return value; }
    return 255;
  }
  const dark = percentile(0.08);
  const light = percentile(0.88);
  if (light - dark < 65) return null;
  const threshold = dark + (light - dark) * 0.38;
  // Only a candidate gate, so mild perspective/noise can pass to the authoritative decoder.
  for (const rotated of [false, true]) {
    function ink(x: number, y: number) {
      const ix = Math.round(x); const iy = Math.round(y);
      if (ix < 0 || iy < 0 || ix >= width || iy >= height) return false;
      return gray[rotated ? (height - 1 - iy) * width + width - 1 - ix : iy * width + ix] < threshold;
    }
    for (let size = Math.max(20, Math.round(width * 0.125)); size <= Math.min(height * 0.84, width * 0.25); size += 2) {
      const unit = size / 24;
      const step = Math.max(1, Math.floor(unit / 2));
      for (let top = 0; top <= height - size - 3; top += step) for (let left = 0; left <= width * 0.32; left += step) {
        // The entire lane must fit in the guide; patterns outside it never upload.
        if (left + unit * 99 > width || top + unit * 32 > height) continue;
        let matchedProbes = 0;
        for (const [px, py, expected] of probes) if (ink(left + (px + 0.5) * unit, top + (py + 0.5) * unit) === expected) matchedProbes++;
        if (matchedProbes < probes.length - 1) continue;
        let matches = 0;
        for (let y = 0; y < 24; y += 2) for (let x = 0; x < 24; x += 2) if (ink(left + (x + 0.5) * unit, top + (y + 0.5) * unit) === anchorInk(x, y)) matches++;
        const score = matches / 144;
        if (score < 0.84) continue;
        let bars = 0; let gaps = 0;
        const marks: number[] = [];
        for (let index = 0; index < 24; index++) {
          const x = left + (29 + index * 3) * unit;
          const baseline = top + 30 * unit;
          if (ink(x, baseline)) bars++;
          if (!ink(x + 1.6 * unit, baseline)) gaps++;
          // Coarse visual fingerprint for stability; it is never a decoded waveform code.
          marks.push([8, 16, 24].reduce((value, level, bit) => value | (Number(ink(x, top + level * unit)) << bit), 0));
        }
        if (bars >= 21 && gaps >= 19) return { signature: marks.join(''), score };
      }
    }
  }
  return null;
}

export function stableCandidate(previous: Candidate | null, current: Candidate): boolean {
  if (!previous || previous.signature.length !== current.signature.length) return false;
  let changed = 0;
  for (let index = 0; index < current.signature.length; index++) if (previous.signature[index] !== current.signature[index]) changed++;
  return changed <= 2;
}

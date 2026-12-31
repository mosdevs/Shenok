import React, { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import type { RegisteredWaveform } from '../api/types';
import { ActionButton, InlineMessage } from './ui';
import { saveWaveform } from './saveWaveform';

// واحدهای LayoutV1Geometry در سرویس تشخیص مستقل از جهت متن فارسی‌اند.
const cardWidth = 107;
const cardHeight = 40;
const exportScale = 10;

function renderPng(svg: Svg): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('زمان ساخت تصویر به پایان رسید.')), 10000);
    svg.toDataURL((data) => {
      clearTimeout(timer);
      if (data) resolve(data);
      else reject(new Error('تصویر کارت ساخته نشد.'));
    }, { width: cardWidth * exportScale, height: cardHeight * exportScale });
  });
}

export function WaveformCard({ waveform }: { waveform: RegisteredWaveform }) {
  const { layoutVersion, bars, waveformId } = waveform;
  const svg = useRef<Svg>(null);
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (layoutVersion !== 1 || !Array.isArray(bars) || bars.length !== 24 ||
    bars.some(level => !Number.isInteger(level) || level < 0 || level > 7)) {
    return <InlineMessage error message="نمایش طرح این کارت با نسخهٔ فعلی شنوک ممکن نیست." />;
  }
  async function save() {
    if (!svg.current || busy) return;
    setBusy(true); setError('');
    try { await saveWaveform(waveformId, await renderPng(svg.current)); }
    catch { setError('ذخیرهٔ تصویر کارت ممکن نشد. دوباره تلاش کنید.'); }
    finally { setBusy(false); }
  }
  return <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 10, direction: 'ltr' }}
    onLayout={e => setScale(Math.max(1, Math.floor(e.nativeEvent.layout.width / cardWidth)))}>
    <View accessible accessibilityLabel="موج ثبت‌شدهٔ کارت صوتی" accessibilityRole="image"
      style={{ direction: 'ltr', width: cardWidth * scale, height: cardHeight * scale }}>
      <Svg ref={svg} width={cardWidth * scale} height={cardHeight * scale} viewBox="0 0 107 40">
        <Rect x={0} y={0} width={cardWidth} height={cardHeight} fill="white" />
        <Rect x={4} y={4} width={24} height={24} fill="black" />
        <Rect x={7} y={7} width={18} height={18} fill="white" />
        <Rect x={10} y={10} width={12} height={12} fill="black" />
        <Rect x={20} y={22} width={2} height={2} fill="black" />
        {bars.map((level, index) => {
          const height = (level + 1) * 4;
          return <Rect key={index} x={32 + index * 3} y={36 - height} width={2} height={height} rx={1} ry={1} fill="black" />;
        })}
      </Svg>
    </View>
    <ActionButton label={Platform.OS === 'web' ? 'ذخیرهٔ تصویر کارت' : 'ذخیره یا اشتراک کارت'} variant="secondary" onPress={save} loading={busy} style={{ alignSelf: 'stretch' }} />
    {error ? <InlineMessage error message={error} /> : null}
  </View>;
}

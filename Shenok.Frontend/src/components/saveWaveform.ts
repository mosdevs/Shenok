import { EncodingType, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

export async function saveWaveform(id: string, base64: string) {
  if (!await isAvailableAsync()) throw new Error('امکان اشتراک‌گذاری در این دستگاه وجود ندارد.');
  const image = new File(Paths.cache, 'shenok-' + id + '.png');
  await image.write(base64, { encoding: EncodingType.Base64 });
  await shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'ذخیره یا اشتراک کارت صوتی' });
}

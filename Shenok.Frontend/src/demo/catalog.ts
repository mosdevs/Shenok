import type { ImageSourcePropType } from 'react-native';

export type DemoEpisode = {
  id: string;
  title: string;
  description: string;
  duration: number;
  audioSource: number;
  spoken?: boolean;
};

export type DemoPage = {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  creator: string;
  description: string;
  cover: ImageSourcePropType;
  episodes: readonly DemoEpisode[];
};

// Metro می‌تواند وابستگی به فایل‌های نمونه را در بستهٔ نهایی حذف کند.
const samples: typeof import('./samples') | null = process.env.EXPO_PUBLIC_ENABLE_DEMO_CONTENT === 'true'
  || (__DEV__ && process.env.EXPO_PUBLIC_ENABLE_DEMO_CONTENT !== 'false') ? require('./samples') : null;
export const DEMO_CONTENT_ENABLED = samples !== null;
export const testPages: readonly DemoPage[] = samples?.testPages ?? [];
export const demoPages: readonly DemoPage[] = samples?.demoPages ?? [];

export function searchTestPages(query: string): readonly DemoPage[] {
  if (!DEMO_CONTENT_ENABLED) return [];
  const normalize = (value: string) => value.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u200e]/g, ' ').replace(/\s+/g, ' ').trim().toLocaleLowerCase('fa');
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return [...testPages, ...demoPages.filter(page => !testPages.includes(page))].filter((page) => {
    const text = normalize([page.title, page.subtitle, page.category, page.creator, page.description, testPages.includes(page) ? 'تستی آزمایش آزمون ویس گفتار فارسی پلیر' : page.id === 'demo-quiet-beginning' ? 'موسیقی بی‌کلام' : '', ...page.episodes.map((episode) => `${episode.title} ${episode.description}`)].join(' '));
    return words.every((word) => text.includes(word));
  });
}

export function findDemoPage(id: string): DemoPage | undefined {
  return DEMO_CONTENT_ENABLED ? demoPages.find((page) => page.id === id) : undefined;
}

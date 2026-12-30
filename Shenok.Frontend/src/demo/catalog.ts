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

// Demo content is bundled for local UI testing, never a fallback for API data.
// Release builds require an explicit opt-in; local development shows it by default.
export const DEMO_CONTENT_ENABLED = process.env.EXPO_PUBLIC_ENABLE_DEMO_CONTENT === 'true'
  || (__DEV__ && process.env.EXPO_PUBLIC_ENABLE_DEMO_CONTENT !== 'false');

export const testPages: readonly DemoPage[] = [
  {
    id: 'demo-test-playback', title: 'آزمون محلی پخش و مکث', subtitle: 'دو ویس گفتاری برای امتحان شروع، مکث و ادامهٔ پخش',
    category: 'آزمایش پلیر', creator: 'آزمایشگاه شنوک', cover: require('../../assets/demo/quiet-beginning.png'),
    description: 'دو گفتار فارسی کوتاه با شمارش و راهنمای تست. صدای رباتیک با تبدیل متن تألیفی به گفتار ساخته شده است. برای یافتن این مجموعه، «آزمون»، «تستی» یا «مکث» را جست‌وجو کنید. این فایل‌ها محلی‌اند و به آمار سرور اضافه نمی‌شوند.',
    episodes: [
      { id: 'demo-test-start', title: 'صدای آزمایشی یک؛ شروع پخش', description: 'شنیدن شمارش، حرکت زمان و امتحان بلندگو یا هدفون.', duration: 23.262, audioSource: require('../../assets/demo/test-playback-start.mp3'), spoken: true },
      { id: 'demo-test-pause', title: 'صدای آزمایشی دو؛ مکث و ادامه', description: 'مکث میان شمارش و ادامه از همان لحظه.', duration: 26.951, audioSource: require('../../assets/demo/test-playback-pause.mp3'), spoken: true },
    ],
  },
  {
    id: 'demo-test-controls', title: 'آزمون محلی جابه‌جایی و سرعت', subtitle: 'جلو و عقب رفتن پانزده‌ثانیه‌ای و تغییر سرعت گفتار',
    category: 'آزمایش پلیر', creator: 'آزمایشگاه شنوک', cover: require('../../assets/demo/city-after-rain.png'),
    description: 'دو ویس تستی با طول کافی برای آزمون دکمه‌های جلو و عقب و سرعت‌های مختلف. به نشانگر زمان و تغییر ریتم شمارش توجه کنید. این نمونهٔ محلی، ذخیرهٔ پیشرفت روی سرور را آزمایش نمی‌کند.',
    episodes: [
      { id: 'demo-test-seek', title: 'صدای آزمایشی سه؛ رفتن به جلو و عقب', description: 'نشانه‌های آغاز، میانه و پایان برای تشخیص جابه‌جایی.', duration: 34.74, audioSource: require('../../assets/demo/test-playback-seek.mp3'), spoken: true },
      { id: 'demo-test-speed', title: 'صدای آزمایشی چهار؛ تغییر سرعت', description: 'مقایسهٔ ریتم شمارش در سرعت عادی، یک‌وربع و یک‌ونیم.', duration: 30.939, audioSource: require('../../assets/demo/test-playback-speed.mp3'), spoken: true },
    ],
  },
  {
    id: 'demo-test-replay', title: 'آزمون محلی پایان و تکرار', subtitle: 'رسیدن به پایان، پخش دوباره و بررسی نوار زمان',
    category: 'آزمایش پلیر', creator: 'آزمایشگاه شنوک', cover: require('../../assets/demo/garden-notes.png'),
    description: 'دو گفتار تستی برای رسیدن به پایان و شروع دوباره. ویس بلندتر فرصت بیشتری برای بررسی کنترل‌ها می‌دهد. راهنمای ادامهٔ شنیدن در متن ویس، مخصوص نسخهٔ منتشرشدهٔ سرور است؛ پیشرفت این نمونهٔ محلی روی سرور ثبت نمی‌شود.',
    episodes: [
      { id: 'demo-test-replay-short', title: 'صدای آزمایشی پنج؛ پایان و پخش دوباره', description: 'اجازه دهید فایل تمام شود، سپس دوباره پخش کنید.', duration: 21.073, audioSource: require('../../assets/demo/test-playback-replay.mp3'), spoken: true },
      { id: 'demo-test-long', title: 'صدای آزمایشی شش؛ ادامه شنیدن', description: 'ویس بلندتر برای ترکیب مکث، جابه‌جایی و تغییر سرعت.', duration: 42.545, audioSource: require('../../assets/demo/test-playback-long.mp3'), spoken: true },
    ],
  },
];

export const demoPages: readonly DemoPage[] = [
  {
    id: 'demo-quiet-beginning',
    title: 'آغاز آرام',
    subtitle: 'یک مکث کوتاه در میان شلوغی روز',
    category: 'آرامش و تمرکز',
    creator: 'استودیو نمونه شنوک',
    description: 'مجموعه‌ای کوتاه از نغمه‌های آرام و صداهای مینیمال برای یک شروع آهسته. این صفحهٔ نمونه دو قطعهٔ بی‌کلام دارد؛ هدف آن تجربهٔ پخش، مکث، تغییر سرعت و جابه‌جایی در صداست.',
    cover: require('../../assets/demo/quiet-beginning.png'),
    episodes: [
      { id: 'demo-quiet-beginning-1', title: 'نور پشت پنجره', description: 'آکوردهای نرم و کشیده با بافتی سبک؛ یک شروع آرام و بی‌کلام.', duration: 30, audioSource: require('../../assets/demo/quiet-beginning.mp3') },
      { id: 'demo-quiet-beginning-2', title: 'فاصلهٔ دو نفس', description: 'بافت صوتی آرام با فراز و فرود آهسته برای آزمایش تکرار و کنترل سرعت.', duration: 24, audioSource: require('../../assets/demo/slow-breath.mp3') },
    ],
  },
  {
    id: 'demo-city-after-rain',
    title: 'شهر بعد از باران',
    subtitle: 'قدم‌زدن در کوچه‌های خیس و روشن',
    category: 'صداهای محیط',
    creator: 'استودیو نمونه شنوک',
    description: 'یک سفر صوتی خیالی در شهر، از قطره‌های باران تا صدای دور یک ایستگاه. صداها به‌صورت مصنوعی برای این نسخه ساخته شده‌اند و ضبط میدانی یا روایت گفتاری نیستند.',
    cover: require('../../assets/demo/city-after-rain.png'),
    episodes: [
      { id: 'demo-city-after-rain-1', title: 'باران روی سنگفرش', description: 'قطره‌های پراکنده، باران ملایم و زمزمه‌ای دور در پس‌زمینه.', duration: 32, audioSource: require('../../assets/demo/city-after-rain.mp3') },
      { id: 'demo-city-after-rain-2', title: 'ایستگاه عصر', description: 'بافت صوتی شهری با حرکت آهسته و زمزمه‌ای دور؛ یک نمونهٔ کوتاه محیطی.', duration: 26, audioSource: require('../../assets/demo/evening-platform.mp3') },
    ],
  },
  {
    id: 'demo-garden-notes',
    title: 'یادداشت‌های باغ',
    subtitle: 'چند لحظه کنار برگ‌ها و نسیم',
    category: 'طبیعت و استراحت',
    creator: 'استودیو نمونه شنوک',
    description: 'چند لحظه خیال‌پردازی در یک باغ کوچک؛ خش‌خش نرم برگ‌ها و آواهای کوتاه پرنده‌مانند. هر دو قطعهٔ این صفحه با ترکیب صدا تولید شده‌اند و برای تست تجربهٔ شنیدن در برنامه هستند.',
    cover: require('../../assets/demo/garden-notes.png'),
    episodes: [
      { id: 'demo-garden-notes-1', title: 'نسیم لابه‌لای برگ‌ها', description: 'نسیمی نرم با آواهای کوتاه و روشن، مناسب آزمایش هدفون و بلندگو.', duration: 28, audioSource: require('../../assets/demo/garden-notes.mp3') },
      { id: 'demo-garden-notes-2', title: 'صبح زیر سایه‌بان', description: 'ترکیبی سبک از صدای برگ و آوازهای مصنوعی پرنده‌مانند.', duration: 22, audioSource: require('../../assets/demo/morning-canopy.mp3') },
    ],
  },
  ...testPages,
];

export function searchTestPages(query: string): readonly DemoPage[] {
  if (!DEMO_CONTENT_ENABLED) return [];
  const normalize = (value: string) => value.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u200e]/g, ' ').replace(/\s+/g, ' ').trim().toLocaleLowerCase('fa');
  const words = normalize(query).split(' ').filter(Boolean);
  return testPages.filter((page) => {
    const text = normalize([page.title, page.subtitle, page.description, 'تستی آزمایش آزمون ویس گفتار فارسی پلیر', ...page.episodes.map((episode) => `${episode.title} ${episode.description}`)].join(' '));
    return words.every((word) => text.includes(word));
  });
}

export function findDemoPage(id: string): DemoPage | undefined {
  return DEMO_CONTENT_ENABLED ? demoPages.find((page) => page.id === id) : undefined;
}

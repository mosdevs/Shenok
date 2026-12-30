const fs = require('node:fs');
const path = require('node:path');

const baseUrl = new URL(process.env.SHENOK_API_BASE_URL || 'http://localhost:5080');
if (!['localhost', '127.0.0.1', '[::1]'].includes(baseUrl.hostname)) {
  throw new Error('این اسکریپت فقط برای API محلی محیط توسعه است.');
}
const manifestPath = path.join(__dirname, 'seed-manifest.json');
const audioManifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'audio/manifest.json'), 'utf8'));
const definitions = [
  {
    key: 'play-pause',
    title: 'آزمایشی شنوک؛ پخش و مکث',
    description: 'محتوای تستی گفتاری فارسی برای آزمون شروع پخش، مکث و ادامه. کلیدواژه‌های جستجو: آزمایشی، تست، پلیر، ویس، پخش، مکث. این مجموعه برای آزمون نرم‌افزار ساخته شده است.',
    clips: ['playback-start', 'playback-pause'],
  },
  {
    key: 'seek-speed',
    title: 'آزمایشی شنوک؛ جابه‌جایی و سرعت',
    description: 'دو ویس کوتاه برای بررسی رفتن پانزده ثانیه جلو و عقب، نوار پیشرفت و سرعت پخش. کلیدواژه‌های جستجو: آزمایشی، تست، پلیر، ویس، سرعت، جلو، عقب، جابه‌جایی. متن و گفتار مخصوص آزمون شنوک است.',
    clips: ['playback-seek', 'playback-speed'],
  },
  {
    key: 'replay-resume',
    title: 'آزمایشی شنوک؛ تکرار و ادامهٔ شنیدن',
    description: 'دو گفتار آزمایشی برای بررسی رسیدن به انتهای فایل، پخش دوباره و ذخیرهٔ پیشرفت در مسیر واقعی سرور. کلیدواژه‌های جستجو: آزمایشی، تست، پلیر، ویس، تکرار، ادامه، پایان، پیشرفت.',
    clips: ['playback-replay', 'playback-long'],
  },
];

function validateFiles() {
  for (const definition of definitions) {
    for (const filename of definition.clips) {
      const clip = audioManifest.clips.find(item => item.filename === filename);
      if (!clip) throw new Error(`مشخصات فایل پیدا نشد: ${filename}`);
      const file = path.join(__dirname, 'audio', clip.mp3File);
      if (!fs.existsSync(file) || fs.statSync(file).size === 0) throw new Error(`فایل MP3 آماده نیست: ${filename}`);
    }
  }
}

function credentials() {
  if (process.env.SHENOK_TEST_EMAIL && process.env.SHENOK_TEST_PASSWORD) {
    return { email: process.env.SHENOK_TEST_EMAIL, password: process.env.SHENOK_TEST_PASSWORD };
  }
  // رمز فقط هنگام اجرا از حساب توسعهٔ موجود خوانده می‌شود و در خروجی یا manifest نمی‌آید.
  const source = fs.readFileSync(path.resolve(__dirname, '../../Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
  const email = source.match(/Email\.Create\("([^"]+)"/)?.[1];
  const password = source.match(/passwordHasher\.Hash\("([^"]+)"/)?.[1];
  if (!email || !password) throw new Error('اطلاعات حساب توسعه یافت نشد؛ متغیرهای محیطی حساب آزمون را تنظیم کنید.');
  return { email, password };
}

let token;
async function request(urlPath, options = {}) {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(new URL(urlPath, baseUrl), { ...options, headers, signal: AbortSignal.timeout(30000) });
  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    const error = new Error(`درخواست ${options.method || 'GET'} ${urlPath.split('?')[0]} ناموفق بود؛ وضعیت ${response.status}: ${body?.detail || body?.title || ''}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

function writeManifest(manifest) {
  const pending = manifestPath + '.tmp';
  fs.writeFileSync(pending, JSON.stringify(manifest, null, 2) + '\n');
  fs.renameSync(pending, manifestPath);
}

async function waitUntilReady(pageId, voiceIds) {
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const detail = await request(`/pages/${pageId}`);
    if (voiceIds.every(id => detail.voices.some(voice => voice.id === id && voice.duration > 0))) return detail;
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  throw new Error('آماده‌سازی فایل‌ها در سرویس محتوا طول کشید؛ اجرای دوباره از همین manifest ادامه می‌دهد.');
}

async function verify(manifest) {
  if (manifest.pages.length !== definitions.length || manifest.pages.some(page => page.voices.length !== 2 || page.status !== 'Published')) {
    throw new Error('انتشار سه صفحه و شش ویس هنوز کامل نشده است.');
  }
  const results = [];
  for (const page of manifest.pages) {
    const query = new URLSearchParams({ query: page.title, limit: '100' });
    const cards = await request('/pages?' + query);
    if (!cards.some(card => card.id === page.pageId)) throw new Error(`صفحه در جستجوی واقعی دیده نشد: ${page.title}`);
    const detail = await request(`/pages/${page.pageId}`);
    for (const voice of page.voices) {
      const found = detail.voices.find(item => item.id === voice.voiceId);
      if (!found || !(found.duration > 0)) throw new Error(`ویس آماده نیست: ${voice.title}`);
      const playback = await request(`/voices/${voice.voiceId}/playback`, { method: 'POST' });
      const playlistUrl = new URL(playback.audioUrl, baseUrl);
      if (playlistUrl.origin !== baseUrl.origin) throw new Error('مبدأ نشانی پخش با Gateway محلی متفاوت است.');
      const playlist = await fetch(playlistUrl, { signal: AbortSignal.timeout(30000) });
      if (!playlist.ok) throw new Error(`دریافت فهرست HLS ناموفق بود؛ وضعیت ${playlist.status}`);
      const hls = await playlist.text();
      if (!hls.startsWith('#EXTM3U')) throw new Error('پاسخ فهرست پخش HLS معتبر نیست.');
      const segmentPath = hls.split(/\r?\n/).find(line => line.trim() && !line.startsWith('#'));
      if (!segmentPath) throw new Error('فهرست HLS قطعهٔ صوتی ندارد.');
      const segmentUrl = new URL(segmentPath, playlistUrl);
      const segment = await fetch(segmentUrl, { signal: AbortSignal.timeout(30000) });
      const bytes = segment.ok ? (await segment.arrayBuffer()).byteLength : 0;
      if (!segment.ok || !bytes) throw new Error(`دریافت قطعهٔ HLS ناموفق بود؛ وضعیت ${segment.status}`);
      results.push({ pageTitle: page.title, pageId: page.pageId, voiceTitle: voice.title, voiceId: voice.voiceId, durationSeconds: found.duration, playlistStatus: playlist.status, firstSegmentStatus: segment.status, firstSegmentBytes: bytes });
    }
  }
  const report = { verifiedAt: new Date().toISOString(), apiBaseUrl: baseUrl.origin, checks: results };
  fs.writeFileSync(path.join(__dirname, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('جستجوی واقعی، جزئیات صفحه، فهرست HLS و اولین قطعهٔ هر شش ویس تأیید شدند.');
}

async function main() {
  validateFiles();
  if (process.argv.includes('--check-files')) { console.log('مشخصات و شش فایل MP3 آماده‌اند.'); return; }
  const session = await request('/login', { method: 'POST', body: JSON.stringify(credentials()) });
  token = session.accessToken;
  const profile = await request('/users/me');
  let manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { schemaVersion: 1, seedKey: 'shenok-player-test-v1', apiBaseUrl: baseUrl.origin, ownerUserId: profile.userId, createdAt: new Date().toISOString(), pages: [] };
  if (manifest.apiBaseUrl !== baseUrl.origin || manifest.ownerUserId !== profile.userId || manifest.seedKey !== 'shenok-player-test-v1') throw new Error('manifest متعلق به سرور یا حساب دیگری است؛ برای جلوگیری از تغییر داده اجرا متوقف شد.');
  if (process.argv.includes('--verify')) { await verify(manifest); return; }
  if (!profile.roles.some(role => role === 'ContentCreator' || role === 'Admin')) {
    throw new Error('حساب توسعه نقش تولیدکنندهٔ محتوا ندارد. برای افزودن نقش ContentCreator به حساب آزمایشی، تأیید صریح مالک لازم است؛ این اسکریپت هیچ نقشی را تغییر نمی‌دهد.');
  }
  writeManifest(manifest);
  for (const definition of definitions) {
    let page = manifest.pages.find(item => item.key === definition.key);
    if (!page) {
      const created = await request('/pages', { method: 'POST', body: JSON.stringify({ title: definition.title, description: definition.description, coverImageUrl: null }) });
      page = { key: definition.key, pageId: created.pageId, title: definition.title, status: created.status, voices: [] };
      manifest.pages.push(page);
      writeManifest(manifest);
      console.log(`صفحهٔ آزمایشی ساخته شد: ${page.title}`);
    }
    const detail = await request(`/pages/${page.pageId}`);
    for (const filename of definition.clips) {
      const clip = audioManifest.clips.find(item => item.filename === filename);
      if (page.voices.some(item => item.filename === filename)) continue;
      const existing = detail.voices.find(item => item.title === clip.title);
      if (existing) {
        page.voices.push({ filename, voiceId: existing.id, title: clip.title, durationSeconds: existing.duration });
      } else {
        const form = new FormData();
        form.set('title', clip.title);
        form.set('file', new Blob([fs.readFileSync(path.join(__dirname, 'audio', clip.mp3File))], { type: 'audio/mpeg' }), clip.mp3File);
        const uploaded = await request(`/pages/${page.pageId}/voices`, { method: 'POST', body: form });
        page.voices.push({ filename, voiceId: uploaded.voiceId, title: clip.title, durationSeconds: clip.durationSeconds });
      }
      writeManifest(manifest);
      console.log(`ویس ثبت شد: ${clip.title}`);
    }
    await waitUntilReady(page.pageId, page.voices.map(item => item.voiceId));
    if (page.status !== 'Published') {
      try { await request(`/pages/${page.pageId}/publish`, { method: 'POST' }); }
      catch (error) {
        // اگر اجرای قبلی پس از انتشار قطع شده باشد، وجود صفحه در فهرست عمومی معیار است.
        const cards = error.status === 409 ? await request('/pages?' + new URLSearchParams({ query: page.title, limit: '100' })) : [];
        if (!cards.some(item => item.id === page.pageId)) throw error;
      }
      page.status = 'Published';
      writeManifest(manifest);
    }
    console.log(`آمادهٔ جستجو و پخش: ${page.title}`);
  }
  await verify(manifest);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });

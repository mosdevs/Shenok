/* آزمون مستقل رابط؛ تمام پاسخ‌های API در مرورگر همین آزمون کنترل می‌شوند.
 * هیچ داده، توکن واقعی یا حالت نمایشی به کد محصول اضافه نمی‌شود. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const project = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'qa');
const webUrl = process.env.SHENOK_WEB_URL || 'http://localhost:8097';
const apiOrigin = process.env.SHENOK_TEST_API_ORIGIN || 'http://localhost:5080';
const widths = [320, 390, 768, 1280];
const titles = ['گفت‌وگوهای شنیدنی', 'قصه‌های شهر', 'یک فنجان فکر', 'ردپای صدا'];
const firstVoice = 'مسیر یک گفت‌وگوی تازه';
const covers = ['quiet-beginning.png', 'city-after-rain.png', 'garden-notes.png', 'quiet-beginning.png'];
const pages = titles.map((title, index) => ({ id: `qa-page-${index + 1}`, title, cover: `${webUrl}/__qa__/art/${index}.png`, subscriberCount: index ? (index + 1) * 127 : 1248 }));
const voices = [
  { id: 'qa-voice-1', title: firstVoice, duration: 26, isCompleted: false, positionSeconds: 0 },
  { id: 'qa-voice-2', title: 'با دقت گوش کنیم', duration: 39, isCompleted: false, positionSeconds: 0 },
];
const fa = value => value.toLocaleString('fa-IR');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const report = {
    date: new Date().toISOString(), webUrl, scope: 'رابط خروجی واقعی Expo با پاسخ‌های کنترل‌شدهٔ API در Playwright؛ آزمون اتصال زندهٔ بک‌اند نیست.',
    success: false, checks: [], layouts: [], fonts: [], navigation: [], requests: [], unexpectedRequests: [],
    pageErrors: [], consoleErrors: [], unexpectedConsoleErrors: [], resourceFailures: [], expectedFailures: [], screenshots: [],
  };
  const fixture = { user: 'a', following: new Map(), favorites: new Set(), followCalls: 0, failFollow: false, failPages: false };
  const followKey = pageId => `${fixture.user}:${pageId}`;
  const detail = id => {
    const item = pages.find(page => page.id === id);
    if (!item) return null;
    const following = fixture.following.get(followKey(id)) === true;
    return { page: { id, title: item.title, coverUrl: item.cover, subscriberCount: item.subscriberCount + Number(following) }, isFollowing: following, voices };
  };
  const profile = () => ({ userId: `qa-user-${fixture.user}`, username: `qa_listener_${fixture.user}`, displayName: 'شنوندهٔ شنوک', avatarUrl: null, bio: 'هر روز، یک روایت تازه', email: null, phoneNumber: null, roles: [], verificationStatus: 'Verified' });
  const browser = await chromium.launch({
    headless: true, timeout: 30000, args: ['--autoplay-policy=no-user-gesture-required'],
    executablePath: '/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    if (!localStorage.getItem('shenok.access-token')) localStorage.setItem('shenok.access-token', 'qa-local-access');
    if (!localStorage.getItem('shenok.refresh-token')) localStorage.setItem('shenok.refresh-token', 'qa-local-refresh');
    localStorage.setItem('shenok.access-token-expires', new Date(Date.now() + 86400000).toISOString());
  });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  let stage = 'آماده‌سازی';
  let failure;
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS' }, body: body === undefined ? '' : JSON.stringify(body) });

  await context.route(`${webUrl}/__qa__/**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    const art = pathname.match(/art\/(\d+)\.png$/);
    if (art) return route.fulfill({ path: path.join(project, 'Shenok.Frontend/assets/demo', covers[Number(art[1]) % covers.length]), contentType: 'image/png' });
    if (pathname.endsWith('/speech.mp3')) {
      const buffer = fs.readFileSync(path.join(project, 'Shenok.Frontend/assets/demo/test-playback-start.mp3'));
      const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
      const start = range ? Number(range[1]) : 0;
      const end = range && range[2] ? Math.min(buffer.length - 1, Number(range[2])) : buffer.length - 1;
      return route.fulfill({ status: range ? 206 : 200, contentType: 'audio/mpeg', headers: { 'Accept-Ranges': 'bytes', ...(range ? { 'Content-Range': `bytes ${start}-${end}/${buffer.length}` } : {}) }, body: buffer.subarray(start, end + 1) });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  await context.route(`${apiOrigin}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname.replace(/\/$/, '');
    const method = request.method();
    if (method === 'OPTIONS') return json(route, undefined, 204);
    report.requests.push({ path: pathname, method });
    if (pathname === '/health') return json(route, { status: 'Healthy' });
    if (pathname === '/users/me') return json(route, profile());
    if (pathname === '/users/me/stats') return json(route, { totalPlays: 5, totalListeningSeconds: 720, completedVoices: 2, lastPlayedAt: '2026-12-31T12:00:00Z' });
    if (pathname === '/users/me/badges') return json(route, []);
    if (pathname === '/users/me/weekly-goal') return json(route, { weekStart: '2026-12-26', targetSeconds: 3600, listenedSeconds: 720, isMet: false });
    if (pathname === '/pages') {
      if (fixture.failPages) { report.expectedFailures.push('خطای عمدی فهرست صفحه‌ها'); return json(route, { title: 'Unavailable', detail: 'قطع ارتباط آزمایشی' }, 503); }
      const query = url.searchParams.get('query');
      return json(route, pages.filter(item => !query || item.title.includes(query)));
    }
    if (pathname === '/home/feed') return json(route, { sections: ['latest', 'popular', 'trending', 'editorsPicks', 'recommendations'].map(key => ({ key, ranking: key, limit: 12, offset: 0, personalized: false, fallbackReason: null, items: pages.map(item => ({ pageId: item.id, title: item.title, coverImageUrl: item.cover, subscriberCount: item.subscriberCount, categoryId: null, categoryName: null })) })) });
    if (pathname === '/categories') return json(route, []);
    if (pathname === '/library/following') return json(route, { items: pages.filter(item => fixture.following.get(followKey(item.id))).map(item => ({ pageId: item.id, followedAt: '2026-12-31T12:00:00Z' })) });
    if (pathname === '/favorites' && method === 'GET') return json(route, { items: [...fixture.favorites].map(pageId => ({ pageId, createdAt: '2026-12-31T12:00:00Z' })) });
    if (pathname === '/favorites' && method === 'POST') { fixture.favorites.add(request.postDataJSON().pageId); return json(route, undefined, 204); }
    if (pathname.startsWith('/favorites/') && method === 'DELETE') { fixture.favorites.delete(pathname.split('/').at(-1)); return json(route, undefined, 204); }
    if (pathname === '/playlists' || pathname === '/downloads') return json(route, { items: [] });
    const follow = pathname.match(/^\/pages\/([^/]+)\/follow$/);
    if (follow) {
      fixture.followCalls++;
      await new Promise(resolve => setTimeout(resolve, 220));
      if (fixture.failFollow) { report.expectedFailures.push('خطای عمدی دنبال‌کردن'); return json(route, { title: 'Unavailable' }, 503); }
      fixture.following.set(followKey(follow[1]), method === 'POST');
      return json(route, undefined, 204);
    }
    const pageMatch = pathname.match(/^\/pages\/([^/]+)$/);
    if (pageMatch) { const value = detail(pageMatch[1]); return json(route, value ?? { title: 'Not Found' }, value ? 200 : 404); }
    if (/^\/voices\/[^/]+\/playback$/.test(pathname)) return json(route, { audioUrl: `${webUrl}/__qa__/speech.mp3`, duration: 26, expiresUnixSeconds: Math.floor(Date.now() / 1000) + 1800 });
    if (/^\/voices\/[^/]+\/progress$/.test(pathname)) return json(route, undefined, 204);
    report.unexpectedRequests.push({ path: pathname, method });
    return json(route, { title: 'Unexpected test request' }, 501);
  });
  page.on('pageerror', error => report.pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
  page.on('requestfailed', request => {
    if (request.resourceType() !== 'media') report.resourceFailures.push({ path: new URL(request.url()).pathname, error: request.failure()?.errorText });
  });
  async function screenshot(name) {
    await page.screenshot({ path: path.join(out, name), fullPage: true, animations: 'disabled', timeout: 15000 });
    report.screenshots.push(name);
  }
  async function settle() { await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); }
  async function fonts(label) {
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const wrong = [];
      let count = 0;
      for (const element of document.querySelectorAll('body *')) {
        if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') continue;
        const text = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim();
        if (!/[\u0600-\u06ff]/.test(text) && !element.matches('input,textarea')) continue;
        count++;
        const font = getComputedStyle(element).fontFamily;
        if (!font.includes('Vazirmatn')) wrong.push({ text: text.slice(0, 80), font });
      }
      return { count, wrong, loadedFaces: [...document.fonts].filter(face => /Vazirmatn/.test(face.family) && face.status === 'loaded').length };
    });
    report.fonts.push({ label, ...result });
    assert.ok(result.count > 0 && result.loadedFaces > 0, `${label}: فونت وزیرمتن بارگذاری نشده است`);
    assert.deepEqual(result.wrong, [], `${label}: متن با فونت ناهماهنگ`);
  }
  async function navigation(label) {
    const labels = ['خانه', 'جستجو', 'اسکن', 'کتابخانه من', 'فروشگاه'];
    const boxes = [];
    for (const name of labels) {
      const tab = page.getByRole('tab', { name, exact: true });
      await tab.waitFor();
      boxes.push({ name, ...await tab.boundingBox() });
    }
    const centers = boxes.map(box => box.x + box.width / 2);
    assert.ok(centers.every((value, i) => !i || centers[i - 1] > value), 'ترتیب نوار پایین باید راست‌به‌چپ باشد');
    assert.ok(Math.abs(centers[2] - (centers[0] + centers[4]) / 2) <= 2, 'اسکن در مرکز دقیق نوار نیست');
    assert.equal(await page.getByRole('tab', { name: 'فروشگاه', exact: true }).isDisabled(), true, 'فروشگاه غیرفعال نیست');
    report.navigation.push({ label, boxes, scanCenter: centers[2] });
  }
  async function layouts(label, withAvatar = false) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      await settle();
      const layout = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }));
      report.layouts.push({ label, ...layout });
      assert.ok(Math.max(layout.documentWidth, layout.bodyWidth) <= width + 1, `${label}: بیرون‌زدگی در عرض ${width}`);
      await fonts(`${label}-${width}`);
      await navigation(`${label}-${width}`);
      if (withAvatar) {
        const avatar = page.getByRole('button', { name: 'پروفایل', exact: true });
        const box = await avatar.boundingBox();
        assert.ok(box && box.x + box.width / 2 < width / 2 && box.y < 100, `${label}: آواتار در بالای سمت چپ نیست`);
        const circular = await avatar.evaluate(element => [element, ...element.querySelectorAll('*')].some(node => {
          const rect = node.getBoundingClientRect();
          return rect.width >= 30 && Math.abs(rect.width - rect.height) <= 1 && parseFloat(getComputedStyle(node).borderRadius) >= rect.width / 2 - 1;
        }));
        assert.ok(circular, 'تصویر داخل دکمهٔ آواتار دایره‌ای نیست');
      }
      await screenshot(`${label}-${width}.png`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  const home = () => page.getByRole('button', { name: 'پروفایل', exact: true }).waitFor();
  async function openPodcast() {
    await page.getByRole('button', { name: new RegExp(titles[0]) }).first().click();
    await page.getByRole('heading', { name: titles[0], exact: true }).waitFor();
    await page.getByRole('button', { name: new RegExp(`^(پسندیدن|لغو پسند)، ${firstVoice}$`) }).waitFor();
  }
  try {
    stage = 'خانه و ابعاد پاسخ‌گو';
    await page.goto(webUrl, { waitUntil: 'networkidle' });
    await home();
    await page.getByRole('button', { name: new RegExp(titles[0]) }).first().waitFor();
    await layouts('home', true);
    await page.getByRole('tab', { name: 'فروشگاه', exact: true }).evaluate(element => element.click());
    assert.equal(await page.getByRole('tab', { name: 'خانه', exact: true }).getAttribute('aria-selected'), 'true');
    report.checks.push('خانه در چهار عرض، نوار پنج‌گزینه‌ای RTL، اسکن دقیقاً در وسط، فروشگاه غیرفعال و آواتار دایره‌ای در بالای چپ.');

    stage = 'صفحه پادکست';
    await openPodcast();
    await page.getByText(`${fa(1248)} دنبال‌کننده · ${fa(2)} قسمت`, { exact: true }).waitFor();
    await layouts('podcast');
    report.checks.push('نمای پادکست با جلد، عنوان فارسی، تعداد واقعی fixture دنبال‌کننده و دو اپیزود در چهار عرض.');

    stage = 'دنبال‌کردن و لمس سریع';
    const before = fixture.followCalls;
    await page.getByRole('button', { name: 'دنبال کردن', exact: true }).evaluate(element => { element.click(); element.click(); });
    await page.getByRole('button', { name: 'لغو دنبال کردن', exact: true }).waitFor();
    assert.equal(fixture.followCalls - before, 1, 'لمس سریع دو درخواست دنبال‌کردن فرستاد');
    await page.getByText(`${fa(1249)} دنبال‌کننده · ${fa(2)} قسمت`, { exact: true }).waitFor();
    await page.getByRole('button', { name: 'لغو دنبال کردن', exact: true }).click();
    await page.getByRole('button', { name: 'دنبال کردن', exact: true }).waitFor();
    await page.getByText(`${fa(1248)} دنبال‌کننده · ${fa(2)} قسمت`, { exact: true }).waitFor();
    fixture.failFollow = true;
    await page.getByRole('button', { name: 'دنبال کردن', exact: true }).click();
    await page.getByRole('button', { name: 'تلاش دوباره', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'دنبال کردن', exact: true }).isEnabled(), true);
    assert.equal(fixture.following.get('a:qa-page-1'), false);
    await page.getByText(`${fa(1248)} دنبال‌کننده · ${fa(2)} قسمت`, { exact: true }).waitFor();
    fixture.failFollow = false;
    await page.getByRole('button', { name: 'دنبال کردن', exact: true }).click();
    await page.getByRole('button', { name: 'لغو دنبال کردن', exact: true }).waitFor();
    report.checks.push('دنبال‌کردن و لغو آن با شمارنده درست؛ لمس سریع فقط یک درخواست؛ خطای کنترل‌شده شمارنده را تغییر نمی‌دهد و تکرار موفق است.');

    stage = 'پسند مستقل، ماندگاری و جداسازی حساب';
    const like = page.getByRole('button', { name: `پسندیدن، ${firstVoice}`, exact: true });
    await like.waitFor();
    await like.click();
    await page.getByRole('button', { name: `لغو پسند، ${firstVoice}`, exact: true }).waitFor();
    await page.getByRole('button', { name: 'پسندیدن، با دقت گوش کنیم', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'لغو پسند، با دقت گوش کنیم', exact: true }).count(), 0);
    await screenshot('podcast-liked.png');
    await page.reload({ waitUntil: 'networkidle' }); await home(); await openPodcast();
    await page.getByRole('button', { name: `لغو پسند، ${firstVoice}`, exact: true }).waitFor();
    fixture.user = 'b';
    await page.reload({ waitUntil: 'networkidle' }); await home(); await openPodcast();
    await page.getByRole('button', { name: `پسندیدن، ${firstVoice}`, exact: true }).waitFor();
    fixture.user = 'a';
    await page.reload({ waitUntil: 'networkidle' }); await home(); await openPodcast();
    await page.getByRole('button', { name: `لغو پسند، ${firstVoice}`, exact: true }).waitFor();
    report.checks.push('لایک مستقل هر قسمت؛ ماندگاری بعد از بارگذاری مجدد؛ حساب ب پسند حساب الف را نمی‌بیند؛ بازگشت حساب الف پسند را برمی‌گرداند.');

    stage = 'پخش گفتار محلی و پخش‌کننده کوچک';
    await page.getByRole('button', { name: `پخش ${firstVoice}`, exact: true }).first().click();
    await page.getByRole('heading', { name: 'در حال پخش', exact: true }).waitFor();
    await page.getByRole('button', { name: 'مکث', exact: true }).waitFor();
    const playerPause = page.getByRole('button', { name: 'مکث', exact: true });
    const playBackground = await playerPause.evaluate(element => getComputedStyle(element).backgroundColor);
    assert.equal(playBackground, 'rgb(255, 255, 255)', 'دکمهٔ اصلی پخش با مرجع سفید نیست');
    await layouts('player');
    await page.getByRole('button', { name: 'بازگشت', exact: true }).click();
    await page.getByRole('button', { name: `باز کردن پخش‌کننده ${firstVoice}`, exact: true }).waitFor();
    await screenshot('mini-player-390.png');
    await page.getByRole('button', { name: 'بستن پخش‌کننده', exact: true }).click();
    report.checks.push('پخش واقعی فایل گفتاری محلی موجود، دکمهٔ سفید مطابق مرجع، فونت و layout پخش‌کننده در چهار عرض و نمایش پخش‌کنندهٔ کوچک؛ بدون دریافت یا تولید موسیقی.');

    stage = 'پروفایل، جستجو، کتابخانه و اسکن';
    await page.getByRole('tab', { name: 'خانه', exact: true }).click(); await home();
    await page.getByRole('button', { name: 'شنیده‌های اخیر', exact: true }).click();
    await page.getByRole('heading', { name: 'شنیده‌های اخیر', exact: true }).waitFor();
    await page.getByRole('button', { name: `باز کردن ${titles[0]}`, exact: true }).waitFor();
    await fonts('recent'); await screenshot('recent-390.png');
    await page.getByRole('button', { name: `باز کردن ${titles[0]}`, exact: true }).click();
    await page.getByRole('heading', { name: titles[0], exact: true }).waitFor();
    await page.getByRole('button', { name: 'بازگشت', exact: true }).click(); await home();
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.getByRole('heading', { name: 'تنظیمات', exact: true }).waitFor();
    await page.getByRole('button', { name: 'ذخیره رمز جدید', exact: true }).waitFor();
    await fonts('settings'); await screenshot('settings-390.png');
    await page.getByRole('button', { name: 'بازگشت', exact: true }).click(); await home();
    await page.getByRole('button', { name: 'اعلان‌ها', exact: true }).click();
    await page.getByRole('heading', { name: 'اعلان‌ها', exact: true }).waitFor();
    await page.getByText('اعلان‌ها هنوز فعال نشده‌اند.', { exact: false }).waitFor();
    await fonts('notifications'); await screenshot('notifications-390.png');
    await page.getByRole('button', { name: 'بازگشت', exact: true }).click(); await home();
    await page.getByRole('button', { name: 'پروفایل', exact: true }).click();
    await page.getByRole('heading', { name: 'پروفایل کاربری', exact: true }).waitFor();
    await fonts('profile'); await screenshot('profile-390.png');
    await page.getByRole('tab', { name: 'کتابخانه من', exact: true }).click();
    await page.getByRole('heading', { name: 'کتابخانه من', exact: true }).waitFor();
    await fonts('library'); await screenshot('library-390.png');
    await page.getByRole('tab', { name: 'جستجو', exact: true }).click();
    await page.getByRole('heading', { name: 'جستجو', exact: true }).waitFor();
    await fonts('search'); await screenshot('search-390.png');
    await page.getByRole('tab', { name: 'اسکن', exact: true }).click();
    await page.getByRole('heading', { name: 'اسکن کارت صوتی', exact: true }).waitFor();
    await fonts('scan'); await screenshot('scan-390.png');
    report.checks.push('شنیده‌های اخیر، پادکست واقعاً پخش‌شدهٔ همین نشست را نشان داد و دوباره باز کرد؛ تنظیمات، وضعیت صادقانهٔ اعلان‌ها، پروفایل، کتابخانه، جستجو و اسکن با مسیر بازگشت آزموده شدند.');

    stage = 'خطای ارتباط و تلاش دوباره';
    fixture.failPages = true;
    await page.reload({ waitUntil: 'networkidle' }); await home();
    await page.getByRole('button', { name: 'تلاش دوباره', exact: true }).waitFor();
    await screenshot('home-error-390.png');
    fixture.failPages = false;
    await page.getByRole('button', { name: 'تلاش دوباره', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(titles[0]) }).first().waitFor();
    report.checks.push('خطای کنترل‌شدهٔ ۵۰۳ خانه و بازیابی فهرست با دکمهٔ تلاش دوباره.');

    assert.deepEqual(report.pageErrors, [], 'خطای JavaScript در مرورگر');
    assert.deepEqual(report.unexpectedRequests, [], 'قرارداد API نامنتظره؛ fixture باید بررسی شود');
    assert.deepEqual(report.resourceFailures, [], 'درخواست منبع رابط ناموفق بود');
    report.unexpectedConsoleErrors = report.consoleErrors.filter(message => !message.includes('503 (Service Unavailable)'));
    assert.deepEqual(report.unexpectedConsoleErrors, [], 'خطای کنسول خارج از خطاهای عمدی ۵۰۳');
    report.success = true;
  } catch (error) {
    failure = error;
    report.failure = { stage, message: error.message };
    await screenshot('failure.png').catch(() => {});
  } finally {
    fs.writeFileSync(path.join(out, 'ui-report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close();
  }
  console.log(JSON.stringify({ success: report.success, stage, checks: report.checks.length, layouts: report.layouts.length, fonts: report.fonts.length, report: path.join(out, 'ui-report.json'), ...(failure ? { failure: failure.message } : {}) }, null, 2));
  if (failure) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 1; });

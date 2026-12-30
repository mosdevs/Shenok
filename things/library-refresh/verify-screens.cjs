const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'qa');
const reportPath = path.join(__dirname, 'screens-report.json');
fs.mkdirSync(out, { recursive: true });
const report = { date: new Date().toISOString(), url: 'http://localhost:8095', screens: [], pageErrors: [], failedRequests: [], issues: [] };
const save = () => fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');

(async () => {
  const browser = await chromium.launch({ headless: true,
    executablePath: '/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(14000);
  page.on('pageerror', (error) => report.pageErrors.push(error.message));
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') report.failedRequests.push({ path: url.pathname, error: request.failure()?.errorText });
  });

  async function inspect(name, extra = {}) {
    const record = { name, ...extra, widths: [], fontFailures: [], contrastWarnings: [], smallButtons: [], screenshots: [] };
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(120);
      record.widths.push(await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1 })));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(120);
    const typography = await page.evaluate(() => {
      const result = { fontFailures: [], contrastWarnings: [], smallButtons: [], persianTextNodes: 0, fontFaces: document.fonts.status };
      const visible = (element) => { const s = getComputedStyle(element); const r = element.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      const rgba = (color) => { const match = color.match(/[\d.]+/g); return match ? [...match.slice(0, 3).map(Number), match[3] === undefined ? 1 : Number(match[3])] : null; };
      const lum = (rgb) => rgb.slice(0, 3).map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n,v,i) => n + v * [.2126,.7152,.0722][i], 0);
      function background(element) {
        let color = [255, 255, 255, 1];
        const parents = [];
        for (let el = element; el; el = el.parentElement) { if (getComputedStyle(el).backgroundImage !== 'none') return null; parents.unshift(el); }
        for (const el of parents) {
          const value = rgba(getComputedStyle(el).backgroundColor);
          if (value) color = value.slice(0,3).map((v,i) => v * value[3] + color[i] * (1 - value[3])).concat(1);
        }
        return color;
      }
      const candidates = [...document.querySelectorAll('div,span,input,textarea')].filter((element) =>
        visible(element) && (element.matches('input:not([type=checkbox]):not([type=radio]),textarea') || [...element.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && /[\u0600-\u06ff]/.test(n.textContent))));
      const seen = new Set();
      for (const element of candidates) {
        const s = getComputedStyle(element);
        const text = (element.textContent || element.getAttribute('aria-label') || element.getAttribute('placeholder') || '').trim().slice(0, 90);
        if (!text) continue;
        result.persianTextNodes++;
        if (!s.fontFamily.includes('Vazirmatn')) result.fontFailures.push({ text, font: s.fontFamily });
        const bg = background(element), fg = rgba(s.color);
        if (!bg || !fg || fg[3] < 1 || s.opacity !== '1' || element.closest('[aria-disabled="true"],:disabled')) continue;
        const contrast = (Math.max(lum(bg), lum(fg)) + .05) / (Math.min(lum(bg), lum(fg)) + .05);
        const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
        if (contrast + .03 < (large ? 3 : 4.5)) {
          const key = text + s.color + bg;
          if (!seen.has(key)) result.contrastWarnings.push({ text, color: s.color, background: bg.map(Math.round).slice(0,3), ratio: Number(contrast.toFixed(2)), size: s.fontSize, note: 'محاسبهٔ تقریبی؛ تصویر زمینه یا شفافیت اجداد ممکن است نیاز به بررسی تصویری داشته باشد.' });
          seen.add(key);
        }
      }
      for (const element of document.querySelectorAll('[role="button"],[role="tab"],button')) {
        if (!visible(element)) continue;
        const r = element.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        if (r.width < 43.5 || r.height < 43.5) result.smallButtons.push({ label: (element.getAttribute('aria-label') || element.textContent || '').trim().slice(0,90), width: Number(r.width.toFixed(1)), height: Number(r.height.toFixed(1)) });
      }
      return result;
    });
    Object.assign(record, typography);
    const mobile = name + '-390.png';
    await page.screenshot({ path: path.join(out, mobile), fullPage: true, animations: 'disabled' });
    record.screenshots.push(mobile);
    if (['home','profile','search','player'].includes(name)) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.screenshot({ path: path.join(out, name + '-1280.png'), fullPage: true, animations: 'disabled' });
      record.screenshots.push(name + '-1280.png');
      await page.setViewportSize({ width: 390, height: 844 });
    }
    report.screens.push(record); save();
    console.log(name + ': font=' + record.fontFailures.length + ', overflow=' + record.widths.filter((w)=>w.horizontalOverflow).length + ', contrast=' + record.contrastWarnings.length);
  }
  const tab = async (name) => { await page.getByRole('tab', { name, exact: true }).click(); await page.waitForTimeout(500); };
  async function attempt(name, action) {
    try { await action(); }
    catch (error) { report.issues.push({ screen: name, issue: error.message }); await page.screenshot({ path: path.join(out, name + '-failure.png') }).catch(() => {}); save(); }
  }

  try {
    await page.goto(report.url, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('name@example.com').waitFor();
    await inspect('auth');
    const seed = fs.readFileSync(path.join(root, 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
    const email = seed.match(/Email\.Create\("([^"]+)"/)[1];
    const password = seed.match(/passwordHasher\.Hash\("([^"]+)"/)[1];
    await page.getByPlaceholder('name@example.com').fill(email);
    await page.getByPlaceholder('رمز عبور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'ورود به حساب', exact: true }).click();
    await page.getByText('شنوک؛ شنیدن، جور دیگر', { exact: true }).waitFor();
    await page.waitForTimeout(800);
    await inspect('home');

    await attempt('profile', async () => { await tab('پروفایل'); await page.getByText('پروفایل کاربری', { exact: true }).waitFor(); await inspect('profile'); });
    await attempt('settings', async () => { await page.getByRole('button', { name: 'تنظیمات', exact: true }).click(); await page.getByText('تغییر رمز عبور', { exact: true }).waitFor(); await inspect('settings'); });
    await attempt('notifications', async () => { await tab('کاوش'); await page.getByRole('button', { name: 'اعلان‌ها', exact: true }).click(); await page.getByText('همراه شنیدنی‌های تازه', { exact: true }).waitFor(); await inspect('notifications'); });
    await attempt('filters', async () => { await tab('کاوش'); await page.getByRole('button', { name: 'کاوش موضوع‌ها', exact: true }).click(); await page.getByText('دنیای شنیدنی شما', { exact: true }).waitFor(); await inspect('filters'); });
    await attempt('category', async () => { const candidate = page.getByRole('button', { name: 'کاوش در تصویرگری و هنر', exact: true }).first(); await candidate.click(); await page.getByRole('button', { name: 'بازگشت', exact: true }).waitFor(); await inspect('category'); });
    await attempt('editorial', async () => { await tab('کاوش'); await page.getByRole('button', { name: 'مشاهده پیش‌نمایش نگارخانه خیال: نقاشی‌های ماندگار', exact: true }).click(); await page.getByText('از ویترین شنوک', { exact: true }).waitFor(); await inspect('editorial'); });
    await attempt('search', async () => { await tab('جستجو'); await page.getByRole('textbox', { name: 'جست‌وجو', exact: true }).fill('تستی'); await page.getByText('آزمون محلی پخش و مکث', { exact: true }).waitFor(); await inspect('search'); });
    await attempt('demo-page', async () => { await page.getByText('آزمون محلی پخش و مکث', { exact: true }).click(); await page.getByText('صفحهٔ نمونه', { exact: true }).waitFor(); await inspect('demo-page'); });
    await attempt('player', async () => { await page.getByRole('button', { name: 'پخش از ابتدا', exact: true }).click(); await page.getByRole('button', { name: 'مکث', exact: true }).waitFor(); await page.getByRole('button', { name: 'مکث', exact: true }).click(); await inspect('player', { audioPausedForInspection: true }); });
    await attempt('scan', async () => { await page.getByRole('button', { name: 'اسکن کارت صوتی', exact: true }).click(); await page.getByRole('button', { name: 'انتخاب از گالری', exact: true }).waitFor(); await inspect('scan', { camera: 'بدون اعطای مجوز دوربین یا انتخاب فایل؛ فقط وضعیت مجوز واقعی مرورگر' }); });
  } finally {
    report.finished = new Date().toISOString(); save(); await browser.close();
  }
})().catch((error) => { report.issues.push({ screen: 'اجرای آزمون', issue: error.message.split('\n')[0] }); save(); console.error(error.message.split('\n')[0]); process.exitCode = 1; });

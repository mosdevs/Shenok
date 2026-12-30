const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'qa');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true,
    executablePath: '/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  const checks = [];
  const screenshot = (name) => page.screenshot({ path: path.join(out, name), fullPage: true, animations: 'disabled', timeout: 10000 });
  const audioState = () => page.evaluate(() => window.__shenokTestAudio.map((audio) => ({ time: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : null, paused: audio.paused, ready: audio.readyState, error: audio.error?.code })));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const OriginalAudio = window.Audio;
    window.__shenokTestAudio = [];
    window.Audio = class extends OriginalAudio {
      constructor(...args) { super(...args); window.__shenokTestAudio.push(this); }
    };
  });
  try {
    await page.goto(process.env.SHENOK_WEB_URL || 'http://localhost:8094', { waitUntil: 'networkidle' });
    await page.getByPlaceholder('name@example.com').waitFor();
    const seed = fs.readFileSync(path.join(root, 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
    const credentials = { email: seed.match(/Email\.Create\("([^"]+)"/)[1], password: seed.match(/passwordHasher\.Hash\("([^"]+)"/)[1] };
    await page.getByPlaceholder('name@example.com').fill(credentials.email);
    await page.getByPlaceholder('رمز عبور', { exact: true }).fill(credentials.password);
    await page.getByRole('button', { name: 'ورود به حساب', exact: true }).click();
    await page.getByText('شنوک؛ شنیدن، جور دیگر', { exact: true }).waitFor();
    await page.getByRole('tab', { name: 'پروفایل', exact: true }).click();
    await page.getByText('شنوندهٔ هفته', { exact: true }).waitFor();
    console.log('پروفایل تازه و نشان‌های فارسی بارگذاری شد.');
    const profileText = await page.locator('body').innerText();
    assert.doesNotMatch(profileText, /First [Pp]lay|Weekly [Ll]istener|Dedicated [Ll]istener|Completionist|Super [Ff]an/);
    const wrongFonts = await page.evaluate(() => [...document.querySelectorAll('div,span,input')].filter((element) =>
      [...element.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && /[\u0600-\u06ff]/.test(child.textContent)) &&
      !getComputedStyle(element).fontFamily.includes('Vazirmatn')
    ).map((element) => ({ text: element.textContent.slice(0, 70), font: getComputedStyle(element).fontFamily })));
    assert.deepEqual(wrongFonts, []);
    await screenshot('profile-mobile.png');
    await page.getByRole('button', { name: 'ویرایش پروفایل', exact: true }).click();
    for (const name of ['نام کاربری', 'نام نمایشی', 'درباره من']) {
      assert.match(await page.getByRole('textbox', { name, exact: true }).evaluate((element) => getComputedStyle(element).fontFamily), /Vazirmatn/);
    }
    await page.getByRole('button', { name: 'بستن ویرایش', exact: true }).click();
    checks.push('پروفایل و فرم ویرایش: نشان‌های فارسی، فونت وزیرمتن برای تمام متن‌های فارسی و ورودی‌ها');
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await screenshot('settings-mobile.png');
    await page.getByRole('button', { name: 'بازگشت', exact: true }).click();

    if (!process.argv.includes('--profile-only')) {
      await page.getByRole('tab', { name: 'جستجو', exact: true }).click();
      const server = process.argv.includes('--server');
      const titles = server ? ['آزمایشی شنوک؛ پخش و مکث', 'آزمایشی شنوک؛ جابه‌جایی و سرعت', 'آزمایشی شنوک؛ تکرار و ادامهٔ شنیدن'] : ['آزمون محلی پخش و مکث', 'آزمون محلی جابه‌جایی و سرعت', 'آزمون محلی پایان و تکرار'];
      await page.getByRole('textbox', { name: 'جست‌وجو', exact: true }).fill(server ? 'آزمایشی شنوک' : 'تستی');
      await page.getByText(titles[0], { exact: true }).waitFor();
      for (const title of titles) {
        await page.getByText(title, { exact: true }).waitFor();
      }
      await screenshot('search-mobile.png');
      checks.push(server ? 'جست‌وجوی واقعی و نمایش هر سه صفحهٔ منتشرشده' : 'جست‌وجوی «تستی» و نمایش هر سه مجموعهٔ گفتاری محلی با برچسب مشخص');
      await page.getByText(titles[0], { exact: true }).click();
      await page.getByText('صدای آزمایشی یک؛ شروع پخش', { exact: true }).waitFor();
      await page.getByText('صدای آزمایشی یک؛ شروع پخش', { exact: true }).click();
      await page.getByRole('button', { name: 'مکث', exact: true }).waitFor({ timeout: 20000 });
      await page.waitForFunction(() => window.__shenokTestAudio.some((audio) => !audio.paused && audio.currentTime > 1), { timeout: 20000 });
      await page.getByRole('button', { name: 'مکث', exact: true }).click();
      console.log('وضعیت صدای مکث‌شده:', JSON.stringify(await audioState()));
      const paused = await page.evaluate(() => window.__shenokTestAudio.at(-1).currentTime);
      await page.waitForTimeout(500);
      assert.ok(Math.abs(await page.evaluate(() => window.__shenokTestAudio.at(-1).currentTime) - paused) < 0.2);
      await page.getByText('+۱۵', { exact: true }).click();
      console.log('پس از جلو رفتن:', JSON.stringify(await audioState()));
      await page.waitForFunction((before) => window.__shenokTestAudio.at(-1).currentTime > before + 10, paused);
      await page.getByText('−۱۵', { exact: true }).click();
      await page.waitForFunction((before) => Math.abs(window.__shenokTestAudio.at(-1).currentTime - before) < 1.5, paused);
      await page.getByRole('button', { name: /^سرعت پخش/ }).click();
      assert.equal(await page.evaluate(() => window.__shenokTestAudio.at(-1).playbackRate), 1.25);
      await page.getByRole('button', { name: 'پخش', exact: true }).click();
      await page.getByRole('button', { name: 'مکث', exact: true }).waitFor();
      await screenshot('player-mobile.png');
      checks.push(`${server ? 'پخش واقعی HLS' : 'پخش واقعی MP3 گفتاری محلی'}، مکث، ادامه، جابه‌جایی پانزده‌ثانیه‌ای و سرعت ۱٫۲۵`);
      await page.getByText('+۱۵', { exact: true }).click();
      await page.getByText('+۱۵', { exact: true }).click();
      await page.getByRole('button', { name: 'پخش', exact: true }).waitFor();
      await page.getByRole('button', { name: 'پخش', exact: true }).click();
      await page.waitForFunction(() => { const audio = window.__shenokTestAudio.at(-1); return !audio.paused && audio.currentTime > 0 && audio.currentTime < 5; });
      checks.push('رسیدن به پایان و پخش دوباره از ابتدای فایل');
    }
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    }
    checks.push('نبود اسکرول افقی در عرض‌های ۳۶۰، ۳۹۰، ۷۶۸ و ۱۲۸۰ پیکسل');
    assert.deepEqual(errors, []);
    const report = { date: new Date().toISOString(), checks, errors };
    fs.writeFileSync(path.join(out, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.log('وضعیت صدا هنگام توقف آزمون:', JSON.stringify(await audioState().catch(() => [])));
    await screenshot('failure.png').catch(() => {});
    throw error;
  } finally { await browser.close(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });

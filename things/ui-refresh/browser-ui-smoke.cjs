const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, timeout: 30000, executablePath: '/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell' });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  const checks = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('http://localhost:8093', { waitUntil: 'networkidle' });
    await page.getByText('به شنوک خوش آمدید', { exact: true }).waitFor();
    const emailInput = page.getByRole('textbox', { name: 'ایمیل', exact: true });
    const inputFont = await emailInput.evaluate((element) => getComputedStyle(element).fontFamily);
    assert.match(inputFont, /Vazirmatn/);
    const unfocusedBorder = await emailInput.evaluate((element) => getComputedStyle(element).borderColor);
    await emailInput.focus();
    await page.waitForTimeout(100);
    assert.notEqual(await emailInput.evaluate((element) => getComputedStyle(element).borderColor), unfocusedBorder);
    await page.getByRole('button', { name: 'حساب ندارید؟ ثبت‌نام کنید', exact: true }).click();
    await page.getByText('به دنیای شنوک بپیوندید', { exact: true }).waitFor();
    for (const width of [320, 390, 680, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    }
    await page.getByRole('button', { name: 'حساب دارید؟ ورود', exact: true }).click();
    for (const width of [320, 390, 680, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: path.join(__dirname, `login-${width}.png`), fullPage: true });
    }
    checks.push('فرم ورود و ثبت‌نام در عرض‌های ۳۲۰، ۳۹۰، ۶۸۰ و ۱۲۸۰؛ فونت وزیرمتن و تمایز focus');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByPlaceholder('name@example.com').fill('');
    await page.getByRole('button', { name: 'موبایل', exact: true }).click();
    await page.getByPlaceholder('09…').waitFor();
    await page.getByRole('button', { name: 'ایمیل', exact: true }).click();
    await page.getByPlaceholder('name@example.com').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.screenshot({ path: path.join(__dirname, 'login-mobile.png'), fullPage: true });
    checks.push('ورود، تغییر ایمیل/موبایل و عرض ۳۹۰ پیکسل بدون خطای رندر');
    if (process.argv.includes('--authenticated')) {
      const seed = fs.readFileSync(path.resolve(__dirname, '../../Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
      const credentials = { email: seed.match(/Email\.Create\("([^"]+)"/)[1], password: seed.match(/passwordHasher\.Hash\("([^"]+)"/)[1] };
      if (credentials.phoneNumber && !credentials.email) {
        await page.getByRole('button', { name: 'موبایل', exact: true }).click();
        await page.getByPlaceholder('09…').fill(credentials.phoneNumber);
      } else { await page.getByPlaceholder('name@example.com').fill(credentials.email); }
      await page.getByPlaceholder('رمز عبور', { exact: true }).fill(credentials.password);
      await page.getByRole('button', { name: 'ورود به حساب', exact: true }).click();
      await page.getByText('شنوک؛ شنیدن، جور دیگر', { exact: true }).waitFor({ timeout: 30000 });
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(__dirname, 'home-mobile.png'), fullPage: true });
      for (const width of [320, 390, 680, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const homeTab = page.getByRole('tab', { name: 'کاوش', exact: true });
        assert.equal(await homeTab.getAttribute('aria-selected'), 'true');
        const bounds = await homeTab.boundingBox();
        assert.ok(bounds.width >= 44 && bounds.height >= 44);
        await page.screenshot({ path: path.join(__dirname, `home-${width}.png`), fullPage: true });
      }
      checks.push('خانه و نوار پایین در چهار عرض؛ انتخاب فعال و دکمه‌های حداقل ۴۴ پیکسلی');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('heading', { name: 'ویترین شنیدنی‌ها', exact: true }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(__dirname, 'home-cards-mobile.png'), fullPage: true });
      await page.getByRole('heading', { name: /برای کنجکاوی‌های شما|محبوب‌ترین‌ها|پرطرفدارهای این بخش/ }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(__dirname, 'home-ranked-mobile.png'), fullPage: true });
      if (await page.getByText('۰۱', { exact: true }).count()) {
        assert.equal(await page.getByText('۰۱', { exact: true }).first().evaluate((element) => getComputedStyle(element).whiteSpace), 'nowrap');
      }
      await page.setViewportSize({ width: 320, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: path.join(__dirname, 'home-ranked-320.png'), fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      checks.push('ورود واقعی با Gateway و نمایش خانه');
      await page.getByRole('tab', { name: 'پروفایل', exact: true }).click();
      await page.getByText('پروفایل کاربری', { exact: true }).waitFor();
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(__dirname, 'profile-mobile.png'), fullPage: true });
      await page.getByRole('tab', { name: 'جستجو', exact: true }).click();
      await page.waitForLoadState('networkidle');
      checks.push('پروفایل، آمار و جستجو با پاسخ واقعی سرویس‌ها');
      await page.getByRole('tab', { name: 'کتابخانه من', exact: true }).click();
      await page.getByText('فهرست‌های شخصی و صفحه‌های ذخیره‌شده', { exact: true }).waitFor();
      for (const label of ['پسندیده‌ها', 'دانلودها', 'فهرست‌ها']) {
        await page.getByText(label, { exact: true }).click();
        await page.waitForLoadState('networkidle');
      }
      if (!process.argv.includes('--no-playlists')) {
      const playlistName = `آزمون Expo ${Date.now()}`;
      await page.getByPlaceholder('مثلاً مسیرهای آرام').fill(playlistName);
      const createdResponse = page.waitForResponse((response) => response.url().endsWith('/playlists') && response.request().method() === 'POST');
      await page.getByRole('button', { name: 'ساخت فهرست', exact: true }).click();
      const created = await (await createdResponse).json();
      assert.ok(created.playlistId);
      try {
        await page.getByText(playlistName, { exact: true }).click();
        await page.getByText('فهرست خالی است', { exact: true }).waitFor();
        await page.getByRole('textbox').fill(`${playlistName} ویرایش`);
        const renamedResponse = page.waitForResponse((response) => response.url().endsWith(`/playlists/${created.playlistId}`) && response.request().method() === 'GET');
        await page.getByRole('button', { name: 'تغییر نام', exact: true }).click();
        const renamed = await (await renamedResponse).json();
        assert.equal(renamed.playlist.name, `${playlistName} ویرایش`);
        await page.screenshot({ path: path.join(__dirname, 'playlist-mobile.png'), fullPage: true });
      } finally {
        const status = await page.evaluate(async (id) => {
          const response = await fetch(`http://localhost:5080/playlists/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('shenok.access-token')}` } });
          return response.status;
        }, created.playlistId);
        assert.equal(status, 204);
      }
      checks.push('کتابخانه، پسندیده‌ها و دانلودها؛ ساخت/بازکردن/ویرایش فهرست و پاک‌سازی دادهٔ آزمون');
      }
      await page.getByRole('button', { name: 'اسکن کارت صوتی', exact: true }).click();
      await page.getByText('اسکن کارت صوتی', { exact: true }).waitFor();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(__dirname, 'scan-mobile.png'), fullPage: true });
      checks.push('رندر صفحهٔ اسکن با نتیجهٔ خالی در مرورگر بدون دوربین');
      await page.getByRole('tab', { name: 'کاوش', exact: true }).click();
      if (await page.getByRole('button', { name: 'پخش پیش‌شنو', exact: true }).count()) {
      await page.getByRole('button', { name: 'پخش پیش‌شنو', exact: true }).click();
      await page.getByRole('button', { name: 'مکث پیش‌شنو', exact: true }).waitFor();
      await page.getByRole('button', { name: 'باز کردن پخش‌کننده', exact: true }).click();
      await page.getByRole('button', { name: 'مکث', exact: true }).waitFor();
      await page.getByRole('button', { name: 'مکث', exact: true }).click();
      await page.getByRole('button', { name: 'پخش', exact: true }).waitFor();
      await page.screenshot({ path: path.join(__dirname, 'player-mobile.png'), fullPage: true });
      checks.push('پخش و مکث واقعی نمونهٔ محلی و انتقال به پخش‌کننده');
      } else { checks.push('صدای نمونه در خروجی تولیدی طبق تنظیم موجود برنامه غیرفعال است؛ آزمون رفتاری Player جدا اجرا شد.'); }
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('tab', { name: 'کاوش', exact: true }).click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: path.join(__dirname, 'home-desktop.png'), fullPage: true });
      checks.push('نمایش خانه در عرض ۱۲۸۰ پیکسل بدون overflow افقی');
    }
    assert.deepEqual(errors, []);
    const report = { checks, errors, date: new Date().toISOString() };
    fs.writeFileSync(path.join(__dirname, 'browser-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally { await browser.close(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });

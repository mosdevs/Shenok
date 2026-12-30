const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'qa');
const webUrl = process.env.SHENOK_WEB_URL || 'http://localhost:8095';
const widths = [320, 390, 768, 1280];
const title = `آزمون رابط فهرست ${Date.now()}`;
const renamedTitle = `${title} ویرایش`;
const apiPath = (url) => new URL(url).pathname.replace(/\/$/, '');
const playlistRequest = (response, method, id) => response.request().method() === method &&
  (id ? apiPath(response.url()).endsWith(`/playlists/${id}`) : apiPath(response.url()).endsWith('/playlists'));

function readCredentials() {
  if (process.env.SHENOK_TEST_EMAIL && process.env.SHENOK_TEST_PASSWORD) {
    return { email: process.env.SHENOK_TEST_EMAIL, password: process.env.SHENOK_TEST_PASSWORD };
  }
  const source = fs.readFileSync(path.join(root, 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
  const email = source.match(/Email\.Create\("([^"]+)"/)?.[1];
  const password = source.match(/passwordHasher\.Hash\("([^"]+)"/)?.[1];
  if (!email || !password) throw new Error('اطلاعات حساب رسمی توسعه یافت نشد.');
  return { email, password };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const report = {
    date: new Date().toISOString(), webUrl, success: false, checks: [], fonts: [], layouts: [],
    responses: [], serviceUnavailable: [], consoleErrors: [], pageErrors: [], requestFailures: [], cleanup: null,
  };
  const browser = await chromium.launch({
    headless: true, timeout: 30000,
    executablePath: '/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  let stage = 'ورود';
  let authenticated = false;
  let created = null;
  let deleted = false;
  let failure = null;
  const responseTasks = [];
  const screenshot = (name) => page.screenshot({ path: path.join(out, name), fullPage: true, animations: 'disabled', timeout: 15000 });
  const expectedSuccess = (response, label) => {
    assert.ok(response.status() >= 200 && response.status() < 300, `${label}: HTTP ${response.status()}`);
  };
  const waitForResponse = (predicate) => page.waitForResponse(predicate, { timeout: 30000 });
  page.on('pageerror', (error) => report.pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') report.consoleErrors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    if (/\/(playlists|library|favorites|downloads)(?:\/|$)/.test(apiPath(request.url()))) {
      report.requestFailures.push({ method: request.method(), path: apiPath(request.url()), error: request.failure()?.errorText });
    }
  });
  page.on('response', (response) => {
    const request = response.request();
    const pathname = apiPath(response.url());
    if (request.resourceType() !== 'fetch' && request.resourceType() !== 'xhr') return;
    if (/\/(login|playlists|library|favorites|downloads)(?:\/|$)/.test(pathname)) {
      report.responses.push({ method: request.method(), path: pathname, status: response.status() });
    }
    if (response.status() === 503) {
      const entry = { method: request.method(), path: pathname, status: 503 };
      report.serviceUnavailable.push(entry);
      responseTasks.push(response.json().then((body) => { entry.title = body.title; entry.detail = body.detail; }).catch(() => {}));
    }
  });

  async function checkFonts(label) {
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      let persianTexts = 0;
      let inputs = 0;
      const wrong = [];
      for (const element of document.querySelectorAll('body *')) {
        if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') continue;
        const isInput = element.matches('input,textarea,select');
        const directText = [...element.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE).map((child) => child.textContent).join('').trim();
        const isPersian = /[\u0600-\u06ff]/.test(directText);
        if (!isInput && !isPersian) continue;
        if (isInput) inputs++;
        if (isPersian) persianTexts++;
        const font = getComputedStyle(element).fontFamily;
        if (!font.includes('Vazirmatn')) wrong.push({
          text: isInput ? element.getAttribute('aria-label') || element.getAttribute('placeholder') || element.tagName : directText.slice(0, 70), font,
        });
      }
      return { persianTexts, inputs, wrong, loadedFaces: [...document.fonts].filter((face) => /Vazirmatn/.test(face.family) && face.status === 'loaded').length };
    });
    report.fonts.push({ label, ...result });
    assert.ok(result.persianTexts > 0, `${label}: متن فارسی برای بررسی پیدا نشد`);
    assert.ok(result.loadedFaces > 0, `${label}: فایل فونت وزیرمتن بارگذاری نشده`);
    assert.deepEqual(result.wrong, [], `${label}: فونت فارسی ناهماهنگ`);
  }

  async function checkLayouts(label) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const layout = await page.evaluate(() => ({
        width: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth,
      }));
      report.layouts.push({ label, ...layout });
      assert.ok(Math.max(layout.documentWidth, layout.bodyWidth) <= layout.width + 1, `${label}: بیرون‌زدگی افقی در عرض ${width}`);
      await checkFonts(`${label}-${width}`);
      await screenshot(`${label}-${width}.png`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }

  async function verifyNewPlaylistStillExists() {
    assert.ok(created?.id && created?.url, 'شناسهٔ فهرست همین آزمون موجود نیست');
    const result = await page.evaluate(async ({ url }) => {
      const token = localStorage.getItem('shenok.access-token');
      if (!token) return { status: 0 };
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      return { status: response.status, body: response.ok ? await response.json() : null };
    }, { url: created.url });
    assert.equal(result.status, 200, 'فهرست پس از انصراف از حذف باید باقی بماند');
    const playlist = result.body?.playlist || result.body;
    assert.equal(playlist.id, created.id);
    assert.equal(playlist.name, renamedTitle);
  }

  try {
    await page.goto(webUrl, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('name@example.com').waitFor();
    await checkLayouts('login');
    const credentials = readCredentials();
    await page.getByPlaceholder('name@example.com').fill(credentials.email);
    await page.getByPlaceholder('رمز عبور', { exact: true }).fill(credentials.password);
    const loginResponse = waitForResponse((response) => apiPath(response.url()).endsWith('/login') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'ورود به حساب', exact: true }).click();
    expectedSuccess(await loginResponse, 'ورود');
    await page.getByText('شنوک؛ شنیدن، جور دیگر', { exact: true }).waitFor();
    authenticated = true;
    report.checks.push('ورود با حساب توسعه؛ اطلاعات ورود در گزارش ذخیره نشده‌اند.');

    stage = 'کتابخانه و فهرست‌ها';
    const followingResponse = waitForResponse((response) => apiPath(response.url()).endsWith('/library/following') && response.request().method() === 'GET');
    await page.getByRole('tab', { name: 'کتابخانه من', exact: true }).click();
    expectedSuccess(await followingResponse, 'صفحه‌های دنبال‌شده');
    await page.getByRole('heading', { name: 'کتابخانه من', exact: true }).waitFor();
    const listResponse = waitForResponse((response) => playlistRequest(response, 'GET'));
    await page.getByRole('tab', { name: 'فهرست‌ها', exact: true }).click();
    expectedSuccess(await listResponse, 'دریافت فهرست‌ها');
    await page.getByPlaceholder('مثلاً مسیرهای آرام').waitFor();
    assert.equal(await page.getByRole('tab', { name: 'فهرست‌ها', exact: true }).getAttribute('aria-selected'), 'true');
    await checkLayouts('library-playlists');
    report.checks.push('دریافت فهرست‌ها با پاسخ موفق؛ فونت و نبود overflow در عرض‌های ۳۲۰، ۳۹۰، ۷۶۸ و ۱۲۸۰.');

    stage = 'تغییر سریع تب‌ها';
    const rapidStart = report.responses.length;
    await page.getByRole('tab', { name: 'دنبال‌شده‌ها', exact: true }).click();
    await page.getByRole('tab', { name: 'پسندیده‌ها', exact: true }).click();
    const rapidFinalResponse = waitForResponse((response) => playlistRequest(response, 'GET'));
    await page.getByRole('tab', { name: 'فهرست‌ها', exact: true }).click();
    await screenshot('library-rapid-tabs-pending.png');
    expectedSuccess(await rapidFinalResponse, 'فهرست‌ها پس از تغییر سریع تب‌ها');
    await page.getByPlaceholder('مثلاً مسیرهای آرام').waitFor();
    await page.waitForLoadState('networkidle');
    await checkFonts('rapid-tabs-settled');
    await screenshot('library-rapid-tabs-settled.png');
    assert.deepEqual(report.responses.slice(rapidStart).filter((response) => response.status >= 400), [], 'خطا در پاسخ تغییر سریع تب‌ها');
    report.checks.push('تغییر سریع دنبال‌شده‌ها، پسندیده‌ها و فهرست‌ها؛ حفظ محتوای تب نهایی و ثبت دو تصویر.');

    stage = 'ساخت فهرست آزمون';
    await page.getByRole('textbox', { name: 'نام فهرست', exact: true }).fill(title);
    const createResponsePromise = waitForResponse((response) => playlistRequest(response, 'POST'));
    await page.getByRole('button', { name: 'ساخت فهرست', exact: true }).click();
    const createResponse = await createResponsePromise;
    expectedSuccess(createResponse, 'ساخت فهرست');
    const createBody = await createResponse.json();
    assert.match(createBody.playlistId || '', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'شناسهٔ معتبر ساخت فهرست برنگشت');
    const createdUrl = new URL(createResponse.url());
    createdUrl.pathname = `${apiPath(createResponse.url())}/${createBody.playlistId}`;
    createdUrl.search = '';
    created = { id: createBody.playlistId, url: createdUrl.toString(), names: [title, renamedTitle] };
    fs.writeFileSync(path.join(out, 'created-playlist.json'), JSON.stringify({ id: created.id, url: created.url, title, renamedTitle, createdAt: new Date().toISOString() }, null, 2) + '\n');
    const newRow = page.getByRole('button', { name: `باز کردن فهرست ${title}؛ ۰ قسمت`, exact: true });
    await newRow.waitFor();
    const detailResponse = waitForResponse((response) => playlistRequest(response, 'GET', created.id));
    await newRow.click();
    expectedSuccess(await detailResponse, 'باز کردن فهرست ساخته‌شده');
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.getByText('فهرست خالی است', { exact: true }).waitFor();
    await checkLayouts('playlist-detail');

    stage = 'ویرایش نام';
    await page.getByRole('textbox', { name: 'نام فهرست', exact: true }).fill(renamedTitle);
    const renameResponse = waitForResponse((response) => playlistRequest(response, 'PUT', created.id));
    const renamedDetailResponse = waitForResponse((response) => playlistRequest(response, 'GET', created.id));
    await page.getByRole('button', { name: 'تغییر نام', exact: true }).click();
    expectedSuccess(await renameResponse, 'تغییر نام');
    const renamedDetail = await renamedDetailResponse;
    expectedSuccess(renamedDetail, 'دریافت نتیجه تغییر نام');
    const renamedBody = await renamedDetail.json();
    assert.equal((renamedBody.playlist || renamedBody).name, renamedTitle);
    await page.getByRole('heading', { name: renamedTitle, exact: true }).waitFor();
    await page.getByText('نام فهرست تغییر کرد.', { exact: true }).waitFor();
    await checkFonts('playlist-renamed');
    await screenshot('playlist-renamed.png');
    report.checks.push('ساخت یک فهرست با عنوان یکتا، دریافت شناسهٔ سرور، باز کردن و تغییر نام واقعی با پاسخ‌های موفق.');

    stage = 'انصراف و تأیید حذف';
    const deletesBeforeCancel = report.responses.filter((response) => response.method === 'DELETE' && response.path.endsWith(`/playlists/${created.id}`)).length;
    await page.getByRole('button', { name: 'حذف فهرست', exact: true }).click();
    await page.getByRole('heading', { name: 'حذف فهرست؟', exact: true }).waitFor();
    await checkLayouts('playlist-delete-dialog');
    await page.getByRole('button', { name: 'انصراف', exact: true }).click();
    await page.getByRole('heading', { name: 'حذف فهرست؟', exact: true }).waitFor({ state: 'hidden' });
    assert.equal(report.responses.filter((response) => response.method === 'DELETE' && response.path.endsWith(`/playlists/${created.id}`)).length, deletesBeforeCancel, 'انصراف نباید درخواست حذف بفرستد');
    await verifyNewPlaylistStillExists();
    await page.getByRole('button', { name: 'حذف فهرست', exact: true }).click();
    await page.getByRole('heading', { name: 'حذف فهرست؟', exact: true }).waitFor();
    const deleteResponse = waitForResponse((response) => playlistRequest(response, 'DELETE', created.id));
    await page.getByRole('button', { name: 'حذف فهرست', exact: true }).last().click();
    expectedSuccess(await deleteResponse, 'حذف همان فهرست آزمون');
    deleted = true;
    report.cleanup = { id: created.id, status: 'حذف موفق از رابط کاربری؛ تأیید نهایی در جریان است' };
    await page.getByRole('heading', { name: 'کتابخانه من', exact: true }).waitFor();
    const afterDeleteListsResponse = waitForResponse((response) => playlistRequest(response, 'GET'));
    await page.getByRole('tab', { name: 'فهرست‌ها', exact: true }).click();
    const afterDeleteLists = await afterDeleteListsResponse;
    expectedSuccess(afterDeleteLists, 'دریافت کتابخانه پس از حذف');
    const afterDeleteBody = await afterDeleteLists.json();
    assert.equal(afterDeleteBody.items.some((item) => item.id === created.id), false, 'فهرست حذف‌شده در کتابخانه باقی مانده است');
    await page.getByPlaceholder('مثلاً مسیرهای آرام').waitFor();
    const verifyDeleted = await page.evaluate(async ({ url }) => {
      const response = await fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem('shenok.access-token')}` } });
      return { status: response.status, body: response.ok ? await response.json() : null };
    }, { url: created.url });
    report.cleanup.verificationStatus = verifyDeleted.status;
    assert.ok(verifyDeleted.status === 404 || (verifyDeleted.status === 200 && verifyDeleted.body?.playlist === null), `دریافت فهرست حذف‌شده باید ۴۰۴ یا فهرست تهی باشد؛ HTTP ${verifyDeleted.status}`);
    report.cleanup = { id: created.id, status: 'حذف موفق از رابط کاربری و تأیید نبود فهرست', verificationStatus: verifyDeleted.status };
    await screenshot('library-after-test-delete.png');
    report.checks.push('انصراف از حذف بدون درخواست DELETE؛ تأیید حذف فقط فهرست ایجادشده در همین اجرا و بررسی نبود فهرست در پاسخ سرور.');

    await Promise.allSettled(responseTasks);
    assert.deepEqual(report.serviceUnavailable, [], 'پاسخ ۵۰۳ مشاهده شد؛ جزئیات در serviceUnavailable ثبت شده است');
    assert.deepEqual(report.pageErrors, [], 'خطای JavaScript مرورگر');
    assert.deepEqual(report.requestFailures, [], 'درخواست کتابخانه ناموفق بود');
    report.success = true;
  } catch (error) {
    failure = error;
    report.failure = { stage, message: error.message };
    if (!authenticated) {
      await page.locator('input').evaluateAll((elements) => elements.forEach((element) => { element.value = ''; })).catch(() => {});
    }
    await screenshot('failure.png').catch(() => {});
  } finally {
    // هیچ فهرستی از نتیجهٔ جست‌وجو یا کتابخانه حذف نمی‌شود؛ فقط شناسهٔ پاسخ POST همین اجرا مجاز است.
    if (created && !deleted) {
      try {
        const cleanup = await page.evaluate(async ({ url, id, names }) => {
          const token = localStorage.getItem('shenok.access-token');
          if (!token) return { status: 0, reason: 'نشست برای پاکسازی موجود نیست' };
          const headers = { Authorization: `Bearer ${token}` };
          const existing = await fetch(url, { headers });
          if (existing.status === 404) return { status: 404, alreadyDeleted: true };
          if (!existing.ok) return { status: existing.status, reason: 'دریافت برای تأیید مالکیت دادهٔ آزمون شکست خورد' };
          const body = await existing.json();
          if (body.playlist === null) return { status: existing.status, alreadyDeleted: true };
          const playlist = body.playlist || body;
          if (playlist.id !== id || !names.includes(playlist.name)) return { status: 0, reason: 'شناسه یا نام با فهرست همین آزمون یکسان نیست؛ حذف انجام نشد' };
          const response = await fetch(url, { method: 'DELETE', headers });
          return { status: response.status };
        }, created);
        report.cleanup = { id: created.id, ...cleanup };
        if (!([200, 204, 404].includes(cleanup.status))) {
          failure ||= new Error('پاکسازی فهرست همان آزمون انجام نشد؛ created-playlist.json را بررسی کنید.');
        }
      } catch (error) { report.cleanup = { id: created.id, error: error.message }; failure ||= error; }
    }
    await Promise.allSettled(responseTasks);
    fs.writeFileSync(path.join(out, 'service-unavailable.json'), JSON.stringify(report.serviceUnavailable, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close();
  }
  console.log(JSON.stringify({ success: report.success, checks: report.checks, response503Count: report.serviceUnavailable.length, cleanup: report.cleanup, report: path.join(out, 'browser-report.json') }, null, 2));
  if (failure) throw failure;
})().catch((error) => { console.error(error.message); process.exitCode = 1; });

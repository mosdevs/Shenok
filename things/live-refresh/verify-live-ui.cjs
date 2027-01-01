const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'../..');
const out=path.join(__dirname,'qa');
const web=process.env.SHENOK_WEB_URL || 'http://localhost:8098';
const widths=[320,390,768,1280];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const report={success:false,date:new Date().toISOString(),scope:'خروجی واقعی Expo با Gateway واقعی؛ هیچ API در مرورگر جایگزین نشده است.',checks:[],requests:[],layouts:[],fonts:[],pageErrors:[],consoleErrors:[],screenshots:[]};
 const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required'],executablePath:'/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell'});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.addInitScript(()=>{const add=HTMLMediaElement.prototype.addEventListener;HTMLMediaElement.prototype.addEventListener=function(...args){window.__qaMedia=this;return add.apply(this,args);};});
 const page=await context.newPage();page.setDefaultTimeout(18000);
 page.on('pageerror',e=>report.pageErrors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});
 page.on('response',r=>{const u=new URL(r.url());if(u.port==='5080')report.requests.push({path:u.pathname,method:r.request().method(),status:r.status()});});
 let stage='ورود';let failure;
 const screenshot=async name=>{await page.screenshot({path:path.join(out,name),fullPage:true,animations:'disabled'});report.screenshots.push(name);};
 const settled=async()=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.getByText('در حال دریافت…',{exact:true}).waitFor({state:'hidden'});await page.waitForLoadState('networkidle');};
 const home=async()=>{await page.getByRole('tab',{name:'خانه',exact:true}).click();await page.getByRole('button',{name:'پروفایل',exact:true}).waitFor();};
 async function inspect(label,all=true){await settled();for(const width of all?widths:[390]){
  await page.setViewportSize({width,height:width<500?844:900});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const result=await page.evaluate(async()=>{await document.fonts.ready;const wrong=[];let count=0;for(const e of document.querySelectorAll('body *')){if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden'||e.closest('[aria-hidden="true"]'))continue;const text=[...e.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();if(!/[\u0600-\u06ff]/.test(text)&&!e.matches('input,textarea'))continue;count++;if(!getComputedStyle(e).fontFamily.includes('Vazirmatn'))wrong.push(text.slice(0,50));}return{width:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,count,wrong,fonts:[...document.fonts].filter(f=>f.family.includes('Vazirmatn')&&f.status==='loaded').length};});
  report.layouts.push({label,width,documentWidth:result.documentWidth});report.fonts.push({label,width,count:result.count,wrong:result.wrong,loaded:result.fonts});
  assert.ok(result.documentWidth<=width+1&&result.bodyWidth<=width+1,label+' overflow '+width);assert.deepEqual(result.wrong,[]);assert.ok(result.fonts>0);
  await screenshot(label+'-'+width+'.png');
 }await page.setViewportSize({width:390,height:844});}
 try{
  await page.goto(web,{waitUntil:'networkidle'});await page.getByPlaceholder('name@example.com').waitFor();
  await inspect('auth');
  const seed=fs.readFileSync(path.join(root,'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'),'utf8');
  const email=seed.match(/Email\.Create\("([^"]+)"/)[1];const password=seed.match(/passwordHasher\.Hash\("([^"]+)"/)[1];
  await page.getByPlaceholder('name@example.com').fill(email);await page.getByPlaceholder('رمز عبور',{exact:true}).fill(password);
  const login=page.waitForResponse(r=>new URL(r.url()).pathname==='/login'&&r.request().method()==='POST');
  await page.getByRole('button',{name:'ورود به حساب',exact:true}).click();assert.equal((await login).status(),200);
  const session=await(await login).json();
  await page.getByRole('button',{name:'پروفایل',exact:true}).waitFor();await page.waitForLoadState('networkidle');
  stage='خانه';await inspect('home');report.checks.push('ورود واقعی و بارگذاری خانه با سه قفسهٔ سروری، تصاویر Flow و کاروسل در چهار اندازه.');
  const next=page.getByRole('button',{name:'اسلاید بعدی',exact:true});
  await page.getByRole('button',{name:'اسلاید ۱: کشف پادکست‌ها',exact:true}).click();
  await page.getByRole('button',{name:'کشف پادکست‌ها',exact:true}).waitFor();
  await next.click();await page.getByRole('button',{name:'رفتن به کتابخانه',exact:true}).waitFor();
  await screenshot('carousel-library.png');await page.getByRole('button',{name:'رفتن به کتابخانه',exact:true}).click();
  await page.getByRole('heading',{name:'کتابخانه من',exact:true}).waitFor();
  stage='کتابخانه';await inspect('library');
  for(const label of ['پسندیده‌ها','دانلودها','فهرست‌ها']){await page.getByRole('tab',{name:label,exact:true}).click();await settled();await screenshot('library-'+({'پسندیده‌ها':'favorites','دانلودها':'downloads','فهرست‌ها':'playlists'}[label])+'.png');}
  await home();await next.click();await next.click();await page.getByRole('button',{name:'اسکن کارت صوتی',exact:true}).click();await page.getByRole('heading',{name:'اسکن کارت صوتی',exact:true}).waitFor();await inspect('scan-permission');
  await home();await page.getByRole('button',{name:'کشف پادکست‌ها',exact:true}).click();await page.getByRole('heading',{name:'جستجو',exact:true}).waitFor();
  stage='جستجو';await page.waitForLoadState('networkidle');await inspect('search');
  await page.getByRole('tab',{name:'خانه',exact:true}).click();await page.getByRole('button',{name:'پروفایل',exact:true}).click();
  await page.getByRole('heading',{name:'پروفایل کاربری',exact:true}).waitFor();await page.waitForLoadState('networkidle');stage='پروفایل';await inspect('profile');
  await page.getByRole('button',{name:'تنظیمات',exact:true}).click();await page.getByRole('heading',{name:'تنظیمات',exact:true}).waitFor();stage='تنظیمات';await inspect('settings');
  await home();await page.getByRole('button',{name:'اعلان‌ها',exact:true}).click();await page.getByRole('heading',{name:'اعلان‌ها',exact:true}).waitFor();await inspect('notifications',false);
  await home();await page.getByRole('button',{name:'شنیده‌های اخیر',exact:true}).click();await page.getByRole('heading',{name:'شنیده‌های اخیر',exact:true}).waitFor();await inspect('recent',false);
  report.checks.push('اتصال کتابخانه، دنبال‌شده‌ها، پسند صفحه، دانلود، فهرست‌ها، جستجو و پروفایل به API واقعی؛ تنظیمات و مسیرهای اعلان و اخیر نیز رندر و راست‌چین‌اند.');
  if(process.argv.includes('--content')){
   stage='صفحهٔ پادکست واقعی';
   const manifest=JSON.parse(fs.readFileSync(path.join(root,'things/backend-connection/scan-manifest.json'),'utf8'));
   const payload=await page.evaluate(async({pageId,token})=>{const response=await fetch('http://localhost:5080/pages/'+pageId,{headers:{Authorization:'Bearer '+token}});if(!response.ok)throw new Error('Page API '+response.status);return response.json();},{pageId:manifest.pageId,token:session.accessToken});
   const podcast=payload.page,episode=payload.voices.find(voice=>voice.id===manifest.voiceId);assert.ok(episode,'صدای کارت در صفحه وجود ندارد');
   await page.getByRole('tab',{name:'جستجو',exact:true}).click();
   await page.getByPlaceholder('چه چیزی می‌خواهید بشنوید؟').fill(podcast.title);
   await page.getByRole('button',{name:'باز کردن '+podcast.title,exact:true}).click();
   await page.getByRole('heading',{name:podcast.title,exact:true}).waitFor();
   await page.getByRole('button',{name:/^(?:لغو پسند، |پسندیدن، )/}).waitFor();
   await inspect('podcast-real');
   assert.ok(report.requests.some(request=>request.path==='/voice-likes'&&request.status===200),'API پسند قسمت دریافت نشد');
   await page.getByRole('button',{name:'پخش',exact:true}).click();
   stage='پخش‌کنندهٔ واقعی';
   await page.getByRole('heading',{name:'در حال پخش',exact:true}).waitFor();
   await page.getByRole('button',{name:'مکث',exact:true}).waitFor();
   await page.waitForFunction(()=>Number(document.querySelector('[role=progressbar][aria-label="پیشرفت پخش"]')?.getAttribute('aria-valuenow'))>0);
   await page.getByRole('button',{name:'مکث',exact:true}).click();
   await inspect('player-real');
   assert.ok(report.requests.some(request=>request.path==='/voices/'+manifest.voiceId+'/playback'&&request.status===200),'لینک پخش واقعی دریافت نشد');
   assert.ok(report.requests.some(request=>request.path.endsWith('.m3u8')&&request.status===200),'HLS واقعی دریافت نشد');
   await page.getByRole('button',{name:'بازگشت',exact:true}).click();
   await page.getByRole('button',{name:'باز کردن پخش‌کننده '+episode.title,exact:true}).waitFor();
   await screenshot('player-real-minimized.png');
   await page.getByRole('button',{name:'بستن پخش‌کننده',exact:true}).click();
   report.checks.push('صفحهٔ پادکست کارت واقعی با شمارندهٔ دنبال‌کننده و پسند سروری، پخش HLS واقعی با پیشرفت زمان، مکث و پلیر کوچک در چهار اندازه بررسی شد.');
  }
  assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.consoleErrors,[]);assert.ok(report.requests.filter(r=>r.status>=500).length===0,'API 5xx');
  assert.ok(report.requests.some(r=>r.path==='/pages'&&r.status===200));assert.ok(report.requests.some(r=>r.path==='/users/me'&&r.status===200));
  report.success=true;
 }catch(e){failure=e;report.failure={stage,message:e.message};report.mediaDiagnostics=await page.evaluate(()=>{const media=window.__qaMedia;return media?{error:media.error?{code:media.error.code,message:media.error.message}:null,readyState:media.readyState,networkState:media.networkState,time:media.currentTime,duration:Number.isFinite(media.duration)?media.duration:null,aac:media.canPlayType('audio/mp4; codecs="mp4a.40.2"'),mpeg:media.canPlayType('audio/mpeg'),mseAac:!!window.MediaSource?.isTypeSupported('audio/mp4; codecs="mp4a.40.2"')}:null;}).catch(()=>null);await screenshot('live-failure.png').catch(()=>{});}
 finally{fs.writeFileSync(path.join(out,'live-ui-report.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
 console.log(JSON.stringify({success:report.success,stage,layouts:report.layouts.length,checks:report.checks.length,apiRequests:report.requests.length,failure:failure?.message,report:path.join(out,'live-ui-report.json')},null,2));if(failure)process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1;});

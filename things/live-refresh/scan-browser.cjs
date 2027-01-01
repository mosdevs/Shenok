/* آزمون اسکن زنده: فقط دوربین به فریم‌های کنترل‌شده متصل می‌شود؛ تمام APIها واقعی‌اند. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('/home/mos/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const project = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'qa');
const webUrl = process.env.SHENOK_WEB_URL || 'http://localhost:8098';
const apiUrl = process.env.SHENOK_TEST_API_ORIGIN || 'http://localhost:5080';
const cardPath = process.env.SHENOK_SCAN_CARD || path.join(project, 'things/backend-connection/scan-card.png');
const withoutCard = process.argv.includes('--without-card');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const report = { success: false, complete: !withoutCard, time: new Date().toISOString(), scope: 'دوربین کنترل‌شدهٔ مرورگر با خروجی واقعی Expo و Gateway/Recognition واقعی؛ هیچ پاسخ API جعل نمی‌شود.', limitations: withoutCard ? ['کارت ثبت‌شده هنوز موجود نیست؛ موفقیت شناسایی و بارگذاری گالری در این اجرا آزموده نمی‌شود.'] : [], checks: [], scans: [], pageErrors: [], consoleErrors: [], screenshots: [] };
  let stage='آماده‌سازی';
  const seed = fs.readFileSync(path.join(project, 'Shenok.Back/src/Services/Identity/Shenok.Back.IdentityService.Api/IdentityTestUserSeeder.cs'), 'utf8');
  const credentials = { email: seed.match(/Email\.Create\("([^"]+)"/)[1], password: seed.match(/passwordHasher\.Hash\("([^"]+)"/)[1] };
  const login = await fetch(apiUrl + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials) });
  assert.equal(login.status, 200, 'ورود حساب توسعه موفق نبود');
  const tokens = await login.json();
  const card = withoutCard ? null : 'data:image/png;base64,' + fs.readFileSync(cardPath).toString('base64');
  const browser=await chromium.launch({headless:true, executablePath:'/home/mos/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',args:['--autoplay-policy=no-user-gesture-required']});
  async function createPage(denied = false) {
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await context.addInitScript(({tokens,card,denied})=>{
      localStorage.setItem('shenok.access-token',tokens.accessToken);localStorage.setItem('shenok.refresh-token',tokens.refreshToken);localStorage.setItem('shenok.access-token-expires',tokens.accessTokenExpiresAt);
      const permissionQuery=navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query=async options=>options.name==='camera'?{state:denied?'denied':'granted',onchange:null,addEventListener(){},removeEventListener(){}}:permissionQuery(options);
      const state=window.__qaCamera={mode:'blank',tracks:[],getUserMediaCalls:0,stopped:0,uploads:[]};
      const realFetch=window.fetch.bind(window);
      window.fetch=async (input,options)=>{
        const url=typeof input==='string'?input:input.url;
        if(new URL(url,location.href).pathname==='/scans' && options?.body instanceof FormData){
          const file=options.body.get('image');
          if(file instanceof Blob){
            const bytes=await file.arrayBuffer();const header=new DataView(bytes);
            const base64=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(file);});
            state.uploads.push({png:header.byteLength>=24 && header.getUint32(0)===0x89504e47, width:header.byteLength>=24?header.getUint32(16):null,height:header.byteLength>=24?header.getUint32(20):null,base64});
          }
        }
        return realFetch(input,options);
      };
      const image=new Image();if(card)image.src=card;
      navigator.mediaDevices.getUserMedia=async ()=>{
        state.getUserMediaCalls++;
        if(denied)throw new DOMException('Permission denied','NotAllowedError');
        if(card)await image.decode();
        const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;
        const ctx=canvas.getContext('2d');
        const draw=()=>{
          ctx.fillStyle='#ffffff';ctx.fillRect(0,0,720,720);
          const video=document.querySelector('video');
          const layout=video?.getBoundingClientRect();
          if(card && state.mode!=='blank' && layout?.width){
            const scale=Math.max(layout.width/720,layout.height/720);
            const gw=layout.width*.88,gh=gw/(107/40);
            const gx=(720-layout.width/scale)/2+(layout.width-gw)/2/scale;
            const gy=(720-layout.height/scale)/2+(layout.height-gh)/2/scale;
            ctx.imageSmoothingEnabled=false;
            if(state.mode==='card')ctx.drawImage(image,gx,gy,gw/scale,gh/scale);
            else if(state.mode==='outside')ctx.drawImage(image,gx,0,gw/scale,Math.min(gy-15,gh/scale));
          }
        };
        draw();const timer=setInterval(draw,50);
        const stream=canvas.captureStream(20),track=stream.getVideoTracks()[0];
        const settings=track.getSettings.bind(track);track.getSettings=()=>({...settings(),width:720,height:720,facingMode:'environment'});
        const stop=track.stop.bind(track);track.stop=()=>{state.stopped++;clearInterval(timer);stop();};state.tracks.push(track);
        return stream;
      };
    },{tokens,card,denied});
    const page=await context.newPage();page.setDefaultTimeout(25000);
    page.on('pageerror',e=>report.pageErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});
    page.on('request',request=>{
      if(request.method()==='POST'&&new URL(request.url()).pathname==='/scans'){
        const body=request.postDataBuffer();const pngAt=body?body.indexOf(Buffer.from([137,80,78,71,13,10,26,10])):-1;
        report.scans.push({method:request.method(),path:'/scans',png:pngAt>=0,width:pngAt>=0?body.readUInt32BE(pngAt+16):null,height:pngAt>=0?body.readUInt32BE(pngAt+20):null,status:null});
      }
    });
    page.on('response',response=>{if(response.request().method()==='POST'&&new URL(response.url()).pathname==='/scans'){const item=report.scans.findLast(x=>x.status===null);if(item)item.status=response.status();}});
    await page.goto(webUrl,{waitUntil:'networkidle'});await page.getByRole('tab',{name:'اسکن',exact:true}).click();
    await page.getByRole('heading',{name:'اسکن کارت صوتی',exact:true}).waitFor();
    return{page,context};
  }
  async function shot(page,name){await page.screenshot({path:path.join(out,name),fullPage:true});report.screenshots.push(name);}
  let activePage;
  try{
    stage='مجوز ردشده و گالری';
    const denied=await createPage(true);activePage=denied.page;
    await denied.page.getByText('اجازهٔ دوربین لازم است',{exact:true}).waitFor();
    assert.equal(await denied.page.locator('video').count(),0);
    assert.equal(await denied.page.evaluate(()=>window.__qaCamera.getUserMediaCalls),0);
    await shot(denied.page,'scan-permission-denied-390.png');
    if(!withoutCard){
      const fileChooser=denied.page.waitForEvent('filechooser');await denied.page.getByRole('button',{name:'انتخاب از گالری',exact:true}).click();
      await(await fileChooser).setFiles(cardPath);
      await denied.page.getByText('صدای کارت پیدا شد',{exact:true}).waitFor();
      assert.equal(report.scans.at(-1).status,200);
      report.checks.push('بدون دسترسی دوربین، هیچ stream باز نمی‌شود؛ گالری با PNG کارت ثبت‌شده به API واقعی پاسخ موفق می‌دهد.');
    }else{
      assert.ok(await denied.page.getByRole('button',{name:'انتخاب از گالری',exact:true}).isEnabled());
      report.checks.push('با مجوز ردشده، stream دوربین باز نمی‌شود و دکمهٔ انتخاب گالری در دسترس است.');
    }
    await denied.context.close();

    stage='دوربین زنده و فریم سفید';
    const live=await createPage(false);activePage=live.page;
    await live.page.locator('video').waitFor();
    await live.page.waitForFunction(()=>{const video=document.querySelector('video');return video?.readyState>=2&&video.videoWidth===720;});
    const before=report.scans.length;
    await live.page.waitForTimeout(3400);
    assert.equal(report.scans.length,before,'فریم سفید به سرور ارسال شد');
    await shot(live.page,'scan-live-blank-390.png');
    report.checks.push('پیش‌نمایش زندهٔ ۷۲۰×۷۲۰ فعال است و در چند چرخه بررسی فریم سفید هیچ تصویر/API ارسال نمی‌شود.');

    if(!withoutCard){
    stage='کارت بیرون از کادر';
    await live.page.evaluate(()=>{window.__qaCamera.mode='outside';});
    await live.page.waitForTimeout(3000);
    assert.equal(report.scans.length,before,'کارت بیرون از کادر به سرور ارسال شد');
    report.checks.push('کارت خارج از محدودهٔ مشخص‌شده باعث درخواست شناسایی نمی‌شود.');

    stage='تشخیص خودکار کارت معتبر';
    await live.page.evaluate(()=>{window.__qaCamera.mode='card';});
    await live.page.getByText('صدای کارت پیدا شد',{exact:true}).waitFor();
    assert.equal(report.scans.length,before+1,'کارت ثابت بیش از یک بار ارسال شد');
    const scan=report.scans.at(-1);const upload=await live.page.evaluate(()=>window.__qaCamera.uploads.at(-1));
    const {base64,...metadata}=upload;Object.assign(scan,metadata);fs.writeFileSync(path.join(out,'live-upload.png'),Buffer.from(base64,'base64'));
    assert.equal(scan.status,200);assert.equal(scan.png,true);assert.equal(scan.width,428);assert.equal(scan.height,160);
    await shot(live.page,'scan-live-success-390.png');
    await live.page.waitForTimeout(2200);assert.equal(report.scans.length,before+1);
    assert.ok(await live.page.evaluate(()=>window.__qaCamera.tracks.every(track=>track.readyState==='ended')),'دوربین بعد از نتیجه متوقف نشد');
    report.checks.push('کارت واقعی پس از دو فریم پایدار خودکار شناسایی شد؛ فقط PNG برش‌خوردهٔ ۴۲۸×۱۶۰ به Gateway واقعی رفت، پاسخ۲۰۰ شد و دوربین متوقف گردید.');
    }

    await live.page.evaluate(()=>{window.__qaCamera.mode='blank';});
    stage='توقف در پس‌زمینه و بازگشت';
    if(!withoutCard)await live.page.getByRole('button',{name:'اسکن یک کارت دیگر',exact:true}).click();
    await live.page.locator('video').waitFor();
    await live.page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
    await live.page.getByText('دوربین در پس‌زمینه متوقف است',{exact:true}).waitFor();
    await live.page.waitForFunction(()=>window.__qaCamera.tracks.every(track=>track.readyState==='ended'));
    const hiddenScans=report.scans.length;await live.page.waitForTimeout(1400);assert.equal(report.scans.length,hiddenScans);
    await shot(live.page,'scan-background-390.png');
    await live.page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
    await live.page.locator('video').waitFor();
    await live.page.waitForFunction(()=>window.__qaCamera.tracks.some(track=>track.readyState==='live'));
    report.checks.push('با رویداد visibility پس‌زمینه streamها بسته و درخواست‌ها متوقف شدند؛ بازگشت foreground دوربین را دوباره فعال کرد.');

    stage='خروج از صفحه و توقف stream';
    await live.page.getByRole('tab',{name:'خانه',exact:true}).click();
    await live.page.getByRole('button',{name:'پروفایل',exact:true}).waitFor();
    await live.page.waitForFunction(()=>window.__qaCamera.tracks.every(track=>track.readyState==='ended'));
    const after=report.scans.length;await live.page.waitForTimeout(1400);assert.equal(report.scans.length,after);
    report.checks.push('با خروج از اسکن همهٔ trackهای دوربین بسته و ارسال‌ها متوقف می‌شوند.');
    await live.context.close();
    assert.deepEqual(report.pageErrors,[]);report.success=true;
  }catch(error){report.failure={stage,message:error.message};await shot(activePage,'scan-failure.png').catch(()=>{});
    const upload=await activePage?.evaluate(()=>window.__qaCamera.uploads.at(-1)).catch(()=>null);
    if(upload?.base64){fs.writeFileSync(path.join(out,'live-upload.png'),Buffer.from(upload.base64,'base64'));const {base64,...metadata}=upload;Object.assign(report.scans.at(-1),metadata);}
    process.exitCode=1;}
  finally{fs.writeFileSync(path.join(out,withoutCard?'scan-partial-report.json':'scan-report.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
  console.log(JSON.stringify({success:report.success,complete:report.complete,stage,checks:report.checks.length,scans:report.scans,report:path.join(out,withoutCard?'scan-partial-report.json':'scan-report.json'),failure:report.failure},null,2));
})().catch(error=>{console.error(error.message);process.exitCode=1;});

// Browser cold-start check. A real W press or a touch on the pad must change position.
'use strict';
const {chromium} = require(process.env.LECH_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
const args = process.argv.slice(2);
const url = args.find(v=>/^https?:/.test(v)) || 'http://127.0.0.1:8000/';
const touch = args.includes('--touch');
(async()=>{
  const browser = await chromium.launch({
    executablePath:process.env.LECH_CHROMIUM || undefined,
    args:['--enable-webgl','--enable-gpu',...(process.platform==='darwin' ? ['--use-angle=metal'] : [])]
  });
  try {
    const page = await browser.newPage({
      viewport:touch ? {width:844,height:390} : {width:1440,height:810},
      hasTouch:touch, isMobile:touch, deviceScaleFactor:touch?2:1, serviceWorkers:'block'
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const cdp=await page.context().newCDPSession(page);
    if(args.includes('--limited')){
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions',{
        offline:false,latency:160,downloadThroughput:2250000,uploadThroughput:500000
      });
    }
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.walkReady||window.albumReady||window.albumError,null,{timeout:60000});
    const start = await page.evaluate(()=>window.snowWalk?.state());
    assert(start,'Walking stage unavailable');
    const metrics=await page.evaluate(()=>{
      const mark=name=>Math.round(performance.getEntriesByName('lech-'+name)[0]?.startTime)||null;
      const terrain=performance.getEntriesByType('resource').filter(e=>
        /\/(light-[^/]+|walk\.bin|(?:grove|pines|(?:sky|slope)-[a-z]+)\.pack|entry\.js|three\.min\.js)\?/.test(e.name));
      const bytes=performance.getEntriesByType('navigation')[0].transferSize+
        terrain.reduce((n,file)=>n+file.transferSize,0);
      return {firstViewMs:mark('light'),controlsMs:mark('controls'),walkMs:mark('walk'),bytes};
    });
    assert(metrics.walkMs!==null,'3D walking marker missing');
    if(touch){
      const b = await page.locator('#joystick').boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+8}]});
    }else await page.keyboard.down('w');
    await page.waitForFunction(z=>window.snowWalk?.state().z<z,start.z,{timeout:4000});
    const firstMoveMs = await page.evaluate(()=>Math.round(performance.now()));
    if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('w');
    const before = await page.evaluate(()=>window.snowWalk.state());
    console.log({touch,...metrics,firstMoveMs});
    if(!args.includes('--quick')){
      await page.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:240000});
      const result = await page.evaluate(()=>window.albumError ? {error:window.albumError} : {
        fullMs: Math.round(performance.getEntriesByName('lech-complete')[0].startTime),
        x:player.x, z:player.z, mode:window.exploreState().mode
      });
      console.log(result);
      assert(!result.error,result.error);
      assert(Math.hypot(before.x-result.x,before.z-result.z)<.18,'Position changed during handoff');
      if(args.includes('--memory')){
        // Measure the retained JS heap and backing stores, not total browser RAM.
        await page.waitForTimeout(1400);
        const session = cdp;
        await session.send('HeapProfiler.collectGarbage');
        const {usedSize,backingStorageSize} = await session.send('Runtime.getHeapUsage');
        const requests = await page.evaluate(()=>performance.getEntriesByType('resource')
          .filter(e=>e.name.startsWith(location.origin+'/')).length);
        console.log({requests, jsHeapMiB: Math.round(usedSize/1048576),
          backingStoresMiB: Math.round(backingStorageSize/1048576)});
      }
      await page.keyboard.press('k');
      await page.locator('#picker').waitFor({state:'visible',timeout:4000});
    }
    assert.deepEqual(errors,[]);
    assert(firstMoveMs<10000,'First movement took at least ten seconds');
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

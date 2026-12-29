// Exercise the optional local surface tables in an isolated browser profile.
// Use a local server. A normal visit never has to grant storage permission.
'use strict';
const {chromium}=require(process.env.LECH_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const args=process.argv.slice(2);
const url=args.find(a=>/^https?:/.test(a))||'http://127.0.0.1:8000/';
const touch=args.includes('--touch');
const name='lech-snow-grids-v1';
const tile=touch?'touch':'desktop';

async function check(ctx,mode){
  const page=await ctx.newPage(),errors=[];
  try{
    page.on('pageerror',err=>errors.push(err.message));
    const cdp=await ctx.newCDPSession(page);
    const network=require('./network-metrics.cjs')(cdp);
    await cdp.send('Network.enable');
    // Exercise a cold connection and then the same route with a warm HTTP cache.
    await cdp.send('Network.emulateNetworkConditions',{
      offline:false,latency:175,downloadThroughput:10000000,uploadThroughput:1e6
    });
    await page.addInitScript(mode=>{
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>f.name==='animate'?0:raf(f);
      window.gridWrites=[];
      const put=Cache.prototype.put;
      Cache.prototype.put=function(key,response){
        const p=put.call(this,key,response);
        if(String(key).includes('/.computed/'))window.gridWrites.push(p);
        return p;
      };
      if(mode==='blocked')Object.defineProperty(window,'caches',{
        get(){throw new DOMException('Disabled for this test','SecurityError')}
      });
      if(mode==='hung')CacheStorage.prototype.open=()=>new Promise(()=>{});
      if(mode==='quota')Cache.prototype.put=()=>Promise.reject(new DOMException('Full','QuotaExceededError'));
    },mode);
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
    await page.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:60000});
    assert.equal(await page.evaluate(()=>window.albumError||null),null);
    assert.equal(await page.evaluate(()=>!!window.walkReady),true);
    await page.waitForFunction(()=>!document.getElementById('firstWalk'));
    const snapshot=await page.evaluate(async()=>{
      await Promise.all(window.gridWrites);
      for(let i=0;i<3;i++)frame(1/60);
      const buffers=[terrain.geometry.attributes.position.array,u.lechTop.value.image.data];
      scene.traverse(o=>{
        if(o.name.includes('细雪面')&&o.geometry?.attributes.normal)
          buffers.push(o.geometry.attributes.normal.array);
      });
      const grids=await Promise.all(buffers.map(async data=>Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256',data)))));
      return {image:q('gl').toDataURL('image/png'),grids,colliders:snowBody.world.colliders.len(),
        writes:window.gridWrites.length,tables:performance.getEntriesByType('resource')
          .filter(e=>/\/terrain\.pack|\/snow-(?:desktop|touch)-/.test(e.name)).length};
    });
    let size;
    if(['cold','warm','damaged'].includes(mode)){
      const info=await page.evaluate(async({name,tile,mode})=>{
        const cache=await caches.open(name),keys=await cache.keys();
        const key=keys.find(k=>k.url.endsWith('/'+tile));
        if(!key)throw Error('Missing '+tile+' grid');
        const all=await Promise.all(keys.map(async key=>(await (await cache.match(key)).blob()).size));
        if(mode==='warm'){
          // Keep a valid deflate stream, size and metadata. A digest must catch
          // this one changed word even if no screenshot would show the damage.
          const stored=await cache.match(key);
          const planes=new Uint8Array(await new Response(stored.body.pipeThrough(
            new DecompressionStream('deflate'))).arrayBuffer());
          planes[4]^=1;
          const stream=new Blob([planes]).stream().pipeThrough(new CompressionStream('deflate'));
          await cache.put(key,new Response(stream,{headers:stored.headers}));
        }
        return {count:keys.length,size:all.reduce((a,b)=>a+b,0)};
      },{name,tile,mode});
      size=info.size;
      assert.equal(info.count,7);
      assert.equal(snapshot.writes,{cold:7,warm:0,damaged:1}[mode]);
    }
    assert.equal(snapshot.tables,0,'Downloaded optional tables');
    const net=network();
    assert(!net.canceled&&!net.failed);
    assert.deepEqual(errors,[]);
    console.log(mode,{requests:net.requests,bytes:net.bytes,stored:size,writes:snapshot.writes});
    return {image:createHash('sha256').update(snapshot.image).digest('hex'),
      grids:snapshot.grids,colliders:snapshot.colliders};
  }finally{await page.close()}
}

(async()=>{
  assert(['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname),'Use a local server');
  const browser=await chromium.launch({executablePath:process.env.LECH_CHROMIUM||undefined,
    args:['--enable-webgl','--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[])]});
  try{
    const options={viewport:touch?{width:844,height:390}:{width:1440,height:810},
      isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1,serviceWorkers:'block'};
    const ctx=await browser.newContext(options);
    const ref=await check(ctx,'cold');
    for(const mode of ['warm','damaged','blocked','hung','quota']){
      if(mode==='quota'){
        const empty=await browser.newContext(options);
        try{assert.deepEqual(await check(empty,mode),ref)}finally{await empty.close()}
      }else assert.deepEqual(await check(ctx,mode),ref);
    }
    console.log('Six visits match including the terrain, fine normals and collider count.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});

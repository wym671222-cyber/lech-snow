// Replay both GitHub routes with local assets. A request outside the allowlist
// fails the test. Timings here are synthetic and are not public benchmarks.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.LECH_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..');
const pages='https://wym671222-cyber.github.io/lech-snow/';
const raw='https://raw.githubusercontent.com/wym671222-cyber/lech-snow/main/';
const mime={avif:'image/avif',webp:'image/webp',jpg:'image/jpeg',
  js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8'};

async function verify(browser,scenario){
  const page=await browser.newPage({viewport:{width:1440,height:810},serviceWorkers:'block'});
  const errors=[],copies=[],ranges=[],counts=new Map();
  page.on('pageerror',e=>errors.push(e.message));
  try{
    if(['slow-pages','slow-raw','tail'].includes(scenario)){
      await page.addInitScript(test=>{
        const fetchOriginal=window.fetch;
        window.fetch=async(url,options)=>{
          const response=await fetchOriginal(url,options);
          if(test==='tail'&&!String(url).includes('grove.pack'))return response;
          if(!/\.(pack|bin)\?/.test(url)||options?.headers?.Range||
            String(url).startsWith('https://raw.')!==(test==='slow-raw'))return response;
          // Keep bytes trickling in. A plain inactivity timeout cannot detect this.
          const bytes=new Uint8Array(await response.arrayBuffer());
          let offset=0;
          const body=new ReadableStream({async pull(controller){
            await new Promise(resolve=>setTimeout(resolve,140));
            if(options.signal.aborted)return controller.error(new DOMException('Aborted','AbortError'));
            if(offset===bytes.length)return controller.close();
            const end=Math.min(bytes.length,offset+6500);
            controller.enqueue(bytes.slice(offset,end));offset=end;
          }});
          return new Response(body,{headers:response.headers});
        };
      },scenario);
    }
    await page.route('**/*',async route=>{
      const request=route.request(),url=request.url(),mirror=url.startsWith(raw);
      const rel=url.slice((mirror?raw:pages).length).split('?')[0]||'index.html';
      const fail=reason=>{errors.push(reason);return route.abort()};
      if(!mirror&&!url.startsWith(pages))return fail('Unexpected host');
      if(!/^[\w./-]+$/.test(rel)||rel.startsWith('/')||rel.includes('..'))return fail('Invalid path');
      const headers={'access-control-allow-origin':'*',
        'content-type':mime[rel.split('.').pop()]||'application/octet-stream'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:{...headers,
        'access-control-allow-headers':'range','access-control-allow-methods':'GET,OPTIONS'}});
      if(mirror){
        if(!rel.startsWith('assets/')||rel.endsWith('.js')||request.headers().referer)
          return fail('Unexpected mirror request '+rel);
        copies.push(rel);
      }
      if(rel==='index.html'&&scenario.startsWith('slow-'))
        await new Promise(resolve=>setTimeout(resolve,1800));
      const n=(counts.get(rel)||0)+1;counts.set(rel,n);
      let body=fs.readFileSync(path.join(root,rel)),status=200;
      if(scenario==='integrity'&&n===1){
        if(rel==='assets/grove.pack'){
          body=body.subarray(0,Math.floor(body.length*.37));
          body[5]^=1;
        }
        if(rel==='assets/pines.pack')body=body.subarray(0,Math.floor(body.length*.37));
      }
      if(scenario==='outage'&&!mirror&&/\/(approach\.pack|rail\.mesh)/.test(rel)){
        return route.fulfill({status:rel.endsWith('.pack')?503:429,headers,body:''});
      }
      // Make the first attempt at the alternate route fail too. A previous
      // 429 must not be forgotten just because the other route also stalled.
      if(scenario==='outage'&&mirror&&rel==='assets/rail.mesh'&&n===2){
        return route.fulfill({status:503,headers,body:''});
      }
      const range=request.headers().range;
      if(range){
        const m=/^bytes=(\d+)-$/.exec(range),offset=Number(m?.[1]);
        if(!offset||offset>=body.length)return fail('Bad continuation offset');
        ranges.push([rel,offset]);
        // Exercise both a valid range and a server that ignores Range.
        if(rel!=='assets/pines.pack'||scenario!=='integrity'){
          headers['content-range']='bytes '+offset+'-'+(body.length-1)+'/'+body.length;
          body=body.subarray(offset);status=206;
        }
      }
      await route.fulfill({status,headers,body});
    });
    await page.goto(pages,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.walkReady||window.albumError||window.albumReady);
    assert(await page.evaluate(()=>!!window.walkReady));
    await page.keyboard.down('w');
    await page.waitForFunction(()=>window.snowWalk?.state().moved,null,{timeout:5000});
    await page.keyboard.up('w');
    const elapsed=await page.evaluate(()=>Math.round(performance.now()));
    await page.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:60000});
    assert.equal(await page.evaluate(()=>window.albumError||null),null);
    assert.deepEqual(errors,[]);
    assert(![...counts.keys()].some(k=>k.includes('/pine-snow-')),'Redundant snow transfer');
    if(scenario==='integrity'){
      assert.equal(counts.get('assets/grove.pack'),3,'Corrupt resumed packet was accepted');
      assert.equal(counts.get('assets/pines.pack'),2,'Ignored range not handled');
    }else if(scenario==='outage'){
      assert(copies.includes('assets/approach.pack'));
      assert.equal(counts.get('assets/rail.mesh'),3);
      assert.equal(copies.filter(f=>f==='assets/rail.mesh').length,2,'Retried a rate-limited host');
      assert(![...counts.keys()].some(k=>/\/(piste|valley)-[a-f0-9]+\.bin/.test(k)),'Lost the whole-pack retry');
    }else if(scenario==='tail'){
      assert.equal(ranges.length,1);
      assert(!counts.has('assets/terrain.pack'),'Fetched optional tables after a slow recovery');
    }else{
      assert(ranges.length>=2,'Expected partial transfers');
      assert.equal(copies.includes('assets/rail.mesh'),scenario==='slow-pages');
    }
    assert(elapsed<10000,'Slow path exceeded ten seconds');
    console.log(scenario,{firstStepMs:elapsed,copies:copies.length,ranges:ranges.length});
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.LECH_CHROMIUM||undefined,
    args:['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu',
          ...(process.platform==='darwin'?['--use-angle=metal']:[]),'--mute-audio']});
  try{for(const scenario of ['integrity','slow-pages','slow-raw','outage','tail'])await verify(browser,scenario)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

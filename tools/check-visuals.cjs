// Capture a real opening, then run eight deterministic views of the complete
// scene. Supply a second local URL to check that the release preserves every
// reference image, game mode, player coordinate and collider count.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.LECH_PLAYWRIGHT||'playwright');
const args=process.argv.slice(2),touch=args.includes('--touch'),uhd=args.includes('--4k');
const [candidate='http://127.0.0.1:8000/',baseline]=args.filter(x=>/^https?:\/\//.test(x));

async function visit(browser,url,measure){
  const page=await browser.newPage({
    viewport:touch?{width:844,height:390}:uhd?{width:1920,height:1080}:{width:1440,height:810},
    hasTouch:touch,isMobile:touch,deviceScaleFactor:touch||uhd?2:1,serviceWorkers:'block'
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    // Advance the final world only through frame(). Retain all normal input,
    // network, prewarm and opening animation callbacks.
    await page.addInitScript(()=>{
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>f.name==='animate'?0:raf(f);
    });
    if(measure&&args.includes('--derive')){
      await page.route('**/assets/walk.bin*',async route=>{
        await new Promise(ok=>setTimeout(ok,300));
        await route.continue();
      });
    }
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.walkReady||window.albumReady||window.albumError,null,{timeout:60000});
    let opening;
    if(measure){
      assert(await page.evaluate(()=>window.walkReady),'Missing 3D opening');
      await page.addStyleTag({content:'#hud,#firstWalk div{visibility:hidden!important}'});
      opening=(await page.screenshot()).toString('base64');
    }
    await page.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:200000});
    assert.equal(await page.evaluate(()=>window.albumError||null),null);
    await page.waitForFunction(()=>!document.querySelector('#firstWalk'));
    if(measure&&args.includes('--derive')){
      assert(!await page.evaluate(()=>performance.getEntriesByType('resource')
        .some(e=>e.name.includes('/assets/terrain.pack'))),'Unexpected snow tables');
    }
    const results=await page.evaluate(()=>({
      colliders:snowBody.world.colliders.len(),trees:snowBody.trees.length
    }));
    for(const label of ['start','rear','ski','fly','square','fog','film','return']){
      const {frameHash,x,z,yaw,mode,error,detail}=await page.evaluate(async({label,opening})=>{
        if(label==='rear')player.yaw=view.yaw=Math.PI;
        if(label==='ski'){mainAction('pick');choosePlace(board.places[2].id,true)}
        if(label==='fly'){mainAction('home');mainAction('fly');controls.KeyW=controls.Space=true}
        if(label==='square'){controls.KeyW=controls.Space=false;mainAction('plaza')}
        if(label==='fog'){mainAction('snow');toMode(WINTER.ids[1]);weather(0,true)}
        if(label==='film')startFilm();
        if(label==='return')finishFilm();
        for(let i=0;i<(label==='ski'||label==='fly'?25:3);i++)frame(1/60);
        const screen=q('gl'),frameHash=screen.toDataURL('image/png');
        let error,detail;
        if(opening){
          const canvas=document.createElement('canvas');
          canvas.width=screen.width;canvas.height=screen.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          const pixels=source=>{
            ctx.drawImage(source,0,0);
            return ctx.getImageData(0,0,canvas.width,canvas.height).data;
          };
          const full=pixels(screen),image=new Image();
          image.src='data:image/png;base64,'+opening;await image.decode();
          if(image.width!==canvas.width||image.height!==canvas.height)throw Error('Different frame sizes');
          const first=pixels(image);
          let sum=0;
          for(let i=0;i<first.length;i++)if(i%4!==3)sum+=Math.abs(first[i]-full[i]);
          error=sum/(canvas.width*canvas.height*3);
          // A blended or upscaled frame can have low average error and
          // still lose the detail of tree needles and tower window frames.
          const edges=rgba=>{
            const stride=canvas.width*4;
            let value=0;
            const delta=(i,j)=>Math.abs(.299*(rgba[i]-rgba[j])+
                .587*(rgba[i+1]-rgba[j+1])+.114*(rgba[i+2]-rgba[j+2]));
            for(let i=stride;i<rgba.length;i+=4){
              value+=delta(i,i-stride);
              if(i%stride)value+=delta(i,i-4);
            }
            return value;
          };
          detail=edges(first)/edges(full);
        }
        return {frameHash,x:player.x,z:player.z,yaw:player.yaw,mode:exploreState().mode,error,detail};
      },{label,opening:label==='start'?opening:undefined});
      if(measure&&label==='start'){
        console.log('Mean opening RGB error (0..255)',error.toFixed(3));
        console.log('Opening / full luminance gradient',detail.toFixed(3));
        assert(error<6,'Inspect opening alignment or sharpness');
        assert(detail>.90&&detail<1.10,'Opening has lost texture detail or introduced aliasing');
      }
      const hash=createHash('sha256').update(frameHash).digest('hex');
      results[label]={hash,x,z,yaw,mode};
    }
    assert.deepEqual(errors,[]);
    return results;
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.LECH_CHROMIUM||undefined,
    args:['--enable-webgl','--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[])]});
  try{
    const result=await visit(browser,candidate,true);
    if(baseline){
      assert.deepEqual(result,await visit(browser,baseline,false));
      console.log('Eight frames, player modes, positions and obstacle counts match.');
    }else console.log(result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});

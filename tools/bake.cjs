// Capture the opening from the running game. All conversion is offline.
'use strict';
const fs = require('node:fs'), path=require('node:path'),{execFile}=require('node:child_process');
const { chromium }=require(process.env.LECH_PLAYWRIGHT || 'playwright');
const gzip=bytes=>require('node:zlib').gzipSync(bytes,{level:9});
const root=path.resolve(__dirname,'..');
const output=process.env.LECH_OUTPUT || path.join(root,'assets','walk.bin');
const write=(name,bytes)=>fs.writeFileSync(path.join(path.dirname(output),name),bytes);
const probes=[
  // reference is the active sensor height at 65.8 degrees vertical FOV.
  ['trail',1800,854,810],['ridge',2400,1136,1080],['peak',3200,1512,1440],
  ['summit',4800,2268,2160],['classic',3200,1512,1440],
  ['mobile',1944,904,780/Math.pow(1.9*390/844,.73)],['tablet',3200,1520,1440],['tall',1680,2268,2160]
].map(([name,width,height,reference])=>({name,width,height,reference,format:name==='classic'?'webp':'avif'}));
const isTouch=({name})=>['mobile','tablet','tall'].includes(name);
const planes=new Map([['front',78],['left',70],['right',70],['back',70],['up',65],['down',65],['land',72],['track',78]]);
function convert(input,quality,codec){
  const args=['png:-','-alpha','off','-strip','-depth','8','-define',codec==='avif'?'heic:speed=6':'webp:method=5',
    '-quality',String(quality),codec+':-'];
  return new Promise((ok,fail)=>{
    const task=execFile('magick',args,{encoding:'buffer',maxBuffer:32<<20},
      (err,bytes)=>err?fail(err):ok(bytes));
    task.stdin.on('error',fail);task.stdin.end(input);
  });
}
// A gzipped table, interleaved vertex attributes split into delta byte
// planes, then the already compressed textures. Validate each reconstructed
// vertex byte before publishing. Do not change the precision of the source.
function packet(data,images){
  const metadata={...data,version:4,images:Object.entries(images).map(([name,img])=>[name,img.length])};
  const blocks=[];
  if(data.models)metadata.models={};
  for(const [model,parts] of Object.entries(data.models||{})){
    const fields=metadata.models[model]={};
    for(const [name,encoded] of Object.entries(parts)){
      const bytes=Buffer.from(encoded,'base64');
      const size=['normal','color'].includes(name)?1:model==='trunk'&&name==='position'?4:2;
      const step=name==='index'||name==='color'&&model.startsWith('pine-')?1:name==='uv'?2:3;
      const n=bytes.length/size,shift=32-size*8,block=Buffer.alloc(bytes.length);
      for(let i=0;i<n;i++){
        const prior=i<step?0:bytes.readIntLE((i-step)*size,size);
        const d=(bytes.readIntLE(i*size,size)-prior)<<shift>>shift;
        const code=(d<<1)^(d>>31);
        for(let j=0;j<size;j++)block[i+j*n]=code>>>(8*j);
      }
      fields[name]=[size,step,n];blocks.push(block);
    }
  }
  const table=Buffer.from(JSON.stringify(metadata));
  const length=Buffer.alloc(4);length.writeUInt32LE(table.length);
  const raw=Buffer.concat([length,table,...blocks]);
  const check=require('../src/trail-codec.js')(raw);
  for(const [model,parts] of Object.entries(data.models||{})){
    for(const [name,encoded] of Object.entries(parts)){
      if(!Buffer.from(check.models[model][name]||[]).equals(Buffer.from(encoded,'base64')))
        throw Error('Trail roundtrip failed: '+model+'.'+name);
    }
  }
  const header=gzip(raw),count=Buffer.alloc(4);
  count.writeUInt32LE(header.length);
  return Buffer.concat([count,header,...Object.values(images)]);
}
async function capture(touch=false){
 const browser=await chromium.launch({executablePath:process.env.LECH_CHROMIUM || undefined,headless:true,
   args:['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--mute-audio']});
 try{
   const p=await browser.newPage(touch?{viewport:{width:844,height:390},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1440,height:810}});
   p.on('pageerror',e=>console.error(String(e).slice(0,200)));
   await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn)});
   await p.goto((process.env.LECH_LOCAL||'http://127.0.0.1:18627/')+'?full=1');
   await p.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:60000});
   if(await p.evaluate(()=>window.albumError))throw Error('Failed to build full scene');
   const configs=probes.filter(c=>touch===isTouch(c));
   const data=await p.evaluate(require('./arrival.cjs'),{configs,onlyLight:touch})||{};
   if(!touch)data.ground=await p.evaluate(require('./walk-data.cjs'));
   data.exposures={};
   for(const {name} of configs)data.exposures[name]=await p.evaluate(n=>window.trailExposures[n],name);
   return data;
 }finally{await browser.close()}
}
(async()=>{
 const data=process.env.LECH_SOURCE?JSON.parse(fs.readFileSync(process.env.LECH_SOURCE)):await capture();
 if(!process.env.LECH_SOURCE||process.env.LECH_RETOUCH)Object.assign(data.exposures,(await capture(true)).exposures);
 if(process.env.LECH_DUMP)fs.writeFileSync(path.join(process.env.LECH_DUMP,'atlas.json'),JSON.stringify(data));
 data.maps=Object.keys(data.images);
 const texture={},avif={},webp={},jobs=[];
 for(const {name,format} of probes){
    const input=Buffer.from(data.exposures[name],'base64');
    jobs.push(async()=>{
      const out=format==='avif'?await convert(input,86,'avif'):input;
      write('light-'+name+'.'+format,out);console.log(name,out.length);
    });
 }
 delete data.exposures;
 for(const [name,encoded] of Object.entries(data.images)){
   const input=Buffer.from(encoded,'base64');
   if(!planes.has(name)){texture[name]=input;continue}
   avif[name]=webp[name]=null;
   jobs.push(async()=>{
     avif[name]=await convert(input,planes.get(name),'avif');
     webp[name]=await convert(input,Math.min(94,planes.get(name)+18),'webp');
     console.log(name,avif[name].length,webp[name].length);
   });
 }
 const {spawn,routes,survey}=data;
 write('trails.webp',Buffer.from(survey,'base64'));
 write('trails.json',JSON.stringify({spawn,routes})+'\n');
 delete data.routes;delete data.survey;
 // Keep the largest transfers small enough to retry independently on a phone.
 const grove={};
 for(const name of ['wood','trunk','branch','canopy','chalet-stucco','chalet-wood','chalet-cap']){
   grove[name]=texture[name];delete texture[name];
 }
 // Store the original tree snow losslessly and reuse its reconstructed
 // bytes for the world renderer. Keep the raw file as an independent fallback.
 const ice=fs.readFileSync(path.join(root,'assets','pine-snow-8f646c3c00.bin'));
 const n=ice.readUInt32LE(0),faces=ice.readUInt32LE(4);
 if(ice.length!==8+10*n+6*faces)throw Error('Unexpected pine crown');
 const b64=(i,j)=>ice.subarray(8+i,8+j).toString('base64');
 data.models['pine-ice']={position:b64(0,6*n),normal:b64(6*n,9*n),
   color:b64(9*n,10*n),index:b64(10*n,ice.length-8)};
 const pine={};
 for(const key of Object.keys(data.models)){
   if(!key.startsWith('pine-'))continue;
   pine[key]=data.models[key];delete data.models[key];
 }
 write('pines.pack',packet({models:pine},{pine:texture.pine}));
 delete texture.pine;
 const geometry=packet(data,texture);
 write('grove.pack',packet({},grove));
 await Promise.all(Array.from({length:3},async()=>{while(jobs.length)await jobs.shift()()}));
 fs.writeFileSync(output,geometry);
 for(const [codec,images] of Object.entries({avif,webp})){
   const slope={};
   for(const name of ['land','track','back']){slope[name]=images[name];delete images[name]}
   write('sky-'+codec+'.pack',packet({},images));
   write('slope-'+codec+'.pack',packet({},slope));
 }
 write('optics.json',JSON.stringify(probes,null,2)+'\n');
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});

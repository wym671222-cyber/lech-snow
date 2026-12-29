// Bake the first walking area from the live full-detail scene. No downloaded assets.
'use strict';
const fs = require('node:fs'), path=require('node:path');
const { chromium }=require(process.env.LECH_PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname,'..');

function extract() {
  const out = {};
  const render = (name, sceneIn, camera, w, h, quality=.81, alpha=false) => {
    const target = new T.WebGLRenderTarget(w,h,{samples:alpha?0:2});
    target.texture.colorSpace=T.SRGBColorSpace;
    renderer.setRenderTarget(target);
    renderer.render(sceneIn,camera);
    const pixels = new Uint8Array(w*h*4);
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
    renderer.setRenderTarget(null);target.dispose();
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(pixels.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
    ctx.putImageData(im,0,0);
    out[name]=c.toDataURL('image/webp',quality).split(',')[1];
  };
  now=60;setCamera();weather(0,true);updateTrail(true);lens(true);
  out.spawn={x:player.x,z:player.z,yaw:player.yaw,pitch:player.pitch,fov:player.fov,eye:player.eye};
  out.trees=snowBody.trees.filter(t=>Math.abs(t.x)<64&&t.z>-93&&t.z<62)
    .map(t=>[t.x,t.base,t.z,t.h,t.r,+t.pine].map(v=>Math.round(v*100)));
  out.rail=railPath;
  const sun=daySun.toArray();out.sun=sun;
  // Only distant landmarks and the sky belong on the horizon. The snowfield,
  // trees and rails within walking distance are reconstructed independently.
  const horizon=cam.clone();
  horizon.aspect=1;horizon.fov=90;horizon.near=54;horizon.updateProjectionMatrix();
  for(const [name,yaw,pitch] of [['front',0,0],['right',-1,0],['back',2,0],['left',1,0],['up',0,1],['down',0,-1]]){
    horizon.rotation.set(pitch*Math.PI/2,yaw*Math.PI/2,0,'YXZ');
    const n=name==='front'?1280:pitch?256:768;
    render(name,scene,horizon,n,n,name==='front'?.82:.72);
  }
  const hidden=[];
  scene.traverseVisible(o=>{if(o.geometry&&o.name!=='Alpine snowfield')hidden.push(o)});
  for(const o of hidden)o.visible=false;
  const overhead=new T.OrthographicCamera(-56,56,71,-71,1,220);
  overhead.position.set(0,86,-15);overhead.rotation.x=-Math.PI/2;
  render('terrain',scene,overhead,1216,1542,.79);
  for(const o of hidden)o.visible=true;
  // Bake parallel, depth-separated sections of the original snowy conifer.
  // Layers are fixed to world coordinates, never face the camera.
  const sample=new T.Scene();sample.add(hemisphere.clone(),bounce.clone());
  const sunLight2=sunLight.clone();sunLight2.position.copy(daySun).multiplyScalar(56);sunLight2.castShadow=false;sample.add(sunLight2);
  renderer.setClearColor(0,0);
  let treeInfo=[];
  for(const kind of ['spruceleft0','pineright']){
    const group=new T.Group();sample.add(group);
    wood.traverse(o=>{
      if(!o.isInstancedMesh||!o.name.startsWith('Lech '+kind+' '))return;
      const m=o.material.clone();m.side=T.DoubleSide;
      treeInfo.push([o.name,m.map?.image?.width,m.alphaTest,m.color.getHexString(),o.geometry.attributes.position.count]);
      group.add(new T.Mesh(o.geometry,m));
    });
    const box=new T.Box3().setFromObject(group);
    treeInfo.push(box);
    const height=box.max.y;
    group.scale.setScalar(10/height);
    const layers=kind==='spruceleft0'?6:3;
    for(let i=0;i<layers;i++){
      const w=kind==='spruceleft0'?6:7.5;
      const c=new T.OrthographicCamera(-w/2,w/2,10.15,-.25,10-w/2+w*i/layers,10-w/2+w*(i+1)/layers);
      c.position.z=10;
      render(kind+i,sample,c,kind==='spruceleft0'?300:240,kind==='spruceleft0'?520:333,.78,true);
    }
    group.removeFromParent();
  }
  out.info=treeInfo;
  return out;
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LECH_CHROMIUM || undefined,headless:true,
   args:['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--mute-audio']});
 try{
   const p=await browser.newPage({viewport:{width:1440,height:810}});
   p.on('pageerror',e=>console.error(String(e).slice(0,200)));
   await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='animate'?0:raf(fn)});
   await p.goto((process.env.LECH_LOCAL||'http://127.0.0.1:18627/')+'?full=1');
   await p.waitForFunction(()=>window.albumReady||window.albumError,null,{timeout:60000});
   if(await p.evaluate(()=>window.albumError))throw Error('Failed to build full scene');
   const data=await p.evaluate(extract);
   if(process.env.LECH_DUMP){
     const dst=process.env.LECH_DUMP;
     for(const [k,v] of Object.entries(data))if(typeof v==='string')fs.writeFileSync(path.join(dst,k+'.webp'),Buffer.from(v,'base64'));
     fs.writeFileSync(path.join(dst,'sample.json'),JSON.stringify(data));
     console.log(data.info);console.log(data.trees.length,data.trees.filter(t=>Math.hypot(t[0],t[2]-873)<1600).slice(0,12));
   }
   if(fs.existsSync(path.join(__dirname,'walk-data.cjs')))data.ground=await p.evaluate(require('./walk-data.cjs'));
   delete data.info;
   if(!data.ground)throw Error('Missing ground exporter');
   const bytes=require('node:zlib').gzipSync(JSON.stringify(data),{level:9});
   fs.writeFileSync(path.join(root,'assets','walk.bin'),bytes);console.log('walking package',bytes.length);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});


'use strict';
const T=THREE,V=T.Vector3,C=T.Color, {max,min,cos,sin,exp,PI,hypot,abs,pow,sqrt,floor,atan2}=Math;
const sat=x=>Math.min(1,Math.max(0,x)), clamp=(x,a,b)=>max(a,min(x,b)), mix=(a,b,t)=>a+(b-a)*t, S=x=>sat(x)**2*(3-2*sat(x)), sm=(a,b,x)=>S((x-a)/(b-a)), damp=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt)),turn=(a,b)=>atan2(sin(b-a),cos(b-a));
let seed=282998;const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rand=(a,b)=>mix(a,b,R()), q=id=>document.getElementById(id);
const renderMode=new URLSearchParams(location.search).has('render');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(59,16/9,.08,22000),renderer=new T.WebGLRenderer({canvas:q('gl'),antialias:false,depth:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0x597cab);
scene.fog=new T.FogExp2(0xcdd8eb,.008);

const hemisphere=new T.HemisphereLight(0xdceaff,0xb5bdd5,2.1);
const sunLight=new T.DirectionalLight(0xffedd5,1.85);
const bounce=new T.DirectionalLight(0xbdcbea,.12);
sunLight.castShadow=true;sunLight.shadow.autoUpdate=false;sunLight.shadow.needsUpdate=true;
const shadowSide=renderMode?3072:touch?1536:2048;
sunLight.shadow.mapSize.set(shadowSide,shadowSide);
Object.assign(sunLight.shadow.camera,{left:-28,right:28,top:25,bottom:-22,near:.4,far:109});
sunLight.shadow.camera.updateProjectionMatrix();
sunLight.shadow.bias=-.000056;sunLight.shadow.normalBias=.014;
sunLight.target.position.set(0,0,3);scene.add(sunLight.target);
bounce.position.set(0,2,5);scene.add(hemisphere,sunLight,bounce);
function texture(img){let tx=new T.Texture(img);tx.flipY=false;tx.anisotropy=4;tx.needsUpdate=true;return tx}
let u={};function param(k,v){return u[k]={value:v}}
param('tm',0);param('night',0);param('haze',0);param('sunny',0);param('northern',0);param('rose',0);param('warm',0);
for(let k of ['lower','upper','snowTint','groundShade','slopeTint','mistColor'])param(k,new V());
let now=0,mode=0, lighting=[1,0,0,0,0,0], terrain,wood,film=false;
// One exposure model per sky. Colours at columns 2 and 3 are sampled
// from lit and shadowed snow. Sky and reflected snow are the only fills.
const lights=[
 ['f6e7d8','7a92bd','e9ebeb','8a96a8','b9c6df','d3deec','c9dcff','cfd8e8',2.18,'ffeccf',2.30,0,.0,.80,0,0,.10],
 ['e2e6ec','afbcd0','e3ecfc','acbedb','b4c0d5','ccd9ea','e1edff','ccd9eb',2.27,'fff1df',.14,0,1,0,0,0,0],
 ['fff4db','5793d2','fff0dd','8aa6d2','d8dfe7','e7edf6','bcd6ff','bfd4f2',2.18,'ffd19c',3.06,0,.04,1,0,0,0],
 ['ffb29c','614f91','f1cee0','8c96c7','adb1d4','f1d3e4','c7d6ff','b8bceb',2.04,'ffa184',.65,0,.05,.15,0,1,0],
 ['4a5b97','0c2356','7797cc','3b598d','46618d','6281bd','91b1ef','637fbc',1.43,'b8c8ff',.29,1,0,.05,0,0,0],
 ['263c70','041235','51729b','233d65','344a76','5879aa','88abed','7896c8',1.45,'a8def8',1.12,1,0,.04,1,0,0]
];
function rgb(hex){return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
for(const f of lights)for(let i of [0,1,2,3,4,5])f[i]=new V(...rgb(f[i]));
for(const f of lights)for(let i of [6,7,9])f[i]=new C('#'+f[i]);
let tint0=new C(),tint1=new C(),tint2=new C();
function weather(dt,instant=false){
 const grip=window.liveSunDrag;
 let total=0;for(let i=0;i<6;i++){lighting[i]=typeof grip==='number'?Math.max(0,1-Math.abs(WINTER.ids.indexOf(i)-grip)):instant?+(mode===i):damp(lighting[i],+(mode===i),2.65,dt);total+=lighting[i]}
 const num=j=>lights.reduce((v,l,i)=>v+l[j]*lighting[i]/total,0);
 const col=(v,j)=>{v.setRGB(0,0,0);for(let i=0;i<6;i++){const a=lights[i][j],w=lighting[i]/total;v.r+=a.r*w;v.g+=a.g*w;v.b+=a.b*w}};
 ['lower','upper','snowTint','groundShade','slopeTint','mistColor'].forEach((k,j)=>{let v=u[k].value;v.set(0,0,0);for(let i=0;i<6;i++)v.addScaledVector(lights[i][j],lighting[i]/total)});
 ['night','haze','sunny','northern','rose','warm'].forEach((k,j)=>u[k].value=num(11+j));
 u.tm.value=now;let n=num(11),s=num(13),m=num(12),w=num(16);
 col(hemisphere.color,6);col(hemisphere.groundColor,7);const town=sm(58,93,-cam.position.z)*(1.-m);hemisphere.intensity=num(8);col(sunLight.color,9);sunLight.intensity=num(10);sunLight.position.copy(daySun).multiplyScalar(56).add(sunLight.target.position);
 bounce.color.copy(hemisphere.groundColor);bounce.intensity=.12+.07*(1.-n);
 scene.fog.color.fromArray(u.mistColor.value.toArray()).convertSRGBToLinear();scene.fog.density=.00006+.0160*m;
 if(u.lightWeights){u.lightWeights.value.set(lighting[0],lighting[1],lighting[2],lighting[3]);}
}
// Distant ridge, treeline, clearing, two ranks of houses and nearer crowns.
// A single uninterrupted mesh keeps the thin twigs on the skyline intact.
// ===== 真实山谷：激光地形 + 冬季航拍 + 真实树位 + 镇上房屋，取代照片碗幕与人造假山 =====
// 数据：BEV 机载激光 DTM/DSM、Land Vorarlberg 冬季航拍 2024-25 与建筑轮廓。以可玩区中心为极点的对数极坐标，任何距离的屏幕清晰度一致。
const valley={};
param('valleyTex',null);param('airC',new V(.46,.58,.77));param('airB',new V(1.1e-5,1.7e-5,2.9e-5));param('mistC',new V());param('liftPix',.001);param('mistD',0);param('sunDir',new V());
// 太阳：与航拍影子同向（真实方位 184.6°，场景 −z 对应真实 238°）；高度角取 29°，航拍时刻实际 31°
const daySun=(()=>{const a=-53.4*PI/180,e=29*PI/180;return new V(sin(a)*cos(e),sin(e),-cos(a)*cos(e))})();
// 谷雾：贴着谷底、厚约 14 m 的一层，上面是清澈空气。沿视线对高度分布积分，因此地面朦胧、抬头见雪峰，升空后俯瞰雾海。
// 晴天只剩极淡的均匀薄霭。改写 three 自带的雾片段，近景、房屋、树、远山共用同一条公式。
const mistGL=`
#ifndef MIST_GL
#define MIST_GL
float mistEdge(float y){float t=y/3.5;return y-3.5*(max(t,0.)+log(1.+exp(-abs(t))));}                       // ∫密度 dy，雾顶在 0
float mistAbove(){return cameraPosition.y+1.5-41.5*smoothstep(-75.,75.,cameraPosition.z);}                    // 相机高出雾顶多少；雾顶随村里到山坡的地面抬升
float mistDepth(vec3 o,float D){                                                                              // o：相机指向目标
 float d=length(o),q=.00006*d,m=max(D-.00006,0.);if(m<1e-5)return q*q;
 float a=mistAbove(),b=a+o.y,k=abs(o.y)<.4?1./(1.+exp((a+b)/7.)):(mistEdge(b)-mistEdge(a))/o.y;
 vec2 p=cameraPosition.xz+o.xz*(a>0.?clamp(a/max(-o.y,.01),0.,1.):1.);                                        // 俯看时雾面有疏密
 float w=sin(p.x*.019+2.3*sin(p.y*.0131+.7))*sin(p.y*.023+1.9*sin(p.x*.0113))+.5*sin(p.x*.057+p.y*.031)*sin(p.y*.049-p.x*.022);
 m*=d*k*(1.+.42*w*smoothstep(0.,14.,a));return q*q+m*m;
}
#endif
`;
{const c=T.ShaderChunk,set=(k,a,b)=>{if(!c[k].includes(a))throw Error('雾片段与预期不符 '+k);c[k]=c[k].replace(a,b)};
 set('fog_pars_vertex','varying float vFogDepth;','varying float vFogDepth;varying vec3 vFogAt;');
 set('fog_vertex','vFogDepth = - mvPosition.z;','vFogDepth = - mvPosition.z;vFogAt=transpose(mat3(viewMatrix))*mvPosition.xyz;');
 set('fog_pars_fragment','varying float vFogDepth;','varying float vFogDepth;varying vec3 vFogAt;'+mistGL);
 set('fog_fragment','exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )','exp(-mistDepth(vFogAt,fogDensity))')}
const valleyGL=mistGL+`
uniform sampler2D valleyTex;uniform vec3 airC,airB,mistC;uniform float mistD;
// 极坐标贴图；梯度按解析式给出，避免方位角回绕处的接缝
vec3 valleyMap(vec2 P){
 vec2 q=P-vec2(CX,CZ);float r2=max(dot(q,q),1.);vec2 dx=dFdx(P),dy=dFdy(P);
 return textureGrad(valleyTex,vec2(atan(q.x,-q.y)*.15915494,.5*log(r2/(R0*R0))/LR),
  vec2((q.x*dx.y-q.y*dx.x)*.15915494,dot(q,dx)/LR)/r2,vec2((q.x*dy.y-q.y*dy.x)*.15915494,dot(q,dy)/LR)/r2).rgb;
}
vec3 valleyAir(vec3 c,float d){vec3 t=exp(-airB*d);return c*t+airC*(1.-t);}
vec3 valleyMist(vec3 c,vec3 at){vec3 o=at-cameraPosition;c=mix(c,mistC*1.02,.34*clamp(mistD*62.,0.,1.)*smoothstep(250.,1500.,length(o)));return mix(mistC,c,exp(-mistDepth(o,mistD)));}
vec3 valleyFlat(vec3 c,float k){return mix(c,vec3(dot(c,vec3(.25,.6,.15)))*vec3(.62,.66,.72)+.16,k*.62)*mix(vec3(1.),vec3(.82,.89,1.02),k);}      // 雾天没有直射光：压低航拍自带的明暗，并对齐村内雪色
`;
// raw deflate 解码（约 1 MB，几十毫秒）
// 载入只使用文件内的数据。解码失败时，可推导的雪面按原始函数重算。
const unpack=(()=>{
 function bytes(encoded){
  if(encoded instanceof Uint8Array)return encoded;
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(encoded);
  const raw=atob(encoded),data=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
  return data;
 }
 function check(data){
  let a=1,b=0;
  for(let i=0;i<data.length;){
   const end=Math.min(i+5552,data.length);
   do{a+=data[i++];b+=a}while(i<end);
   a%=65521;b%=65521;
  }
  return ((b<<16)|a)>>>0
 }
 async function inflate(data,size,format='deflate-raw'){
  if(typeof DecompressionStream==='function'){
   try{
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream(format));
    const a=new Uint8Array(await new Response(stream).arrayBuffer());
    if(a.length===size)return a;
   }catch{/* 老浏览器仍沿用原来的离线解码器 */}
  }
  return inflateRaw(format==='deflate'?data.subarray(2,-4):data,size);
 }
 // 按分量、字节平面解开量化坐标及索引。网格的原始偏移与对齐保持不变。
 async function district(d){
  const a=bytes(await d.bin);d.bin=null;
  const src=await inflate(a,d.pack.length,'deflate'),dest=src.slice();
  function restore(at,n,ArrayType,channels,step){
    const size=ArrayType.BYTES_PER_ELEMENT,words=new ArrayType(dest.buffer,at,n*channels);
    for(let ch=0;ch<channels;ch++){
      const plane=at+ch*size*n;
      for(let i=0;i<n;i++){
        let v=src[plane+i];
        for(let j=1;j<size;j++)v|=src[plane+j*n+i]<<(8*j);
        const pos=i*channels+ch;
        words[pos]=(i<step?0:words[pos-step*channels])+((v>>>1)^-(v&1));
      }
    }
  }
  for(const p of d.meta.parts){
    restore(p.o,p.n,Uint16Array,3,1);
    restore(p.ou,p.n,Uint16Array,2,1);
    restore(p.oc,p.n,Uint8Array,4,1);
    restore(p.oi,p.m,Uint32Array,1,3);
  }
  if(check(dest)!==d.pack.original)throw Error('街区网格校验失败');
  return dest.buffer;
 }
 async function block(record){
  const a=bytes(await record.data);record.data=null;
  if(check(a)!==record.check)throw Error('内嵌资源不完整');
  const b=await inflate(a,record.length,'deflate');
  if(check(b)!==record.original)throw Error('二进制数据校验失败');
  return b;
 }
 async function mesh(source){
  const a=bytes(await source),header=new DataView(a.buffer,a.byteOffset,a.byteLength);
  const n=header.getUint32(0,true);
  if(n<=4||n>16*1024*1024)throw Error('模型数据长度异常');
  const b=await inflate(a.subarray(4),n,'deflate');
  if(check(b)!==header.getUint32(a.byteLength-4,false))throw Error('二进制数据校验失败');
  return b;
 }
 // Normal tables are immutable. Store at most one verified copy per surface,
 // shared by repeats of this site. No player data or network interceptors.
 const decoded=new Map(),missing=new Map();
 let shelf,storage;
 const cacheKey=name=>new URL('assets/.computed/'+encodeURIComponent(name),location.href).href;
 async function localTables(){
  if(!globalThis.crypto?.subtle||typeof CompressionStream!=='function'||!globalThis.caches)return;
  shelf??=caches.open(localGridCache);
  storage=await shelf;
  return storage;
 }
 async function matches(data,expected){
  const hash=await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')===expected;
 }
 // Encode the unmodified words before any mesh smooths its edge normals.
 // The same predictor is inverted below for both the shipped and local data.
 function remember(name,values){
  const o=missing.get(name);
  missing.delete(name);
  if(!o||!storage||values.byteLength!==o.n*o.size)return;
  const {n,size,width,stride}=o;
  const words=size===2?values:new Uint32Array(values.buffer,values.byteOffset,n);
  const planes=new Uint8Array(values.byteLength);
  for(let row=0;row<n;row+=width)for(let i=row;i<row+width;i++){
   const v=i<row+stride?words[i]:words[i]^words[i-stride];
   planes[i]=v;planes[n+i]=v>>>8;
   if(size===4){planes[2*n+i]=v>>>16;planes[3*n+i]=v>>>24}
  }
  matches(values,o.hash).then(async valid=>{
   if(!valid)return;
   const blob=new Blob([planes]);
   const stream=blob.stream().pipeThrough(new CompressionStream('deflate'));
   await storage.put(cacheKey(name),new Response(stream,{headers:{'X-Snow-Source':o.hash}}));
  }).catch(()=>{}); // A private browser or a full disk needs no cache.
 }
 async function unpackGrid(o,planes){
  const {size,n,width,stride}=o;
  const data=size===2?new Uint16Array(n):new Uint32Array(n);
  for(let row=0;row<n;row+=width)for(let i=row;i<row+width;i++){
   let v=planes[i]|planes[n+i]<<8;
   if(size===4)v|=planes[2*n+i]<<16|planes[3*n+i]<<24;
   data[i]=i<row+stride?v:v^data[i-stride];
  }
  if(globalThis.crypto?.subtle&&!await matches(data,o.hash))throw Error('数据校验失败');
  return {width,data:size===2?data:new Float32Array(data.buffer)};
 }
 async function reuse(name,o){
  const cache=await localTables();
  if(!cache||o.building)return;
  const file=await cache.match(cacheKey(name));
  if(o.building||file?.headers.get('X-Snow-Source')!==o.hash)return;
  const planes=new Uint8Array(o.size*o.n);
  const reader=file.body.pipeThrough(new DecompressionStream('deflate')).getReader();
  let at=0;
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   if(at+value.length>planes.length){await reader.cancel();return}
   planes.set(value,at);at+=value.length;
  }
  if(at!==planes.length)return;
  const entry=await unpackGrid(o,planes);
  // A delayed disk read may finish after the corresponding geometry.
  if(!o.building&&missing.delete(name))decoded.set(name,entry);
 }
 async function snow(tables,coarse){
  const lookups=[];
  for(const [name,o] of Object.entries(tables)){
   if(name===(coarse?'desktop':'touch'))continue;
   try{
    const value=await o.data;o.data=null;
    if(!value){
     missing.set(name,o);
     lookups.push(reuse(name,o).catch(()=>{}));
     continue;
    }
    const a=bytes(value);
    if(check(a)!==o.check)throw Error('压缩包损坏');
    decoded.set(name,await unpackGrid(o,await inflate(a,o.n*o.size,'deflate')));
   }catch(e){console.warn('使用原算法重算',name,e.message)}
  }
  if(lookups.length){
   // These reads run alongside the terrain download. Never wait for a slow
   // disk before building the fallback. The application needs no storage.
   let timer;
   await Promise.race([Promise.all(lookups),new Promise(done=>{timer=setTimeout(done,80)})]);
   clearTimeout(timer);
  }
 }
 function take(name,w,h){
  const o=missing.get(name);
  if(o)o.building=true;
  const entry=decoded.get(name);decoded.delete(name);
  return entry?.width===w&&entry.data.length===w*h?entry.data:null;
 }
 return {bytes,block,mesh,inflate,district,snow,take,remember}
})();

// 只在装配过程中让出事件循环。旧浏览器使用一次性的消息队列，隐藏页面也能继续。
// 合成线程需要短暂的空隙派发触摸。只在触屏连续忙了一段时间后等待，最多 30 毫秒。
let yielded=0;
// End long geometry jobs between rows, never inside a sample. A standing
// user may start moving at any point, including during these background jobs.
function sceneNeedsBreak(){
 return !renderMode && !!window.snowWalk?.canWalk && !document.hidden && performance.now()-yielded>=12;
}
function yieldScene(){
 const tick=performance.now(),busy=tick-yielded>65;yielded=tick;
 // A chain of scheduler.yield continuations has priority over the next
 // interactive frame. Submit new tasks while walking to leave input room.
 if(window.snowWalk?.canWalk&&!document.hidden){
  if(globalThis.scheduler?.postTask)return scheduler.postTask(()=>{},{priority:'user-visible'});
  return new Promise(done=>setTimeout(done,0));
 }
 if(touch&&!renderMode&&busy&&!document.hidden&&typeof requestIdleCallback==='function'){
  return new Promise(done=>requestIdleCallback(done,{timeout:30}));
 }
 if(globalThis.scheduler?.yield)return globalThis.scheduler.yield();
 return new Promise(done=>{
  const channel=new MessageChannel();
  channel.port1.onmessage=()=>{channel.port1.close();channel.port2.close();done()};
  channel.port2.postMessage(0);
 });
}
function atStage(ratio,title){
 inlineResource.stage(ratio,title);return yieldScene();
}
function inflateRaw(s,size){
 const o=new Uint8Array(size);let p=0,q=0,b=0,n=0;
 const bits=k=>{while(n<k){b|=s[p++]<<n;n+=8}const v=b&(1<<k)-1;b>>>=k;n-=k;return v};
 const tree=(len,at,num)=>{const c=new Uint16Array(16),t=new Uint16Array(num),f=new Uint16Array(17);for(let i=0;i<num;i++)c[len[at+i]]++;c[0]=0;for(let i=1;i<16;i++)f[i+1]=f[i]+c[i];for(let i=0;i<num;i++)if(len[at+i])t[f[len[at+i]]++]=i;return {c,t}};
 const sym=h=>{let code=0,first=0,at=0;for(let l=1;l<16;l++){code|=bits(1);const k=h.c[l];if(code-k<first)return h.t[at+code-first];at+=k;first=(first+k)<<1;code<<=1}throw Error('远景数据解码失败')};
 const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LX=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 const DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DX=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
 for(let last=0;!last;){
  last=bits(1);const type=bits(2);
  if(type===0){b=n=0;const L=s[p]|s[p+1]<<8;p+=4;o.set(s.subarray(p,p+L),q);p+=L;q+=L;continue}
  let lit,dist;
  if(type===1){const l=new Uint8Array(320);l.fill(8,0,144);l.fill(9,144,256);l.fill(7,256,280);l.fill(8,280,288);l.fill(5,288,318);lit=tree(l,0,288);dist=tree(l,288,30)}
  else{const nl=bits(5)+257,nd=bits(5)+1,nc=bits(4)+4,l=new Uint8Array(320),ord=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15],c=new Uint8Array(19);for(let i=0;i<nc;i++)c[ord[i]]=bits(3);
   const h=tree(c,0,19);for(let i=0;i<nl+nd;){const y=sym(h);if(y<16)l[i++]=y;else{const prev=y===16?l[i-1]:0;let r=y===16?3+bits(2):y===17?3+bits(3):11+bits(7);while(r--)l[i++]=prev}}
   lit=tree(l,0,nl);dist=tree(l,nl,nd)}
  for(;;){let y=sym(lit);if(y<256){o[q++]=y;continue}if(y===256)break;y-=257;let L=LB[y]+bits(LX[y]);const d=sym(dist),D=DB[d]+bits(DX[d]);while(L--){o[q]=o[q-D];q++}}
 }
 if(q!==size)throw Error('远景数据长度不符');return o
}
// 对桌面原尺寸山谷图做异步解码。上传后只保留原始图像，供浏览器回收解码缓存或重建上下文。
async function uploadValley(t,uri){
 let bitmap=null;
 if(!touch&&t.image.width===8192&&typeof createImageBitmap==='function'){
  try{
   const blob=await (await fetch(uri)).blob();
   bitmap=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  }catch{/* 兼容浏览器直接上传已载入的原图。 */}
 }
 const image=t.image;
 if(bitmap)t.image=bitmap;
 try{renderer.initTexture(t)}
 finally{t.image=image;bitmap?.close()}
}
async function loadValley(){
 const D=window.VALLEY,z=unpack.bytes(await D.bin);
 const b=(await unpack.inflate(z,D.size)),S={};let at=0;
 for(const [name,kind,shape] of D.head){
  const n=shape.reduce((a,c)=>a*c,1);
  if(kind==='u1'){S[name]=b.slice(at,at+n);at+=n;continue}
  const a=new Int16Array(n);
  if(kind==='i2')for(let i=0;i<n;i++)a[i]=b[at+i]<<8|b[at+n+i];
  else{const w=shape[1];for(let i=0;i<n;i++){const v=b[at+i]<<8|b[at+n+i],d=(v>>>1)^-(v&1),x=i%w;a[i]=d+(i<w?(x?a[i-1]:0):x?a[i-w]+a[i-1]-a[i-w-1]:a[i-w])}}
  S[name]=a;at+=2*n
 }
 Object.assign(valley,S,{sk:D.skirt,NS:D.NS,NR:D.NR,RI:D.RI,R0:D.R0,R1:D.R1,cx:D.cx,cz:D.cz,g:{x:D.near[0],z:D.near[1],s:D.near[2],w:D.head[0][2][1],h:D.head[0][2][0]}});
 const H=valley.house,m=H.length/14;valley.lots=[];for(let i=0;i<m;i++){const x=H[i]*.06,z=H[m+i]*.06;if(hypot(x-valley.cx,z-valley.cz)<420)valley.lots.push([x,z,H[2*m+i],H[3*m+i],H[4*m+i]*.01+1.2,H[5*m+i]*.01+1.2])}
 D.bin=null;
}
async function loadValleyPhoto(){
 const D=window.VALLEY;
 const source=await D.tex,im=new Image();await new Promise((ok,bad)=>{im.onload=ok;im.onerror=bad;im.src=source});D.tex=null;
 const cap=touch?4096:renderer.capabilities.maxTextureSize;let pic=im;
 if(im.width>cap){const c=document.createElement('canvas');c.width=cap;c.height=im.height*cap/im.width;const k=c.getContext('2d');k.imageSmoothingQuality='high';k.drawImage(im,0,0,c.width,c.height);pic=c}
 const t=new T.Texture(pic);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=touch?4:min(12,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;u.valleyTex.value=t;t.userData.lechFullUpload=true;await uploadValley(t,source);await yieldScene();
}
const valleyConst=()=>valleyGL.replace(/\bCX\b/g,valley.cx.toFixed(3)).replace(/\bCZ\b/g,valley.cz.toFixed(3)).replace(/\bR0\b/g,valley.R0.toFixed(3)).replace(/\bLR\b/g,Math.log(valley.R1/valley.R0).toFixed(6));
// 近区真实地面（2 m 网格双线性），场景坐标
function valleyGround(x,z){
 const g=valley.g,a=clamp((x-g.x)/g.s,0,g.w-1.001),b=clamp((z-g.z)/g.s,0,g.h-1.001),i=floor(a),j=floor(b),s=a-i,t=b-j,k=j*g.w+i,d=valley.near;
 return ((d[k]*(1-s)+d[k+1]*s)*(1-t)+(d[k+g.w]*(1-s)+d[k+g.w+1]*s)*t)*.02
}
// 界外过渡面（124_放坡.py 求解）：4 m 网格双线性，网格外即真实地面
function skirtHeight(x,z){
 const g=valley.sk,a=(x-g[0])/g[2],b=(z-g[1])/g[2];if(a<0||b<0||a>=g[3]-1||b>=g[4]-1)return valleyGround(x,z);
 const i=floor(a),j=floor(b),s=a-i,t=b-j,w=g[3],k=j*w+i,d=valley.skirt;
 return ((d[k]*(1-s)+d[k+1]*s)*(1-t)+(d[k+w]*(1-s)+d[k+w+1]*s)*t)*.02
}
// 可玩区边缘 → 真实地面。村段两侧从 |x|=50 起顺接，到 |x|=87 已与真实地面重合（边线上没有折痕）；界外走过渡面
function outlyingHeight(x,z,h,X=x,Z=z){
 const a=abs(x),v=sm(-62,-100,z),f=hypot(max(0,a-mix(83,50,v))/mix(132,37,v),max(0,-z-201)/31,max(0,z-62)/150);
 return f<=0?h:mix(h,valleyGround(X,Z),S(min(1,f)))
}
function outerBlend(x,z,h){const d=hypot(max(0,abs(x)-92),max(0,-215-z,z-68));if(d<=0)return h;const real=valleyGround(x,z),k=skirtHeight(x,z);return mix(h,mix(real,k,sm(.025,.075,abs(k-real))),sm(0,7,d))}
// 界外不再延续原来的地形噪声：取边界处的高度，再顺接真实地面
function roadHeight(x,z){const X=clamp(x,-91,91),Z=clamp(z,-213,67);return outerBlend(x,z,outlyingHeight(clamp(x,-92,92),clamp(z,-215,68),wildHeight(X,Z,originalRoadHeight(X,Z)),x,z))}
const valleyLift=(x,z)=>heightAt(x,z)-valleyGround(x,z);                          // 场景雪面比真实地面高多少
const valleyInside=(x,z,m)=>abs(x)<92+m&&z>-215-m&&z<68+m;
// ---- 天空 ----
function buildLandscape(){
 param('lightWeights',new T.Vector4(1,0,0,0));
 const m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,
  vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;uniform vec3 sunDir,airC,mistC;uniform float haze,tm;uniform sampler2D snowGrain;${noiseGL}${mistGL}
  float wisps(vec2 p){float a=fb(p*vec2(.55,1.7)+4.),b=fb(p*vec2(1.5,5.2)+vec2(a*2.3,a)+9.);return smoothstep(.50,.86,a*.62+b*.44);}
  void main(){
   vec3 d=normalize(ray);float y=max(d.y,0.),g=max(dot(d,sunDir),0.),air=1./(y+.075+.12*exp(-y*22.));                    // 光程
   vec3 c=(1.-exp(-vec3(.052,.118,.288)*air))*vec3(.96,.99,1.10);
   c=mix(c,vec3(.70,.80,.92),.62*exp(-y*6.5));                                                                         // 近地平线多次散射变白
   c+=vec3(1.,.93,.80)*(.050*pow(g,5.)+.10*pow(g,28.)+.45*pow(g,420.))+vec3(6.)*smoothstep(.99998,.999993,g);
   if(y>.02){vec2 p=d.xz/(y+.09);p=mat2(.82,.57,-.57,.82)*p+tm*.0006;float w=wisps(p)*smoothstep(.05,.30,y)*(1.-.45*smoothstep(.6,1.,y));c=mix(c,vec3(.90,.93,.97)+.10*pow(g,6.),w*.46);}
   if(haze>0.){float m=.016*haze*max(0.,-mistEdge(mistAbove()))/max(d.y,.004);c=mix(c,mistC*1.04,haze*.46);c=mix(mistC,c,exp(-m*m)*(1.-haze*smoothstep(.012,-.03,d.y)));}   // 天空只被上方剩余的雾遮住
   gl_FragColor=vec4(c,1.);
  }`});
 const mesh=new T.Mesh(new T.SphereGeometry(900,48,24),m);mesh.frustumCulled=false;mesh.renderOrder=-99;mesh.name='天空';scene.add(mesh);
 buildValley()
}
// ---- 远景地形 ----
function buildValley(){
 const {NS,NR,RI,R1,cx,cz}=valley,W=NS+1,P=new Float32Array(W*NR*3),rad=new Float32Array(NR);
 for(let j=0;j<NR;j++){rad[j]=RI*(R1/RI)**(j/(NR-1));
  for(let i=0;i<W;i++){const a=i/NS*2*PI,k=3*(j*W+i),h=valley.far[j*NS+i%NS]*.1,r=rad[j];P[k]=cx+r*sin(a);P[k+1]=h-.87*r*r/12742000-(j?0:1.6);P[k+2]=cz-r*cos(a)}}
 const seen=k=>valley.vis[k>>3]>>(7-(k&7))&1,pos=new T.BufferAttribute(P,3),sectors=touch?8:12,step=NS/sectors;
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,extensions:{derivatives:true},
  vertexShader:`varying vec3 at;varying vec2 st;void main(){at=position;vec2 q=position.xz-vec2(${cx.toFixed(2)},${cz.toFixed(2)});st=vec2(float(gl_VertexID%${W})/${NS}.,log(length(q)/${valley.R0.toFixed(2)})/${Math.log(R1/valley.R0).toFixed(6)});gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:valleyConst()+`varying vec3 at;varying vec2 st;uniform float haze;uniform sampler2D snowGrain;
  void main(){vec3 c=texture2D(valleyTex,st).rgb;float d=distance(at,cameraPosition);
   float k=1.-smoothstep(500.,1600.,d);if(k>0.)c*=1.+k*((texture2D(snowGrain,at.xz*.021).b-.5)*.10+(texture2D(snowGrain,at.xz*.11).b-.5)*.09);
   gl_FragColor=vec4(valleyMist(valleyAir(valleyFlat(c,haze),d),at),1.);}`});
 const cell=hillCell(14),under=k=>cell(P[3*k],P[3*k+2]);                                      // 雪场范围另有细网格，这里让开
 const group=new T.Group();group.name='真实山谷';
 for(let s=0;s<sectors;s++){
  const idx=[],lo=new V(1e9,1e9,1e9),hi=new V(-1e9,-1e9,-1e9),p=new V();
  for(let j=0;j<NR-1;j++)for(let i=s*step;i<(s+1)*step;i++){
   const i2=(i+1)%NS;if(!(seen(j*NS+i)||seen(j*NS+i2)||seen((j+1)*NS+i)||seen((j+1)*NS+i2)))continue;
   const a=j*W+i,b=a+1,c=a+W,d=c+1;if(under(a)&&under(b)&&under(c)&&under(d))continue;idx.push(a,c,b,b,c,d);p.fromArray(P,3*a);lo.min(p);hi.max(p);p.fromArray(P,3*d);lo.min(p);hi.max(p)}
  if(!idx.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',pos);g.setIndex(new T.BufferAttribute(new Uint32Array(idx),1));g.boundingBox=new T.Box3(lo,hi);g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
  const m=new T.Mesh(g,mat);m.name='真实山谷 '+s;group.add(m)
 }
 scene.add(group);valley.group=group
}
// ---- 镇上房屋：屋面由激光点拟合，屋顶贴图取自航拍，立面为程序化补建 ----
// 靠近桥头与下山路线的实测屋体。只补墙面和出檐内的构造，屋脊、占地和碰撞体沿用激光拟合值。
// 接触影从实际屋角与屋脊沿日照方向投到坡地，在线性空间与原有航片阴影取暗，避免重复压暗。
function townJoinery(A,count){
 const plane=document.createElement('canvas'),size=touch?1024:2048,scale=size/512;
 plane.width=plane.height=size;
 const ctx=plane.getContext('2d',{alpha:false});ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
 ctx.setTransform(scale,0,0,scale,96*scale,512*scale);ctx.globalCompositeOperation='lighten';
 const paint=(p,col,width=0)=>{
  ctx.beginPath();for(const [x,z] of p)ctx.lineTo(x,z);ctx.closePath();
  if(width){ctx.strokeStyle=col;ctx.lineJoin='round';ctx.lineWidth=width;ctx.stroke()}
  else{ctx.fillStyle=col;ctx.fill()}
 };
 const cells=new Map(),fract=x=>x-Math.floor(x);
 let total=0;
 for(let i=0;i<count;i++){
  const row=k=>A[k].subarray(i*4,i*4+4);
  const [x,z,dx,dz]=row(0),[a,b,c,seed]=row(1),[,left,right,top]=row(2),[ground,lit]=row(3);
  if(!onSlope(x,z)||z < -497||z> -12||x>391||x< -76||a<1.25||b<1.25)continue;
  const local=(p,q)=>[x+p*dx+q*dz,z+p*dz-q*dx];
  const base=[local(-a,-b),local(a,-b),local(a,b),local(-a,b)];
  if(lit>.5){
   const sun=daySun;
   function project(p,q,h){
    const [u,v]=local(p,q);
    let t=0;
    for(let k=0;k<4;k++){
     const elev=groundAt(u-t*sun.x,v-t*sun.z);
     t=clamp((h-elev)/sun.y,0,48);
    }
    return [u-sun.x*t,v-sun.z*t];
   }
   for(const s of [-1,1]){
    const low=s<0?left:right,edge=s*(b+.78),lift=low-.78*(top-low)/Math.max(.42,b-s*c);
    const u=project(-a-.68,edge,lift),v=project(a+.68,edge,lift),k=project(-a-.68,c,top+.28),l=project(a+.68,c,top+.28);
    for(const poly of [[u,v,l,k],[u,v,local(a,s*b),local(-a,s*b)],[u,k,local(-a,c),local(-a,s*b)],[v,l,local(a,c),local(a,s*b)]])paint(poly,'#fe0000');
   }
  }
  for(const [w,y] of [[4,24],[2.6,43],[1.5,72],[.85,120],[.40,166]])paint(base,'rgb(0,'+y+',0)',w);
  if(Math.hypot(x-162,z+195)>(touch?105:160)||top-ground<2.8)continue;
  const id=Math.floor(x/66)+','+Math.floor(z/66);
  if(!cells.has(id))cells.set(id,[]);
  const batch=cells.get(id),r=fract(seed*.618),r2=fract(seed*.379+.21),r3=fract(seed*.853+.4);
  const dark=0x3d302b,oak=r>.6?0x83593c:0x5a4133,sill=0xb1a18a;
  for(const s of [-1,1])for(let gable=0;gable<2;gable++){
   const L=gable?b:a,dep=gable?a:b,eX=gable?dz:dx,eZ=gable?-dx:dz,fX=(gable?dx:dz)*s,fZ=(gable?dz:-dx)*s,edge=s<0?left:right;
   const roof=t=>gable?top-(top-(t<c?left:right))*Math.abs(t-c)/Math.max(.3,t<c?b+c:b-c):edge;
   function bar(t,h,p,width,thick,deep,color,slope=0){
    // 两点之间的真实木料，不在山墙的三角形区域画假窗。
    const center=new V(x+eX*t+fX*(dep+p),h,z+eZ*t+fZ*(dep+p));
    const X=new V(eX,slope,eZ).normalize(),Z=new V(eZ,0,-eX),Y=Z.clone().cross(X);
    batch.push([new T.Matrix4().makeBasis(X,Y,Z).scale(new V(width*Math.hypot(1,slope),thick,deep)).setPosition(center),color]);
   }
   if(top-Math.min(left,right)>.3){
    const pairs=gable?[[-L-.85,c],[c,L+.85]]:[[-L-.8,L+.8]];
    for(const [l,h] of pairs){
     const t=(l+h)/2,tilt=(roof(h)-roof(l))/(h-l);
     bar(t,roof(t)-.13,.61,h-l,.19,.14,dark,tilt);
     bar(t,roof(t)-.048,.90,h-l,.118,.116,oak,tilt);
     if(gable){
      const n=Math.max(2,Math.round((h-l)/2.45));
      for(let j=0;j<n;j++){const u=l+(.52+j)*(h-l)/n;bar(u,roof(u)-.21,.36,.15,.25,1.00,oak)}
     }else{
      const advance=(top-edge)/Math.max(.3,b-s*c);
      for(let u=-L+.23;u<L;u+=1.13)bar(u,edge-.48*advance-.098,.45,.105,.14,.965,oak);
      bar(0,edge-advance-.09,1.03,2*L+2.02,.104,.097,0x55504e);
     }
    }
   }
   // 阳台做成浅出挑栏板，靠门的底层不新增阻挡。按原楼层高度 2.75m 分隔。
   const high=Math.min(7,Math.floor((top-ground)/2.75));
   for(let floorNo=1;floorNo<=high;floorNo++){
    const h=ground+floorNo*2.75;
    if((!gable&&(2*L<=16.01||r3<=.45))||2*L<=7.01||r2<=.12||h+2.60>Math.min(roof(-L+.76),roof(L-.76)))continue;
    const span=L-.76;
    bar(0,h+.03,.055,2*span+.14,.156,.24,dark);
    bar(0,h+.91,.114,2*span+.14,.107,.11,oak);
    bar(0,h+.982,.11,2*span+.18,.054,.16,0xdde4e9);
    const k=Math.ceil(2*span/.21);
    for(let j=0;j<=k;j++){
     const post=j===k||j%7===0;
     bar(-span+j*2*span/k,h+.48,post?.107:.083,post?.113:.096,.85,post?.103:.064,post?dark:oak);
    }
   }
   const num=Math.max(1,Math.floor((2*L-.9)/2.7+.02)),gap=(2*L-.9)/num;
   for(let fl=0;fl<=high;fl++)for(let j=0;j<num;j++){
    const t=-L+.45+gap*(j+.5),y=ground+fl*2.75+1.52;
    if(t+.78>L||t-.78< -L||y+1.12>Math.min(roof(t-.67),roof(t+.67)))continue;
    const hash=(j*23+fl*41+Math.floor(seed*9))%113;
    if(hash>=104)continue;
    const trim=r>.60?oak:sill;
    bar(t,y+.762,.026,1.53,.084,.113,trim);
    bar(t,y-.747,.038,1.49,.074,.134,dark);
    if(r2>.30)bar(t,y-.699,.065,1.46,.032,.078,0xd8e1eb);
    for(let f of [-1,1])bar(t+f*.639,y,.022,.058,1.46,.072,trim);
   }
  }
  total++;
 }
 const tex=new T.CanvasTexture(plane);tex.flipY=false;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 param('townSun',tex);
 const boxGeom=new T.BoxGeometry(),mat=new T.MeshLambertMaterial();
 for(const [key,list] of cells){
   if(!list.length)continue;
   const obj=new T.InstancedMesh(boxGeom,mat,list.length);
   obj.name='沿溪木构 '+key;
   list.forEach(([M,c],i)=>{obj.setMatrixAt(i,M);obj.setColorAt(i,new C(c))});
   obj.receiveShadow=true;obj.castShadow=true;obj.computeBoundingSphere();scene.add(obj)
 }
 valley.joinery={houses:total,pieces:[...cells.values()].reduce((a,b)=>a+b.length,0)};
}

function buildTown(){
 for(const k of ['nearStucco','nearStone','nearOak'])u[k]={value:null};                                                      // 近看用的实拍抹灰、石墙、木纹，贴图载入后由 warmShadows 填上
 const h=valley.house,n=h.length/14,col=(k,i)=>h[k*n+i],A=[0,1,2,3,4].map(()=>new Float32Array(n*4));let m=0;
 for(let i=0;i<n;i++){
  const x=col(0,i)*.06,z=col(1,i)*.06,l=hypot(col(2,i),col(3,i)),a=col(4,i)*.01,b=col(5,i)*.01,c=col(6,i)*.01,g=col(8,i)*.02;
  let lift=0;if(hypot(x-valley.cx,z-valley.cz)<valley.RI+4)lift=valleyLift(x,z);if(abs(lift)>2.4)continue;                                   // 观景坡是场景自有地形，坡脚压到的房子不放
  A[0].set([x,z,col(2,i)/l,col(3,i)/l],4*m);A[1].set([a,b,c,(col(12,i)*7.13+i*.37)%97],4*m);A[2].set([col(7,i)*.02+lift-1.4,col(9,i)*.02+lift,col(10,i)*.02+lift,col(11,i)*.02+lift],4*m);A[3].set([g+lift,col(13,i),0,0],4*m);
  const sx=col(2,i)/l,sz=col(3,i)/l,bank=(p,q)=>{const X=x+sx*p+sz*q,Z=z+sz*p-sx*q;return onSlope(X,Z)?clamp(heightAt(X,Z)-g-lift,-3,3):0};A[4].set([bank(-a,-b),bank(a,-b),bank(a,b),bank(-a,b)],4*m);m++                  // 四角雪面相对室内地坪的高差：雪贴着实际地面，不按屋基齐平
 }
 // 模板顶点：[沿脊 ±1, 横向 -1/0/1, 高度 0 底/1 屋面下缘/2 屋面上缘, 部位 0 山墙 1 檐墙 2 屋顶 3 檐口 4 烟囱]
 const v=[],I=[],quad=(...q)=>{const k=v.length/4;for(const p of q)v.push(...p);for(let i=2;i<q.length;i++)I.push(k,k+i-1,k+i)};
 for(const s of [-1,1]){quad([-1,s,0,1],[1,s,0,1],[1,s,1,1],[-1,s,1,1]);quad([s,-1,0,0],[s,1,0,0],[s,1,1,0],[s,0,1,0],[s,-1,1,0]);
  quad([-1,s,2,2],[1,s,2,2],[1,0,2,2],[-1,0,2,2]);quad([-1,s,1,3],[1,s,1,3],[1,s,2,3],[-1,s,2,3]);for(const p of [-1,1])quad([p,s,1,3],[p,0,1,3],[p,0,2,3],[p,s,2,3])}
 for(const [a,b,c,d] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])quad([a,b,0,4],[c,d,0,4],[c,d,1,4],[a,b,1,4]);quad([-1,-1,1,4],[1,-1,1,4],[1,1,1,4],[-1,1,1,4]);
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(v.length/4*3),3));g.setAttribute('v',new T.BufferAttribute(new Float32Array(v),4));g.setIndex(I);
 A.forEach((a,i)=>g.setAttribute('h'+i,new T.InstancedBufferAttribute(a.subarray(0,4*m),4)));g.instanceCount=m;
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,extensions:{derivatives:true},
  vertexShader:`attribute vec4 v,h0,h1,h2,h3,h4; flat varying vec4 ridgeShape;varying vec3 at;varying vec4 wall;varying float part,bank;flat varying float seed,lit,gy;
  void main(){
   float a=h1.x,b=h1.y,c=h1.z,kL=(h2.w-h2.y)/max(.3,b+c),kR=(h2.w-h2.z)/max(.3,b-c),flat_=step(h2.w-min(h2.y,h2.z),.3),o=mix(1.,.28,flat_);
   ridgeShape=vec4(h2.yzw,h1.z);part=v.w;seed=h1.w;lit=h3.y;gy=h3.x;bank=0.;float p,q,y;
   if(part<1.5){p=v.x*a;q=v.y<-.5?-b:v.y>.5?b:c;y=v.z<.5?h2.x:(v.y<-.5?h2.y:v.y>.5?h2.z:h2.w);wall=part<.5?vec4(q+b,y-gy,2.*b,mix(min(h2.y,h2.z),h2.w,1.-clamp(abs(q-c)/max(b,.1),0.,1.))-gy):vec4(p+a,y-gy,2.*a,(v.y<0.?h2.y:h2.z)-gy);float fp=v.x*.5+.5,fq=clamp(q/max(b,.1)*.5+.5,0.,1.);bank=mix(mix(h4.x,h4.y,fp),mix(h4.w,h4.z,fp),fq);}
   else if(part<3.5){p=v.x*(a+o);q=v.y<-.5?-b-o:v.y>.5?b+o:c;y=(v.y<-.5?h2.y-kL*o:v.y>.5?h2.z-kR*o:h2.w)+(v.z>1.5?mix(.34,.55,flat_):-.03);wall=vec4(0.,v.z>1.5?1.:0.,0.,0.);}
   else{float big=step(45.,a*b*4.)*(1.-flat_);p=(fract(seed*.37)-.5)*a*1.1+v.x*.36*big;q=c+(fract(seed*.71)-.5)*b*.5+v.y*.30*big;y=v.z<.5?h2.w-1.6:h2.w+.95*big;wall=vec4(0.);}
   vec2 s=h0.zw,w=vec2(s.y,-s.x);at=vec3(h0.x+s.x*p+w.x*q,y,h0.y+s.y*p+w.y*q);gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  }`,
  fragmentShader:valleyConst()+`varying vec3 at;varying vec4 wall;varying float part,bank;flat varying float seed,lit,gy;flat varying vec4 ridgeShape;uniform vec3 sunDir;uniform float haze;uniform sampler2D snowGrain,nearStucco,nearStone,nearOak;
  float box(vec2 p,vec2 h,vec2 w){vec2 s=clamp((h-abs(p))/w+.5,0.,1.)*min(vec2(1.),2.*h/w);return s.x*s.y;}
  float rnd(float a,float b){return fract(sin(a*12.9898+b*78.233+seed*3.7)*4375.545);}
  void main(){
   vec3 N=normalize(cross(dFdx(at),dFdy(at))),V=cameraPosition-at;float d=length(V);if(dot(N,V)<0.)N=-N;
   vec3 c;float sun=max(dot(N,sunDir),0.)*lit*(1.-haze);
   if(part>1.5&&part<2.5&&gl_FrontFacing==false&&N.y<0.)c=vec3(.05,.036,.026);
   else if(part>1.5&&part<2.5)c=valleyFlat(valleyMap(at.xz),haze);                                                       // 屋顶：航拍原色，自带光照
   else{
    vec3 amb=mix(vec3(.30,.32,.35),vec3(.17,.22,.31),.5+.5*N.y)*(1.+.9*haze),alb;float r1=fract(seed*.618),r2=fract(seed*.379+.21),r3=fract(seed*.853+.4),shade=1.,gloss=0.,bal=0.,look=.5,drape=0.;
    vec3 timber=mix(vec3(.078,.047,.030),vec3(.27,.160,.084),r1*r1);
    if(part>3.5)alb=vec3(.34,.31,.28);
    else if(part>2.5){                                                                                                   // 檐口：下为封檐板，屋顶有雪时上为雪边
     float white=smoothstep(.26,.50,dot(valleyMap(at.xz),vec3(.333))),t=wall.y,e=fwidth(t)+1e-3;
     alb=mix(timber*.9,mix(vec3(.12,.115,.11),vec3(.84,.86,.89),white),smoothstep(-.5*e,.5*e,t-.40+.10*(texture2D(snowGrain,at.xz*.13).b-.5)));
    }else{
     vec2 s=wall.xy,w=fwidth(s)+1e-3;float len=wall.z,top=wall.w,st=2.75,fl=floor(s.y/st),y=s.y-fl*st,px=max(w.x,w.y),far=smoothstep(.45,1.5,px),fine=1.-smoothstep(.05,.20,px);
     if(part<.5){
       float span=.5*len,atX=s.x-span,offset=atX-ridgeShape.w,sideH=offset<0.?ridgeShape.x:ridgeShape.y;
       top=mix(ridgeShape.z,sideH,clamp(abs(offset)/max(.3,span-sign(offset)*ridgeShape.w),0.,1.))-gy;
     }
     float stain=texture2D(snowGrain,s*vec2(.05,.021)+seed).b-.5,mott=texture2D(snowGrain,s*.17+seed*.3).b-.5;
     vec3 plaster=mix(vec3(.50,.475,.425),vec3(.61,.595,.565),r2);if(r3>.80)plaster=mix(plaster,vec3(.55,.44,.29),.6);
     plaster*=1.+.16*stain+.10*mott;
     bool upright=r3>.5;float lane=(upright?s.x:s.y)*(upright?5.2:4.6),plank=floor(lane),joint=smoothstep(.0,.16,fract(lane))*smoothstep(1.,.90,fract(lane));
     vec3 board=timber*(1.+.30*stain+.12*mott)*mix(1.,(.84+.32*rnd(plank,7.))*(.62+.38*joint),fine);
     board=mix(board,vec3(dot(board,vec3(.333)))*vec3(1.10,1.02,.94),.30*smoothstep(-.1,.5,stain)+.12);                   // 日晒雨淋处发灰
     float from=r2<.26?9.:r2<.72?1.:2.,wood=smoothstep(-.6*w.y,.6*w.y,s.y-from*st);alb=mix(plaster,board,wood);
     alb=mix(alb,vec3(.33,.32,.31)*(1.+.5*mott),(1.-smoothstep(.55,.62,s.y))*(1.-wood)*step(.35,r1)*.75);                    // 石勒脚
     float nigh=1.-smoothstep(.012,.095,px);vec2 sx=dFdx(s),sy=dFdy(s);                                                   // 走近后逐渐显出实拍材质的颗粒、石缝和木纹（只取明暗，颜色不变）
     if(nigh>0.){
      vec3 L3=vec3(.3333);float low=(1.-smoothstep(.55,.62,s.y))*step(.35,r1),q;
      if(wood>.5){vec2 k=vec2(1.15,.48);q=dot(textureGrad(nearOak,(upright?s.xy:s.yx)*k+vec2(plank*.37,seed),(upright?sx.xy:sx.yx)*k,(upright?sy.xy:sy.yx)*k).rgb,L3)*48.;q=mix(1.,clamp(q,.45,1.7),.8);}
      else{q=dot(textureGrad(nearStucco,s*.46+seed,sx*.46,sy*.46).rgb,L3)*4.37;q=mix(1.,clamp(q,.5,1.5),.42);if(low>0.)q=mix(q,clamp(dot(textureGrad(nearStone,s*.40+seed*.7,sx*.40,sy*.40).rgb,L3)*18.3,.35,1.8),low*.9);}
      alb*=mix(1.,q,nigh);
     }
     float n=max(1.,floor((len-.9)/2.7+.02)),m=(len-.9)/n,t=(s.x-.45)/m,cell=floor(t),wh=mod(23.*cell+41.*fl+floor(seed*9.),113.)/113.;vec2 p=vec2((fract(t)-.5)*m,y-1.52);
     float on=step(0.,cell)*step(cell,n-1.)*step(s.y-y+2.35,top+.004)*step(.0,s.y)*step(wh,.92);
     float frame=box(p,vec2(.66,.74),w)*on,pane=box(p,vec2(.56,.64),w)*on*(1.-box(p,vec2(.028,.7),w))*(1.-.85*box(p-vec2(0.,.22),vec2(.6,.020),w));
     vec3 trim=mix(vec3(.62,.60,.56),timber*1.35,step(.60,r1));
     alb*=1.-.35*box(p+vec2(0.,.86),vec2(.70,.13),w)*on*fine;                                                             // 窗台下的影与水渍
     if(r3<.42){float sh=box(vec2(abs(p.x)-1.0,p.y),vec2(.29,.72),w)*on;alb=mix(alb,(r1>.55?vec3(.050,.085,.055):r1>.3?timber*.75:vec3(.16,.045,.035))*(1.-.25*fine*step(.55,fract(p.y*7.))),sh);}
     alb=mix(alb,trim,frame);alb*=1.-nigh*on*(.45*box(p,vec2(.675,.755),w)*(1.-box(p,vec2(.648,.728),w))+.35*box(p,vec2(.578,.658),w)*(1.-box(p,vec2(.548,.628),w)));       // 窗框内外的压线
     alb=mix(alb,vec3(.82,.85,.89),box(p+vec2(0.,.77),vec2(.74,.045),w)*on*step(.3,r2));                                     // 窗台积雪
     if((part<.5||len>16.01&&r3>.45)&&len>7.01&&fl>.5&&r2>.12&&s.y-y+2.6<top+.004){                                              // 阳台：栏板、板缝、栏杆上的雪、底部深影
      float q=s.x-len*.5,hw=len*.5-.7;bal=box(vec2(q,y-.42),vec2(hw,.50),w);
      alb=mix(alb,board*.92*(1.-.45*fine*smoothstep(.72,.80,fract(s.x*3.1))),bal);alb=mix(alb,vec3(.82,.85,.89),box(vec2(q,y-.95),vec2(hw,.045),w));
      shade*=1.-.62*box(vec2(q,y+.38),vec2(hw,.30),w);shade*=1.-.34*box(vec2(q,y-1.75),vec2(hw,.80),w)*(1.-bal);sun*=1.-.85*box(vec2(q,y+.62),vec2(hw,.55),w);
     }
     gloss=pane*(1.-bal);look=.10+.62*wh*wh+.10*mott;drape=step(.45,wh)*smoothstep(.20,.36,abs(p.x))*.75+step(.82,wh)*.55;
     shade*=1.-.48*frame*smoothstep(.28,.66,p.y)*fine;
     float rim=box(p,vec2(.71,.82),w)*on;
     shade*=1.-.24*rim;
     sun*=1.-.62*rim*(.3+.7*smoothstep(-.12,.63,p.y));
     float age=texture2D(snowGrain,s*vec2(.36,.046)+seed*.74).b-.50;
     alb*=1.+.34*age+.19*mott;                                                                       // 窗洞上沿的影
     alb=mix(alb,alb*.80+.02,far*.75);
     float under=top-s.y;shade*=mix(.25,1.,smoothstep(.05,1.46,under));sun*=smoothstep(.61,1.02,under+.12*stain);float ys=s.y-bank;shade*=mix(.62,1.,smoothstep(0.,1.5,ys));
     float laid=(1.-smoothstep(-.02,.05,ys-.15-.07*sin(s.x*1.7+seed)-.045*sin(s.x*4.3+seed*2.3)-.10*(texture2D(snowGrain,s*vec2(.31,.22)+seed).b-.5)));alb=mix(alb,vec3(.80,.83,.88),laid*.92);gloss*=1.-laid;        // 墙脚积雪：贴着实际雪面，缓缓起伏
    }
    c=alb*(sun*vec3(1.32,1.22,1.06)+amb*shade);
    if(gloss>0.){
     vec3 R=reflect(-V/d,N),env=mix(mix(vec3(.50,.55,.62)*.62,vec3(.10,.12,.14),smoothstep(.02,.16,R.y+.05*look)*(1.-smoothstep(.16,.26,R.y))),vec3(.22,.35,.58),smoothstep(.12,.42,R.y));       // 对面的雪坡、林带、天空
     float F=.10+.9*pow(1.-abs(dot(V/d,N)),5.);vec3 room=mix(vec3(.016,.020,.026),vec3(.30,.29,.27)*(amb*1.3+sun*.7),drape*.55);
     c=mix(c,room+env*(F+.55*look)*shade,gloss);
    }
   }
   gl_FragColor=vec4(valleyMist(valleyAir(c,d),at),1.);
  }`});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.name='莱希镇房屋';scene.add(mesh);valley.town=mesh;townJoinery(A,m)
}
// ---- 真实树位（激光 DSM−DTM 局部最高点）→ 云杉图集 ----
function valleyForest(){
 const rows=[],hillRows=lechTrees.hillRows=[],n=valley.tx.length;
 for(let i=0;i<n;i++){
  if(touch&&i%3)continue;const x=valley.tx[i]*.1,z=valley.tz[i]*.1,h=valley.th[i]*.2,r=hypot(x-valley.cx,z-valley.cz),bits=valley.tn[i],crowd=(bits>>4)/6;
  const slope=onSlope(x,z);if(slope&&(pisteIn(x,z,.6)||onBridge(x,z,1.5)))continue;                       // 雪道上不留树（只有红缆车线中段原本有零星几棵）
  const y=slope||r<valley.RI+4?heightAt(x,z):valley.ty[i]*.1-.87*r*r/12742000,t=spruceRow({x,y:y-.25,z,h},1);
  t.wild=treeShed(x,z);t.w=t.s*mix(1.02,.64,sm(5,27,h))*(.86+.30*treeHash(x,z,1))*(treeHash(x,z,8)<.5?-1:1);          // 高树冠幅约为树高三成（对照航拍树冠）；负宽度 = 左右镜像
  t.tone=.72+.30*valley.tt[i]/255+.34*(treeHash(x,z,7)-.5);t.lit=(bits&1)*(1-.30*sat(crowd));
  t.wild=forestShed(x,z,y,crowd,t.wild);
  if(slope){t.w=abs(t.w);t.at=rows.length;hillRows.push(t)}    // 实体树用正的冠幅，贴片也不能在切换点左右翻面
  rows.push(t)
 }
 // 观景坡外侧放坡是场景自有地形：补一片成簇云杉（补建，非真实树位）
 let s=0x3c6ef3;const R=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),grid=new Set();
 for(let i=0,k=0;i<9000&&k<(touch?200:680);i++){
  const x=-235+470*R(),z=-95+310*R(),p=R(),q=R();if(valleyInside(x,z,5))continue;const lift=valleyLift(x,z);if(lift<3.2)continue;
  if(p>sm(-.25,.55,snowTemp(x*.017+5,z*.017)+.5*snowTemp(x*.05,z*.05+9))+.9*(1-sm(20,62,hypot(x*.8+6,z-84))))continue;const g=floor(x/3.4)*4096+floor(z/3.4);if(grid.has(g))continue;grid.add(g);k++;
  const h=(6+11*q)*(.75+.25*sm(3,14,lift)),t=spruceRow({x,y:heightAt(x,z)-.2,z,h},1);t.wild=treeShed(x,z);t.w=t.s*mix(1.02,.74,sm(5,20,h))*(p<.5*sm(-.25,.55,.2)?-1:1);t.tone=.80+.30*q;rows.push(t)
 }
 return rows
}
// 山谷持续有雪。相邻山坡沿用风场，不能把离村较远的树预设为已经掉光了雪。
// 此处只算初值，撞树后实体枝条和图集共用该树更新过的 wild 值。
function forestShed(x,z,y,crowd,background){
 const edge=max(hill.x-x,x-hill.x1,hill.z-z,z-hill.z1,min(92-x,z+215));
 const height=sm(20,250,y),wind=snowTemp(x*.016+4,z*.016-7),drift=snowTemp(x*.054+8,z*.054+7);
 const shed=clamp(.23-.082*height+.068*sat(crowd)+.18*wind+.08*drift+.13*(treeHash(x,z,9)-.5),.07,.35);
 return min(shed+.12*sm(80,650,edge),background)
}
// 林间试滑、村东坡与河边树木。保留背风面的厚雪，枝条上的雪只在碰撞时真正脱落。
function treeShed(x,z){
 const out=max(abs(x)-92,-z-215,z-68);
 return clamp(.245+.105*sm(-70,120,out)+.22*snowTemp(x*.019+4,z*.019-7)+.19*(treeHash(x,z,9)-.5),.07,.42)*mix(.38,1,sm(20,46,hypot(x+51,z+10)))
}
// 村子外圈原有一圈均匀撒开的点缀树，俯看像界桩：真实地面上的交给激光测得的真树，界内的聚成疏密不一的几丛
function strayTree(x,z){
 if(z>-62)return false;const out=max(abs(x)-92,-z-215),p=treeHash(x,z,9);
 if(out>0)return abs(valleyLift(x,z))<2.4||p<.5;
 return p<.88*sm(-38,-8,out)*(1-sm(.0,.5,snowTemp(x*.045+3,z*.045-8)+.5*snowTemp(x*.11-2,z*.11+5)))
}
// 界外原有的点缀树：压在真实房屋上的不要
const valleyBlocked=(x,z)=>valley.lots.some(([a,b,c,d,L,W])=>{const l=hypot(c,d),p=((x-a)*c+(z-b)*d)/l,q=((x-a)*d-(z-b)*c)/l;return abs(p)<L&&abs(q)<W});
// ---- 索道：线位取自州政府缆车数据，支架位置与架高取自航拍影子；钢构、吊椅、轿厢是手建简模 ----
function buildLifts(){
 const P=[],N=[],K=[],I=[],R=[],RT=[],RS=[],RW=[],RI=[],lifts=valley.lifts=[];let at=0;
 const quad=(a,b,c,d,col)=>{const n=b.clone().sub(a).cross(d.clone().sub(a)).normalize(),k=P.length/3;for(const p of [a,b,c,d]){P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);K.push(...col)}I.push(k,k+1,k+2,k,k+2,k+3)};
 // 方截面杆件：a→b，两端宽可不同。支架的每一根同时登记进 valley.steel，碰撞体直接取这份角点（雪场.js），看得见的钢梁就是挡人的钢梁
 const steelwork=valley.steel=[];
 const beam=(a,b,w0,w1,col)=>{const t=b.clone().sub(a).normalize(),x=new V(0,1,0).cross(t);if(x.lengthSq()<1e-3)x.set(1,0,0);x.normalize();const y=t.clone().cross(x),c=(o,w,i,j)=>o.clone().addScaledVector(x,i*w/2).addScaledVector(y,j*w/2);
  const A=[c(a,w0,-1,-1),c(a,w0,1,-1),c(a,w0,1,1),c(a,w0,-1,1)],B=[c(b,w1,-1,-1),c(b,w1,1,-1),c(b,w1,1,1),c(b,w1,-1,1)];for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i],col)}quad(B[0],B[1],B[2],B[3],col);steelwork.push({a,b,p:[...A,...B].flatMap(q=>[q.x,q.y,q.z])})};
 const steel=[.42,.45,.46],dark=[.10,.105,.11],lattice=[.36,.39,.40];
 const rope=(pts,w)=>{for(let i=0;i<pts.length;i++){const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],t=b.clone().sub(a).normalize();for(const s of [-1,1]){R.push(pts[i].x,pts[i].y,pts[i].z);RT.push(t.x,t.y,t.z);RS.push(s);RW.push(w)}if(i){const k=R.length/3;RI.push(k-4,k-3,k-2,k-2,k-3,k-1)}}};
 for(const l of window.VALLEY.lifts){
  // 两塔之间的山脊顶得太高、吊椅会拖进雪里的，把两侧支架加高，让缆绳离雪面至少 5 m；两端站房不动
  if(l.t===0)for(let i=1;i<l.p.length-2;i++){const a=l.p[i],b=l.p[i+1];let up=0;for(let t=.03;t<1;t+=.03)up=max(up,heightAt(mix(a[0],b[0],t),mix(a[1],b[1],t))+5-mix(a[2]+a[3],b[2]+b[3],t)+4*l.s[i]*t*(1-t));if(up>0&&up<8){a[3]+=up;b[3]+=up}}
  const n=l.p.length,q=l.p.map(p=>new V(p[0],p[2],p[1])),dir=q[n-1].clone().sub(q[0]).setY(0),L=dir.length();dir.divideScalar(L);const side=new V(-dir.z,0,dir.x),s=q.map(p=>p.clone().sub(q[0]).setY(0).dot(dir));
  // 缆绳高度表：2 m 一点，跨内按抛物线垂度
  const m=Math.ceil(L/2)+1,H=new Float32Array(m);let k=0;for(let i=0;i<m;i++){const d=min(L,i*2);while(k<n-2&&d>s[k+1])k++;const W=s[k+1]-s[k],t=sat((d-s[k])/W);H[i]=mix(q[k].y+l.p[k][3],q[k+1].y+l.p[k+1][3],t)-4*l.s[k]*t*(1-t)}
  const height=d=>{const a=clamp(d/2,0,m-1.001),i=floor(a);return mix(H[i],H[i+1],a-i)},spot=(d,o,y)=>q[0].clone().addScaledVector(dir,d).addScaledVector(side,o).setY(y);
  for(const o of [-1,1]){const pts=[];for(let d=0;d<L;d+=l.t===1?14:9)pts.push(spot(d,o*l.g/2,height(d)));pts.push(spot(L,o*l.g/2,height(L)));if(l.t===1){for(const e of [-.45,.45])rope(pts.map(p=>p.clone().addScaledVector(side,e)),.055);rope(pts.map(p=>p.clone().setY(p.y-.5)),.03)}else rope(pts,.045)}
  for(let i=1;i<n-1;i++){
   const h=l.p[i][3],g=q[i].y,foot=(a,b,y)=>q[i].clone().addScaledVector(dir,a).addScaledVector(side,b).setY(y);
   if(l.t===1){                                                                                                              // 往复式缆车：格构塔
    const top=g+h,w0=h*.22+1.2,w1=1.5,lev=max(4,Math.round(h/4.2)),at=(e,a,b)=>foot(a*mix(w0,w1,e),b*mix(w0,w1,e)*1.15,mix(g-1.2,top,e)),C=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(const [a,b] of C)beam(at(0,a,b),at(1,a,b),.34,.24,lattice);
    for(let e=1;e<=lev;e++)for(let c=0;c<4;c++){const [a,b]=C[c],[a2,b2]=C[(c+1)%4];beam(at(e/lev,a,b),at(e/lev,a2,b2),.15,.15,lattice);beam(at((e-1)/lev,a,b),at(e/lev,a2,b2),.12,.12,lattice);beam(at((e-1)/lev,a2,b2),at(e/lev,a,b),.12,.12,lattice)}
    beam(foot(-1.2,-l.g/2-.9,top+.1),foot(-1.2,l.g/2+.9,top+.1),.42,.42,lattice);beam(foot(1.2,-l.g/2-.9,top+.1),foot(1.2,l.g/2+.9,top+.1),.42,.42,lattice);for(const o of [-1,1])beam(foot(-3.2,o*l.g/2,top-.25),foot(3.2,o*l.g/2,top-.25),.5,.5,dark)
   }else{
    const w=l.t===2?.30:l.g>4?.78:.56,arm=l.g/2+(l.t===2?.25:.45);beam(foot(0,0,g-1),foot(0,0,g+h+.25),w*1.25,w*.8,steel);beam(foot(0,-arm,g+h+.42),foot(0,arm,g+h+.42),w*.55,w*.55,steel);
    if(l.t===0){beam(foot(0,-arm*.62,g+h+1.5),foot(0,arm*.62,g+h+1.5),.12,.12,steel);for(const o of [-1,1])beam(foot(0,o*arm*.62,g+h+.4),foot(0,o*arm*.62,g+h+1.5),.12,.12,steel)}
    for(const o of [-1,1])beam(foot(-l.g*.32-.4,o*l.g/2,g+h+.13),foot(l.g*.32+.4,o*l.g/2,g+h+.13),.24,.24,dark)
   }
  }
  if(l.t===2)for(const i of [0,n-1])beam(q[i].clone().setY(q[i].y-1),q[i].clone().setY(q[i].y+l.p[i][3]+.3),.5,.4,steel);
  const count=l.t===1?2:floor(2*L/l.d);lifts.push({l,L,dir,side,spot,height,count,at,yaw:atan2(dir.x,dir.z)});at+=count
 }
 const light=`uniform vec3 sunDir;uniform float haze;vec3 liftLight(vec3 a,vec3 n){return a*(max(dot(n,sunDir),0.)*(1.-haze)*vec3(1.32,1.22,1.06)+mix(vec3(.30,.32,.35),vec3(.17,.22,.31),.5+.5*n.y)*(1.+.9*haze));}`;
 const g=new T.BufferGeometry();for(const [n,a] of [['position',P],['normal',N],['color',K]])g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),3));g.setIndex(I);
 const solid=inst=>new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexColors:true,
  vertexShader:`varying vec3 at,n,k;void main(){vec4 w=${inst?'instanceMatrix*':''}vec4(position,1.);at=w.xyz;n=${inst?'mat3(instanceMatrix)*':''}normal;k=color;${inst?'k=mix(color,instanceColor,step(.9,color.r));':''}gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:valleyConst()+light+`varying vec3 at,n,k;void main(){float d=distance(at,cameraPosition);vec3 q=normalize(n);if(!gl_FrontFacing)q=-q;gl_FragColor=vec4(valleyMist(valleyAir(liftLight(k,q),d),at),1.);}`});
 const frame=new T.Mesh(g,solid(false));frame.name='索道支架';frame.frustumCulled=false;scene.add(frame);
 const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(new Float32Array(R),3));r.setAttribute('t',new T.BufferAttribute(new Float32Array(RT),3));r.setAttribute('s',new T.BufferAttribute(new Float32Array(RS),1));r.setAttribute('w',new T.BufferAttribute(new Float32Array(RW),1));r.setIndex(RI);
 // 缆绳：至少画半像素宽，按真实宽度折算不透明度，远处自然变淡而不闪烁
 const cable=new T.Mesh(r,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`attribute vec3 t;attribute float s,w;uniform float liftPix;varying vec3 at;varying float al;void main(){vec3 v=position-cameraPosition;float d=length(v),px=d*liftPix,h=max(.5*w,.6*px);al=min(1.,1.5*w/(2.*h));at=position+normalize(cross(v,t))*h*s;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
  fragmentShader:valleyConst()+`varying vec3 at;varying float al;void main(){float d=distance(at,cameraPosition);gl_FragColor=vec4(valleyMist(valleyAir(vec3(.075,.08,.09),d),at),al);}`}));cable.name='索道缆绳';cable.frustumCulled=false;cable.renderOrder=3;scene.add(cable);
 // 吊椅、拖牵杆、缆车轿厢：各一个小模型，按类型实例化
 const part=(boxes)=>{const p=[],n=[],k=[],i=[];for(const [x,y,z,w,h,d,c] of boxes){const b=new T.BoxGeometry(w,h,d);b.translate(x,y,z);const o=p.length/3;p.push(...b.attributes.position.array);n.push(...b.attributes.normal.array);for(let j=0;j<b.attributes.position.count;j++)k.push(...c);i.push(...Array.from(b.index.array,v=>v+o))}const o=new T.BufferGeometry();for(const [m,a] of [['position',p],['normal',n],['color',k]])o.setAttribute(m,new T.BufferAttribute(new Float32Array(a),3));o.setIndex(i);return o};
 // 吊椅：吊臂、框架、分座的靠背与坐垫、护杆和脚踏（从雪道上抬头能看清）
 const chair=(w,n)=>{const soft=[.075,.10,.155],o=[[0,-.98,0,.07,1.96,.07,steel],[0,-.03,0,.17,.17,.55,dark],[0,-1.98,-.14,w+.05,.06,.06,steel],[0,-2.66,.09,w,.04,.06,steel],[0,-2.36,.46,w,.035,.035,steel],[0,-3.10,.46,w*.92,.035,.035,steel]];
  for(const e of [-1,1])o.push([e*w/2,-2.33,-.15,.045,.72,.05,steel],[e*w/2,-2.36,.16,.045,.05,.62,steel],[e*w*.24,-2.73,.46,.028,.74,.028,steel]);
  for(let i=0;i<n;i++){const x=(i+.5-n/2)*w/n,q=w/n-.07;o.push([x,-2.29,-.18,q,.46,.06,soft],[x,-2.61,.09,q,.075,.45,soft])}return part(o)},
  kits=[chair(1.15,2),chair(2.4,4),chair(3.3,6),part([[0,-.9,0,.03,1.8,.03,dark],[0,-1.75,0,.55,.05,.05,dark]]),part([[0,-1.7,0,.12,3.4,.12,dark],[0,-.1,0,.3,.3,3.4,dark],[0,-3.5,0,1.6,.14,3.0,steel],[0,-4.75,0,2.25,2.3,4.3,[1,1,1]],[0,-4.45,0,2.29,.95,4.34,[.035,.045,.055]],[0,-6.0,0,2.1,.2,4.1,dark]])],kind=a=>a.l.t===1?4:a.l.t===2?3:a.l.g>6?2:a.l.g>4?1:0;
 valley.cars=kits.map((geo,j)=>{const own=lifts.filter(a=>kind(a)===j),n=own.reduce((a,b)=>a+b.count,0);if(!n)return null;const m=new T.InstancedMesh(geo,solid(true),n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.name='索道载具 '+j;m.frustumCulled=false;let i=0;const C1=new C();for(const a of own){a.first=i;for(let e=0;e<a.count;e++)m.setColorAt(i++,C1.set(a.l.n==='Lech-Oberlech'?0xb9382c:0xd8d9d6))}scene.add(m);return {m,own}}).filter(Boolean)
}
const liftM=new T.Matrix4(),liftQ=new T.Quaternion(),liftUp=new V(0,1,0),liftOne=new V(1,1,1);
function runLifts(t){
 if(!valley.cars||valley.carT!==undefined&&abs(t-valley.carT)<.03)return;valley.carT=t;
 for(const {m,own} of valley.cars){
  for(const a of own){const {l,L}=a;for(let e=0;e<a.count;e++){
   let d,o,y=a.yaw;
   if(l.t===1){const T0=2*(L-16)/l.v+90,p=((t/T0+(l.n.length*.37))%1)*2,k=p<1?p:2-p,f=S(sat((k-.06)/.88));d=8+(L-16)*(e?1-f:f);o=e?1:-1}               // 两厢对开，进站停靠
   else{const c=(e*l.d+t*l.v)%(2*L);if(c<L){d=c;o=-1}else{d=2*L-c;o=1;y+=PI}}
   liftM.compose(a.spot(d,o*l.g/2,a.height(d)),liftQ.setFromAxisAngle(liftUp,y),liftOne);m.setMatrixAt(a.first+e,liftM)}}
  m.instanceMatrix.needsUpdate=true}
}
function updateValley(){
 runLifts(now);u.liftPix.value=2*Math.tan(cam.fov*PI/360)/renderer.domElement.height;
 u.sunDir.value.copy(sunLight.position).sub(sunLight.target.position).normalize();
 u.mistC.value.set(scene.fog.color.r,scene.fog.color.g,scene.fog.color.b);u.mistD.value=scene.fog.density;
}

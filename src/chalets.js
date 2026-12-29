// The approach and full world draw from the same seeded timber, joinery,
// gable and window geometry. Only build lots visible from the first slope
// before the full district and its material library are available.
async function buildWalkVillage(group,opening=null){
 const T=window.THREE;
 const grade=opening?.grade||roadHeight;
 const material=opening?.material||alpineSurface;
 const {sin,cos,abs,max,min,sqrt,PI,hypot,floor,pow,atan2}=Math;
 const village=group,lots=group.userData.lots=[],plots=[];group.userData.shells=plots;
 const names=['Haus Lärche','Gasthof zur Post','Alpenrose','Zum Steinbock','Pension Adler','Haus Arlberg','Sonnenhof','Bäckerei','Dorfstube','Haus Erika','Am Kirchplatz','Bergblick'];
 if(opening){
   plots.push(...opening.plots);
 }else{
 const towerZ=-166,towerX=roadX(towerZ)+1.8;
 function register(x,z,w,d,a=0){
   const c=abs(cos(a)),s=abs(sin(a));
   lots.push({x,z,w:w*c+d*s,d:d*c+w*s});
 }
 register(towerX,towerZ,6.55,7.4);
 register(towerX,towerZ-11,10.9,16.7);

 // Width is across the gable. Buildings alternate doors and eaves with breaks for gardens.
 function cottage(x,z,w,d,a,levels,style,id){
   const small=id>=20;
   const h=grade(x+(d/2+.48)*sin(a),z+(d/2+.48)*cos(a));
   const y=(small?grade(x,z):h+.024);
   const porch=small?.3:1.24;
   register(x+sin(a)*porch*.36,z+cos(a)*porch*.36,w+.52,d+porch+.64,a);
   plots.push({x,z,y,w,d,a,levels,style,small,id});
 }
 [
   // z, side, gable width, ridge length, setback, floors, cladding, rotation
   [-79,-1,8.4,8.2,6.1,1,0,.05],
   [-85, 1,9.6,8.5,6.8,2,1,-.065],
   [-92,-1,10.6,9.2,5.94,2,2,-.049],
   [-98.5,1,8.8,10.4,5.85,1,0,.075],
   [-106,-1,9.4,9,6.87,2,0,.06],
   [-112.4,1,11.7,10,6.2,2,2,-.056],
   [-119.6,-1,10.2,9.3,5.95,2,1,-.08],
   [-127,1,9.5,9.4,6.92,2,0,.052],
   [-132.4,-1,8.1,9.5,6.68,1,2,.032],
   [-144,1,10.2,11.5,10.38,2,1,-.158],
   [-148,-1,11.7,9.4,9.8,2,0,-.145],
   [-160,1,8.6,8.7,11.1,1,0,.183],
   [-164,-1,8.8,10,10.62,2,2,.078]
 ].forEach(([z,s,w,d,set,levels,style,yaw],id)=>{
   const a=-s*PI/2+yaw;
   let offset=-Infinity;
   for(let dz=-w/2-1;dz<=w/2+1;dz++)offset=max(offset,s*roadX(z+dz));
   cottage(s*(offset+d/2+set),z,w,d,a,levels,style,id)
 });
 // Subsequent rows are smaller in polygon count, not in metre scale.
 let layoutSeed=0x81ad;
 const scatter=()=>((layoutSeed=(Math.imul(layoutSeed,1664525)+1013904223)>>>0)/4294967296);
 for(let s of [-1,1])for(let row=0;row<3;row++){
   for(let z=-76-8*scatter()+row*3;z>-196;z-=13+scatter()*6){
     const x=roadX(z)+s*(24.5+row*14+4*scatter());
     if(abs(x)>57 || lots.some(q=>abs(q.x-x)<q.w/2+6.88&&abs(q.z-z)<q.d/2+7.4))continue;
     const a=PI*.5*Math.floor(scatter()*4)+.34*(scatter()-.5);
     cottage(x,z,7+2.7*scatter(),7+2.6*scatter(),a,scatter()<.53?1:2,Math.floor(scatter()*3),20+plots.length);
   }
 }
 for(let s of [-1,1])for(let dz of [-178,-192]){
   cottage(towerX+13.8*s,dz,8.1,9,PI*.3*(-s),dz===-192?2:1,1,20+plots.length);
 }
 group.userData.treeLots=lots.map(o=>({...o}));group.userData.gone=clearForLech(plots,lots);
 }
 const outlets=[],shades=new Map();
 let X,Y,Z,ca,sa,seed;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
 const at=(x,y,z)=>[X+x*ca+z*sa,Y+y,Z+z*ca-x*sa];
 function col(hex){
   if(typeof hex!=='number')return hex;
   if(!shades.has(hex))shades.set(hex,new T.Color(hex).toArray());
   return shades.get(hex)
 }
 function dim(hex,f){const v=col(hex);return [v[0]*f,v[1]*f,v[2]*f]}
 function batch(name,mat,cast=true){return {name,mat,cast,p:[],c:[],uv:[],i:[]}}
 // Surface relief is modelled; the repeating textures carry only fine grain.
 function grain(boards){
   let n=512,pix=new Uint8Array(n*n*4),state=4169;
   function rnd(){state=(Math.imul(1103515245,state)+12345)>>>0;return state/4294967296}
   const field=new Float32Array(n*n);
   for(let i=0;i<n*n;i++)field[i]=rnd()-.5;
   function noise(x,y){
     const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
     const r=(x,y)=>field[(x&511)+((y&511)<<9)];
     return ((1-u)*r(a,b)+u*r(a+1,b))*(1-v)+((1-u)*r(a,b+1)+u*r(a+1,b+1))*v
   }
   for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
     const h=boards?y+4.5*sin(x*PI/256+1.3*sin(y*PI/128))+1.5*sin((x+y)*PI/64):y;
     const f=boards?211+46*noise(x/32,h*.5)+34*noise(x/8,h)+25*noise(x/128,h/4)+24*field[i/4]:
       244+11*noise(x/8,y/8)+8*noise(x/2,y/2)+9*field[i/4];
     pix[i]=pix[i+1]=pix[i+2]=min(255,f);pix[i+3]=255;
   }
   const tex=new T.DataTexture(pix,n,n,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
 }
 const wood=batch('Hand-hewn larch',material('wood',.71,.76));
 const snow=batch('Wind-packed snow',material('cap',.37,.89));
 snow.mat.color.setRGB(1.05,1.082,1.15);
 snow.mat.normalScale.set(.147,.147);
 snow.mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=.895+.19*texture2D(map,vMapUv).rgb;')};
 snow.mat.customProgramCacheKey=()=>'powder-rim-03';
 // A single atlas holds painted names, louvres, plaster details and clock dials.
 const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=1024;
 const pens=atlas.getContext('2d');
 const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const paint=batch('House signs and clocks',new T.MeshLambertMaterial({map:tex,vertexColors:true}),false);
 function panel(x,y,z,w,h,ax,ay,aw,ah){
   const i=paint.p.length/3,white=0xffffff;
   for(let [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
     vertex(paint,[x+(a-.5)*w,y+(b-.5)*h,z],white);
     paint.uv.push((ax+a*aw)/2048,1-(ay+(1-b)*ah)/1024)
   }
   paint.i.push(i,i+1,i+2,i,i+2,i+3);
 }
 for(let i=0;i<plots.length&&i<13;i++){
   pens.save();pens.translate(512*(i%3),128*Math.floor(i/3));
   pens.fillStyle=i%2?'#422c21':'#dbceaa';pens.fillRect(0,0,512,128);
   pens.strokeStyle=pens.fillStyle=i%2?'#f3dbac':'#422718';
   pens.lineWidth=3;pens.strokeRect(11,11,490,106);
   pens.font='bold 53px Georgia,serif';pens.textAlign='center';pens.textBaseline='middle';

   pens.fillText(names[i]||'Haus Rosa',256,64,430);
   const fade=pens.createLinearGradient(0,0,0,128);
   fade.addColorStop(0,'rgba(30,20,11,.41)');fade.addColorStop(.21,'rgba(30,20,11,.04)');
   fade.addColorStop(.78,'rgba(30,20,11,.08)');fade.addColorStop(1,'rgba(30,20,11,.34)');
   pens.save();pens.fillStyle=fade;pens.fillRect(0,0,512,128);
   let mark=2123+i;
   const dry=()=>((mark=Math.imul(16807,mark)>>>0)/4294967296);
   pens.fillStyle='#412618';
   for(let k=0;k<290;k++){
     pens.globalAlpha=.012+.113*dry();pens.fillRect(510*dry(),127*dry(),.7+dry()*57,.33+dry());
   }
   pens.restore();
   for(let sx of [25,487]){pens.beginPath();pens.arc(sx,64,4,0,Math.PI*2);pens.fill()}
   pens.restore();
 }
 // Cold plaster and mottled stone undercroft.
 const plaster=batch('Limewash and granite',material('stucco',.35,.91));
 // Repeated scans at metre scale, modulated by larger weather marks and the
 // eave, window and foundation recesses of each house.
 let wall=[];
 // 墙面遮蔽图：每栋四面墙连成一条，5.5 cm 一格
 const SQ=.055,SW=4096,shadeRow={x:0,y:0,h:0},wallShade={value:null};
 function shadeLot(o,w,d,ridge){
   const wide=Math.ceil((4*(w+d)+1.6)/SQ)+2,high=Math.ceil((ridge+.5)/SQ)+2,r=shadeRow;if(r.x+wide>SW){r.x=0;r.y+=r.h;r.h=0}
   const lot=[r.x,r.y];o.lot=[r.x,r.y,wide,high,w,d];r.x+=wide;r.h=max(r.h,high);return lot
 }
 async function shadeBake(plots){
   const H=shadeRow.y+shadeRow.h,px=new Uint8Array(SW*H).fill(255);
   for(const o of plots){
     if(sceneNeedsBreak())await yieldScene();
     const [X0,Y0,wide,high,w,d]=o.lot,W0=2*w+.4,D0=2*d+.4;
     for(let f=0;f<4;f++){const side=f%2,U=side?d:w,P=side?w:d,sg=f<2?1:-1,s0=[0,W0,W0+D0,2*W0+D0][f],n=floor((2*U+.4)/SQ),x0=X0+Math.round(s0/SQ),A=new Float32Array(n*high).fill(1),box=[];
       for(const [x,y,z,bw,bh,bd] of o.near){const c=side?z:x,l=side?bd:bw,q=(side?x:z)*sg,t=side?bw:bd,zo=q+t/2-P,zi=q-t/2-P,a=max(c-l/2,-U-.2),b=min(c+l/2,U+.2);if(zo<.12||zi>(l<.12?.12:.07)||b-a<.012||l*bh<.012||y>high*SQ||y+bh<-.4)continue;box.push([a,b,y,y+bh,zo])}
       box.sort((a,b)=>(b[1]-b[0])*(b[3]-b[2])-(a[1]-a[0])*(a[3]-a[2]));const keep=[];for(const b of box)if(!keep.some(k=>k[0]<b[0]+.012&&k[1]>b[1]-.012&&k[2]<b[2]+.012&&k[3]>b[3]-.012&&k[4]>b[4]-.03))keep.push(b);      // 躲在大件里面的小件不另算
       for(const [a,b,y0,y1,p] of keep){const R=min(2.2,3*p),i0=max(0,floor((a+U+.2-R)/SQ)),i1=min(n-1,Math.ceil((b+U+.2+R)/SQ)),j0=max(0,floor((y0+.4-R)/SQ)),j1=min(high-1,Math.ceil((y1+.4+R)/SQ));
         for(let j=j0;j<=j1;j++){const y=j*SQ-.4,ey=y<y0?y-y0:y>y1?y-y1:0;for(let i=i0;i<=i1;i++){const u=i*SQ-U-.2,ex=u<a?a-u:u>b?u-b:0,e=sqrt(ex*ex+ey*ey);if(e>R)continue;
           const c=e>0?ey/e:0,l=abs(ey)>ex?b-a:y1-y0,o=(1-e/sqrt(e*e+p*p))*Math.atan(l/(2*max(e,.02)))*.6366*(1+.25*max(0,-c)-.5*max(0,c))*(1-e/R);A[j*n+i]*=1-min(.80,.76*o)}}}
       for(let j=0;j<high;j++)for(let i=0;i<n;i++)px[(Y0+j)*SW+x0+i]=255*A[j*n+i]}
     o.near=null}
   const t=new T.DataTexture(px,SW,H,T.RedFormat);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;wallShade.value=t
 }
 if(!opening)for(const layer of [wood,plaster]){
   layer.local=[];layer.size=[];layer.spot=[];
   const board=layer===wood;
   layer.mat.customProgramCacheKey=()=>board?'chalet-board-10':'chalet-plaster-10';
   layer.mat.onBeforeCompile=shader=>{
     shader.uniforms.foundation={value:chaletMaps.stone};
     shader.uniforms.houseOak={value:chaletMaps.oak};shader.uniforms.wallShade=wallShade;
     const vary='varying vec4 localWall, wallMetric;varying vec2 wallSpot;\nvec4 grain(sampler2D t,vec2 p,vec2 a,vec2 b,bool close){if(close)return textureGrad(t,p,a,b);return textureLod(t,p,.25*log2(dot(a,a)*dot(b,b)+1e-20)+10.);}\n';
     shader.vertexShader='attribute vec4 withinWall,wallMeasure;attribute vec2 wallLot;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlocalWall=withinWall;wallMetric=wallMeasure;wallSpot=wallLot;');
     const relief=board?`
       // 贴图里一共 13 块板：认出自己是第几块，各取一段木纹
       vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);bool close=dot(vViewPosition,vViewPosition)<576.;
       float plank=floor((.96-vMapUv.y)*13.),r1=fract(sin(plank*12.9898+4.1)*43758.5453),run=vMapUv.x*.76+r1*9.,part=floor(run),sf=fract(run);
       vec3 rnd=fract(sin(vec3(plank*7.13+part*3.71,plank*3.17+part*11.3,plank*5.39+part*1.93)+vec3(1.7,4.3,2.9))*43758.5453);
       vec2 own=vec2(vMapUv.x+rnd.x,vMapUv.y+floor(rnd.y*13.)/13.);
       float paint=smoothstep(.0,.05,max(vColor.g,vColor.b)-vColor.r)*.72;                               // 上过漆的（百叶、门）木纹淡得多
       vec3 boards=grain(map,own,gx,gy,close).rgb;if(paint>0.)boards=mix(boards,textureLod(map,own,6.).rgb,paint);
       vec3 detail=grain(houseOak,vec2(own.y*1.73+rnd.z*3.,own.x*.94),vec2(gx.y*1.73,gx.x*.94),vec2(gy.y*1.73,gy.x*.94),close).rgb;detail=mix(detail,vec3(.115,.045,.015),paint);
       vec3 faded=texture2D(map,vMapUv*vec2(.38,.33)+.164).rgb;
       vec3 warm=grain(map,own*vec2(1.64,1.37)+.24,gx*vec2(1.64,1.37),gy*vec2(1.64,1.37),close).rgb;
       float L=dot(boards,vec3(2.83,7.02,1.36));
       float streak=clamp((detail.r-.05)*4.82,.65-1.,.44);
       vec3 roughWood=clamp(.39*boards*vec3(8.3,13.,22.1)+.61*L,.11,2.62);
       float bleach=.71+.22*clamp(faded.r*7.,.07,2.65)+.073*clamp(warm.r*8.,.09,1.7);
       diffuseColor.rgb*=roughWood*bleach*(1.+streak)*vec3(1.11,1.25,1.58);
       float flush=1.-smoothstep(.106,.14,max(abs(localWall.x)-wallMetric.x,abs(localWall.z)-wallMetric.y)),butt=min(sf,1.-sf)*4.63,wide=max(length(vec2(gx.x,gy.x))*3.52,1e-5);                    // 对接缝宽约 5 毫米，远处淡掉
       diffuseColor.rgb*=(.84+.31*rnd.z)*(1.-.62*flush*clamp((.0045-butt)/wide+.5,0.,1.)*min(1.,.009/wide));
       diffuseColor.rgb*=mix(1.,.80,1.-paint)+3.3*(1.-paint)*grain(houseOak,vec2(own.y*9.1+rnd.x,own.x*2.3),vec2(gx.y*9.1,gx.x*2.3),vec2(gy.y*9.1,gy.x*2.3),close).r;       // 贴近看还有一层细木纹
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.27,.58,.15))),.182+.20*rnd.x*rnd.y);
     `:`
       // 两份错开的取样按缓变噪声交替，看不出 2.6 m 一格的重复
       vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);bool close=dot(vViewPosition,vViewPosition)<576.;float vary8=8.*(.62*limeNoise(vMapUv*1.15)+.38*limeNoise(vMapUv*2.9+7.)),vi=floor(vary8),vf=fract(vary8);
       vec3 limeA=grain(map,vMapUv+sin(vec2(3.,7.)*vi),gx,gy,close).rgb,limeB=grain(map,vMapUv+sin(vec2(3.,7.)*(vi+1.)),gx,gy,close).rgb;
       vec3 lime=mix(limeA,limeB,smoothstep(.2,.8,vf-.6*dot(limeA-limeB,vec3(1.))));
       vec3 pit=texture2D(map,vMapUv*2.13-.389).rgb;
       vec3 surf=clamp((lime*vec3(3.48,4.37,5.85)-1.)*.289+1.,.31,1.46);
       vec3 plinth=texture2D(foundation,vMapUv*.95).rgb;
       float stone=(1.-smoothstep(.42,.462,localWall.y))*step(.01,wallMetric.x);
       float grime=(1.-smoothstep(.16,1.19,localWall.y+1.48*(lime.b-.18)));
       float soak=smoothstep(.25,.47,texture2D(map,vMapUv*vec2(4.5,.22)+.383).r);
       surf*=.939+.19*pit.r-.159*grime-.085*soak;
       diffuseColor.rgb*=mix(surf*vec3(.941,.959,.991),clamp(plinth*vec3(10.1,14.6,20.4),.11,1.71),stone);
     `;
     shader.fragmentShader=vary+(board?'':'float limeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float limeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(limeHash(i),limeHash(i+vec2(1.,0.)),f.x),mix(limeHash(i+vec2(0.,1.)),limeHash(i+vec2(1.,1.)),f.x),f.y);}\n')+'uniform sampler2D foundation,houseOak,wallShade;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       ${relief}

       vec3 wallP=localWall.xyz;
       float Yh=wallP.y;
       float underside=abs(localWall.w-Yh);
       vec2 wnd=abs(wallP.xz)-wallMetric.xy;
       bool gable=wnd.y>wnd.x;
       float reach=max(wnd.x,wnd.y);
       float uWall=gable?abs(wallP.x):abs(wallP.z);
       bool front=gable&&wallP.z>0.;
       float byWall=1.-smoothstep(.092,.246,reach);
       float self=1.;
       if(wallMetric.x>.01){
         float a=gable?wallP.x+wallMetric.x+.2:wallP.z+wallMetric.y+.2,W0=2.*wallMetric.x+.4,D0=2.*wallMetric.y+.4;a+=gable?(front?0.:W0+D0):(wallP.x>0.?W0:2.*W0+D0);
         self*=mix(1.,texture2D(wallShade,(wallSpot+vec2(a,Yh+.4)/${SQ}+.5)/vec2(textureSize(wallShade,0))).r,1.-smoothstep(.106,.140,reach));
       }else{
         float gate=abs(abs(wallP.z)-2.63);
         self*=1.-.43*(1.-smoothstep(.0,.35,gate))*(1.-smoothstep(1.63,2.02,abs(wallP.x)))*(1.-smoothstep(3.4,5.21,Yh));

       }
       self*=1.-.68*(1.-smoothstep(.02,1.35,underside))*(1.-smoothstep(.1,.9,reach));
       self*=.47+.53*smoothstep(.05,.96,Yh);
       diffuseColor.rgb*=vec3(self*.98,self,self*.95+.05);
       float roughH;
       ${board?`
         float weather=smoothstep(.34,.69,bleach*.5+.24*L-.06*paint);
         vec3 woodL=vec3(dot(diffuseColor.rgb,vec3(.28,.57,.15)));
         diffuseColor.rgb=mix(diffuseColor.rgb,woodL,.089+.12*weather+.12*paint);
         diffuseColor.rgb*=vec3(.92,.984,1.008)*(.931+.103*weather);
         roughH=.0009*clamp(.62*L+1.5*detail.r,.1,1.6);
       `:`
         roughH=.00086*clamp(1.5*lime.r+.62*pit.r,.1,.9);
       `}
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 ddX=-dFdx(vViewPosition),ddY=-dFdy(vViewPosition);
       vec3 rx=cross(ddY,normal),ry=cross(normal,ddX);
       float determinantW=dot(ddX,rx);
       vec3 perturbW=(rx*dFdx(roughH)+ry*dFdy(roughH))*sign(determinantW)/max(1e-9,abs(determinantW));
       normal=normalize(normal-perturbW*min(1.,.32/max(.0001,length(perturbW)))*(1.-smoothstep(3.,12.,length(vViewPosition))));
     `)
   }
 }
 const iron=batch('Flues and fittings',new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.22}));
 // Seeded curtains, a darker reveal and the reflection of a cold horizon.
 function glazing(){
   const n=128,d=new Uint8Array(2*n*n*4);
   for(let y=0,j=0;y<n;y++)for(let x=0;x<2*n;x++,j+=4){
     const a=((x%n)+.5)/n,b=(y+.5)/n,t=a-.5,h=b-.5;
     const lit=x>=n,curtain=sin(96*a+sin(32*a)-.52*b)*.07;
     const fog=exp4(abs(t)*2)*.45+exp4(abs(h)*2)*.34;
     const skyline=.45+.11*sin(9*a)+.036*sin(a*63)+.047*sin(a*107)+.039*sin(a*48);
     let L=lit?.65+.36*Math.exp(-9*((t-.12)**2+(.11-h)**2))+curtain-.61*fog:
       .63+.74*h+.18*(b>skyline?1:0)+.044*sin(a*64)-.46*fog;
     d[j]=255*min(1,max(.12,L));d[j+1]=255*min(1,max(.11,L*(lit?.89+.18*b:1.09)));
     d[j+2]=255*min(1,max(.08,L*(lit?.78+.19*b:1.18)));d[j+3]=255
   }
   function exp4(x){return x*x*x*x}
   const tex=new T.DataTexture(d,n*2,n,T.RGBAFormat);
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
 }
 const glass=batch('Window light',new T.MeshBasicMaterial({vertexColors:true,map:glazing(),toneMapped:false}),false);
  function windowShader(shader){
  shader.uniforms.nearValley={value:chaletMaps.cube0};
  shader.uniforms.midTown={value:chaletMaps.cube1};
  shader.uniforms.skyVeil=u.haze;
  shader.vertexShader='varying vec3 paneP, paneN; attribute vec3 placeMark; varying vec3 paneId;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   paneP=(modelMatrix*vec4(position,1.)).xyz;
   paneN=normalize(mat3(modelMatrix)*normal);paneId=placeMark;
  `);
  shader.fragmentShader=`varying vec3 paneP,paneN,paneId;
   uniform samplerCube nearValley,midTown;
   uniform float skyVeil;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 N=normalize(paneN),eye=normalize(cameraPosition-paneP);
   vec2 screen=vec2(fract(vMapUv.x*2.),vMapUv.y);
   float off=paneId.x, id=paneId.y, lamp=paneId.z;
   float lit=step(.5,vMapUv.x);
   vec3 tangent=normalize(cross(vec3(0.,1.,0.),N)+vec3(.0,0.,.000001));
   float fres=abs(dot(N,eye));
   vec2 through=vec2(dot(tangent,eye),eye.y)/max(.38,fres);
   vec3 dir=reflect(-eye,N);
   dir+=.005*sin(paneP*6.2)+.0018*cos(paneP.yzx*27.2+id*20.);
   vec3 rose=textureCube(nearValley,dir,.42).rgb;
   vec3 pear=textureCube(midTown,dir,.42).rgb;
   vec3 reflection=mix(rose,pear,smoothstep(109.,129.,-paneP.z));
   reflection=mix(reflection,vec3(.28,.36,.52),skyVeil*.36);
   float horizon=smoothstep(-.08,.2,dir.y);
   vec2 q=screen-.085*through;
   float folds=sin(q.x*(78.+15.*id)+2.*sin(20.*q.x)+sin(5.*q.y));
   float drape=1.-smoothstep(.00,.047,min(q.x,1.-q.x)-(.043+.31*off+.023*folds-.065*q.y));
   float blind=smoothstep(.75,.78,q.y+id*.36)*step(.67,off);
   vec2 room=screen-.42*through;
   float glow=exp(-6.6*length(room-vec2(.36+.45*id,.63)));
   float beam=.37+.63*smoothstep(.02,.132,abs(room.x-.65));
   float sill=1.-.69*smoothstep(.21,.265,.33-room.y);
   vec3 tint=mix(vec3(.045,.047,.045),vec3(.45,.205,.074),lit);
   vec3 interior=tint*(.22+.22*room.y+.31*beam)*sill*.34+glow*vec3(1.1,.51,.19)*lit;
   vec3 linen=mix(vec3(.07,.083,.109),vec3(.53,.264,.096),lit)*(.64+.19*folds+.08*sin(113.*q.x));
   interior=mix(interior,linen*(.9-.57*blind),max(drape,blind));
   vec2 d=min(screen,1.-screen);
   float bevel=smoothstep(.018,.113,min(d.x,d.y));
   vec3 polish=mix(vec3(.79,.91,1.),vec3(.98,.92,.83),id);

   float strength=.255+.52*pow(1.-fres,4.)+.08*horizon;
   float caulk=min(d.x,d.y);
   float dust=(.15+.19*cos(32.*screen.x+id*17.))*(1.-smoothstep(.02,.18,caulk));
   float streak=sin((screen.x+id)*73.+.4*sin(screen.y*5.))*sin(screen.x*116.+id);
   interior*=mix(.67,.86,id)*mix(1.,.56,lit)*(1.-strength*.59);
   reflection*=.965+.032*streak+.055*off;
   reflection=mix(reflection,vec3(.13,.16,.19),max(dust*.45,0.));
   vec3 surface=interior*max(.26,.76*off+.63)+polish*reflection*strength;
   surface+=vec3(.007,.01,.014)*(1.-bevel);

   float litGlass=.48+.74*exp(-13.*dot(screen-.5,screen-.5));
   diffuseColor.rgb=mix(surface*(.46+.54*bevel),diffuseColor.rgb*litGlass,lamp);
  `)
 }
 glass.mat.customProgramCacheKey=()=>'alpine-glass-6';
 if(!opening)glass.mat.onBeforeCompile=windowShader;
 function putPaneId(geo,g){
   const a=[];
   for(let i=0;i<g.p.length;i+=12){
    const x=g.p[i],y=g.p[i+1],z=g.p[i+2];
    const id0=sin(5.7*x+3.1*y+12.4*z)*855.6,id1=cos(9.4*x+7.1*z)*5213.1;
    const lamp=hypot(x-g.p[i+3],z-g.p[i+5])<.38;
    for(let k=0;k<4;k++)a.push(id0-Math.floor(id0),id1-Math.floor(id1),lamp?1:0);
   }
   geo.setAttribute('placeMark',new T.Float32BufferAttribute(a,3));
 }

 const frost=batch('Icicles',new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.03}),false);
 function vertex(g,p,c,axis=0){
   const [x,y,z]=p,i=g.p.length/3;
   if(g.local){
     g.local.push(x,y,z,wall[4]-wall[5]*Math.abs(x));
     g.size.push(wall[0],wall[1],wall[2],wall[3]);g.spot.push(wall[6]||0,wall[7]||0);
   }
   g.p.push(...at(x,y,z));g.c.push(...col(c));
   if(g===plaster)g.uv.push((axis===1?z:x)*.385+X,y*.39+Z);
   else if(g===snow)g.uv.push((x+X)*.27,(z+Z+y*.44)*.27);
   else if(g===wood)g.uv.push((axis===2?y:axis?z:x)*.284+X,(axis===2?x+.7*z:y)*.352+Z);
   return i
 }
 function face(g,c,a,b,d,e,axis=0){
   const i=vertex(g,a,c,axis);vertex(g,b,c,axis);vertex(g,d,c,axis);
   g.i.push(i,i+1,i+2);
   if(e){vertex(g,e,c,axis);g.i.push(i,i+2,i+3)}
 }
 // Solid dimensions, centred on x,z, y from bottom to top.
 // 伸出外壳的构件登记下来：人够得着的（台阶、柱、花箱、灯、落水管脚），以及大屋正面头顶的大件（阳台、门廊顶、招牌）
 let solid=null,near=null,logs=0;
 function jut(x,y,z,w,h,d,pipe=false){
   if(!solid||max(abs(x)+w/2-wall[0],abs(z)+d/2-wall[1])<.35)return;
   const [u,,v]=at(x,0,z),up=max(0,grade(u,v)-Y);      // 坡上雪堆得比屋基高，人也站得高
   const low=y+h>.04&&y<1.8+up&&(h>=.05||y>.3)&&(max(w,d)>.08||h>.5),high=!pipe&&!solid.small&&y<4.1+up&&max(w,d)>=.6;
   if(low||high)solid.push([x,y,z,w,h,d])
 }
 function block(g,c,x,y,z,w,h,d,open=false){
   if(solid&&g!==snow)jut(x,y,z,w,h,d);if(near&&g!==glass)near.push([x,y,z,w,h,d]);
   const l=x-w*.5,r=x+w*.5,b=z-d*.5,f=z+d*.5,t=y+h;
   const a=[l,y,b],j=[r,y,b],k=[r,y,f],m=[l,y,f],A=[l,t,b],J=[r,t,b],K=[r,t,f],M=[l,t,f];
   // 竖着的木构件（窗棂、窗套、门框、门扇、百叶、栏杆、柱子）木纹顺着构件走。原来一律横贴，近看像一截截木块摞起来
   const up=g===wood&&h>1.35*max(w,d)&&max(w,d)<1.3,p=up?2:0,q=up?2:1;
   face(g,c,m,k,K,M,p);face(g,c,j,a,A,J,p);
   face(g,c,k,j,J,K,q);face(g,c,a,m,M,A,q);
   face(g,c,A,M,K,J);if(!open)face(g,dim(c,.62),a,j,k,m);
 }
 // Round cut logs interlock at all four corners. The inner halves are hidden.
 function log(x,y,z,r,len,axis,c,ends){
   const seg=5,base=wood.p.length/3,own=++logs;
   for(let i=0;i<=seg;i++){
     const a=PI*(i/seg-.5),s=r*sin(a),t=r*cos(a)*.87;
     const tone=dim(c,.46+.58*cos(a)+.098*sin(a));
     for(let j of [-1,1]){
       const run=j*len;
       vertex(wood,[x+axis[0]*run+axis[1]*t,y+s,z-axis[1]*run+axis[0]*t],tone,axis[1]?1:0);wood.uv[wood.uv.length-1]=.96+own%97-(own*7%13+.08+.84*i/seg)/13
     }
     if(i){let p=base+(i-1)*2;wood.i.push(p,p+1,p+3,p,p+3,p+2)}
   }
   if(ends)for(let j=0;j<2;j++){
     const cut=dim(c,1.56);
     const center=vertex(wood,[x+axis[0]*(j?len:-len),y,z-axis[1]*(j?len:-len)],cut);
     for(let i=0;i<seg;i++){
       let p=base+2*i+j;
       if(j)wood.i.push(center,p+2,p);else wood.i.push(center,p,p+2)
     }
   }
 }
 function house(o){
   const small=!!o.small,w=o.w/2,d=o.d/2;
   X=o.x;Y=o.y||0;Z=o.z;ca=cos(o.a||0);sa=sin(o.a||0);solid=o.solid=[];solid.small=small;near=o.near=[];
   seed=(Math.imul(3234929,Math.round((X+757.18)*73))^Math.imul(661231,Math.round((Z-223)*57))^Math.imul(o.id|0,1939147))>>>0;
   const eave=2.72+.27*random()+2.68*(o.levels-1);
   const rise=small?2.06+.87*random():min(3.12,max(2.28,w*(.45+.38*random())));
   const ridge=eave+rise,span=w+.59+.31*random(),length=d+.61+.26*random();
   const slope=rise/span,roof=x=>ridge-slope*abs(x);
   const lift=max(...[-.8,0,.8].flatMap(k=>[d+.5,d+1.1,d+1.6].map(z=>{const [u,,v]=at(k*w,0,z);return grade(u,v)-Y}))),deck=small&&o.levels>1&&lift<.42;
   wall=[w,d,o.levels-1+(small&&o.id%3===1?.25:0),+(o.levels>1&&(!small||deck)),ridge,slope,...shadeLot(o,w,d,ridge)];
   const timber=pick([0x714436,0x744f39,0x633f2e,0x714a34,0x603e35,0x634938,0x896547,0x503831]);
   const beam=dim(timber,.68),fascia=pick([0x58352b,0x624537,0x492f26,0x885442,0x423234]);
   const trim=pick([0x90705b,0x80614b,0x51606b,0xa08b70,0x68544a,0xa39479,0x754035]);
   const depth=small?.15+.18*random():.19+.22*random();
   Object.assign(o,{ridge,span,length,rise,depth});
   const cap=dim(0xe3e8f3,.906+.105*random());
   // Core, stacked wall logs and vertically clad gables.
   const top=roof(w)-.06;
   // Wind-drifted snow banks fade into the surrounding ground. Consecutive
   // walls share corner heights; the open doorway retains a narrow tread.
   const phase=13.3*sin(X*71.23+Z*19.4),steps=small?10:26;
   const stretch=small?.68:.866+.11*cos(4*X);
   const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
   for(let faceID=0;faceID<4;faceID++){
     const angle=faceID*PI/2,bx=Math.cos(angle),bz=Math.sin(angle);
     for(let j=0;j<4;j++){
       const band=[.018,.19,.68,1.32][j]*stretch;
       for(let i=0;i<=steps;i++){
         const s=i/steps*2-1;
         const hface=faceID%2?d:w,reach=faceID%2?w:d;
         const px=bx*s*hface+bz*reach,pz=bz*-s*hface+bx*reach;
         const openness=faceID===0?.22+.78*smooth((abs(px)-.4)/1.24):1;
         const rim=.28+.075*sin(px*1.22+pz*1.09+phase)+.09*cos(px*2.45-.65*pz+phase)+.058*sin(pz*2.76+phase);
         const width=band*(.85+.19*sin(px*1.13+pz*.71+phase)+.13*cos(pz*3+px*2));
         const x=bx*s*(hface+width)+bz*(reach+width),z=-bz*s*(hface+width)+bx*(reach+width);
         const [wx,,wz]=at(x,0,z);
         const slopeY=grade(wx,wz)-Y;
         const y=slopeY+(j===3?-.19:openness*stretch*rim*[.79,.95,.35,0][j]-.009*j+.024*sin(11*px+14*pz+13*j+phase));
         const tone=[.245,.64,.83,.961][j];
       }
     }
   }
   const lime=pick([0xebe1cd,0xd9c4a6,0xe3dccd,0xe9e1d6,0xe0c7a3]);
   const basement=pick([0x8a8074,0x60524e,0x7a7268,0x7a716d]);
   const skirt=o.style===0?.36:o.style===1?2.74:top-.04;
   block(plaster,basement,0,-2.8,0,2*w+.14,3.25,2*d+.14,true);
   block(plaster,lime,0,.39,0,2*w+.09,skirt-.38+.12,2*d+.09,true);
   if(skirt<top-.12)block(wood,beam,0,skirt,0,w*2,top-skirt,d*2,true);
   for(const s of [-1,1]){
     if(!small){
       // Dressed stone skirt with hand-sized stagger.
       for(let row=0;row<3;row++){
         for(let k=-w;k<w-.08;){
           let L=min(w-k,.34+random()*.53);
           block(plaster,dim(basement,.71+.57*random()),(k+L*.5)*s,.164*row-.06,s*(d+.079),L-.011,.153,.041+.019*random());
           k+=L;
         }
       }
     }
     const n=small?0:Math.ceil((top-skirt)/.217),pitch=(top-skirt)/max(1,n);
     for(let j=0;j<n&&pitch>.06;j++){
       const h=skirt+(j+.5)*pitch;
       log(0,h,d*s,pitch*.536,w+.171+.065*random(),[s,0],dim(timber,(.84+.35*random())*(.64+.37*sin(PI*(j+.37)/n))),true);
       log(w*s,h-.057,0,pitch*.56,d+.187+.063*random(),[0,s],dim(timber,(.82+.36*random())*(.66+.34*sin(PI*(j+.53)/n))),true);
     }
     if(skirt<top-.12)for(let j of [-1,1]){
       small?block(wood,beam,(w+.058)*j,skirt,s*(d+.063),.203,top-skirt+.09,.21,true):block(wood,beam,(w+.081)*j,skirt,s*(d+.086),.157,top-skirt+.09,.164,true)
     }
     const nBoards=small?16:32;
     for(let j=0;j<nBoards;j++){
       const l=-w+2*w*j/nBoards,r=l+2*w/nBoards;

       const raw=.63+.38*random(),count=small?2:1;
       for(let i=0;i<count;i++){
         const u=l+(r-l)*i/count,v=l+(r-l)*(i+1)/count,lo=top-.005;
         const zz=d+.014+.005*sin(u*12.31+phase),fade=.78+.19*cos(i*1.6+u*1.87+phase);
         // 接缝背后就是深色舌榫，避免仰看时透天。
         const post=(t,h)=>[s*t,h,s*zz];
         face(wood,dim(timber,raw*fade),post(u+.007,lo),post(v,lo),post(v,roof(v)),post(u+.007,roof(u+.007)),2);
         face(wood,dim(beam,.38),[s*u,lo,s*d],post(u+.007,lo),post(u+.007,roof(u+.007)),[s*u,roof(u),s*d],2);
         const last=d+.014+.005*sin((u-(v-u))*12.31+phase);
         if(j||i)face(wood,dim(beam,.73),[s*u,lo,s*last],[s*u,lo,s*d],[s*u,roof(u),s*d],[s*u,roof(u),s*last],2);
       }
     }
     block(wood,beam,0,top-.13,s*d,w*2+.36,.18,.22);
     // Exposed purlins carry the roof beyond the end wall.
     for(const x of (small?[0]:[-.82,-.41,0,.41,.82])){
       const xx=x*w;
       block(wood,dim(fascia,.71+.31*random()),xx,roof(xx)-.24,s*(d+.25),.185,.198,.63);
     }

     function tenon(cx,cy,from,to,half,thick,cut,c){
       const shape=[[from,cy-thick],[to-cut,cy-thick],[to,cy-thick+cut],[to,cy],[from,cy]];
       const pt=(k,i)=>[cx+half*k,shape[i][1],s*shape[i][0]];
       for(let k=0;k<4;k++){
         const a=pt(-s,k),b=pt(-s,k+1),q=pt(s,k+1),z=pt(s,k);
         face(wood,dim(c,[.57,1.04,1.26,.65][k]),z,q,b,a,0);
       }
       for(const side of [-s,s]){
         const f=(u,v,t)=>face(wood,c,pt(side,u),pt(side,v),pt(side,t),null,1);
         for(let k=0;k<3;k++)if(side===s)f(4,k+1,k);else f(4,k,k+1);
       }
     }
     const cutBack=length-.026;
     for(const a of [-1,1]){
       // 大小房子的托檩间距不同，檐下木撑避开阁楼小窗。
       const tx=w*a*(small?.59:.41),yy=roof(tx);
       tenon(tx,yy,d-.018,cutBack,.105,.255,.072,fascia);
       if(o.id%3!==1&&yy-top>.87)brace([tx,yy-.80,s*d],[tx,yy-.196,s*(cutBack-.135)],dim(timber,.85),.114,.114);
       if(!small)tenon(.82*a*w,roof(.82*w),d+.46,cutBack,.107,.248,.066,fascia);
       // 封檐板下另有一层跟坡的椽子。两条檐线的间隙能看出木料真实的厚度。
       brace([0,ridge-.115,s*(length-.103)],[a*span,eave-.115,s*(length-.103)],dim(beam,.96),.156,.177);
     }
     tenon(0,ridge-.012,d+.36,cutBack,.128,.305,.089,dim(timber,.91));
     const outer=s*span;
     face(wood,beam,[0,ridge,-length],[outer,eave,-length],[outer,eave,length],[0,ridge,length]);
     face(wood,beam,[0,ridge,length],[outer,eave,length],[outer,eave,-length],[0,ridge,-length]);
     block(wood,fascia,outer-s*.058,eave-.13,0,.134,.184,length*2);
     for(let j of [-1,1]){
       let a=[0,ridge-.147,j*length],b=[outer,eave-.147,j*length],c=[outer,eave+.047,j*length],f=[0,ridge+.047,j*length];
       if(j*s>0)face(wood,fascia,a,b,c,f);else face(wood,fascia,f,c,b,a)
     }
   }
   // Snow forms an uninterrupted rounded ridge, drifts and turned eaves.
   const n=small?8:15,m=small?12:24;
   const sect=2*n+5,rows=m+5,start=snow.p.length/3;
   const wave=random()*9.1,lee=random()-.5;
   const blown=sin(phase+wave);
   const bankRidge=length*.54*blown;
   function bank(x,z){
     return depth+.084*Math.exp(-((z-bankRidge)**2)/2.6)*(.7+.3*x/span)+.051*sin(wave+z*.84+x*.21)+.034*cos(wave+z*.38-x*1.73)+.021*sin(z*2.79+x*.62+wave)+.094*lee*x/span+.096*Math.exp(-((x+.32*lee)**2)/.52);
   }
   for(let j=-2;j<=m+2;j++){
     const l=max(0,abs(j-m*.5)-m*.5);
     for(let i=-n-2;i<=n+2;i++){
       const k=max(0,abs(i)-n),f=max(k,l);
       let x=span*min(n,abs(i))/n*Math.sign(i),z=(max(0,min(j,m))*2/m-1)*length;
       if(k)x+=Math.sign(i)*(.092+.046*sin(z*4.2+wave)+.052*random()-(k===2?.057:0));
       if(l)z+=Math.sign(z)*(.089+.046*cos(x*4.11+wave)+.061*random()-(l===2?.061:0));
       let a=bank(x,z),y=roof(x)+a+.028*(random()-.5);
       if(!i)y-=.042;
       if(abs(i)===n-1)y-=.025+.023*sin(wave+z*1.7);

       const lip=l?x:z,wind=wave+phase+(l?Math.sign(z):Math.sign(x))*2.1;
       const curl=.5+.26*sin(lip*2.76+wind)+.15*sin(lip*4.92+wind*1.86)+.09*cos(lip*8.14+1.3*wind);
       if(!f){
         // 迎风的边角雪层比坡面薄。端点不高于最后一排屋瓦上的积雪。
         const foot=abs(i)===n?1:0,tip=foot&&(j===0||j===m);
         y=roof(x)+max(.08,(y-roof(x))*(tip?.73:foot?.88:1));
       }
       if(f===1){
         // 檐口拐角沿四分之一圆收边，用同一处檐口的积雪作上界，不累加两向的悬挑。
         const sx=Math.sign(x),sz=Math.sign(z),end=k&&l;
         const u=k?sx*span:x,v=l?sz*length:z,dh=max(.09,bank(u,v));
         const over=(.078+.071*curl)*(end?.62:1);
         x=u+sx*over*k;z=v+sz*over*l;
         y=roof(u)+max(.018,dh*(end?.18:k?.42:abs(i)===n?.47:.68)-.027*curl);
       }
       if(f===2){
         // 最里一圈扣回到屋面封檐板背面。外侧轮廓仍随风雪变化，仰看不透天。
         x=Math.sign(x)*min(span-.036,abs(x));z=Math.sign(z)*min(length-.034,abs(z));
         y=roof(x)-.037-.021*random()-.035*curl*curl;
       }
       const tone=(f===2?.54:f===1?.86:1)*(.969+.048*random());
       let t=vertex(snow,[x,y,z],dim(cap,tone));
       if(j> -2&&i> -n-2)snow.i.push(t-sect-1,t-1,t,t-sect-1,t,t-sect)
     }
   }
   // Each side has its own window rhythm. A little amber light filters
   // through a few panes, interrupted by the timber mullions.
      // Keep a consistent carpentry style per property, including rear walls.
   const metal=[0x564f45,0x433e39,0x605e56,0x595449,0x604337][o.id%5];
   const strap=0x312e2a;
   const sash=[0xa59070,0xd7ccaf,0x875932,0x694432,0xb89c72,0xbfac91][o.id%6];
   const shutter=[0x415148,0x496656,0x643a27,0x607982,0x534134,0x34534a,0x7a4935][o.id%7];
   const projecting=[1,5,9,10].includes(o.id);
   // Cylindrical weathered downpipes, handrails and small fittings. A tube
   // is swept along a local segment so that knee bends meet the flue collars.
   function shaft(g,c,p,q,r,sides=6){
     if(abs(p[1]-q[1])<.5||hypot(p[0]-q[0],p[2]-q[2])<.5)jut((p[0]+q[0])/2,min(p[1],q[1])-r,(p[2]+q[2])/2,abs(p[0]-q[0])+2*r,abs(p[1]-q[1])+2*r,abs(p[2]-q[2])+2*r,true);
     if(near&&abs(p[0]-q[0])+abs(p[2]-q[2])<.2)near.push([(p[0]+q[0])/2,min(p[1],q[1]),(p[2]+q[2])/2,2*r,abs(p[1]-q[1]),2*r]);
     const A=new T.Vector3(...p),B=new T.Vector3(...q);
     const dir=B.clone().sub(A).normalize();
     const u=new T.Vector3(0,abs(dir.y)>.89?0:1,abs(dir.y)>.89?1:0).cross(dir).normalize().multiplyScalar(r);
     const v=dir.clone().cross(u);
     const first=g.p.length/3;
     for(let k=0;k<sides;k++){
       const t=2*PI*k/sides;
       const x=u.x*cos(t)+v.x*sin(t),y=u.y*cos(t)+v.y*sin(t),z=u.z*cos(t)+v.z*sin(t);
       const hue=dim(c,.88+.12*(y/r));
       vertex(g,[A.x+x,A.y+y,A.z+z],hue);
       vertex(g,[B.x+x,B.y+y,B.z+z],hue);
       const a=first+2*k,b=first+2*((k+1)%sides);
       g.i.push(a,b,b+1,a,b+1,a+1)
     }
     for(let k=1;k<sides-1;k++){
       const a=first+2*k;
       g.i.push(first,a+2,a,first+1,a+1,a+3)
     }
   }
   // A local timber brace, square in section. Rotate the two end rings to
   // match the beam slope; the resulting joint casts an actual shadow.
   function brace(a,b,c,r,h=r){
     const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
     const u=new T.Vector3(0,0,1);
     if(abs(v.z)>.25)u.set(1,0,0);
     const n=v.clone().cross(u).normalize().multiplyScalar(h*.5);
     u.multiplyScalar(r*.5);
     const pad=(p,s,t)=>[p[0]+s*u.x+t*n.x,p[1]+s*u.y+t*n.y,p[2]+s*u.z+t*n.z];
     for(const s of [-1,1]){
       face(wood,c,pad(a,s,-s),pad(a,s,s),pad(b,s,s),pad(b,s,-s));
       face(wood,dim(c,.8),pad(a,s,s),pad(a,-s,s),pad(b,-s,s),pad(b,s,s))
     }
   }
   function paneQuad(points,tint,lit){
     const i=glass.p.length/3;
     for(const [k,[a,b]] of [[0,[0,0]],[1,[1,0]],[2,[1,1]],[3,[0,1]]]){
       vertex(glass,points[k],tint);glass.uv.push((lit?.5:0)+.012+.476*a,.018+.964*b);
     }
     glass.i.push(i,i+1,i+2,i,i+2,i+3)
   }
   const hearth=random()<.56;

   // 同一栋里的窗子也不全一样：百叶有开有合。按门牌和窗位取定数，不动原来的随机序列，屋形和烟囱保持原样
   const chance=(u,y,k)=>{const v=sin(o.id*12.9898+u*78.233+y*37.719+k*19.19)*43758.5453;return v-Math.floor(v)};
   // 栏杆、窗台、雨棚上的雪：中间厚两头薄，厚薄不匀，有的地方快掉光了
   function loaf(axis,a,b,y,z,half,h,k,n=Math.max(3,Math.ceil((b-a)/.13)),seg=6){
     const base=snow.p.length/3;
     for(let i=0;i<=n;i++){
       const t=a+(b-a)*i/n,e=min(1,min(i,n-i)/1.6),q=max(.12,.62+.30*sin(t*2.3+phase+k)+.22*sin(t*5.7+2*phase+3*k)),wd=half*(.80+.20*min(1,1.4*q))*(.86+.14*e);
       for(let j=0;j<=seg;j++){
         const f=PI*j/seg,v=z+(axis?-1:1)*wd*cos(f)*(1+.05*sin(t*9+j)),up=y-(j%seg?0:.012)+h*Math.sqrt(e)*q*max(0,sin(f))**.75;
         vertex(snow,axis?[v,up,t]:[t,up,v],dim(cap,.84+.16*sin(f)));
         if(i&&j){const p=base+i*(seg+1)+j,m=p-seg-1;snow.i.push(m-1,p-1,p,m-1,p,m)}
       }
     }
   }
   function windowAt(s,side,u,y,width,height,lit){
     const offset=side?w:d;
     function part(g,c,v,h,b,H,t,z){
       const xx=(u+v)*s,zz=(offset+z)*s;
       if(side)block(g,c,zz,h,xx,t,H,b);else block(g,c,xx,h,zz,b,H,t);
     }
     // A dark rebate, inset glass, two stepped casings, then a cap flashing.
     const front=s>0&&!side,full=!small&&(!side||y<3||o.levels===1);
     const depth=full?.241:.212;
     part(wood,dim(beam,.51),0,y-.084,width+.189,height+.189,.126,.084);
     const frame=(v,h,b,H,c)=>part(wood,c,v,h,b,H,depth-.12,(depth+.12)/2);
     for(const e of [-1,1]){
       frame(e*(width*.5+.038),y-.068,.082,height+.132,trim);
       if(full)part(wood,sash,e*(width*.5-.011),y,.041,height,.053,.182);
     }
     frame(0,y-.068,width+.174,.077,beam);
     frame(0,y+height-.012,width+.218,.099,trim);
     if(full){
       part(wood,dim(sash,.82),0,y+height-.032,width+.041,.027,.041,.181);
       part(iron,metal,0,y+height+.078,width+.251,.019,.153,.206);
     }

     if(full||(!side&&y<4)){
       for(const e of [-1,1]){
         part(wood,dim(trim,.55),e*(width*.5+.019),y-.038,.024,height+.06,.018,depth+.007);
         part(wood,dim(trim,1.22),e*(width*.5+.039),y-.039,.016,height+.054,.019,depth+.013);
       }
       part(wood,dim(trim,.74),0,y+height+.033,width+.216,.018,.022,depth+.01);
     }
     const tint=lit?pick([0xf2bd77,0xe99851,0xffce89,0xd68c4b,0xf8b15f]):pick([0x384355,0x253040,0x242330,0x39414c]);
     const pane=(a,b)=>{
       const x=s*(u+a*width),z=s*(offset+.156);
       return side?[z,y+b*height,x]:[x,y+b*height,z]
     };
     const m=glass.p.length/3,offsetU=lit?.5:0;
     const hue=lit?dim(tint,.41+.49*random()):dim(tint,1.02+random()*.71);
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,pane(a,b),hue);
       glass.uv.push(offsetU+.25+.48*a,.018+.964*b)
     }
     if(side)glass.i.push(m,m+2,m+1,m,m+3,m+2);
     else glass.i.push(m,m+1,m+2,m,m+2,m+3);
     const tall=height>1.68,shop=width>1.6;
     const split=shop?.748:tall?.53:[.50,.61,.68,.74][o.id%4];
     if(shop){
       for(const v of [-1,1])part(wood,sash,v*width*.168,y,.047,height,.067,.194);
     }else if(width>.71){
       part(wood,sash,0,y,.05,height,.07,.19);
       if(full)part(wood,dim(sash,.73),.014,y,.014,height,.015,.227);
     }
     part(wood,sash,0,y+height*split,width,.038,.058,.193);
     if(full&&!shop&&(o.id%3===0||tall))part(wood,dim(sash,.86),0,y+height*.31,width,.024,.042,.186);
     part(wood,dim(beam,.68),0,y-.098,width+.266,.068,.206,.242);
     if(chance(u*s+(side?31:0),y,6)>.14)loaf(side?1:0,u*s-width*.5-.11,u*s+width*.5+.11,y-.032,(offset+.262)*s,.086,.034+.080*chance(u*s+(side?31:0),y,7),u*s+y,5,3);
     if(full){
       for(const v of [-1,1])part(wood,beam,v*(width*.5-.075),y-.175,.065,.087,.161,.203);
     }
     const panels=!shop&&height>.95&&y<5.1&&(front?abs(u)>1&&(!small||o.id%3!==0):(side||abs(u)>1)&&(small?o.id%4===1||o.id%4===2:o.id%3!==2));
     // 实木百叶与斜片百叶两种，合页、插销照旧；合上的百叶压在窗套外面
     if(panels){
       const louvers=!small&&o.id%3!==2,q=chance(u*s+(side?31:0),y,1),shut=q<(y<2?.10:.22)?2:q<(y<2?.24:.40)?1:0,one=chance(u*s,y,2)<.5?-1:1,z3=(v,h,z)=>side?[(offset+z)*s,h,(u+v)*s]:[(u+v)*s,h,(offset+z)*s];
       for(const e of [-1,1]){
         const closed=shut===2||shut===1&&e===one,lw=closed?width*.5-.012:small?.40:.485,v=closed?e*width*.25:e*(width*.5+(small?.328:.371)),z=closed?.262:.151,b=closed?y+.026:y-.04,gh=closed?height-.01:height+.079,worn=.90+.2*chance(u*s,y,3+e);
         part(wood,dim(shutter,.62*worn),v,b,lw,gh,closed?.03:.068,z);
         if(louvers){
           for(const k of [-1,1])part(wood,dim(shutter,worn),v+k*(lw*.5-.0235),b,.059,gh,.059,z+.047);
           for(const k of [0,.48,.94])part(wood,dim(shutter,.91*worn),v,b+.004+k*gh,lw-.094,k===.48?.0914*gh+.0134:.07,.062,z+.045);      // 中间横档一直顶到上面那片，不露缝
           const hw=lw*.5-.0525;
           for(let j=0;j<14;j++){
             const t=b+.067+j*(gh-.099)/14;
             if(j===7)continue;
             const hue=dim(shutter,worn*(.83+.24*sin(j*2+phase))),a=z3(v-hw,t,z+.073),d1=z3(v+hw,t,z+.073),d2=z3(v+hw,t+.078,z+.035),d3=z3(v-hw,t+.078,z+.035);

             const base=wood.p.length/3;
             if(side)face(wood,hue,d1,a,d3,d2);else face(wood,hue,a,d1,d2,d3);
             for(let n=6;n<12;n++)wood.c[3*base+n]*=.33;
             const b0=z3(v-hw,t-.01,z+.065),b1=z3(v+hw,t-.01,z+.065);
             if(side)face(wood,dim(hue,.36),b1,b0,a,d1);else face(wood,dim(hue,.36),b0,b1,d1,a);
           }
         }else for(let j=0;j<4;j++)part(wood,dim(shutter,worn*(.92+.19*cos(j*7.2+phase))),v+(j-1.5)*lw*.2454,b+.013,lw*.233,gh-.014,.028,z+.043);
         for(const h of [b+.162,b+gh-.137]){
           part(iron,strap,v+(closed?1:-1)*e*lw*.10,h,lw*.80,.038,.021,z+.087);

           if(!small){
             const edge=(closed?1:-1)*e,hinge=v+edge*(lw*.5+.022);
             part(iron,metal,hinge,h-.032,.032,.104,.037,z+.09);
             for(const k of [-.176,.295]){
               const u0=v+edge*k*lw,c0=z3(u0,h+.019,z+.104);
               for(let j=0;j<6;j++){
                 const q=i=>z3(u0+.011*cos(i*PI/3),h+.019+.011*sin(i*PI/3),z+.097);
                 face(iron,dim(metal,1.24),c0,q(j),q(j+(side?-1:1)));
               }
             }
           }
         }
       }
     }
     // Small boxes, snow melt and the ends of dormant alpine perennials.
     if(front&&y<1.5&&!small&&!shop&&[1,2,10,12].includes(o.id)){
       const h=y-.295;
       block(wood,dim(timber,1.16),u,h,d+.319,width+.09,.18,.253);
       block(wood,dim(timber,.72),u,h+.14,d+.44,width+.136,.051,.044);
       loaf(0,u-width*.5-.03,u+width*.5+.03,h+.18,d+.345,.118,.10,9,7,5);
       for(const v of [-1,1]){
         block(iron,strap,u+v*width*.34,h-.018,d+.455,.048,.171,.034);
         block(iron,strap,u+v*width*.34,h-.019,d+.303,.048,.032,.34)
       }
       for(let j=0;j<17;j++){
         const x=u+.449*width*sin(j*15+u);
         const yy=h+.218,z=d+.411+.028*sin(j);
         const t=[x+.074*sin(j*9),yy+.12+.076*cos(8.9*j),z+.083*abs(cos(11*j))];
         face(wood,0x776047,[x-.009,yy,z],[x+.009,yy,z],t)
       }
     }
   }
   for(const s of [-1,1]){
     const width=small?.89:1.07+.089*cos(phase),high=1.194+.112*sin(.617*phase);
     for(let floor=0;floor<o.levels;floor++){
       const bottom=.89+floor*2.68;
       const bays=small&&o.id%3===1?[-1,1]:[-1,0,1];
       for(let k of bays)windowAt(s,true,k*d*.616,bottom,small?.91:1.04,high,random()<(hearth?.23:.075));
       for(let j of [-1,1]){
         const ux=w*.564*j;
         const storefront=s>0&&floor===0&&[5,7,8].includes(o.id);
         windowAt(s,false,ux,storefront?.73:bottom,storefront?1.79:width,storefront?1.35:high,storefront||random()<(hearth?.44:.16));
       }
       if(floor)windowAt(s,false,0,s===1?2.9:3.56,.87,s===1?1.99:high,random()<(hearth?.48:.093));
     }
     if(!small||o.id%3!==1){
       const atticH=min(.913,roof(.571)-top-.522);
       if(atticH>.41)windowAt(s,false,0,top+.259,.79,atticH,random()<.22)
     }
   }

   function railBoard(x,z,b,t,r,c,template){
     const profile=template?
       [[0,.68],[.14,.88],[.19,1],[.25,.67],[.46,.54],[.52,.88],[.57,.54],[.73,.68],[.78,1],[.85,.94],[1,.68]]:
       [[0,.68],[.14,.69],[.19,1],[.25,1],[.31,.69],[.48,.54],[.69,.69],[.75,1],[.81,1],[.86,.69],[1,.68]];
     const i0=wood.p.length/3;
     for(let i=0;i<profile.length;i++){
       const [k,w]=profile[i],h=b+k*(t-b),r0=r*w;
       for(const [a,q,l] of [[-1,-1,.55],[1,-1,.66],[1,1,.76],[-1,1,.80]]){
         vertex(wood,[x+a*r0,h,z+q*.026],dim(c,l*(.89+.13*sin(PI*k))),2);
       }
       if(i)for(let j=0;j<4;j++){
         const a=i0+4*(i-1)+j,u=i0+4*(i-1)+(j+1)%4;
         wood.i.push(a,a+4,u+4,a,u+4,u);
       }
     }
   }
   if(!small){
     if(o.levels>1){
       const p=w*([.86,.93,.77,.934,.54,.67,.875,.49,.83,.92,.63,.67,.927][o.id]),z=d+1.22;
       block(wood,beam,0,2.58,d+.6,p*2+.08,.184,1.31);
       block(snow,cap,0,2.768,d+.60,p*2-.05,.055,1.20);loaf(0,-p-.02,p+.02,2.766,d+1.225,.062,.12,6);
       for(let h of [2.94,3.675])block(wood,timber,0,h,z,p*2,.11,.105);
       loaf(0,-p-.07,p+.07,3.782,z,.080,.105,2);
       for(let side of [-1,1]){
         block(wood,beam,p*side,2.53,z,.145,1.353,.145);
         block(wood,timber,p*side,3.675,d+.61,.098,.11,1.22);
         loaf(1,d+.10,d+1.21,3.782,p*side,.078,.09,side);
         for(let j=1;j<6;j++)block(wood,fascia,p*side,2.78,d+1.22*j/6,.078,.9,.095);
         // A return bracket connects the sill beam to the wall.
         const u=side*(p-.176);
         const trimClear=abs(abs(u)-w*.564)>1.23;
         const root=trimClear?1.806:2.274;
         if(trimClear||![5,7].includes(o.id)){
           block(wood,dim(beam,.78),u,root-.074,d+.098,.178,2.68-root,.204);
           brace([u,root,d+.137],[u,2.589,d+(trimClear?1.12:.755)],beam,.143,.123);
         }
         block(wood,dim(fascia,1.31),side*p,3.86,z,.189,.05,.189);
         block(snow,cap,side*p,3.905,z,.184,.061,.179)
       }
       for(let j=0;j<=6;j++)if(j!==3)block(wood,fascia,p*(j/3-1),2.39,d+.68,.148,.195,1.535);
       const sections=Math.max(3,Math.round(p*2/1.37)),step=2*p/sections;
       const pattern=[0,2,0,0,1,0,2,1,0,1,0,2,0][o.id];
       for(let j=0;j<sections;j++){
         const x0=-p+j*step,x1=x0+step;
         if(j){
           block(wood,fascia,x0,2.845,z,.112,.921,.124);
           for(const h of [3.04,3.576])block(iron,metal,x0-.018,h,z+.061,.036,.036,.013)
         }
         if(pattern===1){
           brace([x0+.064,3.042,z+.036],[x1-.064,3.684,z+.036],timber,.07,.088);
           brace([x1-.064,3.042,z-.035],[x0+.064,3.684,z-.035],timber,.07,.088)
         }else{
           const count=Math.ceil(step/(pattern===2?.209:.164));
           for(let k=1;k<count;k++){
             const x=x0+step*k/count,c=dim(pattern===2?shutter:timber,.76+.37*cos(1.25*k+j+phase));
             if(pattern===2){
               block(wood,c,x,2.87,z+.023,.069,.849,.077);
               for(let h of [3.045,3.482])block(wood,c,x,h,z+.023,.101,.152,.1);
               block(wood,dim(c,1.47),x,3.291,z+.023,.126,.057,.105)
             }else{
               // 这些在原外壳内。若地势高到触发旧碰撞，继续按原边界登记。
               jut(x,2.849,z+.033,.096,.902,.052);
               for(let h of [3.014,3.471])jut(x,h,z+.036,.136,.146,.059);
               railBoard(x,z+.033,2.975,3.717,.068,c,o.id%2)
             }
           }
         }
       }
       if(o.id%3===1){
         for(let k=-1;k<2;k++){
           const u=k*.297;
           block(wood,timber,u,3.147,z+.138,.293,.204,.249);
           if(!k)loaf(0,-.44,.44,3.349,z+.147,.115,.11,2)
         }
         for(let k of [-.322,.322])block(iron,strap,k,3.09,z+.257,.036,.28,.034)
       }
     }

     // A bell-pull, a small wall lantern and wrought fittings set a human scale.
     const lx=.949*(o.id%2?-1:1);
     block(iron,0x3c352f,lx,1.56,d+.147,.132,.337,.093);
     block(iron,0x46372c,lx,1.89,d+.298,.047,.055,.347);
     block(iron,0x413833,lx,1.816,d+.407,.232,.074,.219);
     block(iron,0x413833,lx,1.496,d+.407,.214,.057,.192);
     for(const dir of [-1,1])block(iron,0x413833,lx+dir*.083,1.546,d+.481,.02,.277,.022);

     const edge=(e,y,side)=>[lx+e*.086,y,d+.407+side*.077];
     for(const e of [-1,1]){
       const i=glass.p.length/3;
       for(const [q,t] of [[1,0],[-1,0],[-1,1],[1,1]]){
         vertex(glass,edge(e,1.53+.291*t,e*q),0xdda363);glass.uv.push(.75+.122*q,.28+.445*t);
       }
       glass.i.push(i,i+1,i+2,i,i+2,i+3);
       const post=(x,y)=>[lx+e*x,y,d+.331];
       face(iron,0x483a30,post(.095,1.55),post(.073,1.55),post(.073,1.83),post(.095,1.83));
     }
     for(let k=0;k<4;k++){
       const point=(i,y,r)=>[lx+[-1,1,1,-1][i%4]*r,y,d+.407+[1,1,-1,-1][i%4]*r];
       face(iron,0x514537,point(k,1.889,.119),point(k+1,1.889,.119),point(k+1,1.973,.032),point(k,1.973,.032));
       face(iron,0x47392f,point(k,1.492,.062),point(k+1,1.492,.062),point(k+1,1.513,.108),point(k,1.513,.108));
     }
     const glow=glass.p.length/3;
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,[lx+.178*a,1.534+.3*b,d+.48],0xffcc88);
       glass.uv.push(.75+.254*a,.285+.433*b);
     }
     glass.i.push(glow,glow+1,glow+2,glow,glow+2,glow+3);
     if(o.id%4!==0&&!projecting){
     const level=o.levels===1?top+.034:2.355;
     block(wood,beam,0,level-.23,d+.34,2.13,.525,.095);
     panel(0,level+.03,d+.391,2.061,.47,512*(o.id%3)+3,128*Math.floor(o.id/3)+3,506,122);
     }
   }
   if(small&&o.levels>1){
     const kind=o.id%3;
     if(deck){
       const p=w*[.80,.92,.64,.74][o.id%4],z=d+1.03;solid.small=false;                       // 这几件按大屋的规矩登记碰撞
       block(wood,beam,0,2.62,d+.53,p*2+.06,.15,1.08);
       block(wood,dim(timber,.88),0,2.77,d+.54,p*2+.12,.034,1.13);
       block(snow,cap,0,2.80,d+.56,p*2-.16,.075,.88);
       for(const k of [-.86,-.29,.29,.86])block(wood,dim(beam,.80),p*k,2.43,d+.47,.125,.195,1.02);
       for(const h of [2.95,3.55])block(wood,timber,0,h,z,p*2,.09,.086);
       loaf(0,-p-.05,p+.05,3.642,z,.068,.085,1);
       for(const e of [-1,1]){
         block(wood,beam,p*e,2.70,z,.112,.99,.112);
         for(const h of [2.95,3.55])block(wood,timber,p*e,h,d+.54,.082,.088,.98);
         loaf(1,d+.06,d+1.01,3.640,p*e,.064,.072,e);
         for(let j=1;j<5;j++)block(wood,fascia,p*e,2.82,d+.10+.19*j,.034,.74,.092);
       }
       solid.small=true;
       const n=Math.max(2,Math.round(p*2/1.25)),step=2*p/n;
       for(let j=0;j<n;j++){
         const x0=-p+j*step;if(j)block(wood,fascia,x0,2.82,z,.092,.76,.10);
         if(kind===1){brace([x0+.05,2.99,z+.03],[x0+step-.05,3.55,z+.03],timber,.05,.075);brace([x0+step-.05,2.99,z-.03],[x0+.05,3.55,z-.03],timber,.05,.075)}
         else{
           const m=Math.ceil(step/(kind?.20:.145));
           for(let k=1;k<m;k++){
             const c=dim(kind?shutter:timber,.80+.34*chance(j*m+k,1,11)),x=x0+step*k/m;
             if(kind)block(wood,c,x,2.83,z+.026,.062,.80,.032);
             else{jut(x,2.83,z+.026,.098,.80,.032);railBoard(x,z+.026,2.997,3.588,.056,c,1)}
           }
         }
       }
     }else{
       for(const h of [2.98,3.76])block(iron,metal,0,h,d+.225,1.30,.032,.032);
       for(let k=-6;k<=6;k++)block(iron,metal,k*.104,3.0,d+.225,.017,.77,.017);
       loaf(0,-.65,.65,3.79,d+.225,.026,.045,3);
     }
   }
   // 平房的门上加一块小雨棚
   if(small&&o.levels===1&&o.id%3!==1&&lift<.22){
     solid.small=false;block(wood,fascia,0,2.37,d+.50,1.92,.075,1.0);solid.small=true;
     loaf(0,-.99,.99,2.443,d+.50,.53,.17+.12*chance(1,1,12),5);
     for(const e of [-1,1])brace([e*.80,1.86,d+.07],[e*.80,2.37,d+.78],beam,.07,.08);
   }
   // 门上的冷杉圈：圣诞前后村里挂到一月
   if([2,4,6,10].includes(o.id)||small&&o.id%5===2){
     const cy=small?1.52:1.585,cz=d+(small?.298:.322),ring=.170,red=0xa02a24,greens=[0x2f4f37,0x3f6244,0x274232,0x4c6843];
     for(let j=0;j<20;j++){const p=(r,k)=>[r*cos(PI*k/10),cy+r*sin(PI*k/10),cz-.006];face(wood,dim(greens[2],.42),p(ring-.040,j),p(ring+.040,j),p(ring+.040,j+1),p(ring-.040,j+1))}
     for(let j=0;j<210;j++){
       const lay=j%3-1,a=2*PI*(j+chance(j,1,21))/210,r=ring+.027*lay+.018*(chance(j,2,21)-.5),x=r*cos(a),y=cy+r*sin(a),t=a+PI/2+lay*-.75+1.1*(chance(j,3,21)-.5),l=.036+.034*chance(j,4,21),q=chance(j,5,21),c=dim(greens[j%4],.55+.70*q),b=.0085,z1=cz+(lay?.004:.018);
       const nx=-sin(t)*b,ny=cos(t)*b,tip=[x+l*cos(t),y+l*sin(t),z1+.010+.016*q],mid=[x+.35*l*cos(t),y+.35*l*sin(t),z1+.016+.012*q];
       face(wood,dim(c,.72),[x+nx,y+ny,z1],[x-nx,y-ny,z1],mid);face(wood,c,[x-nx,y-ny,z1],tip,mid);face(wood,dim(c,.86),tip,[x+nx,y+ny,z1],mid);
     }
     const by=cy-ring;block(wood,red,0,by-.02,cz+.040,.036,.040,.026);
     for(const e of [-1,1]){brace([0,by,cz+.038],[e*.082,by+.026,cz+.042],red,.018,.050);brace([0,by,cz+.038],[e*.048,by-.125,cz+.036],dim(red,.86),.010,.036)}
     for(let j=0;j<9;j++){const a=2*PI*(j+.5*chance(j,6,21))/9,r=ring+.022*(j%2?1:-1);if(sin(a)<-.86)continue;block(wood,0xb5382c,r*cos(a)-.008,cy+r*sin(a)-.008,cz+.036,.017,.017,.017)}
   }
   // Short stores of split wood lean against a few warmer stone foundations.
   if([0,3,4,6,9,11].includes(o.id)){
     const dir=o.id%2===1?1:-1,cx=w*.565*dir,z=d+.57,[R,N]={0:[3,9],3:[4,8],4:[4,12],6:[2,13]}[o.id]||[4,11];solid.push([cx,-.2,d+.53,.161*N-.11,.316+.141*R,.55]);      // 柴垛
     for(let row=0;row<R;row++)for(let j=0;j<N-row;j++){
       const x=cx+.161*(j-(N-1)/2+row*.5),y=.22+row*.141;
       const radius=.078+.012*cos(j+row*6.2);
       const front=z+.152+.054*sin(j*.264+row),timber=dim(0xca985d,.58+.37*sin(7.1*j+row));
       const angle=(k)=>PI*k/3+.29*j+row,point=(k,q)=>[x+cos(angle(k))*radius,y+sin(angle(k))*radius,q];
       for(let k=0;k<6;k++){
         face(wood,timber,[x,y,front],point(k,front),point(k+1,front));
         face(wood,0x60473a,point(k,front),point(k,z-.29),point(k+1,z-.29),point(k+1,front));
       }
     }
     for(let j=0;j<=6;j++){
       const phi=.5*PI*j/6,vx=(.052+.0805*(N-R+1))*cos(phi)**.56,vz=.309*cos(phi)**.56;
       for(let i=0;i<=24;i++){
         const a=PI*i/12,bend=1+.02*sin(3*a+o.id)+.023*sin(8*a+Z);
         const xx=cx+vx*Math.sign(cos(a))*abs(cos(a))**.48*bend;
         const zz=z-.052+vz*Math.sign(sin(a))*abs(sin(a))**.52*bend;
         const k=vertex(snow,[xx,.10+.141*R+sin(phi)*.148+.017*sin(xx*8)*cos(zz*5),zz],dim(cap,.61+.38*sin(phi)));
         if(i&&j)snow.i.push(k-26,k-1,k,k-26,k,k-25);
       }
     }
   }
   // Sloping shop awnings, with a powder ridge and alternating cloth panels.
   if([5,7,8].includes(o.id))for(let s of [-1,1]){
     const x=s*w*.564,z=d+.3,y=2.37;solid.push([x,y-.365,d+.63,2.22,.40,.70]);      // 遮阳篷
     for(let j=0;j<13;j++){
       const a=x+(j-6.5)*.171,b=a+.171;
       const cloth=j%2?0xe0ceac:(o.id===7?0x9a4734:0x37504b);
       face(wood,cloth,[a,y,z],[a,y-.21,z+.64],[b,y-.21,z+.64],[b,y,z]);
       face(wood,cloth,[b,y,z],[b,y-.21,z+.64],[a,y-.21,z+.64],[a,y,z]);
       block(wood,cloth,(a+b)/2,y-.365,z+.65,.171,.166,.042);
       face(snow,cap,[a,y+.054,z],[a,y-.196,z+.64],[b,y-.196,z+.64],[b,y+.054,z]);
     }
     for(let side of [-1,1])block(iron,0x45352a,x+side*1.08,y-.241,z+.188,.048,.057,.876)
   }
   // Panelled front doors with a deep surround, a glazed light, brass fittings,
   // a granite step and a boot-worn gap in the snow.
   const frontFinish=[0x644939,0x493e32,0x434c42,0x57463b,0x3c443e,0x805d46,0x45473b][o.id%7];
   block(wood,beam,0,-.12,d+.105,1.302,2.38,.183);
   block(wood,frontFinish,0,.01,d+.212,1.057,2.13,.056);
   for(const s of [-1,1]){
     block(wood,dim(trim,1.11),s*.596,.026,d+.24,.137,2.187,.166);
     block(wood,dim(beam,.62),s*.538,.035,d+.243,.031,2.103,.091);
     if(!small)block(wood,dim(trim,1.38),s*.65,.069,d+.327,.024,2.096,.026)
   }
   block(wood,trim,0,2.122,d+.243,1.385,.099,.184);
   block(wood,dim(beam,.82),0,2.217,d+.251,1.49,.046,.247);
   if(!small){
     const c=dim(frontFinish,1.3);
     for(const s of [-1,1]){
       block(wood,c,s*.222,.37,d+.258,.385,.626,.044);
       block(wood,dim(frontFinish,.84),s*.222,.407,d+.284,.325,.548,.021)
     }
     block(wood,c,0,1.001,d+.251,1.011,.093,.063);
     block(wood,dim(beam,.84),0,1.193,d+.248,.881,.779,.056);
     paneQuad([[-.372,1.256,d+.281],[.372,1.256,d+.281],[.372,1.911,d+.281],[-.372,1.911,d+.281]],hearth?0xd19854:0x384451,hearth);
     for(const s of [-1,1]){
       block(wood,c,s*.126,1.25,d+.296,.029,.69,.048);
       block(wood,c,s*.39,1.236,d+.296,.039,.71,.056)
     }
     for(const h of [1.229,1.557,1.908])block(wood,c,0,h,d+.296,.812,.035,.051);
     block(iron,0x5a4935,.438,.953,d+.292,.061,.249,.041);
     shaft(iron,0xa18452,[.431,1.098,d+.306],[.431,1.098,d+.408],.021);
     shaft(iron,0xb5965c,[.449,1.098,d+.386],[.289,1.098,d+.386],.023);
     block(iron,0x392b20,.439,.99,d+.318,.018,.041,.012);
     for(let h of [.371,1.067,1.942])block(iron,0x443931,-.504,h,d+.271,.052,.138,.048)
   }else{
     for(const h of [.32,.918,1.881])block(wood,dim(frontFinish,.68),0,h,d+.255,1.038,.116,.051);
     block(iron,0x977648,.38,1.046,d+.284,.167,.046,.107)
   }
   block(plaster,dim(basement,.92),0,-.307,d+.457,1.588,.462,.757);
   block(plaster,dim(basement,1.34),0,.147,d+.472,1.671,.059,.804);
   for(const e of [-1,1]){
     loaf(1,d+.21,d+.90,.204,e*.60,.285,.060+.045*chance(e,1,31),3*e,5,6)
   }
   if(!small){
     // Enamel street numbers share the unused lower margin of the sign atlas.
     const doorNumber=19+o.id;
     const nx=192*(o.id%7),ny=672+Math.floor(o.id/7)*144;
     pens.save();pens.translate(nx,ny);pens.fillStyle='#1f3645';pens.fillRect(0,0,192,144);
     pens.fillStyle=pens.strokeStyle='#ebeee5';pens.lineWidth=4;
     pens.beginPath();pens.roundRect(10,10,172,124,11);pens.stroke();
     pens.font='bold 86px Georgia,serif';pens.textAlign='center';pens.textBaseline='middle';
     pens.fillText(doorNumber,96,76);
     for(const cx of [20,172]){pens.beginPath();pens.arc(cx,72,4,0,PI*2);pens.fill()}
     pens.restore();
     const plaqueX=.869*(o.id%2?1:-1);
     block(iron,0x202827,plaqueX,1.46,d+.153,.221,.177,.108);
     panel(plaqueX,1.55,d+.208,.219,.17,nx+2,ny+2,188,140);
     block(iron,0x48342f,plaqueX,1.152,d+.143,.093,.178,.137);
     shaft(iron,0x92724b,[plaqueX,1.24,d+.198],[plaqueX,1.24,d+.234],.03,8);
     block(wood,dim(beam,.67),0,.207,d+.501,.736,.021,.344);
     for(let j=-5;j<=5;j++)block(wood,dim(trim,.86),j*.063,.227,d+.501,.042,.011,.309)
   }
   if(!small&&o.levels===1){
     const porch=.96+.74*abs(sin(phase));
     for(let s of [-1,1])block(wood,fascia,s*(porch-.11),-.31,d+.995,.133,2.60,.137);
     block(wood,beam,0,2.26,d+.58,porch*2+.08,.16,1.22);
     loaf(0,-porch-.09,porch+.09,2.414,d+.60,.645,depth*.95,4);
   }
   if(!small){
     for(const s of [-1,1]){
       for(let j=0;j<6;j++){
         const z=(random()-.5)*length*1.9;
         for(let k=0;k<3;k++){
           const x=s*(span+.025),zz=z+.075*k,r=.014+.021*random(),h=eave+.014;
           const t=[x,h-.067-.34*random(),zz+.021];
           const a=[x-r,h,zz-r],b=[x+r,h,zz-r],c=[x,h,zz+r];
           face(frost,0xc7d6e9,a,b,t);face(frost,0xabbad3,b,c,t);face(frost,0xe4edf4,c,a,t);
         }
       }
     }
   }
   // Gutters follow the two pitches. An offset at the top brings the pipe
   // behind the overhanging roof and a shoe discharges beyond the snow bank.
   for(const s of [-1,1]){
     const x=s*(span+.074),cx=s*(w+.196),y=eave-.113;
     const z=(d-.211)*(s*(o.id%2===0?-1:1));
     shaft(iron,metal,[x,y,-length-.025],[x,y,length+.025],.081,small?6:9);
     if(!small)for(let a=-length+.234;a<length;a+=.823){
       shaft(iron,strap,[x,y,a],[x,y,a+.031],.086,8);
       block(iron,strap,x-.057*s,y-.052,a,.125,.094,.022)
     }
     const nodes=[[x,y,z],[x,y-.175,z],[cx,y-.581,z],[cx,.389,z],[cx+s*.216,.25,z]];
     for(let j=1;j<nodes.length;j++)shaft(iron,metal,nodes[j-1],nodes[j],.054,small?6:8);
     if(!small){
       for(let a=.521;a<y-.427;a+=1.338){
         shaft(iron,strap,[cx,a,z],[cx,a+.059,z],.062,8);
         block(iron,metal,s*(w+.113),a+.006,z,.186,.033,.048)
       }
       shaft(iron,dim(metal,.62),[x,y-.136,z],[x,y-.093,z],.075,8);
       shaft(iron,dim(metal,.86),[cx,y-.697,z],[cx,y-.634,z],.063,8)
     }
     // Small roof flashings, a zinc rake and exposed snow stops.
     for(let j of [-1,1])shaft(iron,metal,[0,ridge-.071,j*(length+.012)],[s*span,eave-.065,j*(length+.012)],.023,5);
     if((o.id+s)%4!==0){
       const ax=s*(span-.734),ay=roof(ax)+depth+.083;solid.push([ax,ay-.021,0,.042,.156,2*(length-.696)]);      // 挡雪杆
       const ends=[-length+.696,length-.696];
       for(let hh of [0,.114])shaft(iron,metal,[ax,ay+hh,ends[0]],[ax,ay+hh,ends[1]],.021,5);
       for(let t=ends[0]+.087;t<ends[1];t+=1.037)block(iron,metal,ax,ay-depth-.04,t,.038,depth+.207,.058)
     }
   }
   if(!small&&projecting){
     // Match the painted name on the two faces of the projecting guild sign.
     // The wrought bracket clears the balcony and the snow below.
     const a=(w-.379)*(o.id===9||o.id===1?1:-1),h=2.057,z=d+.997;
     const half=.69;
     block(wood,dim(beam,.71),a,h-.183,z,.094,.366,2*half+.044);
     block(snow,cap,a,h+.186,z,.133,.066,2*half+.062);
     shaft(iron,strap,[a,h+.519,d+.083],[a,h+.519,z+half+.147],.028);
     for(let k of [-1,1]){
       const i=paint.p.length/3;
       for(let [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
         vertex(paint,[a+k*.049,h+(v-.5)*.33,z+k*(1-2*u)*half],0xf3ead6);
         paint.uv.push((512*(o.id%3)+3+506*u)/2048,1-(128*Math.floor(o.id/3)+3+122*(1-v))/1024)
       }
       paint.i.push(i,i+1,i+2,i,i+2,i+3);
       const t=z+half*.719*k;
       shaft(iron,strap,[a,h+.164,t],[a,h+.532,t],.019,5)
     }
     block(iron,strap,a,h+.351,d+.127,.092,.427,.046);
     shaft(iron,metal,[a,h+.23,d+.147],[a,h+.503,z-.023],.018)
   }
   // A pair of bent-tip skis outside the inn and two rental lodges.
   if([1,6,9].includes(o.id)){
     const dir=o.id===1?-1:1;
     const tone=o.id===9?0x823626:0x75512b;
     for(let k of [-1,1]){
       const ax=dir*(1.245+k*.092),bx=ax+dir*(.255+.091*k),topY=1.937+k*.064;
       const tilt=(y)=>ax+(bx-ax)*(y-.097)/(topY-.097);
       const zpos=(y)=>d+.674-.421*(y-.097)/(topY-.097);
       const P=(y)=>[tilt(y),y,zpos(y)];for(let j=0;j<4;j++){const y=.06+j*.49;solid.push([tilt(y+.24),y-(j?0:.1),zpos(y+.24)-.01,.12,j?.49:.59,.13])}      // 斜靠的滑雪板
       // Canted boards with a laminated edge and rolled shovel tips.
       const profile=[[.074,.059,0],[.67,.048,0],[1.318,.051,0],[topY-.143,.066,.009],[topY-.047,.063,.047],[topY,.036,.077]];
       for(let j=1;j<profile.length;j++){
         const row=(i,s,a=0)=>{
           const [y,half,q]=profile[i];return [tilt(y)+s*half,y,zpos(y)+q+a]
         };
         face(wood,tone,row(j-1,-1),row(j-1,1),row(j,1),row(j,-1),2);
         face(wood,beam,row(j-1,1,-.022),row(j-1,-1,-.022),row(j,-1,-.022),row(j,1,-.022),2);
         for(const e of [-1,1]){
           const a=row(j-1,e),b=row(j,e),c=row(j,e,-.022),f=row(j-1,e,-.022);
           if(e===1)face(iron,metal,f,c,b,a);else face(iron,metal,a,b,c,f)
         }
       }
       for(let y of [.624,.976]){
         const [x,,z]=P(y);
         block(iron,strap,x,y,z+.036,.08,.116,.082);
         block(iron,0x938576,x,y+.061,z+.083,.071,.054,.043)
       }
       const sx=dir*(1.018+.084*k);
       shaft(iron,0x94887c,[sx,.131,d+.567],[sx+.063*k,1.327,d+.35],.011,5);
       shaft(iron,strap,[sx+.063*k,1.237,d+.35],[sx+.069*k,1.387,d+.334],.024,5)
     }
   }

   // Masonry stack, galvanized rim, soot-dark aperture. Footing reaches
   // through the snow and the timber sheathing on the sloping roof.
   if(!small||random()<.72){
     const x=(.19+random()*.34)*span*(random()<.5?-1:1),z=(random()-.5)*d*1.48;
     const floorY=roof(x)-.27,topY=roof(x)+depth+.86+.65*random(),r=.32+.16*random();
     const brick=pick([0x6e5346,0x514948,0x786056,0x674639]);
     // Occluded skylight and soot where the warm collar meets the snow.
     const [cx,,cz]=at(x,0,z);
     for(let i=start*3;i<(start+rows*sect)*3;i+=3){
       const dx=snow.p[i]-cx,dz=snow.p[i+2]-cz;
       const a=.47*Math.exp(-3.85*(dx*dx+dz*dz));
       snow.c[i]*=1.-a;snow.c[i+1]*=1.-a*.96;snow.c[i+2]*=1.-a*.78;
     }
     if(random()<.41){
       // Thin steel stove pipe with collars and a flared rain cap.
       const pipe=pick([0x64615c,0x737473,0x43444a,0x806d60]),q=r*.29;solid.push([x,floorY,z,2*q,topY+.216-floorY,2*q],[x,topY+.036,z,3.88*q,.18,3.88*q]);      // 铁皮烟囱与伞帽
       const ring=(radius,atY)=>[radius,atY];
       const profile=[ring(q,floorY),ring(q,topY-.27),ring(q*1.28,topY-.26),ring(q*1.21,topY-.21),
         ring(q,topY-.206),ring(q,topY+.036),ring(q*1.94,topY+.056),ring(q*.29,topY+.216)];
       const steps=9;
       for(let j=0;j<profile.length;j++){
         const [rad,h]=profile[j];
         for(let m=0;m<=steps;m++){
           const t=m*2*PI/steps;
           const k=vertex(iron,[x+rad*cos(t),h,z-rad*sin(t)],dim(pipe,j>=6?1.31:j===5?.33:1));
           if(m&&j)iron.i.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
         }
       }
     }else{
     block(plaster,dim(brick,1.38),x,floorY,z,r,topY-floorY,r,true);solid.push([x,floorY,z,r,topY-floorY,r],[x,topY-.09,z,r+.115,.18,r+.115],[x,topY+.08,z,r*.72,.13,r*.72]);      // 砖烟囱

     // 搭接收口、烟道外侧的滴水线，均在原帽体占地内。
     for(let e=0;e<4;e++){
       const panel=(a,h,dr)=>{const l=a*(r+dr),t=(r+dr)*.5;
         return e===0?[x+l,h,z+t]:e===1?[x+t,h,z-l]:e===2?[x-l,h,z-t]:[x-t,h,z+l]};
       for(const [h,wide,shade] of [[topY-.156,.044,.93],[topY-.126,.073,.72]]){
         face(iron,dim(brick,shade),panel(-.5,h,wide),panel(.5,h,wide),panel(.5,h+.038,wide),panel(-.5,h+.038,wide));
       }
       const soot=(a,h)=>panel(a,h,.003);
       for(let j=0;j<3;j++){
         const hy=topY-.20-.125*j;
         face(iron,dim(brick,.64),soot(-.50,hy),soot(.50,hy),soot(.50,hy+.009),soot(-.50,hy+.009));
       }
     }
     block(iron,0x514841,x,topY-.09,z,r+.115,.105,r+.115);
     block(snow,cap,x,topY+.014,z,r+.13,.076,r+.13);
     block(iron,0x343235,x,topY+.08,z,r*.72,.13,r*.72);
      }
     const p=at(x,topY+.223,z);outlets.push({x:p[0],y:p[1],z:p[2],id:o.id});
   }
 }
 for(const o of plots){
   house(o);
   if(opening)await opening.pause();
   else if(sceneNeedsBreak())await yieldScene();
 }
 solid=near=null;
 if(!opening){
   await shadeBake(plots);
   await yieldScene();raiseLech(village,snow.mat);
 }
 for(const g of [wood,snow,iron,glass,frost,plaster,paint]){
   if(!g.i.length){g.mat.map?.dispose();g.mat.dispose();continue}
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));
   if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
   if(!opening&&g===glass)putPaneId(geo,g);
   if(g.local){
     geo.setAttribute('withinWall',new T.Float32BufferAttribute(g.local,4));
     geo.setAttribute('wallMeasure',new T.Float32BufferAttribute(g.size,4));geo.setAttribute('wallLot',new T.Float32BufferAttribute(g.spot,2));
   }
   geo.setIndex(g.i);geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,g.mat);mesh.name=g.name;
   mesh.castShadow=g.cast;mesh.receiveShadow=g!==glass;
   village.add(mesh);
   // 材质回调会保留批次对象。Three.js 已复制普通数组，可释放建模时的副本。
   g.p.length=g.c.length=g.uv.length=g.i.length=0;
   if(g.local)g.local.length=g.size.length=g.spot.length=0;
 }
 group.userData.chimneys=outlets;
 return outlets;
}

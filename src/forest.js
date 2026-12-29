
/* A winter stand for the Alpine lookout. World units are metres, Y is up.
   The shared foliage sheet is painted once, in memory, at load. */

  // The instanced grove has constant UVs. Evaluate the relief in metres,
  // scrolling across instances via their real position, never the camera.
  function winterBark(white,mat,card=false){
    const prior=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>card?'winter-stand-1':white?'winter-birch-1':'winter-spruce-1';
    mat.onBeforeCompile=(shader,renderer)=>{
      prior.call(mat,shader,renderer);
      const vary='varying vec3 treeWorld;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec4 limb=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         limb=instanceMatrix*limb;
       #endif
       treeWorld=(modelMatrix*limb).xyz;
      `);
      shader.uniforms.rind={value:u.snowGrain.value};
      const cracks=white?`
        // White paper bark. Broken lenticels, deep patches on the outer
        // skin, and lighter ridges immediately above the peeling edges.
        float dents=fb(uv*vec2(23.,24.)+7.31)+.096*speck;
        float damage=smoothstep(.629,.737,dents);
        float rings=gn(uv*vec2(58.,392.)+13.2)+.097*speck;
        float marks=smoothstep(.635,.815,rings);
        float sheets=fb(uv*vec2(7.,88.)+42.)-.5;
        float slit=gn(uv*vec2(28.,158.5))+sheets*.19;
        float xylem=smoothstep(.741,.815,slit);
        float fiber=(gn(uv*vec2(686.,311.))-.5)*fines;
        float stain=fb(uv*vec2(9.,2.1)+181.)-.5;
        vec3 albedo=vec3(1.17,1.14,1.125)*(1.+sheets*.75+stain*.43+speck*.59+fiber*.212);
        float scab=max(xylem*(.85+fiber*.3),damage);
        vec3 exposed=vec3(.218,.169,.145)*(.68+coarse+.27*speck);
        albedo=mix(albedo,exposed,.87*scab);
        albedo*=1.-marks*(.29+.59*coarse)*fines;
        float relief=.052*sheets-.191*scab-.044*marks*fines+.037*speck+.041*fiber;
      `:`
        // Flakes on spruce grow vertically; the deep seams end at knots.
        vec2 stria=vec2(118.,22.)*uv;
        float furrow=fb(stria*.48+27.)+.09*speck;
        float gap=smoothstep(.17,.453,furrow);
        float plate=fb(stria+17.)-.5;
        float curls=smoothstep(.215,.44,plate+.13*speck);
        float lichen=smoothstep(.6,.75,fb(uv*vec2(35.,31.))+.18*speck);
        float patina=gn(uv*vec2(20.,5.));
        vec3 albedo=mix(vec3(.81,.77,.725),vec3(1.58,1.47,1.37),patina);
        albedo*=max(.142,(.23+gap*.82)*(1.+1.45*plate+.78*speck*fines));
        albedo=mix(albedo,vec3(1.48,1.62,1.73),.47*lichen);
        float relief=.29*plate+.16*gap-.032*curls+.074*speck;
      `;
      shader.fragmentShader=vary+'uniform sampler2D rind;\n'+noiseGL+'\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float lensDist=distance(cameraPosition,treeWorld);
        float strength=1.-smoothstep(6.,22.,lensDist);
        float fines=1.-smoothstep(1.25,4.,lensDist);
        if(strength>0. ${card?'&& vMapUv.x>.667 && vMapUv.y<.44':''}){
          
          // Combine two oblique projections to avoid streaks along a grazing axis.
          vec2 ap=treeWorld.xy+vec2(.41*treeWorld.z,.038*treeWorld.z);
          vec2 bp=treeWorld.zy-vec2(.27*treeWorld.x,.018*treeWorld.x);
          float coarse=fb(ap*6.8)+.43*(gn(bp*11.)-.5);
          vec4 micro=texture2D(rind,ap*1.41)+texture2D(rind,bp*1.09);
          float speck=(micro.b-1.)*fines;
          vec2 uv=vec2(${card?'vMapUv.x*37.':'treeWorld.x+.71*treeWorld.z'},treeWorld.y);
          uv+=vec2(.024,.008)*(coarse-.5)+vec2(.006,.003)*speck;
          uv+=vec2(.016,.003)*(fb(bp*17.)-.5);
          ${cracks}
          diffuseColor.rgb*=mix(vec3(1.),max(vec3(.074),albedo),strength);
          vec3 gx=dFdx(treeWorld),gy=dFdy(treeWorld);
          vec3 fine=normalize(gx)*clamp(dFdx(relief)*3.,-.31,.31)+normalize(gy)*clamp(dFdy(relief)*3.,-.31,.31);
          normal=normalize(normal-strength*mat3(viewMatrix)*fine);
        }
      `);
    };
    return mat;
  }


function buildForest(THREE,scene,heightAt){
  const T=THREE, group=new T.Group();
  group.name='Alpine • winter woodland';
  let seed=0x143b6889;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rng=(a,b)=>a+(b-a)*rand(),take=a=>a[Math.floor(rand()*a.length)];
  const {abs,cos,sin,PI,hypot,min,max,pow,floor}=Math,tau=2*PI;
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const foliage=canvas(1536,1536), atlas=foliage.getContext('2d');
  function ink(c,x,y,X,Y,r,col){
    c.strokeStyle=col;c.lineWidth=r;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function dab(c,x,y,w,h,a,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
  }
  const greens=['#202927','#26332f','#2c3836','#37423b','#485349','#626e5d','#525949'];
  // Each spray is a whole bough with compound drooping shoots, exposed bark
  // and discontinuous pillows of fresh snow. The thin edges remain transparent.
  function bough(id){
    const b=canvas(512,256),c=b.getContext('2d');
    c.lineCap='round';
    const rise=rng(-23,18),fall=rng(13,35),drape=rng(.75,1.12),gap=id%2===0?.10:.19;
    const point=t=>[9+t*478,95+rise*t+fall*Math.sin(t*3.5)-35*t**6];
    const settle=[];
    for(let j=0;j<17;j++){
      const [x,y]=point(j/17),[xx,yy]=point((j+1)/17);
      ink(c,x,y,xx,yy,1+10*(1-j/17),'#493d34');
      ink(c,x,y-2,xx,yy-2,1+2.5*(1-j/17),'#877362');
    }
    for(let side of [1,-1])for(let k=0;k<32;k++){
      const f=(k+rng(.1,.89))/34;
      if(rand()<gap)continue;
      const [x,y]=point(f);
      let size=(.5+.63*sin((.10+.9*f)*PI))*(1-.51*f)*rng(.62,1.11)*drape;
      const dx=rng(45,105)*size,dy=(side>0?rng(55,119):rng(-63,-32))*size;
      const stem=t=>[x+dx*t+10*sin(t*2.7),y+dy*t+(.9+f)*11*sin(3.1*t)];
      const col=take(greens);
      for(let i=0;i<11;i++){
        let t=i/11,[u,v]=stem(t),[U,W]=stem(t+.093);
        ink(c,u,v,U,W,(1-t*.6)*4.6,col);
        if(i<1)continue;
        for(let q of [-1,1]){
          if(rand()<.10)continue;
          const rad=(side>0?.74:-.37)+q*rng(.36,1.08)+.43*t;
          const l=rng(19,37)*(.96-.37*t)*(.35+.67*size);
          const ex=u+cos(rad)*l,ey=v+sin(rad)*l;
          ink(c,u,v,ex,ey,3,take(greens));
          for(let j=0;j<8;j++){
            const a=rng(.1,1),ax=u+(ex-u)*a,ay=v+(ey-v)*a;
            let r=rad+rng(-1,1),len=rng(4,12);
            ink(c,ax,ay,ax+cos(r)*len,ay+sin(r)*len,rng(.8,2.1),take(greens));
          }
          if(rand()<.25)ink(c,u,v-1,ex,ey-1,1.7,take(['#879397','#9caaad','#6b827f']));
        }
      }
      if(rand()>(side===-1?.09:.35))settle.push([x,y,dx,dy,size,side]);
    }
    for(let [x,y,dx,dy,size,side] of settle){
      let t0=rng(0,.34),end=rng(.58,1.01),r=rng(6,13)*(.32+.9*size)*(id===3?.67:1);
      if(side>0)r*=.67;
      let a=atan(dx,dy);
      const tone=take(['#a2b1bd','#aab9c9','#b6c5d3','#d5dce6']);
      for(let i=0;i<10;i++){
        const f=t0+(end-t0)*i/10;
        if(rand()<.13)continue;
        const u=x+dx*f+10*sin(f*2.7),v=y+dy*f+13*sin(3.1*f)-3;
        const w=rng(.64,1.24)*r*(1-f*.24);
        dab(c,u,v+3,w*1.65,w*.96,a,'#758692');
        dab(c,u,v,w*1.62,w,a,tone);
        dab(c,u,v-w*.50,w*1.43,w*.68,a,take(['#d7e0eb','#edf1f4','#cbd8e5','#e7eef0']));
        if(rand()<.62)dab(c,u+rng(-4,4),v-w*.98,w*.91,w*.35,a,'#fafafa');
        for(let d=0;d<4;d++){
          let x1=u+rng(-2,2)*w,y1=v+rng(-2,1.7)*w;
          dab(c,x1,y1,rng(1,3),rng(.8,2),a,tone);
        }
      }
    }
    return b;
  }
  function atan(dx,dy){return Math.atan2(dy,dx)}
  const sprays=[0,1,2,3].map(bough);
  for(let i=0;i<4;i++)atlas.drawImage(sprays[i],i%2*512,floor(i/2)*256);
  // Frosted tips on birch trees. Recursion generates a leafless branch in
  // local image coordinates. Variants are reused on the thinner shoots.
  function twigs(c,x,y,a,length,d,w){
    let u=x,v=y;
    let n=4;
    for(let i=0;i<n;i++){
      a+=rng(-.22,.22);
      let X=u+cos(a)*length/n,Y=v+sin(a)*length/n;
      const r=w*(1-i*.14);
      ink(c,u,v,X,Y,r,take(['#584e4b','#514541','#493f3d','#827875']));
      if(w>1.5&&rand()>.16)ink(c,u,v-r*.4,X,Y-r*.4,r*.52,take(['#bac8d6','#e3eef7','#cedae6']));
      if(d>0&&i>0)
        twigs(c,X,Y,a+((i+d)%2?1:-1)*rng(.31,.96),length*rng(.41,.82),d-1,max(.77,r*.59));
      u=X;v=Y;
    }
  }
  const sprayTwig=canvas(512,512),bt=sprayTwig.getContext('2d');
  bt.lineCap='round';bt.translate(22,280);bt.scale(.83,.83);bt.translate(-22,-280);
  for(let i=0;i<3;i++)twigs(bt,22,280,rng(-.32,.07),192,4,7);
  atlas.drawImage(sprayTwig,1024,0);
  // Tree silhouettes beyond the near trunks. Their branches derive from
  // the same sprays as the three-dimensional trees.
  for(let i=0;i<6;i++){
    const b=canvas(256,1024),c=b.getContext('2d');
    c.lineCap='round';
    const lean=rng(-.18,.18),xAt=t=>128+lean*(t*t-.25)*105+sin(4*t)*2;
    if(i>=4){c.translate(128,0);c.scale(.5,1);c.translate(-128,0)}
    if(i<4){
      const offset=i===2?.26:rng(.05,.15);
      for(let q=0;q<16;q++)ink(c,xAt(q/16),1005-974*q/16,xAt((q+1)/16),1005-974*(q+1)/16,13-11*q/16,'#483d36');
      for(let j=0;j<54;j++){
        const t=offset+(j+rng(-.21,.21))/54*(1-offset);
        if(rand()<.055)continue;
        let thick=(1-.88*t)*(.67+.38*sin(PI*t));
        for(let k=0;k<4;k++){
          const size=thick*rng(70,151);
          c.save();c.translate(xAt(t),1005-t*977+rng(-7,6));
          c.scale(k%2?1:-1,1);
          c.rotate(.42-.84*t+rng(-.21,.39));
          c.filter='none';
          c.drawImage(take(sprays),-3,-size*.27,size,size*.71);
          c.restore();
        }
      }
      for(let j=0;j<14;j++){
        const y=23+j*2.62,side=j%2?1:-1;
        const dy=rng(-7,20),len=rng(2,9)*(.34+j/12),th=rng(.9,2.3),green=take(greens);
        const px=xAt(1)+side*len;
        ink(c,xAt(1),y,px,y+dy*.34,th,green);
        ink(c,xAt(1),y-1,px,y+dy*.34-1,th*.61,'#c1cada');
      }
      ink(c,xAt(1),45,xAt(1),19,1.4,'#596663');
    }else{
      for(let z=0;z<3;z++){
        const l=rng(-53,54),ty=rng(693,918);
        let X=128,Y=1005;
        for(let j=1;j<=19;j++){
          const t=j/19,x=128+l*t+rng(-3,3),y=1005-t*ty;
          let r=9*(1-t)+1;
          ink(c,X,Y,x,y,r,'#665b56');ink(c,X+1,Y,x+1,y,r*.66,'#d5d8db');
          if(t>.26&&rand()<.77){
            c.save();c.translate(x,y);c.scale(rand()<.5?1:-1,1);
            c.rotate(rng(-1.14,-.42));const scale=rng(.26,.48);
            c.scale(scale,scale*.77);c.drawImage(sprayTwig,-20,-278);c.restore();
          }
          X=x;Y=y;
        }
      }
    }
    atlas.drawImage(b,i*256,512);
  }
  const bark=canvas(512,512),bc=bark.getContext('2d');
  bc.fillStyle='#52443c';bc.fillRect(0,0,256,512);
  bc.fillStyle='#c4c0b4';bc.fillRect(256,0,256,512);
  for(let i=0;i<3300;i++){
    let x=256*rand(),y=512*rand();
    ink(bc,x,y,x+rng(-3,3),y+rng(4,62),rng(.4,5.5),take(['#665851','#76645a','#372f2b','#413937','#514740','#564841','#69574d']));
  }
  bc.save();bc.beginPath();bc.rect(256,0,256,512);bc.clip();
  for(let i=0;i<1200;i++){
    let x=256+256*rand(),y=512*rand();
    ink(bc,x,y,x+rng(5,45),y+rng(-2,3),rng(1,6),take(['#bcc0bf','#d0cbc4','#a49e94','#ccc8c4','#c3bfb7','#e7e6df']));
    if(i%4===0)ink(bc,x,y,x+rng(2,20),y-1,rng(.5,2.4),take(['#908981','#918a7e','#363535']));
  }
  for(let i=0;i<43;i++){
    let x=256+256*rand(),y=512*rand(),w=rng(4,27),h=rng(1.5,9);
    for(let j=0;j<8;j++)dab(bc,x+rng(-w,w)*.6,y+rng(-h,h)*.5,rng(.19,.9)*w,rng(.23,.83)*h,rng(-.18,.2),take(['#383839','#474345','#3e3a38','#615c56']));
    ink(bc,x-w,y-h*.7,x+w*.6,y-h*1.13,1.8,'#edece9');
  }
  bc.restore();
  const sampler=(c)=>{
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=2;
    return tex;
  };
  const foliageMap=sampler(foliage),woodMap=sampler(bark);woodMap.wrapT=T.RepeatWrapping;
  const foliageMat=new T.MeshLambertMaterial({map:foliageMap,side:T.DoubleSide,alphaTest:.27,vertexColors:true});
  // Normals describe a crown rather than its individual cutout planes.
  foliageMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 winterWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
       #include <worldpos_vertex>
       vec4 branch=vec4(transformed,1.);
       #ifdef USE_INSTANCING
       branch=instanceMatrix*branch;
       #endif
       winterWorld=(modelMatrix*branch).xyz;
     `);
     shader.uniforms.timberSun=u.warm;
     shader.fragmentShader='varying vec3 winterWorld; uniform float timberSun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 p=winterWorld;
       float inside=smoothstep(6.,10.,p.z);
       float Y=p.y-.12*max(0.,p.z-9.)-smoothstep(4.,14.,abs(p.x))*.91;
       float d=sin(dot(p.xz,vec2(.47,-.33)))+sin(dot(p.xz,vec2(.132,.382)));
       float lamplight=smoothstep(4.2,13.4,Y+d*1.6)*(.35+.65*max(0.,dot(inverseTransformDirection(normal,viewMatrix),normalize(vec3(-.78,.40,-.82)))));
       float center=smoothstep(2.0,12.35,Y+.52*d);
       float mid=.5+.5*sin(p.x*.24+p.z*.33);
       vec3 fill=vec3(.34,.52,.78)+vec3(.70,.70,.63)*center;
       vec3 gleam=vec3(3.15,1.18,.28)*timberSun*lamplight*(.78+mid*.53);
       outgoingLight*=mix(vec3(1.),fill+gleam,inside);{float g=dot(outgoingLight,vec3(.3,.59,.11));outgoingLight=mix(vec3(g),outgoingLight,.40)*mix(vec3(1.04,1.,.94),vec3(1.),smoothstep(.10,.45,g));}
       #include <opaque_fragment>
     `);
     shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  winterBark(true,foliageMat,true);
  const trunkMat=new T.MeshLambertMaterial({map:woodMap,side:T.DoubleSide,vertexColors:true});
  const shadowMat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,fog:false});
  const batch=()=>({p:[],n:[],uv:[],rgb:[],i:[]});
  let trunks=batch();const leafs=[batch(),batch(),batch()],shadows=batch();
  let crowns=leafs[1];
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function put(b,P,N,u,h,q){
    b.p.push(P.x,P.y,P.z);b.n.push(N.x,N.y,N.z);b.uv.push(u,h);
    if(typeof q==='number')b.rgb.push(q,q,q);else b.rgb.push(...q);
  }
  function item(b,name,material,alpha=false){
    if(!b.i.length)return;
    const g=new T.BufferGeometry();
    const attr=(key,arr,size)=>g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    attr('position',b.p,3);attr('normal',b.n,3);attr('uv',b.uv,2);attr('color',b.rgb,alpha?4:3);
    g.setIndex(b.i);g.computeBoundingSphere();
    let m=new T.Mesh(g,material);m.name=name;
    m.castShadow=false;m.receiveShadow=false;
    group.add(m);
  }
  function cylinder(path,radii,white,segments=6,tint=1){
    let k=trunks.p.length/3,phase=rand()*.16,h=rand(),off=rand()*.15,rot=rand()*tau;
    let basis;
    for(let i=0;i<path.length;i++){
      if(i)h+=path[i].distanceTo(path[i-1])/(white?.97:1.65);
      const d=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      if(!basis)basis=abs(d.z)<.92?v(0,0,1):v(1,0,0);
      const w=d.clone().cross(basis).normalize();basis=w.clone().cross(d);
      for(let j=0;j<=segments;j++){
        const a=rot+j*tau/segments;
        let n=basis.clone().multiplyScalar(cos(a)).addScaledVector(w,sin(a));
        let p=path[i].clone().addScaledVector(n,radii[i]*(1+sin(3*a+i*.8)*.049));
        const q=tint*(i===0?.64:.94+sin(a*4)*.07);
        put(trunks,p,n,(white?.509:.009)+off+j/segments*(.465-off),h+phase,q);
        if(i&&j){
          let b=k-1-segments;
          trunks.i.push(b-1,b,k-1,b,k,k-1);
        }
        k++;
      }
    }
  }
  function card(center,A,B,uv,norm,low,high){
    let k=crowns.p.length/3;
    const [x,y,w,h]=uv;
    for(let i=0;i<4;i++){
      const s=i%2,t=i>=2?1:0;
      const p=center.clone().addScaledVector(A,s-.5).addScaledVector(B,t-.5);
      put(crowns,p,norm,(x+s*w)/1536,1-(y+(1-t)*h)/1536,s?high:low);
    }
    crowns.i.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  function bentSpray(start,axis,wing,uv,N,bright,bend,sway,segments){
    let k=crowns.p.length/3;
    for(let j=0;j<=segments;j++){
      const f=j/segments,arc=sin(f*PI),amp=.45+.57*sin(f*2.55);
      let center=start.clone().addScaledVector(axis,f).addScaledVector(wing,sway*arc);
      center.y-=bend*arc;
      const normal=N.clone();normal.y+=f*.22;normal.normalize();
      for(let t=0;t<=1;t++){
        const p=center.clone().addScaledVector(wing,(t-.5)*amp);
        put(crowns,p,normal,(uv[0]+f*uv[2])/1536,1-(uv[1]+(1-t)*uv[3])/1536,bright*(.44+.61*f));
      }
      if(j>0)crowns.i.push(k-2,k,k-1,k-1,k,k+1);
      k+=2;
    }
  }
  const stamp=[0,1,2,3].map(i=>[i%2*512+3,floor(i/2)*256+3,506,250]);
  const twigUV=[1028,4,504,504];
  const UP=v(0,1,0);
  function rootShadow(x,z,r,q,s=8){
    let m=shadows.p.length/3;
    for(let i=0;i<=3;i++)for(let j=0;j<s;j++){
      let a=j*tau/s,t=[0,.20,.60,1][i],u=x+r*t*cos(a),w=z+r*t*.87*sin(a);
      put(shadows,v(u,heightAt(u,w)+.008,w),UP,0,0,[.012,.022,.042,q*[1,.68,.28,0][i]]);
      if(i){
        const next=j===s-1?m-s+1:m+1;
        shadows.i.push(m-s,m,next,next,next-s,m-s);
      }
      m++;
    }
  }
  function fir(x,z,h,fine){
    const y=heightAt(x,z),leanX=rng(-.03,.03),leanZ=rng(-.02,.025),diam=rng(.014,.025)*h;
    const origin=t=>v(x+leanX*h*t+.027*sin(7*t),y+h*t,z+leanZ*h*t+.019*cos(11*t));
    const foot=min(.34,max(.035,rng(.24,1.64)/h));
    const span=min(2.52,h*rng(.135,.205)),tone=rng(.76,1.15);
    const pts=[],rs=[];
    let steps=fine?10:6;
    for(let j=0;j<=steps;j++){
      const t=j?j/steps:-.34/h;
      pts.push(origin(t));rs.push(diam*.56*pow(max(.023,1-t),.8)*(j===0?1.33:1));
    }
    cylinder(pts,rs,false,fine?9:6,.87);
    rootShadow(x,z,max(.65,span*1.15),.43);
    let tiers=round((fine?1.74:1.21)*h+4),off=rand()*tau;
    for(let j=0;j<tiers;j++){
      let count=round(rng(4,7)*(j>tiers-4?.72:1)),wobble=rng(.86,1.16);
      off+=rng(.98,1.63);
      for(let k=0;k<count;k++){
        const t=foot+(1-foot)*(j+rng(-.32,.64))/tiers;
        const a=off+tau*k/count+rng(-.36,.36),l=cos(a),r=sin(a);
        let len=span*min(1.04,pow(max(.015,1-t),.73)*1.27)*wobble*rng(.63,1.20);
        if(t<.15)len*=.89;
        let drop=len*(rng(-.44,-.026)+.36*t)+.33*t**8;
        // Directly generated (non-instanced) trees at the old lookout.
        if((x!==0||z!==0)&&t*h<3.1)registerBough(x,z,origin(t),origin(t).add(v(l*len,drop,r*len)),.19*len);
        const root=origin(t);
        if(root.y+drop<y+.25)drop=y+.27-root.y;
        let heading=v(l*len,drop,r*len);
        
        let val=tone*(.42+.82*t)*rng(.79,1.18),normal=v(.5*l,.80,.5*r);
        const side=v(-r,0,l),angle=rng(.34,.94),size=rng(.50,.74)*len;
        const spr=take(stamp);
        let sag=len*rng(.054,.179);
        for(let j=0;j<2;j++){
          let tilt=j?angle:PI-angle;
          let wing=side.clone().multiplyScalar(size*cos(tilt)).addScaledVector(UP,size*sin(tilt));
          const nr=normal.clone().addScaledVector(side,j?-.3:.3).normalize();
          bentSpray(root,heading,wing,j?spr:take(stamp),nr,val,sag,j?.096:-.13,fine?4:3);
        }
        if(fine&&len>.58&&t<.76&&k%2===0){
          const p=root.clone().addScaledVector(heading,.48);p.y-=sag;
          const end=root.clone().addScaledVector(heading,.87);
          cylinder([root,p,end],[.018*len,.0095*len,.002],false,4,.91);
        }
      }
    }
    for(let i=0;i<9;i++){
      let a=i*2.4,ax=cos(a),az=sin(a),pos=origin(.928+.006*i),n=.32-i*.027;
      let dir=v(n*ax,(.022+i*.003)*h,n*az);
      card(pos.clone().addScaledVector(dir,.45),dir,v(-.21*az,.091,.21*ax),take(stamp),v(ax*.48,.85,az*.48),.52,.91);
    }
  }
  function round(x){return Math.round(x)}
  function birch(x,z,h,fine){
    const height=heightAt(x,z);
    const count=fine?(rand()<.58?2:1):1;
    const orient=rand()*tau;
    rootShadow(x,z,min(1.23,h*.118),.31);
    for(let c=0;c<count;c++){
      const a=orient+PI*c;
      const leanX=cos(a)*rng(.062,.165),leanZ=sin(a)*rng(.055,.17),H=h*rng(.82,1.06);
      const rad=H*rng(.0076,.0124),j0=rand()*tau;
      const main=t=>v(x+leanX*(H*t+.72)+.095*sin(6*t+j0)+.04*sin(t*21),height+H*t,z+leanZ*(H*t+.65)+.082*sin(8*t)+.05*cos(30*t));
      let path=[],radii=[];
      for(let j=0;j<=12;j++){
        const t=j?j/12:-.20/H;
        path.push(main(t));radii.push(rad*max(.067,1-.96*t)*(j===0?1.27:1));
      }
      cylinder(path,radii,true,fine?8:5);
      let layers=fine?29:17;
      for(let j=0;j<layers;j++){
        const t=.19+(j+rand())/layers*.78;
        const dir=a+j*2.4+rng(-.7,.7),l=cos(dir),r=sin(dir);
        const sh=.67+.60*sin(t*PI);
        const len=H*rng(.088,.22)*sh,height=len*rng(.45,1.37);
        const root=main(t);
        let near=v(l*len*.43,height*.27,r*len*.41).add(root);
        let mid=v(l*len*.77,height*.68,r*len*.71).add(root);
        const top=v(l*len,height,r*len).add(root);
        if((x!==0||z!==0)&&t*H<3.1)registerBough(x,z,root,mid,.085*len);
        const w=rad*.32*sh*(1.1-t*.6);
        cylinder([root,near,mid,top],[w,w*.78,w*.45,.003],j%4!==0,fine?5:4,.81);
        for(let n=0;n<(fine?3:2);n++){
          const p=n===0?near:n===1?mid:top;
          let side=dir+(n===0?-1:1)*rng(.37,1.18);
          const L=len*rng(.89,1.72),e=cos(side),f=sin(side);
          const A=v(e*L*.71,L*rng(.3,.94),f*L*.71);
          const pos=p.clone().addScaledVector(A,.456);
          let B=v(-f*L*.74,L*.61,e*L*.74);
          const N=v(l*.3,.81,r*.3);
          card(pos,A,B,twigUV,N,.79,1.15);
          if(fine){
            B=v(-e*L*.7,L*.8,-f*L*.7);
            card(pos,A,B,twigUV,N,.80,1.03);
            if(n===0&&t<.79){
              const pt=p.clone().addScaledVector(A,.43);
              cylinder([p,pt],[w*.35,.0035],true,4,.79);
            }
          }
        }
      }
    }
  }
  function distant(x,z,h,bir,gone){const card=()=>{};
    const y=heightAt(x,z),base=bir?4:0;
    const width=h*(bir?2*rng(.33,.47):rng(.28,.41));
    const color=rng(.63,.93);
    const dir=Math.atan2(-x,z-4)+rng(-.13,.13);
    // Facings point toward the clearing. A second plane is only needed
    // where a walking visitor can approach the silhouette from the side.
    const n=hypot(x,z-4)<21?2:1;
    for(let j=0;j<n;j++){
      const a=dir+j*PI*.45;
      const t=base+floor(rand()*(bir?2:4));
      let uv=[t*256+3,515,250,1018];
      if(rand()<.5)uv=[uv[0]+uv[2],uv[1],-uv[2],uv[3]];
      card(v(x,y+h*.455,z),v(cos(a)*width,0,sin(a)*width),v(.1,h,0),uv,v(.16*sin(a),.94,-.16*cos(a)),color*.95,color);
      if(n===1)card(v(x,y+h*.445,z),v(-sin(a)*width*.86,0,cos(a)*width*.86),v(.1,h*.981,0),
         [uv[0]+uv[2],uv[1],-uv[2],uv[3]],v(.16*cos(a),.94,.16*sin(a)),color*.91,color);
    }
    if(!gone&&hypot(x,z)<29)rootShadow(x,z,width*.4,.35,6);
  }
  function shrub(x,z,h,show=false){
    const y=heightAt(x,z);
    rootShadow(x,z,h*.44,.25);
    const count=show?13:7;
    for(let i=0;i<count;i++){
      let a=tau*rand(),px=cos(a),pz=sin(a),l=h*rng(.30,1.11);
      const p=v(x+rng(-.12,.12)*h,y-.05,z+rng(-.12,.12)*h);
      const s=rng(.12,.63)*h;
      const begin=p.clone().add(v(px*s*.41,l*.42,pz*s*.39));
      const mid=begin.clone().add(v(px*s*.37+rng(-.051,.051),l*.32,pz*s*.41));
      const end=mid.clone().add(v(px*s*.22,l*.26,pz*s*.2+rng(-.042,.042)));
      cylinder([p,begin,mid,end],[.011,.007,.004,.001],true,show?5:3,show?1.87:.93);
      for(let k=0;k<(show?4:2);k++){
        const j=a+(k%2?1:-1)*rng(.6,2);
        const d=l*rng(.15,.34),cx=cos(j),cz=sin(j);
        const start=(k%2?begin:mid);
        const joint=start.clone().add(v(d*cx,.52*d,d*cz));
        const tip=joint.clone().add(v(.36*d*cx,d*.86,d*.27*cz));
        cylinder([start,joint,tip],[.004,.0029,.00062],true,3,show?1.81:.98);
      }
    }
  }
  // Keep the village view open. The rear tree line follows a snow path
  // which bends round a group of birches and vanishes into the deeper stand.
  const pathX=z=>z<=12?0:3.5*(1-cos((z-12)*.22))*.5+1.6*sin((z-12)*.31);
  const allowed=(x,z)=>{
    const a=abs(x);
    if(x*x+z*z>44.85*44.85||z< -12||a<7.08&&z<10.23)return false;
    if(z<0&&(a<7.8-z*1.43||rand()<.46))return false;
    if(z>=10&&z<35&&abs(x-pathX(z))<2.1+rand()*.82)return false;
    return true;
  };
  const trees=[];
  const tallStand=[],treeLightRoots=[];
  const farStand=[],plant=(x,z,h,white,detail)=>{if(clearPiste(x,z))return;const gone=detail===0&&(z>7&&abs(x)<29?!standKeep(x,z):white);
    const lane=3.14*sm(12.4,18.55,z)*(1-sm(21,26,z));
    if(z>7.0&&z<24&&abs(x-lane)<3.32){
     // An open flight line through the grove. Saplings stay below the lens.
     if(abs(x-lane)<2.31||h<3.6)return;
     h*=.52;white=false;
    }
    if(!gone)treeLightRoots.push([x,z,h,white]);
    crowns=leafs[z>abs(x)*.72?1:x<0?0:2];
    trees.push([x,z]);
    if(detail>0 && !white && hypot(x,z-4)<13.8){
      const oldCrowns=crowns,oldTrunks=trunks;
      crowns=batch();trunks=batch();
      fir(x,z,h,detail===2);
      crowns=oldCrowns;trunks=oldTrunks;
      closeRoots.push([x,heightAt(x,z),z,h]);
      return;
    }
    if(detail===0&&z>7&&abs(x)<29){
       tallStand.push([x,z,h,white,gone]);
    }else if(detail===0){distant(x,z,h,white,gone);if(!gone)farStand.push([x,z,h])}
    else (white?birch:fir)(x,z,h,detail===2);
  };
  const seeds=[
    [-8.38,.91,10.4,0],[-7.45,4.9,8.6,1],[-8.52,8.41,7.4,0],
    [-6.15,11.45,11.3,0],[-3.48,11.66,7.7,1],[-2.5,15.96,10.6,0],
    [3.75,11.17,9.2,0],[6.61,10.86,10.8,1],[8.1,7.42,13.55,0],
    [7.7,3.01,7.8,1],[9.85,.42,12.6,0],[11.67,-1.7,6.9,0],[-12.71,-2,7.8,1]
  ];
  for(const t of seeds)plant(...t,2);
  for(let i=0;i<650;i++){
    let x=rng(-19,19),z=rng(-4.7,20);
    let near=hypot(x,z-4),white=rand()<.37;
    if(near>16.9||!allowed(x,z)||trees.some(([a,b])=>(a-x)**2+(b-z)**2<6.25))continue;
    const h=white?rng(5.8,12.8):rng(4,14);
    plant(x,z,h,white,1);
  }
  for(let i=0;i<1610;i++){
    const x=rng(-45,45),z=rng(-13,45);
    const d=hypot(x,z-4);
    if(d<14.5||!allowed(x,z))continue;
    const density=1.38+.45*abs(sin(x*.38+z*.32))+(d>34?.54:0);
    if(trees.some(([a,b])=>(a-x)**2+(b-z)**2<density*density))continue;
    const white=rand()<.31+.19*sin(.41*x)*cos(.30*z);
    const h=(white?rng(7.0,13.7):rng(6.1,15.8))*(.92+.13*cos(z*.37));
    plant(x,z,h,white,0);
  }
  // Mature woodland on the approach to the lookout. Use full 3-D crowns
  // on either side of the natural break between the firs.
  for(let i=0;i<1880;i++){
    const x=rng(-28,28),z=rng(8,69);
    if(z<11&&abs(x)<7.15)continue;
    const d=hypot(x,z-4), lane=z<35?pathX(z):pathX(35)+.75*sin((z-35)*.25);
    if(abs(x-lane)<(z>23?1.05:2.25)+rng(-.16,.34))continue;
    let distance=rng(1.5,2.46);
    if(trees.some(([a,b])=>(a-x)**2+(b-z)**2<distance*distance))continue;
    const white=rand()<.18;
    let h=rng(6.3,15.5)*(.95+.13*cos(z*.34+x*.23));
    if(d<16.5)h*=.53;
    plant(x,z,h,white,0);
  }
  // Younger, short trees in light gaps break up the straight tree line.
  for(let i=0;i<45;i++){
    const x=rng(-15,15),z=rng(2,23);
    if(!allowed(x,z)||trees.some(([a,b])=>(a-x)**2+(b-z)**2<1.67))continue;
    plant(x,z,rng(1.65,4.8),false,1);
  }
  crowns=leafs[0];
  for(let i=0;i<38;i++){
    const x=rng(-12,12),z=rng(.35,18);
    if(!allowed(x,z))continue;
    shrub(x,z,rng(.39,1.14));
  }
  // The observation deck overhangs a very steep slope. Only upper crowns
  // are visible here; their bases can extend well below the viewing angle.
  // Use a separate batch so the downhill stands cull on the return walk.
  const edgeTrees=batch();
  crowns=edgeTrees;
  // The highest ranks blend into the existing tree line. Parallax
  // increases down the cliff; foreground crowns sit well below the roofs.
  const ranks=[
    [-38,.139,8.4,1.39],[-36,.143,8.8,1.43],[-34,.151,9.1,1.43],
    [-31,.155,9.5,1.48],[-28,.164,9.8,1.59],[-25,.180,10.5,1.54],
    [-22,.201,11.2,1.67],[-19,.224,11.3,1.62],[-16,.246,12.5,1.91],
    [-14,.293,13.6,1.98],[-12,.402,15.4,2.12],[-10,.594,15.8,2.31]
  ];
  for(const [z0,slope,size0,spacing] of ranks){
    const edge=min(27,Math.sqrt(44.9**2-(z0-.62)**2));
    const deep=min(1,max(0,(-z0-12)/26));
    for(let xx=-edge+rand();xx<edge;xx+=rng(.70,1.19)*spacing){
      const x=xx,z=z0+rng(-.56,.56),d=hypot(z-3.1,x*.91);
      const wave=.21*sin(.85*x+z*.56)+.095*sin(2.7*x+.14*z);
      const roofline=.019*max(0,min(1,.48+2.7*x/d+.18*sin(10*x/d)));
      const sideDist=max(0,min(1,(abs(x/d)-.46)*3.5));
      const tilt=slope+.325+roofline*deep-sideDist*max(0,slope-.151)*.86;
      const top=1.60-tilt*d+wave+rng(-.44,.30);
      const height=min(rng(.81,1.21)*size0,max(.8,top-heightAt(x,z)+1));
      const dir=Math.atan2(-x,z-3.1)+rng(-.24,.24);
      const width=height*rng(.29,.46),tone=(.49+.21*deep)*rng(.52,1.18);
      trees.push([x,z]);
      // Atlas tips are padded by 1.5 percent. Keep the line of the crowns
      // just below the lowest cabins viewed from the original camera.
      const sheets=z0>=-19?2:1;
      for(let j=0;j<sheets;j++){
        const a=dir+(j-.5*(sheets-1))*.98,idx=floor(rand()*4),size=height*(1-j*.063);
        const uv=rand()<.5?[idx*256+3,515,250,1018]:[idx*256+253,515,-250,1018];
        const dark=[.29*tone,.37*tone,.43*tone],pale=[.64*tone,.81*tone,.99*tone];
        const center=v(x,top-height*.483-j*.035,z);
        card(center,v(cos(a)*width,0,sin(a)*width),v(rng(-.38,.38),size,rng(-.31,.31)),uv,v(.06,.86,.21),dark,pale);
      }
    }
  }
  // At oblique views, overlap the high line around both shoulders
  // of the ridge, without raising it above the settlement.
  for(let side of [-1,1])for(let r of [22,26,31]){
    for(let a=.66;a<1.21;a+=rng(.032,.057)){
      const x=side*sin(a)*r,z=3.1-cos(a)*r;
      if(z>-10||abs(x)>27)continue;
      const y=1.6-r*rng(.242,.333)+.19*sin(a*16);
      const h=min(rng(7.1,10.45),max(.8,y-heightAt(x,z)+.5)),w=h*rng(.33,.47);
      card(v(x,y-h*.484,z),v(w*cos(a),0,w*side*sin(a)),v(rng(-.24,.24),h,0),
           [floor(rand()*4)*256+3,515,250,1018],v(0,.83,.2),
           [.22,.27,.33],[.38,.49,.63]);
      trees.push([x,z]);
    }
  }
  item(edgeTrees,'Downhill spruce canopy',foliageMat);
  // The lateral spurs are meshes in world coordinates. The frame, random
  // stream and ground lighting of the lookout remain independent of them.
  {
    const saved=seed;seed=0xd719245;
    const shore=batch(),needles=batch();
    const near=30,far=492,az0=.03,az1=1.962,range=Math.log(far/near);
    const place=(s,a,r)=>[s*r*sin(a),3.1-r*cos(a)];
    const bell=(x,mu,width)=>Math.exp(-(((x-mu)/width)**2));
    const curve=(points,t)=>{
      const q=Math.min(points.length-1.0001,Math.max(0,10*t)),j=floor(q),f=q-j;
      const A=points[max(0,j-1)],B=points[j],C=points[j+1],D=points[min(points.length-1,j+2)];
      return B+.5*f*(C-A+f*(2*A-5*B+4*C-D+f*(3*B-3*C+D-A)));
    };
    // Ridge elevation at 0.1 radian intervals, then a sheltered hollow,
    // a nearer offset shoulder and a rolling descent toward the valley.
    const west=[-.848,-.629,-.468,-.366,-.293,-.223,-.145,-.059,.031,.091,.118,.138,.131,.149,.167,.161,.18,.166,.18,.17,.13];
    const east=[-.846,-.632,-.45,-.324,-.229,-.145,-.009,.089,.065,.041,.089,.128,.152,.129,.149,.222,.224,.211,.19,.17,.16];
    function level(s,a,r){
      const x=s*r*sin(a),z=3.1-r*cos(a),north=s<0;
      const edge=curve(north?west:east,a);
      const walk=sm(.102,.435,a);
      const offset=north?-.09:.07;
      const ridge=393+24*sin(5.8*a+s);
      const lower=162+38*sin(4.2*a+1.3*s)+13*sin(14.6*a+s*.7);
      const shoulder=bell(r,lower,76);
      const line=sin(8.1*a+offset*13.+r*.014);
      const rise=.153*shoulder*(.73+.43*line)+.031*bell(r,lower+56,42)*sin(21.*a+.031*r);
      const depth=.00128*(ridge-r)+.00000079*(ridge-r)**2;
      const spread=.52+.48*sm(30,265,r);
      const cleft=bell(a,(north?.724:.638)+.056*sin(.024*r+offset*15.),.064);
      let h=r*(edge-depth-.033*cleft+rise*walk-.000046*max(0,r-ridge)**2-.31*bell(r,30,29));
      h+=walk*spread*(1.+.28*bell(a,.38,.13))*(11.6*snowTemp(x*.011,z*.013)+5.6*snowTemp(x*.022-30,z*.027)
          +1.95*snowTemp(x*.055,z*.059)+.67*snowTemp(x*.112+87,z*.106));
      return h+1.6;
    }
    const nu=256,nv=158;
    const shadow=canvas(2048,1024),sc=shadow.getContext('2d');
    for(const s of [-1,1]){
      const begin=shore.p.length/3;
      for(let j=0;j<=nv;j++){
        const f=j/nv,r=near*Math.exp(range*f);
        for(let i=0;i<=nu;i++){
          const t=i/nu,a=az0+(az1-az0)*t;
          const [x,z]=place(s,a,r);
          const p=v(x,level(s,a,r),z);
          put(shore,p,v(0,1,0),.5*t+(s>0?.5:0),1.-f,1);
          if(i&&j){
            const k=begin+j*(nu+1)+i;
            shore.i.push(k-nu-2,k-1,k,k-nu-2,k,k-nu-1);
          }
        }
      }
    }
    // Project the trunk and conifer shadows to the same surface on which
    // each tree stands. The atlas follows the two polar grids in world space.
    sc.fillStyle='#000';sc.fillRect(0,0,shadow.width,shadow.height);
    sc.globalCompositeOperation='lighter';
    const stamp=(channel,stops)=>{
      const m=canvas(96,96),c=m.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
      for(const [pos,alpha] of stops)g.addColorStop(pos,'rgba('+channel+','+alpha+')');
      c.fillStyle=g;c.fillRect(0,0,96,96);return m;
    };
    const foot=stamp('255,0,0',[[0,.91],[.21,.56],[.52,.16],[1,0]]);
    const casts=Array.from({length:4},(_,id)=>{
      const sprite=canvas(256,108),c=sprite.getContext('2d');
      c.translate(251,4);c.rotate(Math.PI/2);
      c.drawImage(foliage,256*id+3,515,250,1018,0,0,100,248);
      c.fillRect(48,202,4,49);
      c.globalCompositeOperation='source-in';c.fillStyle='#00ff00';c.fillRect(0,0,100,252);
      const mask=canvas(256,108),m=mask.getContext('2d');
      m.filter='blur(2.4px)';m.drawImage(sprite,0,0);
      m.filter='none';m.globalAlpha=.36;m.drawImage(sprite,0,0);
      return mask;
    });
    function groundShadow(s,a,r,w,h,dx,dz,id){
      const hor=1024/((az1-az0)*r),ver=1024/(range*r);
      const X=1024*((s>0?1:0)+(a-az0)/(az1-az0)),Y=1024*Math.log(r/near)/range;
      const lift=.87+dx*.53+dz*.86;
      const len=h*min(1.73,1./max(.38,lift)),rot=s*.53*cos(a)+.86*sin(a),axis=s*.53*sin(a)-.86*cos(a);
      sc.setTransform(hor*rot,ver*axis,-hor*axis,ver*rot,X,Y);
      const radius=w*1.07+.52;
      sc.drawImage(foot,-radius,-radius,radius*2,radius*2);
      sc.drawImage(casts[id],-.079*len,-w*.62,len*1.1,w*1.24);
    }
    crowns=needles;
    for(const s of [-1,1]){
      // Jittered area sampling, independent of the number of terrain vertices.
      for(let ring=0;ring<117;ring++){
        const dist=44+ring*3.25;
        const steps=floor(1.36*dist/3.14);
        for(let k=0;k<steps;k++){
          const sourceA=.30+1.36*(k+rng(.08,.92))/steps;
          const r=dist+rng(-1.5,1.5);
          const [x,z]=place(s,sourceA,r);
          const field=snowTemp(x*.022,z*.022+31)*.92+snowTemp(.051*x-7,.051*z)*.56+.27*snowTemp(.144*x,.144*z);
          const valley=s<0?.664+.113*sin(.015*r+1.2):.81+.157*sin(.012*r-2.);
          const clearing=bell(sourceA,valley,24./r+.034);
          const groves=.289+.61*field+.171*sin(sourceA*19.+r*.023)+.113*cos(sourceA*7.-r*.063)
            +.26*bell(sourceA,.765+.044*cos(.057*r),.085)*bell(r,334,112);
          const chance=sat(groves-.49*clearing)*sm(.294,.537,sourceA)*(1.-sm(375,422,r));
          if(rand()>chance)continue;
          // Spread the last few trees onto the more open valley floor.
          const a=sourceA-.13*bell(sourceA,.39,.152)*(.74+.29*sin(r*.041));
          const [xt,zt]=place(s,a,r);
          const y=level(s,a,r);
          const age=sat(.33+field*.27+.24*cos(r*.07-a*5.)+rng(-.18,.23));
          const h=(3.35+age*10.8)*rng(.73,1.33)*(.75+.25*sm(58,122,r));
          const w=h*rng(.256,.505);
          const idx=floor(rand()*4),lean=rng(-.049,.049)*h;
          const uv=rand()<.5?[idx*256+3,515,250,1018]:[idx*256+253,515,-250,1018];
          const da=(level(s,a+.7/r,r)-level(s,a-.7/r,r))/1.4;
          const dr=(level(s,a,r+.7)-level(s,a,r-.7))/1.4;
          const dx=s*(cos(a)*da+sin(a)*dr),dz=sin(a)*da-cos(a)*dr;
          const light=sat((.74+.63*dx+.66*dz)/hypot(1,dx,dz));
          const tone=rng(.76,1.15)*(.62+.46*light)*(.96-.21*age);
          const center=v(xt,y+.427*h,zt);
          const N=v(.08,.91,.22);
          card(center,v(w*cos(a),0,w*s*sin(a)),v(lean,h,0),uv,N,
            [tone,.26+.71*light,.37+.42*age],[tone,.12+.55*light,.37+.42*age]);
          groundShadow(s,a,r,w,h,dx,dz,idx);
          // Saplings take shelter at mature tree margins. Their placement
          // should not move the rest of the stand if the density changes.
          const savedStand=seed;
          if(h>5.5 && rand()<.28+.24*field){
            const count=1+floor(rand()*3),turn=rng(-3.14,3.14);
            for(let n=0;n<count;n++){
              const angle=turn+n*2.4+rng(-.5,.5),diameter=rng(.57,1.4)*w;
              const a2=a+cos(angle)*diameter/r,r2=r+sin(angle)*diameter;
              const [x2,z2]=place(s,a2,r2);
              const h2=h*rng(.18,.57),w2=h2*rng(.31,.62),id=(idx+n+1)%4;
              const root=level(s,a2,r2);
              card(v(x2,root+.418*h2,z2),v(w2*cos(a2),0,w2*s*sin(a2)),v(rng(-.08,.08)*h2,h2,0),
                [id*256+3,515,250,1018],N,[tone*.94,.14+.59*light,.3],[tone*.96,.09+.35*light,.3]);
              groundShadow(s,a2,r2,w2,h2,dx,dz,id);
            }
          }
          seed=savedStand;
        }
      }
    }
    // Fold a low-cost pair of sprays round each distant trunk. No billboards
    // are added within 24 m of the accessible surface.
    for(let j=0;j<910;j++){
      const x0=rng(-260,260),z0=rng(-380,240);
      if(max(abs(x0)-92,-215-z0,z0-68)<31||snowTemp(.018*x0+56,.021*z0)+.29*sin(x0*.047+.03*z0)<-.03)continue;
      const rise=rng(3.3,11.5),n=floor(rng(4,19));
      for(let k=0;k<n;k++){
        const x=x0+rng(-15,15),z=z0+rng(-14,14);
        if(max(abs(x)-92,-215-z,z-68)<24)continue;
        const h=rise*rng(.53,1.37),w=h*rng(.31,.53),a=rng(0,PI);
        const B=v(x,heightAt(x,z)+.369*h,z),tone=rng(.8,1.29);
        const uv=[floor(rand()*4)*256+3,515,250,1018],up=v(0,h,0),N=v(.08,.91,.22);
        for(const f of [a,a+1.57])card(B,v(w*cos(f),0,w*sin(f)),up,uv,N,[tone,.6,.52],[tone,.53,.52])
      }
    }
    const fir=new T.ShaderMaterial({
      uniforms:{tex:{value:foliageMap},haze:u.haze},side:T.DoubleSide,vertexColors:true,
      vertexShader:`varying vec2 tc;varying vec3 shade; varying float dist;
       void main(){tc=uv;shade=color;vec4 p=modelViewMatrix*vec4(position,1.);dist=length(p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform sampler2D tex;uniform float haze;varying vec2 tc; varying vec3 shade;varying float dist;
        void main(){
          vec4 leaf=texture2D(tex,tc);
          if(leaf.a<.35)discard;
          float crown=smoothstep(.025,.88,tc.y*1.50);
          float needles=sqrt(dot(leaf.rgb,vec3(.2,.61,.19)));
          float frost=smoothstep(.36,.88,needles)*(.118+.395*shade.y)*(.44+.97*crown);
          vec3 c=(vec3(.064,.084,.128)+vec3(.16,.189,.214)*needles)*shade.x*(.79+.51*crown);
          c+=vec3(.78,.84,1.)*frost;
          float air=.055+.166*smoothstep(38.,428.,dist)+haze*(.15+.255*smoothstep(40.,366.,dist));
          c=mix(c,vec3(.783,.821,.917),min(.96,air+.31*smoothstep(25.,136.,dist)+.39*smoothstep(151.,295.,dist)));
          gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
        }`
    });
    item(needles,'Lech • fir stands',fir);
    const shadeMap=new T.CanvasTexture(shadow);
    const snow=new T.ShaderMaterial({
      uniforms:{haze:u.haze,crowns:{value:shadeMap},grain:u.snowGrain},side:T.DoubleSide,
      vertexShader:`varying vec3 point,n; varying vec2 tc;
       void main(){point=position;n=normal;tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D grain,crowns; uniform float haze; varying vec3 point,n; varying vec2 tc;
       ${noiseGL}
       void main(){
          vec3 N=normalize(n);if(N.y<0.)N=-N;
          vec2 p=point.xz;
          float d=distance(cameraPosition,point);
          vec3 sh=texture2D(crowns,tc).rgb;
          float broad=fb(.036*p+37.)-.5;
          float relief=fb(.24*p+13.)-.5;
          float furrows=fb(p*vec2(.13,.047)+vec2(.14,.083)*point.y+18.73)-.5;
          float ice=texture2D(grain,p*.037).b-.5;
          float face=dot(N,normalize(vec3(-.63,.74,-.66)));
          float direct=smoothstep(-.21,.54,face+.16*broad+.042*relief);
          float sunlight=clamp(.117+.742*direct+.161*broad+.052*relief,0.,1.);
          sunlight*=1.-.86*sh.g;
          vec3 col=mix(vec3(.534,.609,.801),vec3(1.,.985,.977),sunlight);
          col+=(.089*broad+.049*relief+.072*ice+.113*furrows*(1.-direct*.56))*vec3(1.,.97,.77);
          col*=1.-sh.r*.414;
          // The valley floor is lit by open sky and reflected snow.
          float foot=1.-smoothstep(.147,.498,atan(abs(p.x),3.1-p.y));
          col=mix(col,vec3(.958,.954,.952)+.034*relief,.97*foot*(1.-.88*sh.r-.11*sh.g));
          float air=.023+.124*smoothstep(35.,461.,d)+haze*(.081+.27*smoothstep(45.,490.,d));
          col=mix(col,vec3(.826,.877,.965),air*(1.-.8*foot));
          gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
       }`
    });
    item(shore,'Lech • alpine meadows',snow);
    group.children[group.children.length-1].geometry.computeVertexNormals();
    seed=saved;
  }

  item(trunks,'Frosted birches and spruce trunks',trunkMat);
  leafs.forEach((b,i)=>item(b,['Spruce • west','Spruce • trail','Spruce • east'][i],foliageMat));
  item(shadows,'Understory contact shadows',shadowMat,true);

  // A few well resolved, three-dimensional prototypes share their buffers.
  // Each tree has independent yaw, profile, height and colour variation.
  let originalTrunks=trunks,originalCrowns=crowns;
  const types=Array.from({length:10},()=>[]);
  for(let [x,z,h,white,gone] of tallStand){
    const kind=white&&rand()<.21?8+floor(rand()*2):floor(rand()*8);
    const scale=h/10,wide=scale*rng(1.07,1.55);
    const obj=new T.Object3D();obj.position.set(x,heightAt(x,z)-.06,z);
    obj.rotation.y=rand()*tau;obj.scale.set(wide,scale,wide);obj.updateMatrix();
    const exposure=rng(.78,1.28);
    if(gone)continue;
    if(kind<8 && hypot(x,z-4)<13.8)closeRoots.push([x,heightAt(x,z),z,h]);
    else types[kind].push([obj.matrix,exposure]);
  }
  for(let n=0;n<types.length;n++){
    let rows=types[n];
    if(!rows.length)continue;
    crowns=batch();trunks=batch();
    if(n>=8)birch(0,0,10,false);else fir(0,0,10,false);
    for(const [b,mat] of [[crowns,foliageMat],[trunks,trunkMat]]){
      const g=new T.BufferGeometry();
      for(let [key,arr,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.rgb,3]])
        g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
      g.setIndex(b.i);g.translate(0,-heightAt(0,0),0);g.computeBoundingSphere();
      let f=new T.InstancedMesh(g,mat,rows.length);f.name='Alpine approach '+n;
      rows.forEach(([matrix,tint],i)=>{f.setMatrixAt(i,matrix);f.setColorAt(i,new T.Color(tint,tint,tint))});
      f.computeBoundingSphere();group.add(f)
    }
  }
  trunks=originalTrunks;crowns=originalCrowns;
  // 林缘向外接续、滑雪道外侧补几丛（补建），让雪道像从林中穿过；自带随机数，不影响其他树位
  {let q=0x51f3a7;const R=()=>((q=(Math.imul(q,1664525)+1013904223)>>>0)/4294967296),near=[...trees];
   for(let i=0,k=0;i<9000&&k<(touch?120:250);i++){
    const x=-93+186*R(),z=7+61*R(),p=R(),b=R();if(abs(x)<29||clearPiste(x,z)||abs(x)<46&&z<27)continue;
    const D=max(sm(-.02,.16,standEdge(x,z)),.85*sm(.02,.42,snowTemp(x*.031+9,z*.031-4)+.5*snowTemp(x*.09,z*.09+2))*sm(56,68,abs(x)));
    if(p>D||near.some(([a,b])=>(a-x)**2+(b-z)**2<7.6))continue;
    const h=5.5+9.5*b;near.push([x,z]);treeLightRoots.push([x,z,h,0]);farStand.push([x,z,h]);k++
   }}
  group.userData.farStand=farStand;group.userData.stems=treeLightRoots;group.userData.treeCount=trees.length;
  bakeTreeLight(treeLightRoots,foliage,terrain);
  scene.add(group);
  return group;
}

/* Bake winter canopy transmission once from the same tree atlas and root
   locations that drive the geometry. Red is occlusion under crowns. Green
   and blue are the low and high sun projections, not screen-space decals. */
function bakeTreeLight(anchors,foliage,terrain) {
 const meter=touch?14:22, span=96, size=meter*span, startX=-48, startZ=-32;
 const surface=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 const baked=surface(size,size),ctx=baked.getContext('2d',{alpha:false});
 ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
 // Precompute the soft contact function. It is tighter against the trunks
 // but still extends to the shade under the outer tips of the canopy.
 const root=surface(256,256),r=root.getContext('2d'),grad=r.createRadialGradient(128,128,0,128,128,128);
 for(const [s,opacity] of [[0,1],[.045,.94],[.098,.78],[.20,.6],[.34,.41],[.57,.22],[.79,.067],[1,0]])
     grad.addColorStop(s,'rgba(255,0,0,'+opacity+')');
 r.fillStyle=grad;r.fillRect(0,0,256,256);
 const sheets=['#00ff00','#0000ff'].map(col=>Array.from({length:6},(_,i)=>{
   const sprite=surface(144,500),b=sprite.getContext('2d');
   b.imageSmoothingQuality='high';
   b.drawImage(foliage,256*i+2,514,252,1019,4,3,136,493);
   b.lineCap='round';b.lineWidth=i<4?2.3:1.65;
   b.beginPath();b.moveTo(72,493);b.lineTo(72,363);b.stroke();
   b.globalCompositeOperation='source-in';b.fillStyle=col;b.fillRect(0,0,144,500);
   const mask=surface(144,500),c=mask.getContext('2d');
   c.filter='blur(1.45px)';c.drawImage(sprite,0,0);
   c.filter='none';c.globalAlpha=.36;c.drawImage(sprite,0,0);
   return mask;
 }));
 ctx.globalCompositeOperation='screen';
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
 for(const [x,z,h,white] of anchors){
   if(x<-65||x>49||z<-30||z>66||h<=.1)continue;
   let noise=Math.sin(x*223.79+z*145.7)*1317.39;
   noise-=Math.floor(noise);
   const px=(x-startX)*meter,pz=(z-startZ)*meter;
   const radius=meter*Math.max(.67,h*(white?.206:.284)*(.92+.18*noise));
   const id=(white?4:0)+Math.floor(noise*(white?2:4));
   ctx.setTransform(1,0,0,1,px,pz);
   ctx.globalAlpha=white?.77:.98;ctx.drawImage(root,-radius,-radius*.934,2*radius,1.868*radius);
   if(!white && Math.hypot(x,z-4)<13.8)continue;
   // A few degrees of crown lean with the trunks anchored at ground level.
   for(let k=0;k<2;k++) {
     const angle=(k?.467:.635)+(noise-.5)*.063;
     const length=h*meter*(k?2.03:2.74)*(.945+.11*noise);
     const width=h*meter*(white?.42:.344)*(.88+.24*noise);
     ctx.setTransform(1,0,0,1,px,pz);
     ctx.rotate(angle+Math.PI*.5);
     if(noise<.5)ctx.scale(-1,1);
     const spr=sheets[k][id];
     ctx.globalAlpha=white?.54:.79;ctx.drawImage(spr,-width*.5,-length*.979,width,length);
   }
 }
 ctx.resetTransform();
 for(const side of [-1,1])for(const [x,z] of railPath){
   const u=(side*x-startX)*meter,v=(z-startZ)*meter;
   ctx.globalAlpha=.87;ctx.drawImage(root,u-13,v-13,26,26);
   ctx.globalAlpha=.61;ctx.drawImage(root,u-6,v-6,12,12);
 }
 ctx.globalAlpha=1;
 const tex=new T.CanvasTexture(baked);tex.flipY=false;tex.generateMipmaps=true;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 const mat=terrain.material,original=mat.onBeforeCompile;
 mat.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer);
   shader.uniforms.forestOcclusion={value:tex};
   shader.fragmentShader='uniform sampler2D forestOcclusion;\n'+shader.fragmentShader.replace('float grain=(dustTex.b-',`
     vec2 canopyUV=(P-vec2(-48.,-32.))/96.;
     float fadeMap=1.-smoothstep(.445,.5,max(abs(canopyUV.x-.5),abs(canopyUV.y-.5)));
     vec3 forest=texture2D(forestOcclusion,canopyUV,.45).rgb;
     vec3 penumbra=texture2D(forestOcclusion,canopyUV,2.33).rgb;
     forest=mix(forest,penumbra,vec3(.17,.38,.29))*fadeMap;
     float inside=smoothstep(1.67,6.48,length(vec2(P.x,(P.y-3.)*.83)));
     float overhead=smoothstep(3.8,12.,cameraPosition.y);
     float beam=0.;
     float coverage=beam*(.43+.48*sun)*(1.-.87*cloud)*(1.-.87*night);
     coverage*=mix(.19+.81*inside,1.,overhead);
     snowC=mix(snowC,groundShade*vec3(.864,.887,.965),coverage);
     snowC*=1.-vec3(.365,.342,.287)*forest.r*(1.-.21*cloud);
     float grain=(dustTex.b-`);
 };
 mat.needsUpdate=true;
}


;

// Dormant rose and willow stems protrude from the wind-packed lip. A fork shares its
// parent radius and direction, so the clumps keep their silhouettes in close parallax.
function snowWillow(){
 let p=[],c=[],idx=[],g=new T.BufferGeometry(),seed=728062;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const range=(lo,hi)=>lo+(hi-lo)*rng(),up=new V(0,1,0),east=new V(1,0,0);
 function stem(a,b,ra,rb,tint,top=false){
  const ax=b.clone().sub(a).normalize(),U=ax.clone().cross(abs(ax.y)>.96?east:up).normalize(),W=ax.clone().cross(U);
  let at=p.length/3;
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const x=j*2*PI/5,d=U.clone().multiplyScalar(cos(x)).addScaledVector(W,sin(x)),v=(i?b:a).clone().addScaledVector(d,i?rb:ra);
    p.push(v.x,v.y,v.z);
    const k=(top&&d.y>.02?.94:.62+.43*rng());c.push(tint.r*k,tint.g*k,tint.b*k)
  }
  for(let j=0;j<5;j++){let k=at+j,l=at+(j+1)%5;idx.push(k,l,k+5,l,l+5,k+5)}
 }
 const snow=new C(0xe7eded),rose=new C(0x804428);
 const bark=[0x674c40,0x533227,0x51352e,0x836350,0x82705f,0x956445].map(c=>new C(c));
 function reach(o,az,len,rad,slope,depth,tint){
    let a=o.clone();
    for(let i=0;i<4;i++){
      let z=az+range(-.32,.32),r=range(.185,.36)*len,t=slope+range(-.14,.09);
      const ds=new V(cos(z)*sin(t),cos(t),sin(z)*sin(t)).multiplyScalar(r);
      const b=a.clone().add(ds),v=rad*(1-i*.216);
      stem(a,b,v,v*.73,tint);
      if(i===3&&depth===0&&rng()<.56){
         const end=b.clone().addScaledVector(ds,.18);
         stem(b,end,.0023,.0008,rng()>.46?rose:tint)
      }
      if((depth===0&&rng()<.152)||(rad>.004&&rng()<.42)){
        const off=new V(.0009,v*.85,0);
        stem(a.clone().add(off).lerp(b,.12),b.clone().add(off),.00065+v*range(.64,1.32),.0004+v*range(.48,1.23),snow,true);
      }
      if(depth>0&&i<3&&rng()>.136){
        const side=(i%2?-1:1)*range(.58,1.47);
        reach(b,z+side,len*range(.18,.49),rad*.48,range(.27,1.16),depth-1,tint);
      }
      slope*=.86;
      a=b
    }
 }
 function patch(x,z,h,n){if(abs(x-roadX(z))<roadWidth(z)+.38)return;
   for(let j=0;j<n;j++){
    const a=range(0,2*PI),d=h*range(.09,.46),X=x+cos(a)*d,Z=z+sin(a)*d;
    const pen=new V(X,heightAt(X,Z)-.055,Z);
    reach(pen,a,h*range(.51,1.12),range(.0039,.0085)*pow(h,.7),range(.13,1.32),h>.38?2:1,bark[floor(6*rng())]);
   }
 }
 for(const [x,z,h,n] of [[-.83,-1.62,.54,11],[-1.29,-1.86,.71,13],[-1.5,-1.34,.38,9],[-.53,-2.39,.23,7],[2.22,-1.22,.48,12],[2.51,-1.53,.73,10],[2.76,-1.82,.38,14],[1.55,-2.18,.31,6],[-3.36,-1.12,.52,12],[-3.9,-.44,.62,8],[-3.01,-2.23,.2,5],[-4.78,3.74,.76,7],[4.9,2.73,.66,8],[3.9,6.4,.41,9]])patch(x,z,h,n);
 for(let i=0;i<66;i++){
   const x=range(-6,6);
   if(x>-.32&&x<1.34||abs(x+2.24)<.33)continue;
   patch(x,range(-2.72,-1.67),range(.14,.34),floor(range(2,6)))
 }
 for(let i=0;i<94;i++){
   const z=range(-73,-5),side=i%2?1:-1;
   const x=roadX(z)+side*(roadWidth(z)+range(.94,4.05));
   patch(x,z,range(.17,.65),floor(range(4,10)))
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.setIndex(idx);g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
 const mesh=new T.Mesh(g,mat);mesh.name='Snow willow';mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
}


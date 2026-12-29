
// Winter timber houses. All geometry is merged in village coordinates.
// Local +Z is the gable with the front door. Return flue outlets in world space.
function buildLodges(village,plots){
 const {sin,cos,abs,max,min,sqrt,PI}=Math;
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
 const wood=batch('Hand-hewn larch',new T.MeshLambertMaterial({map:grain(true),vertexColors:true}));
 const snow=batch('Wind-packed snow',new T.MeshStandardMaterial({map:grain(false),vertexColors:true,roughness:.82,metalness:0}));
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
 const frost=batch('Icicles',new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.03}),false);
 function vertex(g,p,c,axis=0){
   const [x,y,z]=p,i=g.p.length/3;
   g.p.push(...at(x,y,z));g.c.push(...col(c));
   if(g===snow)g.uv.push((x+X)*.27,(z+Z+y*.44)*.27);
   else if(g===wood)g.uv.push((axis===2?y:axis?z:x)*.32+X,(axis===2?x+.7*z:y+.05*z)*1.13+Z);
   return i
 }
 function face(g,c,a,b,d,e,axis=0){
   const i=vertex(g,a,c,axis);vertex(g,b,c,axis);vertex(g,d,c,axis);
   g.i.push(i,i+1,i+2);
   if(e){vertex(g,e,c,axis);g.i.push(i,i+2,i+3)}
 }
 // Solid dimensions, centred on x,z, y from bottom to top.
 function block(g,c,x,y,z,w,h,d,open=false){
   const l=x-w*.5,r=x+w*.5,b=z-d*.5,f=z+d*.5,t=y+h;
   const a=[l,y,b],j=[r,y,b],k=[r,y,f],m=[l,y,f],A=[l,t,b],J=[r,t,b],K=[r,t,f],M=[l,t,f];
   face(g,c,m,k,K,M);face(g,c,j,a,A,J);
   face(g,c,k,j,J,K,1);face(g,c,a,m,M,A,1);
   face(g,c,A,M,K,J);if(!open)face(g,dim(c,.62),a,j,k,m);
 }
 // Round cut logs interlock at all four corners. The inner halves are hidden.
 function log(x,y,z,r,len,axis,c,ends){
   const seg=5,base=wood.p.length/3;
   for(let i=0;i<=seg;i++){
     const a=PI*(i/seg-.5),s=r*sin(a),t=r*cos(a)*.87;
     const tone=dim(c,.46+.58*cos(a)+.098*sin(a));
     for(let j of [-1,1]){
       const run=j*len;
       vertex(wood,[x+axis[0]*run+axis[1]*t,y+s,z-axis[1]*run+axis[0]*t],tone,axis[1]?1:0)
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
   X=o.x;Y=o.y||0;Z=o.z;ca=cos(o.a||0);sa=sin(o.a||0);
   seed=(Math.imul(3234929,Math.round((X+757.18)*73))^Math.imul(661231,Math.round((Z-223)*57))^Math.imul(o.id|0,1939147))>>>0;
   const eave=small?1.94+.32*random():2.52+.37*random();
   const rise=small?1.37+.66*random():min(3.12,max(2.28,w*(.45+.38*random())));
   const ridge=eave+rise,span=w+.34+.18*random(),length=d+.39+.19*random();
   const slope=rise/span,roof=x=>ridge-slope*abs(x);
   const timber=pick([0x714436,0x744f39,0x633f2e,0x714a34,0x603e35,0x634938,0x896547,0x503831]);
   const beam=dim(timber,.54),fascia=pick([0x58352b,0x624537,0x492f26,0x885442,0x423234]);
   const trim=pick([0x90705b,0x80614b,0x51606b,0xa08b70,0x68544a,0xa39479,0x754035]);
   const depth=small?.15+.18*random():.19+.22*random();
   const cap=dim(0xe3e8f3,.906+.105*random());
   // Core, stacked wall logs and vertically clad gables.
   const top=roof(w)-.06;
   // Wind-drifted snow banks fade into the surrounding ground. Consecutive
   // walls share corner heights; the open doorway retains a narrow tread.
   const phase=13.3*sin(X*71.23+Z*19.4),steps=small?5:11;
   const stretch=small?.69:1;
   const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
   for(let faceID=0;faceID<4;faceID++){
     const angle=faceID*PI/2,bx=Math.cos(angle),bz=Math.sin(angle);
     for(let j=0;j<4;j++){
       const band=[.018,.24,.63,1.02][j]*stretch;
       for(let i=0;i<=steps;i++){
         const s=i/steps*2-1;
         const hface=faceID%2?d:w,reach=faceID%2?w:d;
         const px=bx*s*hface+bz*reach,pz=bz*-s*hface+bx*reach;
         const openness=faceID===0?.22+.78*smooth((abs(px)-.4)/1.24):1;
         const rim=.39+.09*sin(px*1.22+pz*1.09+phase)+.09*cos(px*2.45-.65*pz+phase)+.058*sin(pz*2.76+phase);
         const width=band*(.85+.19*sin(px*1.13+pz*.71+phase)+.13*cos(pz*3+px*2));
         const x=bx*s*(hface+width)+bz*(reach+width),z=-bz*s*(hface+width)+bx*(reach+width);
         const [wx,,wz]=at(x,0,z);
         const slopeY=typeof fieldHeight==='function'?fieldHeight(wx,wz)-Y:0;
         const y=slopeY+(j===3?-.19:openness*stretch*rim*[.79,.95,.35,0][j]-.009*j);
         const tone=[.34,.65,.82,.91][j];
         const p=vertex(snow,[x,y,z],dim(cap,tone));
         if(i&&j){const h=steps+1;snow.i.push(p-h-1,p-1,p,p-h-1,p,p-h)}
       }
     }
   }
   block(wood,beam,0,-3.42,0,2*w,top+3.42,2*d,true);
   for(const s of [-1,1]){
     const n=small?7:Math.ceil(top/.235),pitch=top/n;
     for(let j=0;j<n;j++){
       const h=(j+.5)*pitch;
       log(0,h,d*s,pitch*.532,w+.18+.065*random(),[s,0],dim(timber,(.73+.53*random())*(.65+.35*sin(PI*(j+.37)/n))),!small);
       log(w*s,h-.076,0,pitch*.55,d+.19+.072*random(),[0,s],dim(timber,(.78+.54*random())*(.67+.33*sin(PI*(j+.53)/n))),!small);
     }
     for(let j of [-1,1]){
       block(wood,beam,(w+.081)*j,-.18,s*(d+.086),.167,top+.1,.17,true)
     }
     const nBoards=small?6:16;
     for(let j=0;j<nBoards;j++){
       const l=-w+2*w*j/nBoards,r=l+2*w/nBoards;
       face(wood,dim(timber,.63+.38*random()),[s*l,top-.005,s*d],[s*r,top-.005,s*d],[s*r,roof(r),s*d],[s*l,roof(l),s*d],2);
     }
     block(wood,beam,0,top-.13,s*d,w*2+.36,.18,.22);
     // Exposed purlins carry the roof beyond the end wall.
     for(const x of (small?[0]:[-.82,-.41,0,.41,.82])){
       const xx=x*w;
       block(wood,dim(fascia,.71+.31*random()),xx,roof(xx)-.24,s*(d+.25),.185,.198,.63);
     }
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
   const n=small?5:10,m=small?8:18;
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
       if(f===1)y-=.059+.10*a;
       if(f===2)y=roof(x)-.026-.045*random();
       const tone=(f===2?.54:f===1?.86:1)*(.969+.048*random());
       let t=vertex(snow,[x,y,z],dim(cap,tone));
       if(j> -2&&i> -n-2)snow.i.push(t-sect-1,t-1,t,t-sect-1,t,t-sect)
     }
   }
   // Each side has its own window rhythm. A little amber light filters
   // through a few panes, interrupted by the timber mullions.
   const hearth=random()<.59;
   function windowAt(s,side,u,y,width,height,lit){
     const offset=side?w:d;
     function part(g,c,v,h,b,H,t,z){
       const xx=(u+v)*s,zz=(offset+z)*s;
       if(side)block(g,c,zz,h,xx,t,H,b);else block(g,c,xx,h,zz,b,H,t);
     }
     part(wood,beam,0,y-.09,width+.22,height+.19,.14,.115);
     part(wood,trim,0,y-.054,width+.115,height+.108,.08,.19);
     const tint=lit?pick([0xf2bd77,0xe99851,0xffce89,0xd68c4b,0xf8b15f]):pick([0x384355,0x253040,0x242330,0x39414c]);
     const pane=(a,b)=>{
       const x=s*(u+a*width),z=s*(offset+.235);
       return side?[z,y+b*height,x]:[x,y+b*height,z]
     };
     const m=glass.p.length/3,offsetU=lit?.5:0;
     const hue=lit?dim(tint,.91):dim(tint,1.44);
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,pane(a,b),hue);
       glass.uv.push(offsetU+.25+.48*a,.018+.964*b)
     }
     if(side)glass.i.push(m,m+2,m+1,m,m+3,m+2);
     else glass.i.push(m,m+1,m+2,m,m+2,m+3);
     part(wood,beam,0,y,.043,height,.053,.26);
     part(wood,beam,0,y+height*(.46+.19*abs(sin(phase))),width,.041,.052,.26);
     part(snow,cap,0,y-.055,width+.22,.064,.18,.257);
   }
   for(const s of [-1,1]){
     if(!small){
       const cnt=d>6?3:2;
       for(let j=0;j<cnt;j++)windowAt(s,true,(j-(cnt-1)*.5)*d*1.26/cnt,.86,.94+random()*.33,1.03,hearth&&random()<.43);
       if(random()<.72){
         if(w>3.82&&abs(sin(phase))>.69){
           for(const off of [-.52,.52])windowAt(s,false,off,top+.25,.71,.72,hearth&&random()<.27)
         }else windowAt(s,false,0,top+.26,.76,.78,hearth&&random()<.34);
       }
       for(let j of [-1,1])windowAt(s,false,w*.56*j,.88,1.12,1.04,hearth&&random()<.62);
     }else if(s===1&&random()<.66)windowAt(s,false,-.56*w,.93,.66,.62,false);
   }
   block(wood,beam,0,-.12,d+.112,1.27,2.38,.19);
   block(wood,dim(timber,.91),0,.01,d+.211,1.06,2.13,.06);
   block(iron,0x614d3c,.36,1.04,d+.272,.083,.091,.12);
   for(let j of [.24,1.81])block(wood,beam,0,j,d+.24,1.07,.117,.048);
   block(wood,fascia,0,-.275,d+.46,1.49,.458,.76);
   block(snow,cap,0,.18,d+.52,1.53,.069,.72);
   if(!small&&random()<.68){
     const porch=.96+.74*abs(sin(phase));
     for(let s of [-1,1])block(wood,fascia,s*(porch-.11),-.31,d+.995,.133,2.60,.137);
     block(wood,beam,0,2.26,d+.58,porch*2+.08,.16,1.22);
     block(snow,cap,0,2.416,d+.60,porch*2+.17,depth*.69,1.28);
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
   // Masonry stack, galvanized rim, soot-dark aperture. Footing reaches
   // through the snow and the timber sheathing on the sloping roof.
   if(!small||random()<.14){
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
       const pipe=pick([0x64615c,0x737473,0x43444a,0x806d60]),q=r*.29;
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
     block(iron,brick,x,floorY,z,r,topY-floorY,r,true);
     block(iron,0x514841,x,topY-.09,z,r+.115,.105,r+.115);
     block(snow,cap,x,topY+.014,z,r+.13,.076,r+.13);
     block(iron,0x343235,x,topY+.08,z,r*.72,.13,r*.72);
      }
     const p=at(x,topY+.223,z);outlets.push({x:p[0],y:p[1],z:p[2],id:o.id});
   }
 }
 for(const o of plots)house(o);
 for(const g of [wood,snow,iron,glass,frost]){
   if(!g.i.length){g.mat.map?.dispose();g.mat.dispose();continue}
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));
   if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
   geo.setIndex(g.i);geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,g.mat);mesh.name=g.name;
   mesh.castShadow=g.cast;mesh.receiveShadow=g!==glass;
   village.add(mesh);
 }
 return outlets;
}


;

// Alpine valley stands. All vertices are in metres. Independent random numbers
// keep the same trees and stance regardless of construction and replay order.
function buildVillageTrees(village,trees) {
  const T=THREE,group=new T.Group(),V=(x,y,z)=>new T.Vector3(x,y,z);
  group.name='Alpine · riverside spruce and rime birch';
  const mobile=typeof touch!=='undefined'&&touch;
  const {sin,cos,PI,max,min,abs,floor,pow}=Math;
  const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const palette={fir:new T.Color(0x554c48),ice:new T.Color(0xe2e8eb),white:new T.Color(0xbbb8b1),grey:new T.Color(0x625d5b)};
  // Reuse the detailed winter sprays when the lookout has already loaded.
  const shared=typeof wood!=='undefined'&&wood&&wood.getObjectByName('Spruce • trail');
  let seed=3148;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const span=(a,b)=>a+(b-a)*r();
  function stroke(c,x,y,X,Y,w,color){
    c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function texture(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
  function sprayTexture(){
    const c=surface(1024,512),g=c.getContext('2d');g.lineCap='round';
    for(let k=0;k<4;k++){
      g.save();g.translate(512*(k%2),256*floor(k/2));
      stroke(g,0,123,500,113,9,'#453831');
      for(let i=0;i<130;i++){
        let u=i/130,x=485*u,y=126-14*u,d=i%2?1:-1;
        let a=span(31,97)*(1-.5*u),b=d*span(21,103)*(1-.47*u);
        stroke(g,x,y,x+a,y+b,span(4,11),'#344441');
        for(let n=0;n<10;n++){
          const f=r(),xx=x+f*a,yy=y+f*b;
          stroke(g,xx,yy,xx+span(7,29),yy+d*span(-10,25),span(1,6),'#34413d');
          if(r()<.62)stroke(g,xx,yy-5,xx+span(4,16),yy-7+d*span(1,10),span(3,10),r()<.5?'#c7d5df':'#e2e9ed');
        }
      }
      g.restore();
    }
    return texture(c);
  }
  const foliage=shared?shared.material.map:sprayTexture();
  // Rime sits on an irregular forked skeleton. Preserve silhouette coverage
  // after alpha-testing mipmapped twigs in the low-detail belts.
  function twigTexture(){
    const a=surface(1024,512),c=a.getContext('2d');c.lineCap='round';
    for(let j=0;j<2;j++){
      c.save();c.translate(j*512,0);c.beginPath();c.rect(0,0,512,512);c.clip();
      c.translate(13,254);c.scale(.59,.59);c.translate(-4,-254);
      function shoot(x,y,angle,length,width,layers){
        const drift=span(-.3,.3);
        for(let k=0;k<4;k++){
          angle+=span(-.135,.135)+drift*.16;
          const X=x+cos(angle)*length*.25,Y=y+sin(angle)*length*.25;
          const w=width*(1-.132*k);
          stroke(c,x,y,X,Y,w,r()<.55?'#79716d':'#585655');
          if(r()<.89)stroke(c,x,y-.4*w,X,Y-.34*w,w*span(.41,.89),r()<.50?'#dadfe4':'#c7cdd4');
          if(layers>0&&k>0)shoot(X,Y,angle+(k%2?1:-1)*span(.29,.90),length*span(.41,.77),max(1.25,w*.61),layers-1);
          x=X;y=Y;
        }
      }
      for(let k=-1;k<=1;k++)shoot(4,254,span(-.07,.065)+k*.31,span(225,304),span(6.1,9.4),4);
      c.restore();
    }
    return texture(a);
  }
  const frost=twigTexture();
  const timber=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const birchBark=winterBark(true,timber.clone()),spruceBark=winterBark(false,timber.clone());
  function crown(map,alpha){
    const m=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:alpha});
    m.alphaToCoverage=false;
    m.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec4 joint; attribute vec3 branchAxis;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        mat4 modelTree=modelMatrix*instanceMatrix;
        vec3 relativeEye=cameraPosition-(modelTree*vec4(joint.xyz,1.)).xyz;
        if(dot(relativeEye,relativeEye)<42.){
           vec3 limb=mat3(modelTree)*branchAxis;
           float along=clamp(dot(relativeEye,limb)/max(.01,dot(limb,limb)),0.,1.);
           vec3 gap=relativeEye-along*limb;
           float pressure=1.-smoothstep(.34,1.43,length(gap*vec3(1.,.84,1.)));
           // Boughs flex from the joint. Avoid sweeping a snow card through the eyes.
           float direction=1.-2.*smoothstep(.15,.72,gap.y);
           float scale=max(.35,length(modelTree[1].xyz));
           transformed.y+=direction*pressure*(.10+1.07*joint.w)/scale;
           transformed.xz-=branchAxis.xz*joint.w*pressure*.13;
        }
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        diffuseColor.a*=smoothstep(.18,.53,length(vViewPosition));
        #include <alphatest_fragment>
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    };
    return m;
  }
  const greens=crown(foliage,.258),twigs=crown(frost,.176);
  function batch(){return {p:[],n:[],uv:[],c:[],i:[]};}
  function add(b,p,n,s,t,color){
    b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);b.uv.push(s,t);
    if(typeof color==='number')b.c.push(color,color,color);else b.c.push(color.r,color.g,color.b);
  }
  function stem(b,path,radius,base,sides=5,white=false){
    let i0=b.p.length/3,axis=V(1,0,0);
    const split=white?1:sides===4?3:2;
    sides*=split;let hue=1;
    for(let j=0;j<path.length;j++){
      const d=path[min(path.length-1,j+1)].clone().sub(path[max(0,j-1)]).normalize();
      const cross=d.clone().cross(axis).normalize();axis=cross.clone().cross(d).normalize();
      for(let k=0;k<sides;k++){
        let a=2*PI*k/sides;
        const n=axis.clone().multiplyScalar(cos(a)).addScaledVector(cross,sin(a));
        const flare=white?0:Math.max(0,1-path[j].y/1.45)*(.23+.117*cos(a*5.));
        const p=path[j].clone().addScaledVector(n,radius[j]*(1+flare));
        if(k%split===0)hue=span(.83,1.09);
        let color=base.clone().multiplyScalar((.77+.23*min(1,j*.46))*hue);
        if(white&&r()<.24)color.multiplyScalar(.38);
        if(n.y>.22)color.lerp(palette.ice,min(.84,n.y*.92));
        add(b,p,n,0,0,color);
        if(j){
          let lo=i0+(j-1)*sides,other=(k+1)%sides;
          b.i.push(lo+k,lo+other,lo+k+sides,lo+other,lo+other+sides,lo+k+sides);
        }
      }
    }
  }
  function spray(b,root,dir,axis,normal,tag,dip,value,pine,sections=1){
    const k=b.p.length/3;
    let u=tag%2*.5,v=floor(tag/2)*.5,w=.5,h=.5;
    if(pine&&shared){u=tag%2/3;v=floor(tag/2)/6;w=1/3;h=1/6;}
    if(!pine){v=0;h=1;}
    for(let j=0;j<=sections;j++){
      let f=j/sections,bulge=sin(f*PI),P=root.clone().addScaledVector(dir,f);P.y-=dip*bulge;
      for(let i=0;i<2;i++){
        const width=pine?.39+.31*f+.41*bulge:.35+.68*f;
        (b.joints||=[]).push(root.x,root.y,root.z,f);
        (b.axes||=[]).push(dir.x,dir.y,dir.z);
        const p=P.clone().addScaledVector(axis,width*(i-.5));
        add(b,p,normal,u+w*(.01+.98*f),1.-v-h*(.01+i*.98),value*(.66+.47*f));
      }
      if(j){const q=k+j*2;b.i.push(q-2,q,q-1,q,q+1,q-1);}
    }
  }
  function pineTree(b,f,near){
    const layers=near?17:9,base=span(.065,.19),diam=span(.094,.154),x=span(-.26,.23),z=span(-.23,.23),girth=span(1.64,2.09);
    const pos=t=>V(t*x+.038*sin(t*5),10*t,t*z);
    const radii=[],path=[];
    for(let i=0;i<=5;i++){let t=i===0?-.048:i/5;path.push(pos(t));radii.push(diam*max(.054,pow(1-t,.8)));}
    stem(b,path,radii,palette.fir,near?6:4);
    for(let j=0;j<layers;j++){
      const count=near?6:5,offset=span(0,2*PI);
      for(let l=0;l<count;l++){
        let t=base+(1-base)*(j+span(-.23,.81))/layers;
        const length=girth*min(1.1,pow(1-t,.68)*1.34)*span(.72,1.16);
        const a=offset+2*PI*(l+span(-.28,.28))/count,dx=cos(a),dz=sin(a);
        const p=pos(t),dir=V(length*dx,length*(span(-.34,-.07)+.35*t)+.26*t**6,length*dz);
        if(p.y<5)(f.low||=[]).push([p,p.clone().add(dir),.20*length]);
        const variant=floor(r()*4),v=span(.81,1.13)*(.62+.53*t),size=length*span(.66,.95);
        let tilt=span(.43,.93);
        for(let side of near?[-1,1]:[(l%2?1:-1)]){
          const axis=V(-dz*side*cos(tilt),sin(tilt),dx*side*cos(tilt)).multiplyScalar(near?size:1.54*size);
          const n=V(.62*dx-.19*dz*side,.78,.62*dz+.19*dx*side).normalize();
          spray(f,p,dir,axis,n,variant,.143*length,v,true,near?3:2);
        }
      }
    }
  }
  function birchTree(b,f,near){
    const bend=span(.36,1.15),offset=span(0,2*PI),stems=near&&r()<.48?2:1;
    for(let q=0;q<stems;q++){
      let a=offset+q*PI,diam=span(.064,.114),H=q?span(7.3,9.6):9.65;
      let pos=t=>V(cos(a)*t*bend+.089*sin(9*t+.51*q),H*t,sin(a)*t*bend+.112*sin(6*t)-.07*q);
      const radii=[],path=[],segments=near?14:7;
      for(let i=0;i<=segments;i++){const t=i===0?-.047:i/segments;path.push(pos(t));radii.push(diam*max(.07,1.-t*.91));}
      stem(b,path,radii,palette.white,near?6:4,true);
      const limbs=near?17:11;
      for(let i=0;i<limbs;i++){
        let t=.19+.725*(i+r())/limbs,d=a+i*2.4+span(-.61,.61),x=cos(d),z=sin(d),p=pos(t);
        let l=span(1.09,2.07)*(.55+.55*sin(t*PI)),rise=span(.81,1.63)*l;
        let mid=p.clone().add(V(l*x*.40,rise*.24,l*z*.40)),end=p.clone().add(V(l*x*.76,rise*.64,l*z*.76));
        if(p.y<4)(f.low||=[]).push([p,end,.087*l]);
        let w=diam*(1.-t*.51)*.43;
        stem(b,near?[p,mid,end]:[p,end],near?[w,w*.62,.009]:[w,.012],palette.grey,near?4:3);
        let count=near?3:2;
        for(let n=0;n<count;n++){
          let phase=d+(n%2?1:-1)*span(.28,1.33),dx=cos(phase),dz=sin(phase),size=l*span(.87,1.46);
          let axis=V(-dz*size*.75,size*.57,dx*size*.75);
          let dir=V(dx*size*.56,size*span(.58,.96),dz*size*.56);
          let root=n<2?mid:end;
          spray(f,root,dir,axis,V(dx*.44,.87,dz*.44).normalize(),floor(2*r()),-.098,span(.86,1.31),false,near?2:1);
        }
      }
    }
  }
  function instances(b,rows,material,label,cast){
    const g=new T.BufferGeometry();
    for(let [k,a,n] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(b.i);g.computeBoundingSphere();
    if(b.joints){
      g.setAttribute('joint',new T.Float32BufferAttribute(b.joints,4));
      g.setAttribute('branchAxis',new T.Float32BufferAttribute(b.axes,3));
    }
    const m=new T.InstancedMesh(g,material,rows.length);
    m.name=label;m.castShadow=cast;m.receiveShadow=true;
    rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color);});
    m.computeBoundingSphere();group.add(m);
  }
  const bins=Array.from({length:12},()=>[]);
  for(let i=0;i<trees.length;i++){
    const {x,y,z,h,pine}=trees[i];
    if(!Number.isFinite(x+y+z+h)||h<.2)continue;
    seed=(Math.imul(floor(x*113),73856093)^Math.imul(floor(z*131),19349663)^0x79af6e1d)>>>0;
    const near=abs(x)<(mobile?31:52)&&z>(mobile?-105:-117)&&z<42;
    const type=(pine?0:6)+(near?floor(r()*4):4+floor(r()*2));
    const obj=new T.Object3D();
    obj.position.set(x,y-.065,z);obj.rotation.y=r()*PI*2;
    const sy=h/(pine?10:10.35),sx=sy*span(.86,1.27);
    obj.scale.set(sx,sy,sx*span(.86,1.14));obj.updateMatrix();
    const tint=span(.74,1.24);
    bins[type].push([obj.matrix,new T.Color(tint,tint*span(.966,1.02),tint*span(.956,1.052))]);
  }
  bins.forEach((rows,k)=>{
    if(!rows.length)return;
    seed=0x56c389a+57893*k;
    let bark=batch(),crown=batch(),pine=k<6,near=k%6<4;
    if(pine)pineTree(bark,crown,near);else birchTree(bark,crown,near);
    if(village===scene)for(const [m] of rows)treeLimbs(m,crown.low||[]);
    const tag=(pine?'Spire spruce ':'White birch ')+k;
    instances(bark,rows,pine?spruceBark:birchBark,tag+' bark',near);
    instances(crown,rows,pine?greens:twigs,tag+' crown',near);
  });
  village.add(group);return group;
}


;

// The flight has its own terrain and lighting rig, so the walking view can
// retain the original photograph's focal length and geography.
let valleySet;
function laneAt(z){return 3.88*sin((z+71)*.042)+2.32*sin((z+48)*.076)-1.93}
function fieldHeight(x,z){
 const r=abs(x-laneAt(z));
 return .83*sin(x*.052+z*.017)+.44*cos(z*.073-.3)+.34*snowTemp(x*.037,z*.017)-.065*snowTemp(z*.18,x*.12)
    +.024*snowTemp(x*.39,z*.64)+.23*gauss((r-3.4)/.74)-.115*(1-sm(1.7,3.62,r))+.13*sm(5,22,r)
    +sm(-142,-248,z)*(10.8+3.5*cos(.062*x)+2*sin(z*.117)+4*snowTemp(x*.021,z*.023))+.028*max(0,-z-110);
}
function makeVillage(){
 let state=1981783;
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296),between=(a,b)=>mix(a,b,random());
 const village=new T.Scene(),plots=[],trees=[],beams=[],embers=[];
 const bg=scene.children.find(n=>n.isMesh&&n.renderOrder===-99).clone();bg.rotation.y=PI;village.add(bg);
 const light=new T.DirectionalLight(0xffb97c,3.5),sky=new T.HemisphereLight(0xb4cbff,0xa1b3d1,2.3);
 const direction=new V(-.89,.341,-.72).normalize();
 const side=renderMode?4096:touch?1536:2560;
 light.target.position.set(0,3,-43);light.position.copy(light.target.position).addScaledVector(direction,196);
 light.castShadow=true;light.shadow.mapSize.set(side,side);
 Object.assign(light.shadow.camera,{left:-130,right:130,bottom:-62,top:62,near:2,far:430});
 light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.000061;light.shadow.normalBias=.028;
 light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
 village.add(light,light.target,sky);
 // Create a single, irregular snowfield for lanes, gates, worn paths, troughs
 // and the blue contact shadows of the cabins. Co-ordinates are metres.
 const canvas=document.createElement('canvas'),mapSide=touch?1536:renderMode?4096:2560;
 canvas.width=canvas.height=mapSide;
 const k=canvas.getContext('2d',{alpha:false}),unit=mapSide/360;
 k.scale(unit,unit);k.translate(180,242);k.fillStyle='#fff';k.fillRect(-180,-242,360,360);
 k.lineJoin='round';k.lineCap='round';
 function track(points,width,alpha,col='#495477'){
  k.beginPath();for(const [x,z] of points)k.lineTo(x,z);
  k.strokeStyle=col;k.globalAlpha=alpha;k.lineWidth=width;k.stroke();k.globalAlpha=1;
 }
 function ao(x,z,w,d,a){
  k.save();k.translate(x,z);k.rotate(-a);
  k.fillStyle='#16203b';
  for(let j=0;j<10;j++){let edge=j*.239;
    k.globalAlpha=(1-j/11)*.144;k.beginPath();k.roundRect(-w*.5-edge,-d*.5-edge,w+2*edge,d+2*edge,.25+edge);k.fill()}
  k.restore()
 }
 function footpath(points,w){
   track(points,w+.59,.082);track(points,w,.168);track(points,w*.80,.084);
   for(let i=0;i<13;i++){
    const t=between(-.5,.5)*w;
    track(points.map(([x,z],j)=>[x-.1*sin(.4*j+i),z+t+.061*sin(j*1.2-i)]),between(.068,.15),between(.02,.12))
   }
 }
 const path=Array.from({length:360},(_,i)=>[laneAt(104-i),104-i]);
 track(path,6.14,.11);track(path,4.9,.09);track(path,4.17,.1);
 for(let j=0;j<66;j++){
  const y=between(-1.95,1.95);
  track(path.map(([x,z])=>[x+y+.14*sin(j+z*.155)+.035*sin(z*1.15+y)+.055*cos(z*.321+j*.73),z]),between(.054,.209),between(.025,.125))
 }
 for(let s of [-1,1])for(let j of [-1,1]){
  const tp=path.map(([x,z])=>[x+s*.79+.44*cos(z*.089)+j*.19+.13*sin(z*.25+j*.154),z]);
  track(tp,.21,.17);track(tp.map(([x,z])=>[x+.112,z]),.083,.32,'#fcfcff')
 }
 for(let z=57;z>-185;z-=.53){
  let x=laneAt(z)+2.09+.32*sin(z*.244)+(Math.round(z/.53)%2?.09:-.09);
  track([[x,z],[x+.025,z-.17]],.109,.49)
 }
 // A cluster of farms on each bank of the through-road, with changing
 // orientation, outbuildings and breaks where the cross-streets enter.
 const lanes=[32,-29,-102,-163];
 for(const z of lanes){
  const p=Array.from({length:110},(_,i)=>[i*2-108,z+.062*(i*2-108)+1.24*sin((i*2-108)*.08)]);
  footpath(p,3.84)
 }
 function addHome(x,z,w,d,a,small=false){
   const y=fieldHeight(x,z)-.1;
   const o={x,y,z,w,d,a,small,id:plots.length};plots.push(o);
   if(z>-72||z<-94)ao(x,z,w+.51,d+.52,a);
   const ex=x+sin(a)*d*.5,ez=z+cos(a)*d*.5;
   if(!small&&abs(x)<32){
    const tz=ez+1.6+between(-1,2),tx=laneAt(tz);
    footpath([[ex,ez],[ex+sin(a)*1.73,ez+cos(a)*1.73],[mix(ex,tx,.44),tz-.34],[tx,tz]],1.23);
   }
   return o
 }
 function rail(x,z,X,Z){
  if(abs(x)>77||z< -78||Z< -78||z>74)return;
  let n=Math.ceil(hypot(x-X,z-Z)/between(2.05,2.58)),last;
  for(let i=0;i<=n;i++){
   let t=i/n,b=mix(x,X,t)+between(-.052,.052),c=mix(z,Z,t)+between(-.052,.052);
   const h=fieldHeight(b,c),y=h+between(.76,1.15),lean=between(-.07,.07);
   beams.push([b,h-.15,c,b+lean,y,c+.02,.138,0],[b+lean,y,c+.02,b+lean,y+.072,c+.02,.169,1]);
   if(last){
    let [l,m,v]=last;
    for(const offset of [.18,.55]){
     beams.push([l,v-offset,m,b,y-offset,c,.105,0]);
     if(offset<.3)beams.push([l,v-offset+.078,m,b,y-offset+.078,c,.085,1]);
    }
   }
   last=[b,c,y]
  }
  track([[x,z],[X,Z]],.9,.15);track([[x,z],[X,Z]],.37,.21)
 }
 for(let side of [-1,1]){
   const bounds=[93,...lanes,-202];
   for(let i=1;i<bounds.length;i++){
    const z1=bounds[i-1],z0=bounds[i],n=Math.round((z1-z0)/20),dz=(z1-z0-5.7)/n;
    for(let j=0;j<n;j++){
     const mid=z0+2.87+(j+.5)*dz,z=mid+between(-1.28,1.28),bx=laneAt(mid);
     const fx=bx+side*between(13,16.6),front=random()<.4;
     const a=(front?-side*1.57:0)+between(-.194,.194);
     const w=between(6.9,9.18),d=between(9.45,min(dz-3.44,13.15));
     addHome(fx,z,w,d,a);
     const lo=mid-dz*.5,hi=mid+dz*.5;
     const left=laneAt(lo)+side*4.97,right=laneAt(hi)+side*4.92;
     const gate=clamp(z+(front?0:d*.5+1.19),lo+2,hi-1.44);
     rail(left,lo,laneAt(gate-.95)+side*4.83,gate-.95);
     rail(laneAt(gate+1.19)+side*4.87,gate+1.19,right,hi);
     if(random()<.85)rail(left,lo,fx+side*10,lo+between(-.39,.52));
     if(random()<.7)addHome(fx+side*between(11.69,13.4),mid+between(-3.84,3.84),between(4,5.71),between(5.42,7.17),a+between(-.13,.13),true);
    }
   }
   for(let col=0;col<5;col++){
    let x=side*(41+col*17.67);
    for(let z=-194+random()*17;z<79;z+=between(16.88,23.86)){
     if(random()<.12||col>3&&random()<.42)continue;
     const small=random()<.22;
     let xx=x+between(-2.14,2.14);
     addHome(xx,z,small?5.3:between(6.8,9.2),small?6.65:between(9.77,12.94),.23*sin(z*.054+col)+between(-.22,.22)+(random()<.32?1.571:0),small);
     if(col<2)rail(xx-side*8,z-8.5,xx+side*8,z-8.5)
    }
   }
 }
 const farSide=new T.Group();farSide.name='North bank beyond the bend';village.add(farSide);
 const flues=buildLodges(village,plots.filter(o=>o.z>-72));
 buildLodges(farSide,plots.filter(o=>o.z<=-72));
 function plant(x,z,h,pine){
   const Y=fieldHeight(x,z);
   if(abs(x-laneAt(z))<4.77&&z> -175)return;
   if(z< -25&&z> -90&&abs(x)<5.95)return;
   if(abs(x)<123&&z> -195){
    for(const p of plots){if(abs(p.z-z)>12||abs(p.x-x)>12)continue;
     let dx=x-p.x,dz=z-p.z;
     if(abs(dx*cos(p.a)-dz*sin(p.a))<p.w*.5+(pine?2.67:1.32)&&abs(dx*sin(p.a)+dz*cos(p.a))<p.d*.5+(pine?2.67:1.32))return}
   }
   if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<(pine?6.25:2.89)))return;
   trees.push({x,y:Y-.12,z,h,id:trees.length,pine});
   if(z> -172&&abs(x)<82)ao(x,z,pine?1.56:.41,pine?1.56:.41,0)
 }
 for(let s of [-1,1])for(let z=-174;z<68;z+=between(5.2,13.5)){
   plant(laneAt(z)+s*between(5.03,7),z,between(5.9,12.1),random()<.28)
 }
 for(let i=0;i<860;i++){
   let x=between(-91,91),z=between(-192,72),pine=random()<.38;
   plant(x,z,between(5.84,14.99),pine)
 }
 for(let i=0;i<700;i++){
   let x=between(-140,140),z=between(-249,-180)+14*sin(x*.073);
   plant(x,z,between(7,21),random()<.49)
 }
 buildVillageTrees(village,trees.filter(o=>o.z> -82));
 buildVillageTrees(farSide,trees.filter(o=>o.z<=-82));
 const poles=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),beams.length);
 const a1=new V(),a2=new V(),b1=new T.Object3D(),up=new V(0,1,0);
 for(let i=0;i<beams.length;i++){
  const [x,y,z,X,Y,Z,r,s]=beams[i];a1.set(x,y,z);a2.set(X,Y,Z);
  b1.position.lerpVectors(a1,a2,.5);b1.scale.set(r,a1.distanceTo(a2)+.02,r);
  b1.quaternion.setFromUnitVectors(up,a2.sub(a1).normalize());b1.updateMatrix();poles.setMatrixAt(i,b1.matrix);
  poles.setColorAt(i,new C(s?0xe1e6ef:0x674a37).multiplyScalar(between(.68,1.08)));
 }
 poles.castShadow=poles.receiveShadow=true;village.add(poles);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const geom=new T.PlaneGeometry(360,360,touch?284:512,touch?350:600);
 const attr=geom.attributes.position;
 for(let i=0;i<attr.count;i++){
   let x=attr.getX(i),z=-attr.getY(i)-62;
   attr.setXYZ(i,x,fieldHeight(x,z)-144*sm(-84,-109,z),z)
 }
 geom.computeVertexNormals();
 const mat=new T.MeshLambertMaterial({color:0xe6ebf6,map});
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 turf;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n turf=position;');
   s.fragmentShader='varying vec3 turf;\n'+noiseGL+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=turf.xz;
   float drifts=.33*(fb(p*.31)-.5)+.083*(gn(p*vec2(1.13,3.28))-.5)+.072*(gn(p*7.)-.5)+.05*(gn(p*23.)-.5);
   diffuseColor.rgb*=1.+drifts;
   `);
 };
 const ground=new T.Mesh(geom,mat);ground.receiveShadow=true;village.add(ground);
 // The remote northern bank fills high-angle establishing views.
 // Once it lies above the frustum, the wooded ridge continues the trail.
 const cap=new T.PlaneGeometry(360,160,200,124),loc=cap.attributes.position,tex=cap.attributes.uv;
 for(let j=0;j<loc.count;j++){
  const x=loc.getX(j),z=-loc.getY(j)-162;
  loc.setXYZ(j,x,fieldHeight(x,z)-.07,z);tex.setXY(j,.5+x/360,.5-(z+62)/360);
 }
 cap.computeVertexNormals();
 const bank=new T.Mesh(cap,mat);bank.receiveShadow=true;farSide.add(bank);
 const smoke=chimneyMist(village,flues,random);
 return {village,light,sky,direction,side,smoke,bg,plots,trees,farSide}
}
function chimneyMist(village,flues,random){
 // One draw call, with each wisp expanding as it clears the roof.
 const p=[],attr=[];
 for(const f of flues){
  if(abs(f.x)>75||f.z< -184||f.z>87||random()>.34&&abs(f.x)>17||random()<.22&&abs(f.x)>16)continue;
  const phase=random()*9.2;
  for(let j=0;j<34;j++){
   p.push(f.x,f.y,f.z);attr.push((j+random()*.48)/34,phase,.58+.38*random(),random()*2-1)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('flow',new T.Float32BufferAttribute(attr,4));
 const mat=new T.ShaderMaterial({uniforms:{tt:{value:0},night:u.night,warm:u.warm,rose:u.rose,px:{value:1080}},
  transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 flow;uniform float tt,px;varying float life,seed,wing;
    void main(){
     float s=flow.y,t=fract(flow.x+.139*tt+.2*s);life=t;seed=s;wing=flow.z;
     float height=(7.9+2.41*sin(s*5.))*t;
     vec3 loc=position+vec3(t*(.92+6.99*t)+(.76*sin(7.*t-1.26*tt+s)+.71*flow.w)*t,height+.42*t*sin(6.*flow.x+s),
                 t*(1.91*t+1.04*cos(6.*t-tt+s)+flow.w));
     vec4 pos=modelViewMatrix*vec4(loc,1.);gl_Position=projectionMatrix*pos;
     gl_PointSize=px*projectionMatrix[1][1]*(.34+3.25*t+3.41*t*t)*wing/max(1.,-pos.z);
    }`,
  fragmentShader:`varying float life,seed,wing;uniform float night,warm,rose,tt;
    ${noiseGL}
    void main(){
     vec2 q=gl_PointCoord-.5;
     float val=fb(q*6.+vec2(3.*seed,.45*tt-life));
     float profile=1.-smoothstep(.016,.50,length(q)+.16*(val-.5));
     float a=smoothstep(.0,.06,life)*(1.-smoothstep(.02,1.,life));
     vec3 col=mix(vec3(.67,.72,.83),vec3(.812,.836,.889),warm+rose);
     gl_FragColor=vec4(mix(col,vec3(.16,.24,.40),night),.104*profile*profile*a*(.4+val)*wing);
    }`});
 const obj=new T.Points(geo,mat);obj.frustumCulled=false;obj.renderOrder=8;village.add(obj);return mat.uniforms
}

function renderHamlet(un){
 if(!valleySet)valleySet=makeVillage();
 const {village,light,sky,direction,side,smoke,bg}=valleySet;
 const n=u.night.value,w=u.warm.value,h=u.haze.value,s=u.sunny.value,r=u.rose.value;
 const l=lighting;
 valleySet.farSide.visible=un.tripTime.value<2.78;
 bg.position.set(cam.position.x,cam.position.y-16,cam.position.z).lerp(overlook,sm(3.1,5.65,un.tripTime.value));
 const t=un.filmClock.value;
 sky.color.setRGB(.454-.105*w-.034*r-.36*n,.591-.08*w-.096*r-.41*n,.899-.065*s-.41*n);
 sky.groundColor.setRGB(.366-.25*n,.412-.27*n,.603-.29*n);
 sky.intensity=2.13-.87*n+.37*h;
 light.color.setRGB(1.-.59*n,.492+.191*s+.215*h-.193*r+.18*n,.219+.18*s+.354*h+.104*r+.62*n);
 light.intensity=3.97*w+3.49*s+.47*h+1.83*r+.41*n;
 smoke.tt.value=t;smoke.px.value=renderer.domElement.height*.5;
 renderer.render(village,cam);
 un.cabinDepth.value=light.shadow.map.texture;un.cabinSun.value=light.shadow.matrix;
}

const hamletGL=`
uniform mat4 cabinSun;uniform sampler2D cabinDepth;uniform vec3 localOffset;
float passage(vec3 p){
 vec3 m=(cabinSun*vec4(p,1.)).xyz;
 if(m.x<=0.||m.x>=1.||m.y<=0.||m.y>=1.)return 1.;
 vec4 val=texture2D(cabinDepth,m.xy);
 float depth=dot(val,vec4(.0000000596,.0000152588,.00390625,1.))*.99609375;
 return smoothstep(m.z-.00124,m.z+.00055,depth);
}
float airLayer(vec3 P,float t){
 vec3 c=P-vec3(.78*t,.0,.31*t);
 vec3 d=c*vec3(.079,.145,.115);
 float textureFog=billow(d+vec3(.22*sin(.36*c.z),.19*sin(.51*c.x),.0));
 float band=c.z+.39*c.x+2.72*sin(.12*c.x)+2.3*textureFog;
 float dip=1.37*sin(.103*c.z+.132*c.x)+.74*cos(.29*c.x-.18*c.z);
 float y=c.y+dip+textureFog*2.7;
 float farBank=bell((y-9.6-1.7*dip)/5.3)*smoothstep(43.,142.,-c.z)*.0108;
 float ribbon=bell((band+13.6)/9.05)*bell((y-24.8+1.91*dip)/5.81)*.123;
 float stream=bell((c.z-.34*c.x+34.5+textureFog*5.)/6.1)*bell((y-12.4)/3.24)*.044;
 float blue=bell((y-4.9)/3.23)*(.0048+.0048*sin(.113*c.x+.126*c.z+.4));
 float patches=bell((band-37.)/8.5)*bell((y-11.62)/4.27)*.025;
 float cover=smoothstep(-.57,.43,textureFog+.096*sin(.26*c.x+.274*c.z));
 return (farBank+stream+blue+patches+ribbon)*(.12+cover*1.23)*(.886*morning+1.39*airMoisture+.45*roseVeil+.18*gold+.15*n+.084);
}
vec3 hamletAir(vec3 raw,float dz){
 vec3 origin=eyeAt*vec3(-1.,1.,-1.)+localOffset;
 vec3 ray=(eyeRay*vec4(v*2.-1.,1.,1.)).xyz;
 float slant=length(ray);ray/=slant;ray.xz*=-1.;
 float hit=min(350.,slant/max(.0001,dz));
 float m0=0.,m1=min(176.,hit);
 bool bg=dz<.0003;
 if(abs(ray.y)>.0001){
   float d0=(-2.65-origin.y)/ray.y,d1=(46.-origin.y)/ray.y;
   m0=max(0.,min(d0,d1));m1=min(m1,max(d0,d1));
 }
 float nearGlow=max(0.,dot(ray,solar));
 vec3 ambient=mix(vec3(.214,.327,.564),vec3(.039,.079,.199),n)+vec3(.19,.16,.102)*airMoisture;
 vec3 warm=vec3(1.32,.722,.313)*morning+vec3(.706,.632,.49)*gold+vec3(1.14,.369,.386)*roseVeil;
 vec3 fogColor=vec3(0.);float trans=1.;
 if(m1>m0){
  const int N=${renderMode?52:touch?17:26};
  float ds=(m1-m0)/float(N);
  float dist=m0+(.09+.82*jitter(gl_FragCoord.xy))*ds;
  float sun=pow(nearGlow,5.);
  for(int i=0;i<N;i++){
   vec3 p=origin+ray*dist;
   float den=airLayer(p,tripTime-3.8);
   if(den>.00005){
    float vis=passage(p);
    float above=smoothstep(3.7,16.,p.y);
    float tr=exp(-ds*den);
    vec3 l=ambient*(.56+.29*above+.26*vis)+warm*(.078+.92*vis)*(.262+.195*above+.58*sun);
    fogColor+=trans*(1.-tr)*l;
    trans*=tr;if(trans<.016)break;
   }
   dist+=ds;
  }
 }
 if(!bg){
  float depthAir=1.-exp(-pow(max(.0001,hit)*(.00311+.0027*airMoisture),1.61));
  vec3 far=mix(vec3(.302,.392,.596)+vec3(.117,.033,.001)*morning,vec3(.065,.108,.233),n);
  raw=mix(raw,far,depthAir*.86);
  raw*=1.+.032*morning;
 }
 vec3 combined=fogColor+raw*trans;
 combined+=nearGlow*nearGlow*nearGlow*nearGlow*warm*.061;
 combined=pow(max(vec3(.00001),combined),vec3(1.+.122*morning))*vec3(1.058,1.027,1.005);
 vec3 extra=max(vec3(0.),combined-.78);
 return min(combined,vec3(.78))+.22*(1.-exp(-extra/.22));
}`;


;

// The two terrain tiles have different local origins. They use one projection
// and one depth attachment. The rising slope hides the edge of the village.
const overlook=new T.Vector3(-1.8,37,-119);
const invertHill=new T.Vector3(-1,1,-1);
const upstream=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
const flightIn=4.80,flightLength=10,goingHome=flightIn+flightLength;
const landingX=.68,landingZ=8.55,landingPitch=.014,landingFov=64;
function onApproach(un){
 const t=un.tripTime.value;
 if(t<7.77){
   const pos=cam.position.clone(),rot=cam.quaternion.clone();
   cam.position.multiply(invertHill).add(overlook);cam.quaternion.premultiply(upstream);
   cam.updateMatrixWorld();renderHamlet(un);
   cam.position.copy(pos);cam.quaternion.copy(rot);cam.updateMatrixWorld();
 }
 if(t>=2.78){
   const shared=t<7.77;
   const skyLayer=scene.children.find(o=>o.renderOrder===-99);
   const oldClear=renderer.autoClear;
   if(shared){renderer.autoClear=false;skyLayer.visible=false}
   renderer.render(scene,cam);
   renderer.autoClear=oldClear;skyLayer.visible=true;
 }
}
function slopeView(t){
 // Eye saccades lead the head a little. The horizon rolls with the head,
 // not with the placement of the foot. Negative yaw looks to the right.
 const m=(a,b)=>sm(a,b,t);
 const left=m(14.91,15.88)-m(16.15,17.58);
 const right=m(16.32,17.55)-m(17.70,18.51);
 const left2=m(20.18,21.91)-m(22.24,24.63);
 const right2=m(22.84,25.39)-m(26.87,29.57);
 const horizon=.011*sin((t-15.)*4.2)+.008*sin((t-14.6)*1.77);
 const neck=.018*(m(15.05,15.95)-m(16.16,17.4))-.019*(m(16.51,17.63)-m(17.78,18.63));
 const ease=m(14.8,15.32)*(1-m(30.14,31.66));
 return {yaw:.118*left-.131*right+.072*left2-.056*right2+ease*horizon*.54,
   pitch:.072*left+.034*right+.006*ease*sin((t-15)*2.75),
   roll:neck+.012*left2-.014*right2+.0045*ease*sin((t-15.52)*3.78)}
}

// Spruces rooted on the face below the lookout. The uppermost tips remain
// below the line from the viewing ledge to the cabins in the valley.
function uphillTrees(){
 let r=0x95aa35;const rand=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
 const stems=[];
 for(let i=0;i<2380;i++){
   const x=(rand()-.5)*95,z=-8.6-29.5*rand(),y=heightAt(x,z);
   const top=1.43-.396*hypot(x*.84,z-3.1)-4.7*rand()+.8*sin(x*.75+z*.23);
   const h=min(top-y,4.2+rand()*16.83);
   if(h<1.61||Math.abs(x)<3&&z<-33||stems.some(t=>(x-t.x)**2+(z-t.z)**2<4.94))continue;
   stems.push({x,y:y-.24,z,h,pine:rand()>.15,id:stems.length});
 }
 for(let i=0;i<850;i++){
  const x=rand()*36-18,z=-4.55-12.2*rand(),y=heightAt(x,z);
  const target=.92-.354*hypot(x*.71,z-3.1)+.47*cos(.86*x)-rand()*1.04;
  const h=min(target-y,1.8+rand()*4.5);
  if(h<.55||stems.some(t=>(x-t.x)**2+(z-t.z)**2<1.44))continue;
  stems.push({x,y:y-.11,z,h,pine:rand()>.38,id:stems.length});
 }
 const grove=buildVillageTrees(scene,stems.filter(t=>{
   if(!t.pine || hypot(t.x,t.z-4)>12.)return true;
   closeRoots.push([t.x,t.y,t.z,t.h]);return false;
 }));
 installConifers(wood);
 grove.name='Spruce stairs below the viewpoint';
 grove.userData.stems=stems;
 const backdrop=wood.getObjectByName('Downhill spruce canopy');
 if(backdrop)backdrop.visible=false;
 snowBarrier();
}
const grainURI=inlineResource(79);
const coniferIce={"pine-full":inlineResource(80)};
// Replace the original low-resolution snow sheets with closed volumes.
function packedSnow(str){
 const data=unpack.bytes(str);
 const raw=data.buffer,[nv,nf]=new Uint32Array(raw,0,2);
 const xyz=new Int16Array(raw,8,nv*3),normals=new Int8Array(raw,8+nv*6,nv*3);
 const ao=new Uint8Array(raw,8+nv*9,nv),indices=new Uint16Array(raw,8+nv*10,nf*3);
 const position=new Float32Array(nv*3),color=new Float32Array(nv*3),uv=new Float32Array(nv*2);
 for(let j=0;j<position.length;j++)position[j]=xyz[j]/2000.;
 for(let j=0;j<nv;j++){
   uv[2*j]=.76*position[3*j]+.63*position[3*j+1];
   uv[2*j+1]=.86*position[3*j+2]-.44*position[3*j+1];
   const v=ao[j]/255.;
   color[3*j]=color[3*j+1]=color[3*j+2]=v;
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(position,3));
 geo.setAttribute('normal',new T.BufferAttribute(normals,3,true));
 geo.setAttribute('color',new T.BufferAttribute(color,3));
 geo.setAttribute('uv',new T.BufferAttribute(uv,2));
 geo.setIndex(new T.BufferAttribute(indices,1));
 geo.computeBoundingSphere();return geo;
}

// Standalone tree and rail meshes. Data, maps and code live in the same file.
// CC0 1.0 • https://tevy.dev/models/snowy-spruce and /models/snowy-pine
// CC0 1.0 • https://mint.gg/free-3d-models/wooden-post-and-rail-fence
const closeAssets={},closeRoots=[];
async function decodeCloseObjects(models){
  const lumber=new Image();
  lumber.src=await grainURI;await lumber.decode();
  coniferIce["pine-full"]=await coniferIce["pine-full"];
  const oak=new T.Texture(lumber);oak.wrapS=oak.wrapT=T.RepeatWrapping;
  oak.anisotropy=8;oak.flipY=false;oak.needsUpdate=true;closeAssets.detail=oak;renderer.initTexture(oak);
  await Promise.all(Object.entries(models).map(async ([id,b64])=>{
    const block=await unpack.block(b64);
    const header=new DataView(block.buffer),end=20+header.getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(block.subarray(20,end)));
    const offset=i=>end+8+(gltf.bufferViews[i].byteOffset||0);
    const atlas=await Promise.all(gltf.images.map(async row=>{
      const k=row.bufferView,start=offset(k);
      const im=new Image(),bytes=block.subarray(start,start+gltf.bufferViews[k].byteLength);
      const url=URL.createObjectURL(new Blob([bytes],{type:row.mimeType}));
      try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
      const t=new T.Texture(im);
      t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=id==='rail'?8:4;
      t.needsUpdate=true;
      return t;
    }));
    const get=(info,color=false)=>{
      if(!info)return null;
      const tex=atlas[gltf.textures[info.index].source];
      if(color)tex.colorSpace=T.SRGBColorSpace;
      return tex;
    };
    const view=k=>{
      const a=gltf.accessors[k],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
      const ArrayType={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
      // Retaining a view of the whole GLB would also keep its embedded image bytes.
      return new T.BufferAttribute(new ArrayType(block.buffer,offset(a.bufferView)+(a.byteOffset||0),n*a.count).slice(),n);
    };
    const parts=[];
    for(const mesh of gltf.meshes)for(const pr of mesh.primitives){
      const m=gltf.materials[pr.material],p=m.pbrMetallicRoughness;
      const g=new T.BufferGeometry();
      for(const [key,name] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',COLOR_0:'color'})){
        if(key in pr.attributes)g.setAttribute(name,view(pr.attributes[key]));
      }
      g.setIndex(view(pr.indices));g.computeBoundingBox();g.computeBoundingSphere();
      const surface={map:get(p.baseColorTexture,true),normalMap:get(m.normalTexture),orm:get(p.metallicRoughnessTexture)};
      parts.push({geometry:g,tag:mesh.name||id,surface,base:p.baseColorFactor||[1,1,1,1]});
    }
    closeAssets[id]=parts;
  }));
}
// Accumulated snow receives the same sun, sky and mist as the ground.
// Diffuse transmission keeps the thin edges cool in the shade.
function driftMaterial(branch,part){
 const mat=new T.MeshStandardMaterial({
   roughness:.97,metalness:0,side:T.DoubleSide,vertexColors:true,
   map:part?.surface.map||null,normalMap:part?.surface.normalMap||null,
   normalScale:new T.Vector2(.28,.28)
 });
 mat.customProgramCacheKey=()=>branch?'branchIce':'timberIce';
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{grainMap:u.snowGrain,hazeLevel:u.haze,snowFill:u.groundShade,groundLight:u.snowTint});
   s.vertexShader='varying vec3 icePlace;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 localIce=vec4(position,1.);
    #ifdef USE_INSTANCING
       localIce=instanceMatrix*localIce;
    #endif
    icePlace=(modelMatrix*localIce).xyz;
   `);
   s.fragmentShader='uniform sampler2D grainMap; uniform float hazeLevel; uniform vec3 snowFill,groundLight; varying vec3 icePlace;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 grainPoint=icePlace.xz+icePlace.y*vec2(.437,-.716);
    float powder=texture2D(grainMap,grainPoint*.396).b-.5;
    float textureFlake=texture2D(grainMap,grainPoint*2.33).b-.5;
    float upNormal=inverseTransformDirection(normal,viewMatrix).y;
    vec3 reflected=pow(mix(snowFill,groundLight,.24+.22*upNormal),vec3(2.2));
    vec3 scatter=reflected*diffuseColor.rgb;
    outgoingLight=mix(outgoingLight,scatter,${branch?'.267':'.419'});
    outgoingLight*=${branch?'mix(vec3(.90,1.,1.13),vec3(1.04,1.032,.935),smoothstep(.20,.62,dot(outgoingLight,vec3(.2126,.7152,.0722))))':'vec3(1.057,1.025,1.0)'}*(1.+.103*powder+.059*textureFlake);
    outgoingLight+=vec3(.018,.026,.049)*diffuseColor.rgb;
    outgoingLight*=1.+.17*powder+.116*textureFlake;
    #include <opaque_fragment>
   `);
 };
 return mat;
}
function installConifers(parent){
 const sets=new Map(),counts={pine:0,spruce:0};
 for(const [x,y,z,h] of closeRoots){
   const key=sin(x*218.311+z*17.324)*1879.3;
   const t=key-floor(key);
   const pine=h>6.6 && (x<-9.5||x>10||z>12.1) && t<.435;
   const model=pine?'pine':'spruce';
   const scale=h/(pine?12.514:10.127);
   const width=scale*(pine?.83:((Math.abs(x)>7 && z<8)?.79:.80))*(.9+.20*t);
   const tree=new T.Object3D();
   tree.position.set(x,y-.037,z);
   tree.rotation.set(.021*cos(51*t),2*PI*t+(x===9.85?1.25:x===-8.38?1.67:0),.028*sin(129*t),'YXZ');
   tree.scale.set(width,scale,width*(1+.092*cos(71*t)));tree.updateMatrix();
   const kind=pine?-1:spruceKind(x,z,h);let keyGroup=model+((z<0&&h<5)?'down':(z>9?'back':x<0?'left':'right'))+(pine?'':kind);
   if(!sets.has(keyGroup))sets.set(keyGroup,{model,kind,rows:[]});
   treeLimbs(tree.matrix,modelLimbs(pine?model:'spruce'+kind));
   sets.get(keyGroup).rows.push([tree.matrix,t]);counts[model]++;
 }
 for(const [model,height] of [['spruce',10.127],['pine',12.514]]){
   for(const part of closeAssets[model]){
     const {tag,surface,base}=part;
     const green=tag==='needles',ice=tag==='snow';
     const grown=model==='spruce'&&tag!=='trunk';if(grown&&part!==closeAssets.spruce.find(p=>p.tag===tag))continue;
     const g=ice&&!grown?packedSnow(coniferIce[model+'-full']):part.geometry,thin=g;
     const attr=g.attributes.position,color=g.attributes.color;
     // Keep the original painted occlusion and darken boughs sheltered by
     // the higher branches, leaving bright powder on the exposed tips.
     if(!grown)for(let i=0;i<attr.count;i++){
       const v=attr.getY(i)/height,r=hypot(attr.getX(i),attr.getZ(i));
       const exposed=sat(r/(model==='spruce'?max(.33,2.46*(1.-v)+.25):3.18));
       const light=ice?(1.02+.17*exposed+.06*v):green?(1.19+.89*exposed):1.17;
       const factor=ice?(.056+.80*color.getX(i))*light:light*color.getX(i);
       color.setXYZ(i,factor,factor,factor);
     }
     const mat=ice?driftMaterial(true,part):new T.MeshStandardMaterial({
       map:surface.map,normalMap:surface.normalMap,normalScale:new T.Vector2(.68,.68),
       vertexColors:true,side:green?T.DoubleSide:T.FrontSide,
       alphaTest:green?.415:0,roughness:green?.83:.95,metalness:0,
       color:green?new C(.85,.95,1.1):new C(...base.slice(0,3))
     });
     if(green){
       mat.onBeforeCompile=s=>{
          s.uniforms.dusted={value:u.snowGrain.value};
          s.vertexShader='varying vec3 bud;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbud=position;');
          s.fragmentShader='varying vec3 bud;uniform sampler2D dusted;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
            outgoingLight+=vec3(.004,.009,.013)+diffuseColor.rgb*vec3(.16,.19,.26);
            vec3 pineN=inverseTransformDirection(normal,viewMatrix);
            float frostTip=smoothstep(.16,.9,pineN.y);
            vec3 budN=abs(cross(dFdx(bud),dFdy(bud)));vec2 mossUV=budN.y>=max(budN.x,budN.z)?bud.xz:budN.x>budN.z?bud.zy:bud.xy;
            float dust=texture2D(dusted,mossUV*.207).b;
            float flakes=texture2D(dusted,mossUV*.72).b;
            float flecks=smoothstep(.508,.747,.66*dust+.34*flakes+.073*frostTip);
            float rims=smoothstep(.19,.77,abs(pineN.y));
            outgoingLight+=vec3(.116,.146,.188)*rims*(.04+.95*flecks);
            outgoingLight+=vec3(.206,.253,.344)*flecks*flecks;
            #include <opaque_fragment>
          `);
       };
     }
     for(const [name,set] of sets){
       if(set.model!==model)continue;
       const close=name.endsWith('left')||name.endsWith('right');
       const obj=new T.InstancedMesh(grown?(/(left|right)/.test(name)?lechTrees.deck:lechTrees.grown)[set.kind][tag]:close&&!touch?g:thin,mat,set.rows.length);
       set.rows.forEach(([matrix,t],i)=>{
         const value=ice?.87+.18*t:.8+.31*t;
         obj.setMatrixAt(i,matrix);obj.setColorAt(i,new C(value,value,value));
       });
       obj.name='Lech '+name+' '+tag;obj.computeBoundingSphere();
       obj.receiveShadow=true;obj.castShadow=true;parent.add(obj);
     }
   }
 }
 parent.userData.installedTrees=counts;
}

// Split the Mint asset at a timber section and join the through-rails
// into a shared post, without overlaying a second post at the joints.
const railPath=[[2.6,8.26],[4.44,8],[6.12,7.54],[6.25,5.43],[6.38,3.24],[6.52,1.18],[6.72,-.97]];
function snowBarrier(){
 const {geometry:src,surface}=closeAssets.rail[0];
 const g=new T.Group();g.name='Timber snow guard';
 const weathered=new T.MeshStandardMaterial({
   color:new C(.682,.576,.49),roughness:.99,metalness:.72,map:surface.map,
   normalMap:surface.normalMap,normalScale:new T.Vector2(1.14,1.14),
   aoMap:surface.orm,aoMapIntensity:.79,metalnessMap:surface.orm,roughnessMap:surface.orm,
 });
 weathered.onBeforeCompile=shader=>{
   shader.uniforms.firBoard={value:closeAssets.detail};
   shader.vertexShader='attribute vec3 timber; varying vec3 railCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrailCoord=timber;');
   shader.fragmentShader='varying vec3 railCoord; uniform sampler2D firBoard;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec3 scanned=texture2D(firBoard,railCoord.xy).rgb;
     float pattern=clamp((dot(scanned,vec3(.265,.62,.115))-.252)*6.25+1.04,.27,2.17);
     float patina=smoothstep(.033,.108,diffuseColor.r);
     diffuseColor.rgb*=mix(vec3(1.),pattern*vec3(1.,.978,.939),patina)*railCoord.z;
     diffuseColor.rgb+=vec3(.009,.013,.02)*(1.-patina);
   `);
 };
 // Metal hardware in relief catches the cold skylight on each iron strap.
 const hardware=[];
 function pin(x,y,z,nx,nz,phase){
   const up=new V(0,1,0),axis=new V(nx,0,nz);
   const item=new T.Object3D();
   item.quaternion.setFromUnitVectors(up,axis);
   item.rotateY(phase);
   for(const [size,depth,d,kind] of [[.039,.012,.144,0],[.026,.024,.157,1],[.015,.005,.169,0]]){
     item.position.set(x+nx*d,y,z+nz*d);item.scale.set(size,depth,size);item.updateMatrix();
     hardware.push([item.matrix.clone(),kind]);
   }
 }
 const pile={p:[],c:[],ix:[]};
 const put=(x,y,z,tone)=>{
   pile.p.push(x,y,z);pile.c.push(tone,tone,tone);return pile.p.length/3-1;
 };
 function bridge(idx,a,b,c,d){idx.push(a,b,d,d,b,c)}
 function cap(x,y,z,w,d,seed){
   const n=44,k=13;
   for(let i=0;i<=k;i++){
     const t=i/k,phi=-.563+2.112*t;
     for(let j=0;j<n;j++){
       const theta=j*2*PI/n,cr=cos(theta),sr=sin(theta);
       const a=Math.sign(cr)*pow(abs(cr),.61),b=Math.sign(sr)*pow(abs(sr),.59);
       const ripple=.062*sin(3*theta+seed)+.041*sin(7*theta+.31*seed)+.023*cos(11*theta-seed*.59);
       const spread=(1.+.89*ripple)*pow(cos(phi),.89);
       const X=x+w*a*spread+.009*sin(phi+seed),Z=z+d*b*spread;
       const Y=y;
       const roof=.080+.015*sin(seed*.41);
       const drift=roof*sin(phi)+.012*sin(.73*seed+Z*19)*cos(X*17.4)+.003*sin(47.*X+seed+13.*Z);
       const idx=put(X,Y+drift+roof*ripple*1.08*cos(phi)*cos(phi),Z,.64+.36*sm(.04,.73,t));
       const next=j===n-1?idx-n+1:idx+1;
       if(i)bridge(pile.ix,idx-n,idx,next,next-n);
     }
   }
   const top=put(x+.009*sin(PI*.5+seed),y+(.080+.015*sin(seed*.41))+.012*sin(.73*seed+z*19)*cos(x*17.4)+.003*sin(47*x+seed+13*z),z,1);
   for(let j=0;j<n;j++)pile.ix.push(top,top-n+((j+1)%n),top-n+j);
 }

 for(const side of [-1,1]){
   const pts=railPath.map(([dx,z],i)=>{
     const x=side*dx,y=heightAt(x,z),top=y+.897+.046*sin(i*11+side);
     const s=i+36*side;
     cap(x,top-.014,z,.136,.154,s);

     return new V(x,top,z);
   });
   for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=hypot(dx,dz);
     const tx=dx/len,tz=dz/len,nx=side*tz,nz=-side*tx;
     const phase=i*8.08+side*32,sy=.901+.01*cos(phase),sz=.865;
     const floorAt=t=>mix(a.y,b.y,t)-.60*sy;
     for(const yy of [.294,-.311]){
       pin(b.x-tx*.007,floorAt(1)+sy*yy,b.z-tz*.007,nx,nz,phase+yy);
       if(i===1)pin(a.x+tx*.007,floorAt(0)+sy*yy,a.z+tz*.007,nx,nz,phase-yy);
     }
     const pos=src.attributes.position,normal=src.attributes.normal;
     const span=.777,far=.777,geo=new T.BufferGeometry();
     const coords=new Float32Array(pos.count*3),norm=new Float32Array(pos.count*3);
     const colors=new Float32Array(pos.count*3),timber=new Float32Array(pos.count*3);
     const stretch=(len-(i===1?.39:.195))/(i===1?1.164:1.099);
     const tone=.91+.081*sin(phase);
     for(let j=0;j<pos.count;j++){
       const u=-side*pos.getX(j),v=(pos.getZ(j)+.024)*sz;
       // Scale only the unsupported portion of the beam.
       const d=u>.582?len+(u-far):i===1&&u<-.582?u+span:len-.195+(u-.582)*stretch;
       const t=clamp(d/len,0,1);
       const y=floorAt(t)+pos.getY(j)*sy;
       coords[3*j]=a.x+tx*d+nx*v;coords[3*j+1]=y;coords[3*j+2]=a.z+tz*d+nz*v;
       const X=-side*normal.getX(j),Y=normal.getY(j),Z=normal.getZ(j);
       norm[3*j]=X*tx+Z*nx;norm[3*j+1]=Y;norm[3*j+2]=X*tz+Z*nz;
       const ao=tone*(.63+.37*sm(-.494,-.245,pos.getY(j)));
       const yy=pos.getY(j);
       const pick=(s,k)=>.116+.112*((s+k*3+side+12)%7);
       const post=(u>.644 || (i===1&&u<-.641));
       const level=yy>.14?0:yy<-.159?2:1;
       const across=post?clamp((u>0?u-.776:u+.776)*.369+.11*v,-.049,.049):(yy-[.285,-.009,-.302][level])*.66+.08*v;
       const panel=post?pick(i,u>0?1:2):pick(i+1,level);
       timber[3*j]=panel+clamp(across,-.049,.049);
       timber[3*j+1]=(post?yy*.53:d*.422)+.34*i+.142*level*(post?0:1);
       const ledge=post?sm(.45,.38,yy):sm(.01,.06,[.352,.05,-.241][level]-yy);
       const joint=post?1.:sm(.071,.245,min(abs(d),abs(d-len)));
       timber[3*j+2]=(.76+.24*ledge)*(.69+.31*joint);
       colors[3*j]=ao;colors[3*j+1]=ao;colors[3*j+2]=ao;
     }
     const indices=[],ix=src.index.array;
     for(let j=0;j<ix.length;j+=3){
       if(i>1 && (side*pos.getX(ix[j])>.57 || side*pos.getX(ix[j+1])>.57 || side*pos.getX(ix[j+2])>.57))continue;
       indices.push(ix[j],ix[j+1],ix[j+2]);
     }
     geo.setAttribute('position',new T.BufferAttribute(coords,3));
     geo.setAttribute('normal',new T.BufferAttribute(norm,3));
     geo.setAttribute('uv',src.attributes.uv);
     geo.setAttribute('timber',new T.BufferAttribute(timber,3));
     geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(indices);
     const plank=new T.Mesh(geo,weathered);
     plank.name='Mint • post and rail '+side+' / '+i;
     plank.castShadow=plank.receiveShadow=true;
     g.add(plank);
     // The top rail catches the most snowfall. Lower beams are sheltered.
     for(const [layer,high,amount] of [[0,.352,.053],[1,.05,.032],[2,-.241,.023]]){
       const slices=68,rings=14,stage=phase+12*layer;
       for(let j=0;j<=slices;j++){
         const t=j/slices,along=t*len;
         const lie=.87+.12*sin(8.12*along+stage)+.097*sin(23.95*along-stage)+.046*cos(61*along+phase);
         const cover=layer===0?.93:.61+.47*sm(-.91,.83,sin(along*5.21+stage)+.47*cos(16*along+stage)+.4-layer*.15);
         const edge=.45+.55*sm(0,.083,min(t,1.-t));
         const rise=amount*lie*cover*edge;
         const width=(.028+rise*.42)*(.72+.28*lie);
         const mid=floorAt(t)+high*sy-.0028;
         for(let k=0;k<=rings;k++){
           const q=k/rings,phi=(q-.5)*4.21;
           const v=.014+.0042*sin(14*along+stage)+(width+.003*sin(33*along+stage))*sin(phi);
           const variation=.0026*cos(77.92*along+phi*4.5+stage)+.0033*sin(41.9*along+3.12*phi);
           const y=mid+rise*cos(phi)+variation-.013*sm(1.25,2.10,abs(phi));
           const tint=.55+.45*sm(-.27,.65,cos(phi));
           const idx=put(a.x+tx*along+nx*v,y,a.z+tz*along+nz*v,tint);
           if(k&&j){
             const old=idx-rings-1;
             if(side>0)bridge(pile.ix,old-1,idx-1,idx,old);
             else bridge(pile.ix,old-1,old,idx,idx-1);
           }
         }
       }
     }
   }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pile.p,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(pile.c,3));
 geometry.setIndex(pile.ix);geometry.computeVertexNormals();
 pile.p.length=pile.c.length=pile.ix.length=0;
 const cover=new T.Mesh(geometry,driftMaterial(false));
 cover.name='Wind-deposited powder';cover.castShadow=cover.receiveShadow=true;
 g.add(cover);
 for(const kind of [0,1]){
   const rows=hardware.filter(row=>row[1]===kind);
   const metal=new T.MeshStandardMaterial({color:kind?0x908e85:0x625d55,roughness:.67,metalness:.36});
   const bolts=new T.InstancedMesh(new T.CylinderGeometry(.93,1,1,kind?6:20),metal,rows.length);
   bolts.name=kind?'Weathered bolt heads':'Dark washers';
   rows.forEach(([matrix],i)=>bolts.setMatrixAt(i,matrix));
   bolts.receiveShadow=true;bolts.castShadow=true;g.add(bolts);
 }
 scene.add(g);
}

// The end posts leave an opening at the trailhead.
function timberGate(p,x,z){
 const x1=abs(x),s=x<0?-1:1;
 if(x1>2.34&&z>7.94-(x1-2.57)*.19){
   if(abs(p.x)<=2.34&&p.z>7.96)x=s*2.34;
   else z=7.94-(x1-2.57)*.19;
 }
 if(z>4.6&&abs(x)>5.8)x=s*5.8;
 return [x,z]
}


;

// One continuous camera in village coordinates, crossing onto the overlook
// before braking at eye height. t, E, up, S, pitch, yaw, roll, field of view.
const waypoints=[
 [-1,33,101,67,-43,17,0,58],
 [0,24,91,54,-51.75,21,1,64],
 [1.3,8,72,35,-63,25,7,66],
 [2.8,-11.2,44,10,-72,7,2,68],
 [3.95,-16.67,24,-12,-53,-19,-9,70],
 [5.03,-8.3,13.4,-33,-29,-25,-5,72],
 [5.88,-.45,11.25,-52,-4,-3.4,4,69],
 [6.52,-.14,19.55,-70.2,19,3.3,3.2,68],
 [7.05,-1.42,32.17,-87.13,24.3,2.6,-1.8,66],
 [7.55,-2.87,40.01,-102.42,10.8,-2.6,-3.2,68],
 [7.97,-3.26,42.30,-113.31,-6.78,-16.55,-2.6,70],
 [8.39,-3.42,41.44,-119.35,-13.55,-51.6,-5.3,72],
 [8.80,-2.16,40.49,-122.36,-14.17,-101.72,-4.75,72],
 [9.26,-1.64,39.73,-122.33,-12.56,-152.7,-2.27,67],
 [9.69,-2.22,38.82,-120.97,-7.31,-176.31,.22,59.67],
 [10,-2.48,38.61,-120.53,-5.84417,-180,0,57.5],
 [10.5,-2.48,38.61,-120.53,-5.84417,-180,0,57.5]
];
function flightPath(s){
 const P=waypoints;let i=1,last=P.length-2;
 while(i<last-1&&s>P[i+1][0])i++;
 const a=P[i-1],b=P[i],c=P[i+1],d=P[i+2],dur=c[0]-b[0],t=sat((s-b[0])/dur),m=t*t*(3-2*t);
 const f=k=>mix(b[k],c[k],m)+t*(1-t)*dur*((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(i===last-1?0:(d[k]-b[k])/(d[0]-b[0])));
 cam.position.set(f(1),f(2),f(3)).sub(overlook).multiply(invertHill);
 const dk=sm(8.85,10,s);
 cam.position.y+=dk*heightAt(landingX,landingZ);
 cam.position.z+=(landingZ-1.53)*sm(6.72,9.96,s);
 cam.rotation.set(f(4)*PI/180+.116*sm(8.81,10,s)+.08*(sm(5.1,6.28,s)-sm(6.53,7.3,s)),PI+f(5)*PI/180,f(6)*PI/180,'YXZ');
 cam.fov=wideFov((f(7)+6.5*sm(8.87,10,s))*mix(.76-.15*(sm(4.9,6.21,s)-sm(6.6,7.85,s)),1,sm(7.05,9.76,s)));
 // An interactive flight returns to the actual observer, including crouch,
 // zoom and heading. During the film the landing pose seeds the walk.
 if(airSolo&&soloCam){
  const shift=sm(8.58,10,s);
  cam.position.x+=shift*(soloCam.pos.x-landingX);cam.position.z+=shift*(soloCam.pos.z-landingZ);
  cam.position.y+=shift*(soloCam.pos.y-1.61-heightAt(landingX,landingZ));
  cam.quaternion.slerp(soloCam.rot,sm(8.79,10,s));cam.fov=mix(cam.fov,soloCam.fov,shift)
 }
 cam.updateProjectionMatrix()
}
let airSolo=false,soloStart=0,soloCam=null,shutterVP=null;
function glideExposure(t){
 flightPath(max(0,t-(.010-.0047*sm(7.74,8.47,t)*(1-sm(9.12,9.82,t)))));cam.updateMatrixWorld();
 shutterVP=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 flightPath(t);cam.updateMatrixWorld();
 shutterVP.multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
}
function flyFromSnow(){
 if(film)return;
 wake();Object.keys(controls).forEach(k=>controls[k]=false);joy.x=joy.y=0;
 soloStart=now;airSolo=true;soloCam={hiddenHud,pos:cam.position.clone(),rot:cam.quaternion.clone(),fov:cam.fov};
 toggleHud(true);q('recover').hidden=true;q('exitfilm').hidden=false;
}
function flyEnd(){
 airSolo=false;shutterVP=null;toggleHud(!!soloCam?.hiddenHud);q('exitfilm').hidden=true;
 if(soloCam){cam.position.copy(soloCam.pos);cam.quaternion.copy(soloCam.rot);cam.fov=soloCam.fov;cam.updateProjectionMatrix()}
 soloCam=null;audio.leaveFilm?.(mode)
}
// Fly directly over the walkable geometry and drop back into the saved pose.
function soloFrame(){
 const seconds=now-soloStart;
 if(seconds>=flightLength){flyEnd();return}
 if(!soloCam.played){sound('fly');soloCam.played=true}
 const t=seconds/flightLength,h=sin(t*PI)**2,s=soloCam;
 const z=s.pos.z,down=z> -100,dir=down?-1:1;
 const camZ=z+dir*h*24;
 cam.position.set(mix(s.pos.x,roadX(camZ),sm(0,.15,h))+1.4*h*sin(t*2*PI),s.pos.y+h*18,camZ);
 const gaze=camZ+dir*23;
 cam.lookAt(roadX(gaze),roadHeight(roadX(gaze),gaze)+1.8,gaze);
 cam.quaternion.slerp(s.rot,1-sm(0,.32,t)+sm(.68,1,t));
 cam.fov=mix(s.fov,wideFov(63),h);cam.updateProjectionMatrix()
}


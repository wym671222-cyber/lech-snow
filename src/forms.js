// Both render passes use the same branch generator and snow-covered timber mesh.
// Defer access to Three until entry.js and the library have both loaded.
const snowForms=(()=>{
 const {abs,min,max,PI,sin,cos,pow,hypot,floor}=Math;
 const clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const sat=x=>clamp(x,0,1),sm=(a,b,x)=>sat((x-a)/(b-a))**2*(3-2*sat((x-a)/(b-a)));
 const lifeRng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const spruceTall=10.127,spruceKinds=[
 {seed:4127,reach:1.86,low:.52,slim:.80,side:.13,face:.7,gap:.05,load:.50},                       // 空旷处：枝到地面，冠幅宽
 {seed:9203,reach:1.74,low:.38,slim:.92,side:.10,face:3.9,gap:.10,load:.50},                      // 细高：枝短而垂
 {seed:6611,reach:1.62,low:1.25,slim:.70,side:.30,face:2.2,gap:.17,load:.44}                      // 林缘：一侧厚一侧稀，下部有枯枝，中段缺几枝
];
function growSpruce(kind,trunk,fine=1){
 const T=window.THREE,V=T.Vector3;                                                             // fine：积雪网格的疏密，观景台上贴脸看的那几棵用更细的
 const K=spruceKinds[kind],R=lifeRng(K.seed),H=spruceTall,U=Math.sin,ex=Math.exp,card={P:[],N:[],T:[],C:[],I:[]},wood3={P:[],N:[],T:[],C:[],I:[]},ice={P:[],C:[],R:[],I:[]},cut=.2;                                        // R：离雪边多远（1 为雪边），着色器据此把边缘逐像素碎开；网格比雪边多铺一圈
 // 树干中心线取自树干网格的一圈圈顶点，枝条从真实的树干表面长出来
 const ring=[];{const p=trunk.attributes.position;for(let i=0;i<13*18&&i+12<p.count;i+=13){let x=0,y=0,z=0;for(let j=0;j<12;j++){x+=p.getX(i+j)/12;y+=p.getY(i+j)/12;z+=p.getZ(i+j)/12}if(!ring.length||y>ring.at(-1)[1]+.05)ring.push([x,y,z])}}
 const core=y=>{let i=0;while(i<ring.length-2&&ring[i+1][1]<y)i++;const a=ring[i],b=ring[i+1],t=clamp((y-a[1])/(b[1]-a[1]),0,1);return [mix(a[0],b[0],t),mix(a[2],b[2],t)]};
 const f1=6.28*R(),f2=6.28*R(),wide=(t,az)=>K.reach*pow(1-t,K.slim)*mix(.86,1,sm(0,.10,t))*mix(1,.58,sm(.70,.97,t))*(1+.12*U(t*25+f1)+.08*U(t*43+f2))*(1+K.side*cos(az-K.face-1.6*t))+.07;
 const hole=[.36+.2*R(),K.face+PI+.6*(R()-.5)];                                                      // 林缘那棵：背面中段缺一片
 const quad=(o,l,w,cell,bend,shade,flip)=>{                                                          // 一片小枝：从 o 沿 l 伸出、宽 w，中间拱起、末端垂下；cell 为贴图九宫格
  const n=new V().crossVectors(l,w).normalize();if(n.y<0||abs(n.y)<.12&&n.x*o.x+n.z*o.z<0)n.negate();const L=l.length(),k=card.P.length/3,[cu,cv]=cell,up=(flip?n.clone().multiplyScalar(.5).add(new V(.6*o.x/2.4,.10,.6*o.z/2.4)):n.clone().multiplyScalar(.45).add(new V(.35*o.x/2.4,.62,.35*o.z/2.4))).normalize(),m=R()<.5;
  for(const [s,b] of [[0,0],[.52,bend],[1,-bend*.7]])for(const e of [-.5,.5]){const p=o.clone().addScaledVector(l,s).addScaledVector(w,e).addScaledVector(n,b*L);card.P.push(p.x,p.y,p.z);card.N.push(up.x,up.y,up.z);const c=shade*mix(.62,1.12,s);card.C.push(c,c,c);card.T.push((cu+mix(.004,.996,(e+.5)*(m?1:-1)+(m?0:1)))/3,(cv+(flip?mix(.004,.996,s):mix(.996,.004,s)))/3)}
  const a=[0,1,3,0,3,2,2,3,5,2,5,4].map(i=>k+i),A=new V(),B=new V(),v=i=>new V(card.P[3*i],card.P[3*i+1],card.P[3*i+2]);A.subVectors(v(a[1]),v(a[0]));B.subVectors(v(a[2]),v(a[0]));const ok=A.cross(B).dot(n)>0;for(let i=0;i<12;i+=3)card.I.push(a[i],a[ok?i+1:i+2],a[ok?i+2:i+1])
 };
 const SPRAY=[[0,1],[0,2],[1,2],[2,2],[0,2],[1,2]],HANG=[[0,0],[2,1]],Y=new V(0,1,0);
 const stick=(at,r0,r1,n,shade)=>{const k=wood3.P.length/3;for(let i=0;i<=n;i++){const s=i/n,p=at(s),q=at(min(1,s+.05)),b=at(max(0,s-.05)),t=q.sub(b).normalize(),x=new V().crossVectors(t,Y).normalize(),y=new V().crossVectors(x,t),r=mix(r0,r1,s);for(let j=0;j<4;j++){const a=j*2*PI/3,N=x.clone().multiplyScalar(cos(a)).addScaledVector(y,U(a));wood3.P.push(p.x+r*N.x,p.y+r*N.y,p.z+r*N.z);wood3.N.push(N.x,N.y,N.z);wood3.T.push(j/3,s*2);wood3.C.push(shade,shade,shade)}if(i)for(let j=0;j<3;j++){const d=k+(i-1)*4+j;wood3.I.push(d,d+4,d+1,d+1,d+4,d+5)}}};
 // 雪：在枝条的平面坐标（沿枝 d、横向 u）里，顺着主枝和每根小枝各铺一条，合起来再按轮廓切边；厚度中间鼓、边上收
 const drape=(L,at,side,drop,runs,thick,lit)=>{
  thick*=1.3;const st=clamp(L/11,.078,.150)*.86*fine,su=clamp(L/17,.066,.100)*.82*fine,W=max(...runs.map(r=>max(abs(r[1]),abs(r[3]))+r[4]))+su,nd=Math.ceil((L*1.04)/st),nu=2*Math.ceil(W/su),ph=6.28*R(),C=new Float32Array((nd+1)*(nu+1));
  for(let i=0;i<=nd;i++)for(let j=0;j<=nu;j++){const d=i*st,u0=(j-nu/2)*su;let c=0;for(const [a,b,e,f,r,q] of runs){const x=e-a,y=f-b,t=clamp(((d-a)*x+(u0-b)*y)/(x*x+y*y+1e-6),0,1),v=r*(.76+.34*U(d*8.3+ph)*U(d*3.1-ph)+.17*U(d*19+2*ph+u0*6)),g=((d-a-t*x)**2+(u0-b-t*y)**2)/(v*v*mix(1,.55,t));if(g<5)c+=q*ex(-g)}C[i*(nu+1)+j]=min(1.5,c)-.40+.13*U(d*23+ph+2*U(u0*17))+.09*U(u0*37+d*11+ph*2)+.07*U(d*47+ph*3)*U(u0*53-ph)}
  const key=new Map(),k0=ice.P.length/3,put=(i,j,c)=>{const d=i*st,u0=(j-nu/2)*su,s=d/L,p=at(min(1,s)),h=c>0?thick*Math.sqrt(min(1,c*1.5)):c*.12;ice.R.push(1+c);if(s>1)p.addScaledVector(at(1).sub(at(.94)),(s-1)/.06);ice.P.push(p.x+side.x*u0,p.y-drop*abs(u0)+.012+h,p.z+side.z*u0);const v=lit*mix(.80,1,sat(c*2.2));ice.C.push(v);return ice.P.length/3-1};
  const V0=(i,j)=>{const k=i*(nu+1)+j;let v=key.get(k);if(v===undefined)key.set(k,v=put(i,j,C[k]));return v},E=(i,j,a,b)=>{const p=i*(nu+1)+j,q=a*(nu+1)+b,k=-(min(p,q)*4+(a!==i?1:2));let v=key.get(k);if(v===undefined){const t=(C[p]+cut)/(C[p]-C[q]);key.set(k,v=put(mix(i,a,t),mix(j,b,t),-cut))}return v};
  for(let i=0;i<nd;i++)for(let j=0;j<nu;j++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],c=q.map(([a,b])=>C[a*(nu+1)+b]>-cut);if(!c.includes(true))continue;const poly=[];for(let e=0;e<4;e++){const n=(e+1)%4;if(c[e])poly.push(V0(...q[e]));if(c[e]!==c[n])poly.push(E(...q[e],...q[n]))}for(let e=2;e<poly.length;e++)ice.I.push(poly[0],poly[e-1],poly[e])}
 };
 const bough=(y0,az,L,t,small)=>{
  const [cx,cz]=core(y0),dx=cos(az),dz=U(az),side=new V(-dz,0,dx),load=clamp(K.load+.95*(R()-.5)+.12*cos(az+.6)+.10*t,0,1);
  const a=mix(.03,.96,pow(t,1.3))+(R()-.5)*.18,c=mix(.44,.12,t);let b=mix(.72,.40,t)+.20*load*(1-t)+(R()-.5)*.14;b=min(b,a+c+(y0-.14)/L);const sw=(R()-.5)*.34*L;
  const at=s=>new V(cx+dx*L*s+side.x*sw*s*s,y0+L*(a*s-b*s*s+c*s*s*s),cz+dz*L*s+side.z*sw*s*s),edge=mix(.42,1,sat(L/(.75*wide(t,az)))),tone=mix(.62,1,edge),drop=.10+.22*R()*(1-.5*t);
  if(L>.42)stick(at,mix(.012,.030,sat(L/2.2))*(1-.3*t),.004,small?2:4,.9);
  const runs=[],put=(s,sg,l,phi)=>{
   const p=at(s),T1=at(min(1,s+.04)).sub(at(s-.04)).normalize(),flat=new V(T1.x,0,T1.z).normalize(),d=flat.clone().multiplyScalar(cos(phi)).addScaledVector(side,sg*U(phi));d.y=T1.y*cos(phi)-drop*U(phi)+(R()-.5)*.10;d.normalize();
   const roll=(R()-.5)*.7,w=new V().crossVectors(d,Y).normalize();w.applyAxisAngle(d,roll);const sh=tone*(.80+.42*R())*mix(.72,1.05,s);
   quad(p.clone().addScaledVector(d,-.05*l),d.clone().multiplyScalar(l),w.clone().multiplyScalar(l*(.74+.3*R())),l<.33?[1,0]:SPRAY[floor(R()*6)],.05+.06*R(),sh);
   if(l>.42&&R()<.62){const w2=w.clone().applyAxisAngle(d,(R()<.5?-1:1)*(.8+.5*R()));quad(p.clone().addScaledVector(d,.02).addScaledVector(Y,-.03),d.clone().multiplyScalar(l*.86),w2.multiplyScalar(l*.62),SPRAY[floor(R()*6)],.03,sh*.72)}
   if(t<.74&&l>.30&&R()<.66){const h=mix(.50,.26,t)*(.7+.6*R()),o=p.clone().addScaledVector(d,l*(.35+.25*R()));quad(o.addScaledVector(Y,.02),new V((R()-.5)*.12+dx*.05,-h,(R()-.5)*.12+dz*.05),d.clone().setY(d.y*.6).normalize().multiplyScalar(min(.62,l*.95)),HANG[floor(R()*2)],.04,sh*.66,true)}
   const q=load<.13?0:clamp(load*1.5+.75*(R()-.5),0,1.05);if(q>.42)runs.push([s*L,0,s*L+l*.88*cos(phi),sg*l*.88*U(phi),mix(.052,.092,sat(l/.8))*(.85+.35*R()),q])
  };
  let sg=R()<.5?1:-1;const gapL=clamp(L*.105,.105,.20);for(let s=.13+.05*R();s<.95;s+=gapL*.5/L*(.8+.4*R())){sg=-sg;const l=min(.88,(L*.47*pow(1-s,.72)*sm(-.12,.26,s)+min(.20,.26*L+.04))*(.78+.44*R()));put(s,sg,l,mix(1.05,.58,s)+(R()-.5)*.25)}
  {const T1=at(1).sub(at(.9)).normalize(),l=min(.50,.11+.22*L),w=new V().crossVectors(T1,Y).normalize();for(const e of [-.35,.35])quad(at(1).addScaledVector(T1,-.45*l),T1.clone().addScaledVector(Y,.10).normalize().multiplyScalar(l),w.clone().applyAxisAngle(T1,e).multiplyScalar(l*.72),e<0?[1,0]:[2,2],.02,tone*1.05)}
  if(load>.13){const s0=.10+.22*R()*(1-load),s1=load>.4?.99:.55+.4*R();for(let i=0;i<3;i++){const p=mix(s0,s1,i/3),q=mix(s0,s1,(i+1)/3);if(R()<.10+.25*(1-load))continue;runs.push([p*L,0,q*L,0,mix(.075,.125,sat(L/2))*(1-.35*p),.75+.45*R()])}
   if(runs.length)drape(L,at,side,drop,runs,mix(.045,.105,load)*mix(.62,1,sat(L/1.7)),mix(.66,1,edge)*mix(.92,1.06,t))}
 };
 for(let y=K.low;y<H-.92;){
  const t=y/H,n=(t>.88?3:t>.7?4:5)+(R()<.45?1:0),base=6.28*R(),dy=mix(.46,.21,t)*(.80+.42*R());
  for(let i=0;i<n;i++){const az=base+i*2*PI/n+(R()-.5)*.8,far=abs(((az-hole[1])%(2*PI)+3*PI)%(2*PI)-PI);if(R()<K.gap*(1-.6*t)||kind===2&&far<.75&&abs(t-hole[0])<.075)continue;bough(max(K.low*.8,y+(R()-.5)*.36*(1-t)),az,wide(t,az)*(.68+.42*R()),t)}
  if(t<.93)for(let i=0,m=2+floor(R()*2.4);i<m;i++){const az=6.28*R();bough(y+dy*(.25+.5*R()),az,wide(t,az)*(.34+.34*R()),t,true)}
  y+=dy
 }
 if(kind===2)for(let i=0;i<13;i++){const y=.45+1.3*R(),az=6.28*R(),[cx,cz]=core(y),L=.5+.8*R(),a=-.10-.25*R(),at=s=>new V(cx+cos(az)*L*s,y+L*(a*s-.12*s*s),cz+U(az)*L*s);stick(at,.016,.004,3,.8);const l=at(1).sub(at(.25));quad(at(.25),l,new V().crossVectors(l,Y).normalize().multiplyScalar(l.length()*.8),[1,1],.02,.55)}
 {const [cx,cz]=core(9.6);for(let i=0;i<3;i++){const a=i*PI/3+.3;quad(new V(cx,8.86,cz),new V(.03,1.24,.02),new V(cos(a)*.44,0,U(a)*.44),[2,0],0,1.0)}for(let i=0;i<4;i++){const a=i*1.7+.4,y=9.20+.11*i,l=.24-.04*i;drape(l,s=>new V(cx+cos(a)*l*s,y+.12*s-.03*s*s,cz+U(a)*l*s),new V(-U(a),0,cos(a)),.1,[[.02,0,l*.9,0,.042,1]],.028,1)}}
 const geo=(b,uv)=>{const g=new T.BufferGeometry(),n=b.P.length/3;g.setAttribute('position',new T.BufferAttribute(new Float32Array(b.P),3));if(b.N)g.setAttribute('normal',new T.BufferAttribute(new Float32Array(b.N),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(b.C.length===n?b.C.flatMap(v=>[v,v,v]):b.C),3));if(b.R)g.setAttribute('rim',new T.BufferAttribute(new Float32Array(b.R),1));if(uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(new T.BufferAttribute(n>65535?new Uint32Array(b.I):new Uint16Array(b.I),1));if(!b.N)g.computeVertexNormals();g.computeBoundingSphere();return g};
 const w=[];for(let i=0;i<ice.P.length;i+=3)w.push(.76*ice.P[i]+.63*ice.P[i+1],.86*ice.P[i+2]-.44*ice.P[i+1]);const snow=geo(ice,w),q=snow.attributes.normal;let down=0;for(let i=0;i<q.count;i++)if(q.getY(i)<0)down++;if(down>q.count/2){const I=snow.index.array;for(let i=0;i<I.length;i+=3){const v=I[i+1];I[i+1]=I[i+2];I[i+2]=v}snow.computeVertexNormals()}
 return {needles:geo(card,card.T),branches:geo(wood3,wood3.T),snow}
}
const railPath=[[2.6,8.26],[4.44,8],[6.12,7.54],[6.25,5.43],[6.38,3.24],[6.52,1.18],[6.72,-.97]];
function barrierMesh(src,heightAt,weathered,powder){
 const T=window.THREE,V=T.Vector3;
 const g=new T.Group();g.name='Timber snow guard';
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
 const cover=new T.Mesh(geometry,powder);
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
 return g;
}

function roadX(z){
 const d=-z;
 return .12-3.96*sm(-1,15,d)+8.63*sm(15,35,d)-9.12*sm(35,57,d)
   +5.6*sm(57,79,d)-2.7*sm(79,107,d)+3.07*sm(107,134,d)-1.42*sm(134,155,d);
}
function roadWidth(z){
 const d=-z;
 return 1.55+.41*sm(1,11,d)*(1-sm(66,78,d))+.115*cos(d*.167)+.12*sin(d*.081)+.77*sm(60,86,d)
   +3.58*(sm(137,146,d)-sm(154,162,d));
}
function snowWillow(scene,heightAt){
 const T=window.THREE,V=T.Vector3,C=T.Color;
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

 return {roadX,roadWidth,snowWillow,spruceTall,spruceKinds,growSpruce,railPath,barrierMesh};
})();
const {roadX,roadWidth,snowWillow,spruceTall,spruceKinds,growSpruce,railPath}=snowForms;

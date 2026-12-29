
const controls={},audio=createSound(),events=[],player={x:.49,z:4.40,yaw:0,pitch:-.133,bob:0,velocity:0,phase:.56,tracking:0,side:0,tilt:0,balance:1,eye:1.59,fov:61,sit:false},joy={x:0,y:0},view={yaw:0,pitch:-.133};
let fovWanted=61,walkLevel=1,seatReturn=null,camDepth=.5;
const sound=(type,...args)=>{
 if(film||renderMode){let ev={t:now,type};if(type==='step'){ev.depth=args[0];ev.run=args[1];ev.backward=args[2];ev.leg=args[3]}else if(type==='mode')ev.i=args[0];events.push(ev)}
 if(!renderMode)audio[type](...args)
};
window.albumEvents=events;
function toMode(i){if(WINTER.ids.includes(i)&&i!==mode){mode=i;sound('mode',i)}}
// Match the projection to the visible viewport, including fullscreen transitions.
// Cap vertical field of view on very wide monitors to limit edge distortion.
function wideFov(deg) {
 const factor=Math.min(1, Math.pow(1.9/cam.aspect,.73));
 return 360/Math.PI*Math.atan(Math.tan(deg*Math.PI/360)*factor)
}
function mobileSize(){
 const rect=q('app').getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const d=Math.min(devicePixelRatio||1,3840/rect.width,2160/rect.height,
   Math.sqrt((touch?2359296:8294400)/(rect.width*rect.height)));
 const request=Number(new URLSearchParams(location.search).get('w'))||3840;
 const x=renderMode?clamp(Math.round(request/16)*16,320,3840):Math.round(rect.width*d);
 const y=renderMode?x*9/16:Math.round(rect.height*d);
 if(renderer.domElement.width!==x||renderer.domElement.height!==y)renderer.setSize(x,y,false);
 cam.aspect=renderMode?16/9:rect.width/rect.height;
 cam.updateProjectionMatrix();
 if(overlay&&film){overlay.width=x;overlay.height=y}
}


function step(dx,dz,run,dt){
 const p=player,dist=hypot(dx,dz),going=dist>1e-5,deep=depthAt(p.x,p.z);
 p.velocity=damp(p.velocity,going?1:0,going?13:8.8,dt);
 const backward=dx*sin(p.yaw)+dz*cos(p.yaw)>0;
 const stride=(run?(film?1.32:1.07):backward?.543:.64)*mix(1.03,.85,deep);
 let o=p.phase;p.phase+=dist/stride;
 if(floor(p.phase)>floor(o)&&going){
  // Foot position follows the stride. The boot points with the body, including on S.
  const leg=floor(p.phase)%2===0?1:-1,travel=atan2(-dx,-dz);
  const bearing=travel+(backward?PI:0),body=p.yaw+.72*clamp(turn(bearing,p.yaw),-.54,.54);
  const s=.106+.007*sin(1.94*floor(p.phase)),reach=backward?.113:.147;
  const px=p.x+leg*s*cos(body)-sin(travel)*reach,pz=p.z-leg*s*sin(body)-cos(travel)*reach;
  const toe=body-leg*.084+.017*sin(1.67*floor(p.phase));
  press(px,pz,toe,leg,deep);sound('step',deep,run,backward,leg);puff(px,heightAt(px,pz)+.014,pz,run?18:6);camDepth=deep;
 }
 let ph=p.phase%1,wave=sin(ph*PI),sink=gauss((ph-.108)/.149)+gauss((ph-1.108)/.149);
 const amp=(.041+.057*camDepth)*(run?1.32:1)*walkLevel;
 p.bob=damp(p.bob,p.velocity*.64*amp*(.37*wave-.85*sink-.12+.12*sin(p.phase*4.71)),24,dt);
 p.side=sin(p.phase*PI+.89)*.037*p.velocity*walkLevel;
 p.tilt=.46*p.velocity*(.009+.01*deep)*sin(PI*p.phase+.58)*walkLevel;
}
function setCamera(y=player.eye){
 const p=player;
 cam.position.set(p.x+cos(p.yaw)*p.side,(film?heightAt(p.x,p.z):snowBody.feet-snowBody.impact)+y+p.bob,p.z-sin(p.yaw)*p.side);
 cam.rotation.order='YXZ';cam.rotation.set(p.pitch+p.bob*.112,p.yaw,p.tilt,'YXZ');cam.fov=wideFov(p.fov);cam.updateProjectionMatrix();
}
const plazaZ=-151,turnZ=8.73;
let trekking=false,uphill=false,lookingUntil=-1;
function setTrek(on){
 trekking=on;
 if(on){
  if(player.z<=plazaZ+.25)uphill=true;
  if(player.z>=turnZ-.25)uphill=false;
  if(player.sit)standUp();
  lookingUntil=-1;
  notice((uphill?'返回雪坡':'沿雪路进村')+'　·　拖动环视，T 暂停',2300);
 }
 refreshTrek()
}
function refreshTrek(){
 const el=q('trek');if(!el)return;
 if(!trekking){
  if(player.z<=plazaZ+.25)uphill=true;
  if(player.z>=turnZ-.25)uphill=false
 }
 const name=trekking?'暂停漫步':uphill?'返回雪坡':'走进村庄';
 if(el.lastElementChild.textContent!==name)el.lastElementChild.textContent=name;
 if(el.title!==name+' · T'){
  el.setAttribute('aria-label',name);el.title=name+' · T';el.setAttribute('aria-pressed',String(trekking));
  el.firstElementChild.outerHTML=svg(trekking?'pause':'trail')
 }
}
function walkRoad(dt){
 const p=player,dir=uphill?1:-1,z=p.z;
 const goal=uphill?turnZ:plazaZ;
 const delta=abs(goal-z);
 // Approach the centreline from either verge before entering a bend.
 const aim=z+dir*mix(1.37,.13,sm(.72,1.88,abs(p.x-roadX(z)))),dx=roadX(aim)-p.x,dz=aim-z;
 const speed=(controls.ShiftLeft||controls.ShiftRight?3.65:2.05)*(.58+.42*sm(0,2.7,delta));
 const angle=uphill?atan2(roadX(z)-roadX(z+3.8),-3.8):roadYaw(z,4.6);
 if(now>lookingUntil){
  view.yaw+=turn(view.yaw,angle)*(1-exp(-dt*2.52));
  view.pitch=damp(view.pitch,uphill?-.08+sm(0,13,z+78)*.18:roadPitch(z),2.1,dt)
 }
 const k=speed*dt/hypot(dx,dz);
 p.x+=k*dx;p.z+=dir*min(delta,k*abs(dz));
 if(delta<.04){
  const returning=uphill;uphill=!returning;setTrek(false);
  notice(returning?'已回到雪坡':'已抵达村庄广场　·　可以自由走动',3100)
 }
}
// Metres, seconds. The renderer and the collision field share one height sampler.
// Keep one upright dynamic capsule for standing, carving, falling and flying.
const bounds={left:-92,right:92,back:68,front:-215}, sole=.87, radius=.305, tick=1/90;
const snowBody={world:null,body:null,shape:null,field:null,carry:0,fly:false,slide:false,
 grounded:true,vault:0,impact:0,alt:0,feet:0,grade:0,speed:0,edgeTime:-10,turn:0,launch:0};

// The trunk is rigid. Low, flexible branches use Rapier capsule contacts
// for a short dissipative impulse. Only neighbouring trees need a query.
const boughs=new Map(),branchModels={},stemKey=(x,z)=>Math.round(x*1000)+'/'+Math.round(z*1000);
window.treeHits=[];
function bough(a,b,r){
 const axis=b.clone().sub(a),length=axis.length();
 const orientation=new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize());
 const rad=clamp(r,.065,.365);
 return {point:a.clone().lerp(b,.5),span:length*.5+rad,rotation:orientation,shape:new RAPIER.Capsule(.5*length,rad)}
}
function registerBough(x,z,a,b,r){
 const k=stemKey(x,z);
 if(!boughs.has(k))boughs.set(k,[]);
 boughs.get(k).push(bough(a,b,r))
}
function treeLimbs(m,limbs){
 const root=new V().setFromMatrixPosition(m),scale=m.getMaxScaleOnAxis();
 for(const [a,b,r] of limbs){
  const p=a.clone().applyMatrix4(m),q=b.clone().applyMatrix4(m);
  if(min(p.y,q.y)-r*scale>root.y+3.4)continue;
  registerBough(root.x,root.z,p,q,r*scale)
 }
}
function modelLimbs(model){
 // Fit two rings of radial capsules to the lower needle vertices of the
 // GLB. Preserve each instance's non-uniform scale, rotation, and lean.
 if(branchModels[model])return branchModels[model];
 const layer=closeAssets[model].find(p=>p.tag==='needles'),profile=[];
 if(layer){
  const points=layer.geometry.attributes.position;
  for(let i=0;i<points.count;i++){
   const x=points.getX(i),y=points.getY(i),z=points.getZ(i),r=hypot(x,z);
   if(y>4.1||y<.1||r<.32)continue;
   const j=(y>2.15?12:0)+floor((atan2(z,x)+PI)*6/PI)%12;
   if(!profile[j]||profile[j].r<r)profile[j]={r,x,y,z}
  }
 }
 return branchModels[model]=profile.filter(Boolean).map(({x,y,z,r})=>[new V(0,y+.05*r,0),new V(x*.94,y,z*.94),.168*r])
}
// ===== 滑雪与飞行：撞停换步行、按住刹车转向的漂移、独立的跳跃键、会弯折回弹的标志杆、飞行三档 =====
// 受力全部按 90 Hz 固定步推进，和画面帧率无关。碰撞体、地形、雪道位置都不改
const ride={poles:[],live:new Set(),dirty:new Set(),flakes:[],spray:null,gate:{run:0,d:602,u:11,n:12,step:15,aside:.8},gears:[
 {name:'慢飞',go:2.6,rush:5.2,rise:1.8,climb:3.4},                                          // 米每秒：平飞、按住加速平飞、升降、按住加速升降
 {name:'常速',go:8.4,rush:19,rise:6.4,climb:11.9},
 {name:'快飞',go:32,rush:32,rise:14,climb:14}]};
window.railHits=[];window.poleHits=[];window.hops=[];
const logHit=(list,e)=>{list.push(e);if(list.length>64)list.shift();return e};
function resetRide(s){
 Object.assign(s,{foot:false,halt:false,skid:0,slip:0,air:0,hop:null,wish:-9,leapAt:-9,landAt:-9,settle:.1,wall:null,railAt:-9,daze:0,stall:0,stuck:0,slid:0,bump:null,press:0,treads:[],gear:1});
 for(const q of ride.live)restPole(q);ride.flakes.length=0
}
// ---- 飞行：慢、常、快三档。再按同一个键回到常速；每次起飞、落下都从常速开始 ----
function flightPace(s,run,moving){const g=ride.gears[s.gear];return [run?g.rush:g.go,run?g.climb:g.rise,s.gear===2&&moving?3.1:6.3]}      // 快飞起步放缓，松手照旧很快停住
function setGear(k){
 const s=snowBody;if(!s.fly)return;s.gear=s.gear===k?1:k;const g=ride.gears[s.gear];
 notice(s.gear===1?'恢复常速　·　每小时 30 公里':g.name+'　·　每小时 '+(s.gear?115:9)+' 公里　·　再'+(touch?'点一次':'按 '+(s.gear?'E':'Q'))+' 恢复常速',1900)
}
// ---- 步行与上板 ----
// 脱板以后一直是步行：坡度、速度都不会再把人切回滑行，直到本人上板、换起点或起飞
function skisOff(s,why){
 Object.assign(s,{slide:false,foot:true,halt:false,daze:0,stall:0,stuck:0,slid:0,skid:0,slip:0});
 const on=touch?'点「上板」继续滑':'Q 上板继续滑';
 notice(why==='脱板'?'已脱板，换成步行　·　'+on:why==='走开'?'已换成步行，可以走上陡坡　·　'+on:(why==='撞停'?'撞停了，已换成步行　·　':why==='停稳'?'已停稳，换成步行　·　':'滑不动了，已换成步行　·　')+(touch?'拖动转身，推摇杆走开':'拖动转身，或按 S 后退')+'　·　'+on,why==='脱板'||why==='走开'?2100:3800)
}
function toggleSkis(){
 const s=snowBody;if(s.fly||trekking||!s.grounded)return;
 if(s.slide){if(s.speed>.8){s.halt=true;notice('正在停下　·　停稳后换成步行',1500)}else skisOff(s,'脱板');return}
 if(player.sit)standUp();s.foot=false;s.wall=s.bump=null;const ready=s.grade>=(s.onSlope?8:16);if(ready)s.slide=true;
 notice(ready?(touch?'已上板　·　摇杆转弯，按住刹车减速':'已上板　·　A D 转弯　空格刹车　E 跳'):(touch?'已上板　·　朝下坡推摇杆起滑':'已上板　·　朝下坡按 W 起滑'),2100)
}
// 真在滑雪：在雪场上，或者已经连着滑了 1.5 秒。村里走路踩到陡雪堆，原来的规则也会短暂切成滑行，那不算，照旧处理
const riding=s=>s.onSlope||s.slid>1.5;
// 从岸上走下陡坡也会被坡度带着滑。滑到栏杆、墙边碰停以后，6 秒内想从原地走开，坡度就不再把人切回滑行；朝下坡走的不管
const leaving=(s,p,climb)=>{const b=s.bump;return b&&climb>-.06&&s.hitClock-b.t<6&&hypot(p.x-b.x,p.z-b.z)<3};
// 滑行中每一步看一次：贴着障碍停下来，或者有输入却挪不动，就脱板。树和支架撞过以后先照旧蹬离，蹬不开才脱板
function stepOff(s,ax,az,brake,speed){
 s.slid+=tick;
 const w=s.wall,since=w?s.hitClock-w.t:9,push=hypot(ax,az)>.2;
 if(s.halt&&speed<.7)return skisOff(s,'脱板');if(!riding(s))return;
 s.stall=!(s.daze>0)&&w&&!w.tree&&since<.3&&speed<1.1?s.stall+tick:0;if(s.stall>.16)return skisOff(s,'撞停');
 s.stuck=push&&!brake&&speed<.45&&s.recover<=0?s.stuck+tick:0;if(s.stuck>(since<.5&&!w.tree?.45:1.1))skisOff(s,since>=.5&&az>.1&&abs(ax)<.3?'停稳':'挪不动')      // 停稳以后还一直往后推，是想走回去
}
// ---- 漂移：按住刹车再转向，板头先转进弯里，人还沿原方向滑；松手后板头回正，边刃咬住，滑行方向再跟过去一点 ----
// 只按刹车，或者速度已经很低，仍是原来的急停
function skidStep(s,steering,brake,speed,dt){
 const want=brake&&!s.halt?sat((abs(steering)-.22)/.4)*sm(3.4,5.6,speed):0,was=s.slip;
 s.skid=damp(s.skid,want,want>s.skid?9:6,dt);s.slip=damp(s.slip,-steering*.74*want,want>.02?5.2:4.4,dt);return s.slip-was
}
function skidMark(s,x,z,along,dist){                                                                // 横着的板刮出一条宽带，正着滑仍是两道细痕
 const k=sat((abs(s.slip)-.08)*4),len=mix(dist+.036,1.5,k),a=along+s.slip,n=k>0?min(7,Math.ceil(dist*abs(Math.sin(s.slip))/.11)):1,dx=-Math.sin(along)*dist,dz=-cos(along)*dist;
 for(let i=0;i<max(1,n);i++){const f=n>1?(i+.5)/n-.5:0,X=x+dx*f,Z=z+dz*f;skiMark(X,Z,a,len);trail.push([X,Z,a,0,len,now]);if(trail.length>720)trail.shift()}
}
// 甩起的雪沫单独一团点：颗粒比落雪大而淡，带一点雪影的蓝灰，在白雪上也看得见。从板身整条边刮起，顺着人原来的方向往前甩，边飞边慢下来，人随后从里面穿过去
function skidSpray(s,x,z,along,dist){
 const k=abs(s.slip)*sm(3,9,s.speed);if(k<.05||!ride.spray)return;const v=s.body.linvel(),l=max(.1,hypot(v.x,v.z)),tx=v.x/l,tz=v.z/l,hx=-Math.sin(along+s.slip),hz=-cos(along+s.slip),n=min(48,Math.ceil(k*dist*(touch?50:115)));
 for(let i=0;i<n;i++){const e=rand(-.4,1.35),w=rand(.05,.5),f=rand(1.2,5.2)*(.55+k),g=rand(-.7,.7),up=rand(.6,3.4)*(.55+k);const soft=i%4===3;ride.flakes.push({t:0,soft,life:rand(.3,.8),x:x+hx*e+tx*w,y:s.feet+rand(.02,.12),z:z+hz*e+tz*w,vx:v.x+tx*f-tz*g,vy:v.y+up,vz:v.z+tz*f+tx*g})}
}
function drawSpray(dt){
 if(!ride.spray)return;const e=exp(-1.5*dt);let L=ride.flakes;if(L.length>620)L.splice(0,L.length-620);L=ride.flakes=L.filter(b=>(b.t+=dt)<b.life);for(const b of L){b.vx*=e;b.vz*=e;b.vy=b.vy*e-(b.soft?3.5:7.5)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt}
 ride.spray.forEach((ob,soft)=>{const a=ob.geometry.attributes.position;let n=0;for(let i=L.length-1;i>=0&&n<a.count;i--)if(L[i].soft===!!soft)a.setXYZ(n++,L[i].x,L[i].y,L[i].z);ob.visible=n>0;ob.geometry.setDrawRange(0,n);if(n)a.needsUpdate=true})
}
function sprayCloud(){                                                                         // 细雪粒一团、雪雾一团，漂移时才画
 ride.spray=[[touch?170:380,.036,.85,'#a4b6cf'],[touch?50:110,.46,.15,'#c3d0e2']].map(([n,size,opacity,color])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));const m=powder.material.clone();Object.assign(m,{size,opacity});m.color.set(color);const ob=new T.Points(g,m);ob.name='漂移雪沫';ob.frustumCulled=false;ob.visible=false;scene.add(ob);return ob})
}
// ---- 跳跃：蹬离雪面一下，之后只有重力和惯性。一次按键跳一次，跳完落稳 0.3 秒后才能再跳；被地形颠起来的，落地 0.1 秒后就能跳 ----
function leap(s,v,g,contact){
 const clock=s.hitClock;if(clock-s.wish>.15||!s.slide||s.halt||s.daze>0||s.recover>0||!(contact||s.air<.08)||clock-s.landAt<s.settle||clock-s.leapAt<.5)return;
 const l=1/hypot(g.nx,1,g.nz),nx=-g.nx*l,nz=-g.nz*l,out=v.x*nx+v.y*l+v.z*nz,J=3.35-min(0,out),p=s.body.translation();
 v.x+=nx*J;v.y+=l*J;v.z+=nz*J;s.wish=-9;s.leapAt=clock;s.hop=logHit(window.hops,{t:now,clock,x:p.x,y:p.y-sole,z:p.z,speed:hypot(v.x,v.z),slope:g.grade,top:0,air:0});
 puff(p.x,p.y-sole+.03,p.z,14);audio.step(.7,true)
}
function touchDown(s,g,v,p){
 if(s.air<.1&&!s.hop)return;const l=1/hypot(g.nx,1,g.nz),into=max(0,-(v.y-g.nx*v.x-g.nz*v.z)*l);s.landAt=s.hitClock;s.settle=s.hop?.3:.1;
 if(s.hop){Object.assign(s.hop,{air:s.hitClock-s.hop.clock,far:hypot(p.x-s.hop.x,p.z-s.hop.z),into,land:[p.x,p.y-sole,p.z],after:hypot(v.x,v.z)});s.hop=null;audio.step(.9,true)}
 if(into>1.2){s.impact=max(s.impact,min(.22,into*.03));if(g.land)puff(p.x,p.y-sole+.03,p.z,min(36,Math.floor(into*8)))}
}
// ---- 撞栏杆、墙、屋角：按入射角和速度分轻重。轻擦只掉一点速度、顺着障碍继续滑；正撞弹开一点、停住，随后换步行 ----
// 脱板后每一步沿脚下实际踩着的面往上迈（雪堆边比平滑后的坡面陡），并抵掉这一步的重力；越陡走得越慢。脚下悬空就慢慢落实
function footRise(s,g,v,run){
 let up=g.nx*v.x+g.nz*v.z;for(const n of s.treads)up=max(up,-(n.x*v.x+n.z*v.z)/n.y);
 const k=min(1,(run?2.6:1.5)/max(up,.01));v.x*=k;v.z*=k;return up*k+(s.treads.length?9.81*tick:-min(1.2,max(0,g.gap-.1)*8))
}
// 步行时顶着障碍不动，隔一会儿提醒一次怎么离开
function pressHint(s,ax,az,speed){const w=s.wall;s.press=s.foot&&w&&s.hitClock-w.t<.1&&hypot(ax,az)>.3&&speed<.3?(s.press||0)+tick:0;if(s.press>1.3){s.press=-4;notice(touch?'前面被挡住了　·　滑动画面转身，再推摇杆走开':'前面被挡住了　·　拖动画面转身，或按 S 后退',2600)}}
function solidTouch(s,v){
 if(s.fly||trekking||!s.slide&&!s.foot)return;
 const W=s.world,me=s.shape,clock=s.hitClock;let hit=null,most=-1e9;s.treads=[];
 W.contactPairsWith(me,c=>{const land=s.ground.has(c.handle);if(!land||s.foot)W.contactPair(me,c,(m,flip)=>{
  const n=m.normal(),k=flip?1:-1;let j=0,gap=9;for(let i=0;i<m.numContacts();i++){j+=m.contactImpulse(i);gap=min(gap,m.contactDist(i))}
  if(j<=0&&gap>.004)return;if(k*n.y>.34)s.treads.push({x:k*n.x,y:k*n.y,z:k*n.z});if(land||abs(n.y)>.75)return;const l=hypot(n.x,n.z),x=k*n.x/l,z=k*n.z/l,into=-(v.x*x+v.z*z);if(into>most){most=into;hit={x,z,h:c.handle}}
 })});
 if(!hit)return;const tree=s.trunkByHandle.has(hit.h);s.wall={t:clock,x:hit.x,z:hit.z,tree};if(s.slide&&!tree){const p=s.body.translation();s.bump={t:clock,x:p.x,z:p.z}}
 if(tree||!s.slide||!riding(s)||most<1.2||clock-s.railAt<.3)return;
 const b=s.body,u=b.linvel(),m=b.mass(),p=b.translation(),speed=hypot(v.x,v.z),along=hypot(u.x,u.z),bite=most/max(.1,speed),hard=bite>.5&&most>2.4;
 const f=along>.01?min(.9,(.2+.3*bite)*most/along):0,kick=min(1.5,.15*most);s.railAt=clock;                    // 沿障碍的摩擦按撞进去的分速度算；雪地里几乎不弹
 b.applyImpulse({x:m*(hit.x*kick-u.x*f),y:0,z:m*(hit.z*kick-u.z*f)},true);
 const w=b.linvel(),left=hypot(w.x,w.z),side=v.x*hit.z-v.z*hit.x>=0?1:-1,strength=clamp(most/13,.1,1);
 s.stagger={start:clock,side,strength:strength*(hard?1:.55),core:hard,hard:hard&&most>6,duration:hard?.95:.4};
 if(hard){castPowder(p,null,null,hit.x,hit.z,strength*.7,true);if(most>7)splashLens(strength*.7);if(left<3.2)s.daze=.34}else puff(p.x-hit.x*.26,p.y-.25,p.z-hit.z*.26,8+Math.floor(20*strength));
 audio.treeStrike(hard,strength*.8,side);
 logHit(window.railHits,{t:now,x:p.x,z:p.z,nx:hit.x,nz:hit.z,kind:hard?'正撞':'擦过',speedBefore:speed,into:most,angle:Math.asin(min(1,bite))*180/PI,speedAfter:left})
}
// ---- 标志杆：根部有弹簧铰，杆身会弯。身体挤过去时杆让开，过后回弹、晃几下停住 ----
function restPole(q){Object.assign(q,{tx:0,tz:0,vx:0,vz:0,touch:-9,log:null});ride.live.delete(q);ride.dirty.add(q)}
function alongRun(k,d,e){                                                                       // 第 k 条雪道、里程 d、横向 e（面朝下滑方向，右手为正）
 const r=hill.runs[k];let i=0;while(i<r.s.length-2&&r.s[i+1]<d)i++;const f=(d-r.s[i])/(r.s[i+1]-r.s[i]),t=r.t[i];return [mix(r.p[i][0],r.p[i+1][0],f)-t[1]*e,mix(r.p[i][1],r.p[i+1][1],f)+t[0]*e,t,f,i]
}
function plantPoles(){
 const P=[],N=[],K=[],I=[],shapes={},grey=[.70,.71,.72],orange=[.80,.24,.03],blue=[.025,.10,.42],red=[.50,.035,.03];
 // 一根杆的样子：横向、离地高、前后，三个数一个点
 const make=(rings,disc,flag)=>{const V=[],M=[],C=[],J=[],quad=(q,n,c)=>{const k=V.length/3;for(const a of q){V.push(...a);M.push(...n);C.push(...c)}J.push(k,k+1,k+2,k,k+2,k+3)};
  for(const [H,w,c] of rings)for(let i=1;i<H.length;i++){const a=H[i-1],b=H[i];for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){const px=-z,pz=x,at=(e,h)=>[w*(x+e*px),h,w*(z+e*pz)];quad([at(-1,a),at(1,a),at(1,b),at(-1,b)],[x,0,z],c)}if(i===H.length-1)quad([[-w,b,-w],[-w,b,w],[w,b,w],[w,b,-w]],[0,1,0],c)}
  if(disc)for(const o of [-.03,.03])for(let i=0;i<8;i+=2){const q=i=>[.20*cos(i*PI/4),disc[0]+.20*Math.sin(i*PI/4),o];quad([[0,disc[0],o],q(i),q(i+1),q(i+2)],[0,0,o>0?1:-1],disc[1])}
  if(flag)for(let i=0;i<3;i++)for(let j=0;j<2;j++){const x=e=>flag[0]+(flag[1]-flag[0])*e/3,y=e=>flag[2]+(flag[3]-flag[2])*e/2;quad([[x(i),y(j),0],[x(i+1),y(j),0],[x(i+1),y(j+1),0],[x(i),y(j+1),0]],[0,0,-1],flag[4])}
  return {V,M,C,J}};
 const edge=c=>make([[[-.3,0,.3,.6,.9,1.2,1.5],.0175,grey],[[1.5,1.75,2.0],.019,orange]],[1.72,c]),gate=c=>make([[[-.3,0,.25,.5,.75,1,1.25,1.5,1.86],.017,c]],null,[.017,.62,1.38,1.84,c.map(v=>min(1,v*1.25))]);
 Object.assign(shapes,{蓝边杆:edge(blue),红边杆:edge(red),蓝旗杆:gate([.02,.09,.46]),红旗杆:gate([.55,.022,.02])});
 const plant=(k,d,e,kind,spec)=>{const [x,z,t]=alongRun(k,d,e),S=shapes[kind],q={id:ride.poles.length,run:k,d,u:e,kind,x,z,y:heightAt(x,z),t,S,v0:P.length/3,...spec};for(const j of S.J)I.push(q.v0+j);for(let i=0;i<S.V.length;i++){P.push(0);N.push(0);K.push(S.C[i])}ride.poles.push(q);restPole(q)};
 // 雪道边杆：两侧错开，蓝牌为吊椅线，红牌为缆车线。位置和以前一样
 hill.runs.forEach((r,k)=>{const L=r.s.at(-1);for(let d=30,j=0;d<L-40;d+=27,j++){const [,,,f,i]=alongRun(k,d,0);plant(k,d,j%2?-mix(r.p[i][2],r.p[i+1][2],f)-.7:mix(r.p[i][3],r.p[i+1][3],f)+.7,k?'红边杆':'蓝边杆',{L:2,hinge:.45,m:6.5,w:11,z0:.21})}});
 // 绕杆段：吊椅线中段的宽坡上，离中线 11 米；红旗偏左、蓝旗偏右各 0.8 米，从起点望下去两列都看得见，新手可以从中间直穿
 const G=ride.gate;for(let i=0;i<G.n;i++)plant(G.run,G.d+i*G.step,G.u+(i%2?G.aside:-G.aside),i%2?'蓝旗杆':'红旗杆',{L:1.86,hinge:.72,m:8.5,w:10,z0:.21,gate:i});
 const g=new T.BufferGeometry();for(const [n,a] of [['position',P],['normal',N],['color',K]])g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),3));g.setIndex(I);
 const m=ride.mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.name='雪道标志杆';m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);drawPoles()
}
// 杆身中线：根部先折 hinge 这么多，其余沿杆身逐渐弯过去；返回各点沿倾倒方向的水平距离和高度
function poleCurve(q,n){const th=hypot(q.tx,q.tz),X=[0],Y=[0],h=q.L/n;for(let i=0;i<n;i++){const a=th*(q.hinge+(1-q.hinge)*(i+.5)/n);X.push(X[i]+Math.sin(a)*h);Y.push(Y[i]+cos(a)*h)}return {th,X,Y,ex:th>1e-6?q.tx/th:1,ez:th>1e-6?q.tz/th:0}}
function drawPoles(){
 if(!ride.mesh||!ride.live.size&&!ride.dirty.size)return;const A=ride.mesh.geometry.attributes,P=A.position.array,N=A.normal.array,n=12;
 for(const q of new Set([...ride.live,...ride.dirty])){
  const {th,X,Y,ex,ez}=poleCurve(q,n),{V,M}=q.S,[fx,fz]=q.t,h0=th*q.hinge;
  for(let i=0,k=3*q.v0;i<V.length;i+=3,k+=3){
   const l=V[i],h=V[i+1],f=V[i+2],e=clamp(h/q.L,0,1),j=min(n-1,floor(e*n)),r=e*n-j,a=th*(q.hinge+(1-q.hinge)*e),c=cos(a),s=Math.sin(a);
   const turnIn=(l,f)=>{const x=-fz*l+fx*f,z=fx*l+fz*f;return [x*ex+z*ez,z*ex-x*ez]},[oe,op]=turnIn(l,f),cx=h<0?h*Math.sin(h0):mix(X[j],X[j+1],r),cy=h<0?h*cos(h0):mix(Y[j],Y[j+1],r),d=cx+oe*c;
   P[k]=q.x+ex*d-ez*op;P[k+1]=q.y+cy-oe*s;P[k+2]=q.z+ez*d+ex*op;
   const [ne,np]=turnIn(M[i],M[i+2]),ny=M[i+1],a1=ne*c+ny*s;N[k]=ex*a1-ez*np;N[k+1]=ny*c-ne*s;N[k+2]=ez*a1+ex*np
  }
  for(const b of [A.position,A.normal]){if(b.updateRanges.length>160)b.clearUpdateRanges();b.addUpdateRange(3*q.v0,V.length)}
 }
 ride.dirty.clear();A.position.needsUpdate=A.normal.needsUpdate=true
}
const leanMost=1.42;
function poleStep(s){
 const p=s.body.translation(),feet=p.y-sole,dt=tick;
 for(const q of ride.poles){
  const near=(q.x-p.x)**2+(q.z-p.z)**2<6.8&&feet<q.y+q.L&&p.y+sole>q.y;if(!near&&!ride.live.has(q))continue;
  if(near&&!trekking)polePush(s,q,p,feet);if(!ride.live.has(q))continue;
  q.vx-=(q.w*q.w*q.tx+2*q.z0*q.w*q.vx)*dt;q.vz-=(q.w*q.w*q.tz+2*q.z0*q.w*q.vz)*dt;q.tx+=q.vx*dt;q.tz+=q.vz*dt;
  const th=hypot(q.tx,q.tz);if(th>leanMost){const k=leanMost/th,ex=q.tx/th,ez=q.tz/th,o=q.vx*ex+q.vz*ez;q.tx*=k;q.tz*=k;if(o>0){q.vx-=1.2*o*ex;q.vz-=1.2*o*ez}}
  if(q.log)q.log.bend=max(q.log.bend,min(th,leanMost)*180/PI);
  if(th<.004&&hypot(q.vx,q.vz)<.03&&s.hitClock-q.touch>.3)restPole(q)
 }
}
// 接触点取杆身上陷进身体最深的一点。先按两边的相对速度换一次动量（正撞掉速多，擦过只被带偏一点），再把杆推到身体外面
function polePush(s,q,p,feet){
 const R=radius+.02,n=8,{X,Y,ex,ez}=poleCurve(q,n),u=s.body.linvel(),speed=hypot(u.x,u.z);let deep=0,at=null,best=-9;
 for(let i=1;i<=n;i++){const y=q.y+Y[i],lo=y-feet,hi=p.y+sole-y;if(lo<.03||hi<0)continue;const e=min(lo,hi),r=e<R?sqrt(max(0,R*R-(R-e)**2)):R,x=q.x+ex*X[i]-p.x,z=q.z+ez*X[i]-p.z,d=hypot(x,z),k=r-d-.03*abs(lo-.95);if(r>d&&k>best){best=k;deep=r-d;at=[x,z,d,max(.16,Y[i]),y]}}      // 杆和人都直立时到处一样深，取腰间高度
 if(!at)return;let [x,z,d,arm,y]=at;if(d<.03){x=speed>.01?u.x:1;z=speed>.01?u.z:0;d=hypot(x,z)}const mx=x/d,mz=z/d,close=(u.x-q.vx*arm)*mx+(u.z-q.vz*arm)*mz,clock=s.hitClock,first=clock-q.touch>.4;
 q.touch=clock;ride.live.add(q);
 if(close>0){
  if(first&&!s.fly&&speed>.6){
   const M=s.body.mass(),dv=close*q.m/(M+q.m)*1.25,wx=u.x-mx*dv,wz=u.z-mz*dv,after=hypot(wx,wz),off=min(1,abs((q.x-p.x)*u.z-(q.z-p.z)*u.x)/speed/R),direct=off<.55;
   s.body.setLinvel({x:wx,y:u.y*after/speed,z:wz},true);
   q.log=logHit(window.poleHits,{t:now,pole:q.id,kind:direct?'正撞':'擦过',off,speedBefore:speed,speedAfter:after,turn:Math.asin(clamp((u.x*wz-u.z*wx)/(speed*max(.01,after)),-1,1))*180/PI,bend:0});
   if(s.slide){const k=clamp(close/15,.05,.7),side=u.x*mz-u.z*mx>=0?-1:1;if(!s.stagger||s.stagger.strength<k)s.stagger={start:clock,side,strength:k*(direct?.62:.42),core:direct,hard:false,duration:direct?.46:.3};puff(p.x+mx*.3,y,p.z+mz*.3,direct?16:7);audio.treeStrike(direct,.12+.42*k,side)}
  }
  const g=close*1.08/arm;q.vx+=mx*g;q.vz+=mz*g;const o=hypot(q.vx,q.vz);if(o>46){q.vx*=46/o;q.vz*=46/o}
 }
 const push=min(.6,deep/arm);q.tx+=mx*push;q.tz+=mz*push
}
// ---- 从绕杆段出发 ----
function startGates(){
 const s=snowBody,G=ride.gate,[x,z,t]=alongRun(G.run,G.d-32,G.u),yaw=atan2(-t[0],-t[1]);setTrek(false);standUp();uphill=false;refillTrees();hill.last=G.run;hill.going=true;
 Object.assign(player,{x,z,yaw,pitch:-.17,fov:61,eye:1.47,velocity:0,bob:0,tilt:0,side:0,phase:0});view.yaw=yaw;view.pitch=-.17;lookingUntil=-1;fovWanted=61;
 putBody();streamTrees(true);const v=s.body.linvel();s.body.setLinvel({x:t[0]*4,y:v.y,z:t[1]*4},true);s.slide=true;updateTrail(true);
 notice('绕杆段　·　'+G.n+' 根旗杆　·　'+(touch?'按住刹车推摇杆漂移':'按住空格再按 A D 漂移'),4200)
}
// ---- 按键：E、Q 在空中管快慢，在雪上管跳跃和上板 ----
function askLeap(){const s=snowBody;if(s.slide&&!s.fly)s.wish=s.hitClock;else if(!s.fly&&!trekking&&(s.foot||s.onSlope))notice(touch?'上板以后才能跳　·　点「上板」':'上板以后才能跳　·　按 Q 上板',1500)}
function rideKey(c){const s=snowBody;if(trekking)return;if(s.fly)setGear(c==='KeyE'?2:0);else if(c==='KeyQ')toggleSkis();else askLeap()}
function wireRide(){
 const hop=q('skiHop');hop.onclick=null;hop.onpointerdown=ev=>{if(ev.button!==0)return;ev.preventDefault();wake();askLeap()};hop.onkeydown=ev=>{if(ev.code==='Enter'&&!ev.repeat){ev.preventDefault();askLeap()}};hop.oncontextmenu=ev=>ev.preventDefault();
 ['gearSlow','gearNormal','gearFast'].forEach((id,k)=>q(id).onclick=()=>{wake();if(snowBody.fly&&snowBody.gear!==k)setGear(k===1?snowBody.gear:k)});q('skiStep').onclick=()=>{wake();toggleSkis()}
}
const routeName=()=>{const s=snowBody;if(!s.slide||!s.onSlope)return '';const p=pisteNear(player.x,player.z,30);return p&&p.u>-p.left-1&&p.u<p.right+1?p.r.name+' · ':''};
// ===== 选雪道：在冬季航拍上看清从哪里出发、滑到哪里，再出发。K 键或「选雪道」随时可以打开重选 =====
const board={x0:-125,x1:1289,z0:-961,z1:70,at:'chair',base:null,places:[
 {id:'chair',run:0,name:'吊椅线',from:'山顶吊椅站',to:'村口公路桥',tip:'又宽又长，缓急相间，适合放开滑和起跳',go:()=>startRun(0)},
 {id:'red',run:1,name:'红缆车线',from:'缆车中段林边',to:'村东人行桥',tip:'道窄弯多，中段有一截陡坡',go:()=>startRun(1)},
 {id:'gates',run:0,name:'绕杆段',from:'吊椅线中段',to:'村口公路桥',tip:'旗杆一字排开，练漂移和 S 弯',go:()=>startGates()},
 {id:'west',name:'林间试滑',key:'Z',from:'村西林边',to:'村口雪路',tip:'短坡，树多，擦枝掉雪、撞树会失衡',go:()=>startPiste(true)},
 {id:'east',name:'东坡试滑',key:'X',from:'村东坡顶',to:'村口雪路',tip:'短坡，开阔，适合先熟悉转弯和刹车',go:()=>startPiste()}]};
const placeOf=id=>board.places.find(p=>p.id===id);
// 每个起点的路线和数字都从实际地形、雪道数据里量，不另写一份
function surveyPlaces(){
 if(board.ready)return;board.ready=true;const G=ride.gate,round=v=>v>=950?(v/1000).toFixed(1)+' km':Math.round(v/10)*10+' m';
 for(const p of board.places){
  if(p.run!==undefined){const r=hill.runs[p.run],cut=p.id==='gates'?G.d-32:0;p.path=cut?[]:r.p.map(a=>[a[0],a[1]]);
   if(cut){for(let d=cut;d<=G.d+G.n*G.step;d+=8){const a=alongRun(p.run,d,G.u);p.path.push([a[0],a[1]])}r.p.forEach((a,i)=>{if(r.s[i]>G.d+G.n*G.step+30)p.path.push([a[0],a[1]])});p.poles=ride.poles.filter(q=>q.gate>=0)}
   p.long=r.s.at(-1)-cut;const W=r.p.filter((a,i)=>r.s[i]>=cut).map(a=>a[2]+a[3]);p.wide=[Math.round(min(...W)),Math.round(max(...W))]
  }else{let x=p.id==='west'?-52:skiStart.x,z=p.id==='west'?23:skiStart.z,ax=0,az=-1;p.path=[[x,z]];p.long=0;      // 村边两处短坡：从起点朝前顺着坡势走，直到坡缓下来
   for(let i=0;i<60;i++){const [gx,gz]=landSlope(x,z),g=hypot(gx,gz);if(i>8&&g<.1)break;ax=ax*.9-gx*.25;az=az*.9-gz*.25;const l=hypot(ax,az);ax/=l;az/=l;x+=ax*2;z+=az*2;p.path.push([x,z]);p.long+=2}}
  const a=p.path[0],b=p.path.at(-1),ya=heightAt(a[0],a[1]),yb=heightAt(b[0],b[1]);p.top=Math.round(ya+1460);
  p.facts=[p.id==='gates'?G.n+' 根旗杆':round(p.long),'落差 '+Math.round(ya-yb)+' m',p.wide?'宽 '+p.wide.join('–')+' m':'海拔 '+p.top+' m']
 }
}
const boardAt=(k,x,z)=>[(x-board.x0)*k,(z-board.z0)*k];
function boardBase(w){                                                                       // 底图：冬季航拍；航拍以外的村边补一层按地形明暗画的雪色
 if(board.base?.width===w)return board.base;const c=board.base=document.createElement('canvas'),k=w/(board.x1-board.x0);c.width=w;c.height=Math.round(k*(board.z1-board.z0));const g=c.getContext('2d'),at=(x,z)=>boardAt(k,x,z);
 g.fillStyle='#e4e9f0';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';const im=u.slopeTex.value.image,[a,b]=at(hill.x,hill.z);g.drawImage(im,a,b,(hill.x1-hill.x)*k,(hill.z1-hill.z)*k);
 const e=10,tone=(x,z)=>{const h=heightAt(x,z),n=clamp(.5+(heightAt(x+e,z)-h)*.055-(heightAt(x,z+e)-h)*.05,0,1);return `rgb(${[196,206,220].map((v,i)=>Math.round(mix(v,[246,248,251][i],n))).join()})`};
 const L=document.createElement('canvas');L.width=Math.ceil((board.x1-board.x0)/e);L.height=Math.ceil((board.z1-board.z0)/e);const m=L.getContext('2d');
 for(let j=0;j<L.height;j++)for(let i=0;i<L.width;i++){const x=board.x0+(i+.5)*e,z=board.z0+(j+.5)*e,o=max(sm(-52,-78,x),sm(-52,-28,z),z>-240&&z<-20?sm(1,.72,hypot(max(0,abs(x-12)-58)/52,max(0,abs(z+118)-84)/34)):0);if(o<=0)continue;m.globalAlpha=o;m.fillStyle=tone(x,z);m.fillRect(i,j,1,1)}
 g.drawImage(L,0,0,L.width*e*k,L.height*e*k);
 g.fillStyle='#7d8794';for(const o of villageHouses.userData.shells||[]){const [x,z]=at(o.x,o.z);g.save();g.translate(x,z);g.rotate(-o.a);g.fillRect(-o.w*k/2,-o.d*k/2,o.w*k,o.d*k);g.restore()}
 g.fillStyle='#5f6977';for(const f of LECH.meta.foot){if(f.k==='墓园')continue;g.beginPath();f.p.forEach((q,i)=>g[i?'lineTo':'moveTo'](...at(q[0],q[1])));g.fill()}
 g.fillStyle='rgba(8,24,46,.13)';g.fillRect(0,0,c.width,c.height);
 // 两条缆车的索道
 g.lineWidth=1.1*c.width/560;g.strokeStyle='rgba(24,38,58,.62)';for(const i of [0,5]){const P=valley.lifts[i].l.p;g.beginPath();P.forEach((q,j)=>g[j?'lineTo':'moveTo'](...at(q[0],q[1])));g.stroke()}
 return c
}
function paintBoard(){
 const c=q('pickMap').firstElementChild,b=c.getBoundingClientRect(),w=Math.round(clamp(b.width*min(2,window.devicePixelRatio||1),240,1600));if(!b.width)return;const base=boardBase(w),g=c.getContext('2d');c.width=w;c.height=base.height;
 const k=w/(board.x1-board.x0),s=w/b.width,at=(x,z)=>boardAt(k,x,z),line=(P,width,color,alpha=1)=>{g.globalAlpha=alpha;g.lineWidth=width*s;g.strokeStyle=color;g.lineJoin=g.lineCap='round';g.beginPath();P.forEach((q,i)=>g[i?'lineTo':'moveTo'](...at(q[0],q[1])));g.stroke();g.globalAlpha=1};
 g.drawImage(base,0,0);const sel=placeOf(board.at),tint=p=>p.run===0?'#1463c4':p.run===1?'#cf2a26':'#0f8a6a',font=(z,v=600)=>g.font=v+' '+z*s+'px "PingFang SC","Microsoft Yahei",system-ui,sans-serif';
 for(const p of [...board.places.filter(p=>p!==sel&&p.id!=='gates'),sel]){const on=p===sel;line(p.path,on?7:4,'#fff',on?1:.72);line(p.path,on?4:2,tint(p),on?1:.8)}
 for(const f of sel.poles||[]){const [x,y]=at(f.x,f.z);g.fillStyle=f.gate%2?'#1463c4':'#e02a2a';g.beginPath();g.arc(x,y,2.6*s,0,7);g.fill();g.lineWidth=s;g.strokeStyle='#fff';g.stroke()}
 // 选中路线上的方向箭头和终点
 {let run=0,next=34;const P=sel.path.map(q=>at(q[0],q[1])),total=P.reduce((a,q,i)=>a+(i?hypot(q[0]-P[i-1][0],q[1]-P[i-1][1]):0),0);if(total<60*s)next=total*.55/s;
  for(let i=1;i<P.length;i++){const [x0,y0]=P[i-1],[x1,y1]=P[i],l=hypot(x1-x0,y1-y0);run+=l;if(run>=next*s&&run<total-10*s){next+=46;const a=atan2(y1-y0,x1-x0);g.save();g.translate(x1,y1);g.rotate(a);g.fillStyle='#fff';g.strokeStyle=tint(sel);g.lineWidth=1.6*s;g.beginPath();g.moveTo(6.5*s,0);g.lineTo(-4*s,5.2*s);g.lineTo(-1.6*s,0);g.lineTo(-4*s,-5.2*s);g.closePath();g.stroke();g.fill();g.restore()}}
  const e=P.at(-1);g.fillStyle='#fff';g.strokeStyle=tint(sel);g.lineWidth=3*s;g.beginPath();g.arc(e[0],e[1],4.6*s,0,7);g.fill();g.stroke()}
 const tag=(text,x,y,z=11.5,side=1)=>{font(z);const w=g.measureText(text).width+12*s,h=(z+8)*s;x=clamp(side>0?x:x-w,3*s,c.width-w-3*s);y=clamp(y-h/2,3*s,c.height-h-3*s);g.fillStyle='rgba(14,30,52,.86)';g.beginPath();g.roundRect(x,y,w,h,h/2);g.fill();g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';g.fillText(text,x+6*s,y+h/2+.5*s)};
 const [vx,vy]=at(8,-128);font(12,600);g.textAlign='center';g.textBaseline='middle';g.lineWidth=3.2*s;g.strokeStyle='rgba(240,245,251,.94)';g.strokeText('莱希村',vx,vy);g.fillStyle='#24354b';g.fillText('莱希村',vx,vy);
 for(const p of [...board.places.filter(p=>p!==sel),sel]){const on=p===sel,[x,y]=at(...p.path[0]),r=(on?12:9.5)*s;g.beginPath();g.arc(clamp(x,r+2*s,c.width-r-2*s),clamp(y,r+2*s,c.height-r-2*s),r,0,7);g.fillStyle=on?tint(p):'#fff';g.fill();g.lineWidth=(on?2.6:2)*s;g.strokeStyle=on?'#fff':tint(p);g.stroke();font(on?13:11.5,700);g.fillStyle=on?'#fff':tint(p);g.textAlign='center';g.fillText(board.places.indexOf(p)+1,clamp(x,r+2*s,c.width-r-2*s),clamp(y,r+2*s,c.height-r-2*s)+.5*s)}
 {const [x,y]=at(...sel.path[0]);if(sel.run!==undefined){tag('从这里出发',x-18*s,y+(y<30*s?6*s:0),11.5,-1);const [ex,ey]=at(...sel.path.at(-1));tag(sel.to,ex+11*s,ey,11.5)}else tag('从这里出发',x+18*s,y,11.5)}
 {const m=200*k,x=c.width-m-14*s,y=c.height-14*s;g.strokeStyle='#24354b';g.lineWidth=1.6*s;g.beginPath();g.moveTo(x,y-4*s);g.lineTo(x,y);g.lineTo(x+m,y);g.lineTo(x+m,y-4*s);g.stroke();font(10.5,500);g.fillStyle='#24354b';g.textAlign='center';g.fillText('200 米',x+m/2,y-9*s)}
 const me=at(player.x,player.z);if(me[0]>0&&me[0]<c.width&&me[1]>0&&me[1]<c.height){g.fillStyle='#ff8a1f';g.strokeStyle='#fff';g.lineWidth=2*s;g.beginPath();g.arc(me[0],me[1],5*s,0,7);g.fill();g.stroke()}
}
function choosePlace(id,go){
 const p=placeOf(id);if(!p)return;if(go||board.at===id&&go!==false){board.at=id;openPicker(false);if(trekking)setTrek(false);p.go();return}
 board.at=id;for(const b of q('pickList').children){const on=b.dataset.place===id;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1}
 q('pickNote').textContent=p.from+' → '+p.to+'。'+p.tip+'。';q('pickGo').textContent='从「'+p.name+'」出发';paintBoard()
}
function openPicker(v){
 const el=q('picker');if(v===!el.hidden)return;
 if(v){if(snowBody.onSlope&&snowBody.slide&&hill.going)board.at=hill.last===1?'red':board.at==='gates'?'gates':'chair';if(hiddenHud)toggleHud(false);showHelp(false);audio.motion();controls.run=false;joy.x=joy.y=0;for(const k of Object.keys(controls))controls[k]=false;surveyPlaces();for(const b of q('pickList').children)b.querySelector('small').textContent=placeOf(b.dataset.place).facts.join(' · ')}
 el.hidden=!v;if(v){choosePlace(board.at,false);q('pickList').querySelector('[aria-checked=true]').focus({preventScroll:true})}else document.activeElement?.blur?.()
}
function pickerKey(ev){
 const c=ev.code,i=board.places.findIndex(p=>p.id===board.at),n=board.places.length;if(ev.metaKey||ev.ctrlKey||ev.altKey)return;
 if(ev.key==='Escape'||c==='KeyK'){ev.preventDefault();if(!ev.repeat)openPicker(false);return}
 const step=c==='ArrowDown'||c==='ArrowRight'?1:c==='ArrowUp'||c==='ArrowLeft'?-1:0;if(step){ev.preventDefault();choosePlace(board.places[(i+step+n)%n].id,false);q('pickList').children[(i+step+n)%n].focus();return}
 if(/^(Digit|Numpad)[1-9]$/.test(c)&&+c.slice(-1)<=n){ev.preventDefault();if(!ev.repeat)choosePlace(board.places[+c.slice(-1)-1].id);return}
 if((c==='Enter'||c==='NumpadEnter')&&document.activeElement?.id!=='pickClose'){ev.preventDefault();if(!ev.repeat)choosePlace(board.at,true)}
}
function wirePicker(){
 for(const b of q('pickList').children)b.onclick=()=>choosePlace(b.dataset.place);
 q('pickGo').onclick=()=>choosePlace(board.at,true);q('pickClose').onclick=()=>openPicker(false);
 q('picker').onclick=ev=>{if(ev.target===q('picker'))openPicker(false)};
 q('pickMap').onclick=ev=>{const b=q('pickMap').firstElementChild.getBoundingClientRect(),k=b.width/(board.x1-board.x0),X=(ev.clientX-b.left)/k+board.x0,Z=(ev.clientY-b.top)/k+board.z0;let best=26/k,hit=null;
  for(const p of board.places){const d=hypot(p.path[0][0]-X,p.path[0][1]-Z);if(d<best){best=d;hit=p}}if(!hit){best=14/k;for(const p of board.places)if(p.id!=='gates')for(const a of p.path){const d=hypot(a[0]-X,a[1]-Z);if(d<best){best=d;hit=p}}}if(hit)choosePlace(hit.id,false)};
 window.addEventListener('resize',()=>{if(!q('picker').hidden)paintBoard()})
}
function resetFlinch(s){
 s.stagger=null;s.recover=0;s.previousHit=-100;s.previousBrush=-100;resetRide(s);
}
function readBoughContacts(s,entry){
 const dt=tick,clock=s.hitClock+=dt;
 let struck,force=0;
 s.hitQueue.drainContactForceEvents(e=>{
  const first=e.collider1(),second=e.collider2();
  const tree=s.trunkByHandle.get(first===s.shape.handle?second:first);
  if(!tree)return;
  // Keep the largest solver reaction in this substep. Never retain the
  // temporary Rapier event beyond this callback.
  const j=e.totalForceMagnitude()*dt;
  if(j>force){struck=tree;force=j}
 });
 const before=hypot(entry.x,entry.y,entry.z);steelTouch(struck,s.body.translation());
 if(struck&&(s.fly||before<1.65||!s.slide&&s.grounded&&before<2.7))lightTouch(s,struck,entry);
 if(s.fly||trekking)return;
 if(before<1.65||(!s.slide&&s.grounded&&before<2.7))return;
 const pos=s.body.translation();
 if(struck&&clock-s.previousHit>.4&&force>38){
  respondToTree(s,struck,entry,pos,force,null);return
 }
 if(!s.slide||clock-s.previousHit<.55||clock-s.previousBrush<.23)return;
 const candidates=[];
 s.world.collidersWithAabbIntersectingAabb(pos,{x:5.3,y:1,z:5.3},c=>{
  const t=s.trunkByHandle.get(c.handle);
  if(!t||clock-t.contact<=1.3)return true;
  const d=hypot(pos.x-t.x,pos.z-t.z);
  // If the trunk will contact the capsule this tick, let its solver
  // transient dominate. Avoid a second sound on the same rendered frame.
  if(d>radius+t.r+.10&&d<radius+t.reach+.03)candidates.push(t);
  return true
 });
 for(const t of candidates)for(const limb of t.limbs){
   const a=limb.point;
   if(hypot(pos.x-a.x,pos.z-a.z)>radius+limb.span+.03)continue;
   const hit=s.shape.contactShape(limb.shape,a,limb.rotation,0);
   if(!hit)continue;
   respondToTree(s,t,entry,pos,0,hit);return
 }
}
function respondToTree(s,t,v,p,solverImpulse,branch){
 const b=s.body,clock=s.hitClock,before=hypot(v.x,v.y,v.z);
 const speed=max(.1,hypot(v.x,v.z)),mass=b.mass();
 const distance=max(.01,hypot(p.x-t.x,p.z-t.z));
 const nx=(p.x-t.x)/distance,nz=(p.z-t.z)/distance;
 const off=(v.x*nz-v.z*nx)/speed,side=off>=0?1:-1;
 const approach=max(0,-v.x*nx-v.z*nz),direct=sat(approach/speed);
 const core=!branch;
 let pushed=0;
 if(core){
  // Rapier has already resolved the normal component, including rebound.
  // Snow under the caught ski dissipates the remaining tangential motion.
  const u=b.linvel(),f=clamp((solverImpulse/(mass*max(1,before)))*.53,.06,.69);
  const brake={x:-u.x*f*mass,y:-u.y*f*mass,z:-u.z*f*mass};
  b.applyImpulse(brake,true);
  pushed=hypot(brake.x,brake.y,brake.z);
  s.previousHit=clock
 }else{
  // A brush through snow-laden boughs slows the skier and deflects the
  // line of travel. Do not preempt an imminent impact with the trunk.
  const u=b.linvel(),f=.105+.135*abs(off);
  const slip=speed*.053*abs(off)*side;
  const impulse={x:mass*(-f*u.x-slip*v.z/speed),y:-mass*f*u.y,z:mass*(-f*u.z+slip*v.x/speed)};
  b.applyImpulse(impulse,true);
  pushed=hypot(impulse.x,impulse.y,impulse.z);s.previousBrush=clock
 }
 t.contact=clock;
 const u=b.linvel(),after=hypot(u.x,u.y,u.z);
 const strength=core?clamp(solverImpulse/(mass*9.8),.19,1):.15+.19*sat(before/14);
 const hard=core&&solverImpulse/mass>3.2&&s.slide;
 s.stagger={start:clock,side,strength,core,hard,duration:hard?1.16:core?.56:.38};
 if(hard)s.recover=1.44;
 window.treeHits.push({t:now,kind:core?'trunk':'branch',x:p.x,z:p.z,treeX:t.x,treeZ:t.z,
  hard,speedBefore:before,speedAfter:after,impulse:core?solverImpulse:pushed,
  solverImpulse,addedImpulse:pushed,normalSpeed:approach,side,incidence:direct});
 if(window.treeHits.length>48)window.treeHits.shift();
 castPowder(p,t,branch?.point2,nx,nz,strength,core);
 shakeTree(t,(core?clamp(.22+.075*before*(.45+.55*direct),.25,1):.16+.26*sat(before/14))*(s.slide?1:.5),v.x,v.z,branch?.point2?.y??p.y+.1);
 if(hard)splashLens(strength);
 audio.treeStrike(core,strength,side);
}
function motionFlinch(s){
 const hit=s.stagger;
 if(!hit)return;
 const age=s.hitClock-hit.start,k=age/hit.duration;
 if(k>=1){s.stagger=null;return}
 const wave=sm(0,.085,age)*(1-sm(.18,1,k)),jolt=sin(41*age)*exp(-11*age);
 const amplitude=hit.strength*(.28+.72*walkLevel);
 const sway=(hit.core?.325:.195)*wave+.109*jolt;
 cam.rotation.z+=hit.side*sway*amplitude;
 cam.rotation.x+=amplitude*(-.275*wave+.158*jolt);
 cam.rotation.y+=hit.side*amplitude*(.102*wave-.072*jolt);
 cam.position.y-=amplitude*(hit.hard?.56:.24)*wave;
 cam.updateMatrixWorld();
}
function castPowder(p,t,point,nx,nz,strength,core){
 const n=floor((core?87:48)+88*strength);
 for(let i=0;i<n;i++){
  const floorBurst=core&&i<n*.62;
  const a=rand(0,PI*2),r=rand(.08,.34),g=rand(.33,1.68)*(.62+strength*.49);
  const x=point?.x??p.x-nx*.24,z=point?.z??p.z-nz*.24;
  const y=floorBurst?p.y-sole+.13:(point?.y??p.y)+rand(.12,1.18);
  bits.push({t:0,x:x+r*cos(a),y,z:z+r*sin(a),vx:nx*g+cos(a)*g,vz:nz*g+sin(a)*g,
    vy:floorBurst?rand(1.4,5.95):rand(-1.6,.9)})
 }
}

async function bootPhysics(){
 const R=RAPIER,D=R.ColliderDesc;
 await R.init();
 const s=snowBody,w=s.world=new R.World({x:0,y:-9.81,z:0});
 w.timestep=tick;w.maxCcdSubsteps=3;
 function place(desc,x,y,z){
  return w.createCollider(desc.setTranslation(x,y,z).setFriction(0).setRestitution(0));
 }
 const box=(x,y,z,a,b,c,yaw=0)=>place(D.cuboid(a/2,b/2,c/2).setRotation({x:0,y:sin(yaw/2),z:0,w:cos(yaw/2)}),x,y,z);
 // Rows along +Z, columns along +X, stored column-major by Rapier.
 const nx=570,nz=870,heights=new Float32Array((nx+1)*(nz+1));
 for(let i=0;i<=nx;i++){
  if(i&&i%128===0)await yieldScene();
  for(let j=0;j<=nz;j++)heights[i*(nz+1)+j]=villageBed(-95+i*190/nx,-219+j*290/nz,190/nx);
 }
 s.field=place(D.heightfield(nz,nx,heights,{x:190,y:1,z:290},R.HeightFieldFlags.FIX_INTERNAL_EDGES),0,0,-74);
 // Contain CCD at the surveyed edge. The UI warns before reaching these walls.
 const trunk=(x,z,h,r)=>{
  if(x< -93||x>93||z< -216||z>69)return;
  place(D.cylinder((h+.65)*.5,r),x,heightAt(x,z)+(h-.65)*.5,z);
 };

 s.trees=[];s.trunkByHandle=new Map();s.hitQueue=new R.EventQueue(true);s.hitClock=0;
 resetFlinch(s);
 function grow(x,z,h,pine=true,free=false){
  if(!free&&(x< -97||x>97||z< -220||z>73))return;
  const r=clamp((pine?.022:.017)*h+.041,.116,.369),base=heightAt(x,z);
  const top=.85*h;
  const desc=D.cylinder((top+.72)*.5,r)
    .setTranslation(x,base+(top-.72)*.5,z)
    .setRestitution(.16).setRestitutionCombineRule(R.CoefficientCombineRule.Max)
    .setFriction(.31).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
    .setContactForceEventThreshold(475);
  const collider=w.createCollider(desc);
  let limbs=boughs.get(stemKey(x,z))||[];
  if(!limbs.length){
   // Crossed distant stand cards have no physical limb vectors. Use only
   // the lower portion of their silhouette, and keep the centre solid.
   const high=h*(pine?.095:.22);
   for(let j=0;j<9;j++){
     const a=j*2.4+x*2.8+z*.22,len=(.147+.027*sin(3*a))*h;
     const P=new V(x,base+high+h*(j%3)*.044,z);
     limbs.push(bough(P,new V(x+len*cos(a),P.y+(pine?-.08:.33)*len,z+len*sin(a)),.19*len));
   }
  }
  const reach=max(...limbs.map(p=>hypot(p.point.x-x,p.point.z-z)+p.span));
  const tree={x,z,h,r,base,reach,limbs,pine,contact:-100,handle:collider.handle,collider};
  s.trees.push(tree);s.trunkByHandle.set(collider.handle,tree);return tree
 }
 for(const [x,z,h,white] of wood.userData.stems)grow(x,z,h,!white);
 for(const t of routeTrees)grow(t.x,t.z,t.h,t.pine);
 boughs.clear();

 for(const a of wayside.userData.props)trunk(a.x,a.z,a.r>.3?.94:a.r>.19?3.53:a.r>.15?2.38:.82,a.r);
 for(const side of [-1,1])for(let j=1;j<railPath.length;j++){
  const [x,z]=railPath[j],[px,pz]=railPath[j-1];
  const a=side*(x+px)*.5,b=(z+pz)*.5;
  box(a,heightAt(a,b)+.32,b,.19,1.18,hypot(x-px,z-pz)+.14,atan2(side*(x-px),z-pz));
 }
 // Full volumes for walls. A convex gable follows the roof pitch all the way to the snow cap.
 function chalet(x,y,z,a,wid,dep,eave,ridge,span,length){
  box(x,y+(eave-2)*.5,z,wid,eave+2,dep,a);
  const points=[];
  for(const v of [-length,length])for(const [u,h] of [[-span,eave-.4],[-span,eave],[0,ridge],[span,eave],[span,eave-.4]])points.push(u,h,v);
  const roof=D.convexHull(new Float32Array(points));
  if(roof)place(roof.setRotation({x:0,y:sin(a/2),z:0,w:cos(a/2)}),x,y,z);
 }
 for(const o of villageHouses.userData.shells){
  const {x,y,z,a,w,d,small,ridge,span,length,rise,depth}=o;
  const eave=ridge-rise+depth,top=ridge+depth,turn={x:0,y:sin(a/2),z:0,w:cos(a/2)};
  box(x,y+(eave-2)*.5,z,w+.14,eave+2,d+.12,a);
  // 屋顶分三块：两片斜屋面（雪顶到檩条底，檐口多带一圈檐沟，山墙多出挡风铁件）和墙身上方的山尖。出檐下面是空的，人能站进去
  const lip=span+.155,edge=eave-depth,wing=w/2+.3,under=edge+rise*(1-wing/span),solidHull=(P,L)=>{const h=D.convexHull(new Float32Array([-L,L].flatMap(v=>P.flatMap(([u,h])=>[u,h,v]))));if(h)place(h.setRotation(turn),x,y,z)};
  for(const s of [-1,1])solidHull([[0,top],[0,ridge-.26],[s*span,eave],[s*span,edge-.21],[s*lip,edge-.03],[s*lip,edge-.195]],length+.035);
  solidHull([[-wing,eave-.6],[-wing,under],[0,ridge],[wing,under],[wing,eave-.6]],d/2+.3);
  place(D.roundCuboid(w/2,(eave+2)/2-.32,d/2,.32).setRotation(turn),x,y+(eave-2)/2,z);      // 墙外均匀 32 cm：窗台、百叶伸出 34.5 cm，不再陷进身体；圆角，墙角不会多挡
  for(const [px,py,pz,pw,ph,pd] of o.solid||[])box(x+px*cos(a)+pz*sin(a),y+py+ph/2,z+pz*cos(a)-px*sin(a),pw+.04,ph,pd+.04,a);      // 每侧放宽 2 cm
 }
 s.lech=lechColliders(place,D);
 await yieldScene();
 await hillPhysics(D,place,box,grow);await yieldScene();lifePhysics(D,place);

 listSolids();
 s.body=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,5,8.73).lockRotations().setCcdEnabled(true).setCanSleep(false));
 s.shape=w.createCollider(D.capsule(sole-radius,radius).setMass(78).setFriction(0).setRestitution(0),s.body);
 w.step();
}
function exploreState(){
 const s=snowBody;
 return {mode:trekking?'trek':s.fly?'fly':!s.grounded&&(s.alt>.13||s.body.linvel().y< -3)?'fall':s.slide?'ski':'walk',
  x:player.x,z:player.z,y:s.feet,alt:s.alt,speed:s.speed,slope:s.grade}
}
window.exploreState=exploreState;
const noVelocity=()=>({x:0,y:0,z:0});
function putBody(snap=null){
 const s=snowBody,p=player;
 if(!s.body)return;
 resetFlinch(s);
 const feet=snap?.feet??(heightAt(p.x,p.z)+.042);
 Object.assign(s,{fly:false,slide:false,grounded:true,impact:0,carry:0,feet,alt:0,grade:0,turn:0,speed:0,launch:0,edgeTime:-10},snap||{});
 s.body.setTranslation({x:p.x,y:feet+sole,z:p.z},true);
 s.body.setLinvel(snap?.velocity||noVelocity(),true);
 s.body.setGravityScale(s.fly?0:1,true);
}
function savedBody(){
 const {fly,slide,grounded,feet,alt,speed,grade,launch,foot,gear}=snowBody;
 return {fly,slide,grounded,feet,alt,speed,grade,launch,foot,gear,velocity:snowBody.body.linvel()}
}
function toggleFlight(){
 const s=snowBody;
 if(player.sit)standUp();
 resetFlinch(s);
 s.fly=!s.fly;s.slide=false;s.launch=0;s.turn=0;s.impact=0;
 s.body.setGravityScale(s.fly?0:1,true);
 if(s.fly){
  const v=s.body.linvel();
  s.body.setLinvel({x:v.x*.5,y:0,z:v.z*.5},true);
  if(s.alt<2.3)s.launch=.87;
  if(view.pitch>-.14)view.pitch=-.24;
  notice(touch?'自由飞行　·　摇杆移动，长按升降':'自由飞行　·　WASD 移动　空格上升　C 下降　F 下落',2900)
 }else{
  s.grounded=false;
  notice('重力下落　·　再按 F 可重新飞行',1700)
 }
}
function goToSquare(){
 setTrek(false);standUp();uphill=false;
 Object.assign(player,{x:.5,z:-134,pitch:.352,yaw:-.052,fov:66,eye:1.59,bob:0,side:0,tilt:0,velocity:0,phase:0});
 view.pitch=player.pitch;view.yaw=player.yaw;lookingUntil=-1;fovWanted=66;
 putBody();updateTrail(true);
 notice(touch?'钟楼广场　·　摇杆移动，拖动环视':'钟楼广场　·　WASD 移动，拖动环视',1650)
}
function startPiste(west=false){
 setTrek(false);standUp();uphill=false;refillTrees();
 Object.assign(player,west?{x:-52,z:23,yaw:0,pitch:-.402}:skiStart,{eye:1.47,velocity:0,bob:0,tilt:0,side:0,phase:0});
 view.yaw=player.yaw;view.pitch=player.pitch;lookingUntil=-1;
 putBody();snowBody.slide=true;updateTrail(true);
 if(west)notice(touch?'西坡林间　·　摇杆左右转弯，按住刹车':'西坡林间　·　A D 避开树干　空格刹车',2600);else notice(touch?'东坡　·　左右转弯，按住刹车减速':'东坡　·　A D 转弯　W 加速　S 减速　空格刹车',2800)
}
function resumeRoute(){
 if(trekking){setTrek(false);return}
 const p=player,s=snowBody;
 if(s.fly||s.slide||!s.grounded||abs(p.x-roadX(p.z))>.8||p.z>turnZ||p.z<plazaZ){
  p.z=clamp(p.z,plazaZ,turnZ);
  p.x=roadX(p.z);p.tilt=p.bob=p.side=0;
  putBody();updateTrail(true);
 }
 setTrek(true);
}
function groundProbe(pos){
 const s=snowBody;
 // A support ray distinguishes ground and rooftops from vertical trunks and house walls.
 const ray=new RAPIER.Ray(pos,{x:0,y:-1,z:0});
 const h=s.world.castRayAndGetNormal(ray,sole+.43,true,undefined,undefined,s.shape);
 const land=!h||(s.ground?s.ground.has(h.collider.handle):h.collider.handle===s.field.handle);
 const [nx,nz]=land?landSlope(pos.x,pos.z):[-h.normal.x/max(.21,h.normal.y),-h.normal.z/max(.21,h.normal.y)];
 const grade=Math.atan(hypot(nx,nz))*180/PI;
 const grounded=!!h&&h.normal.y>.21&&h.timeOfImpact<=sole+.048+radius*(1/max(.43,h.normal.y)-1);
 return {grounded,grade,nx,nz,land,gap:h?max(0,h.timeOfImpact-sole-radius*(1/max(.43,h.normal.y)-1)):9};
}

// Gravity is integrated by Rapier. Walking supplies traction, skis only steer
// the tangent velocity and dissipate energy. Once airborne neither applies.
function advanceBody(ax,az,run,brake){
 const s=snowBody,b=s.body,pos=b.translation(),v=b.linvel(),dt=tick;nearSolids(pos);
 const g=groundProbe(pos),down=g.grade,contact=g.grounded||s.foot&&g.gap<.36&&v.y<1.5&&v.y>-3.5;
 const mag=max(1,hypot(ax,az)),a=player.yaw;
 const dx=(ax*cos(a)+az*sin(a))/mag,dz=(az*cos(a)-ax*sin(a))/mag;
 const speed=hypot(v.x,v.z),fast=hypot(speed,v.y);
 s.grade=down;const slope=s.onSlope=onSlope(pos.x,pos.z);
 if(s.fly){
  const up=!!(controls.Space||controls.up),dn=!!(controls.KeyC||controls.down);
  if(up||dn)s.launch=0;
  const target=up?1:dn?-1:s.launch>0?.59:0;
  s.launch=max(0,s.launch-dt);
  const [rate,lift,ease]=flightPace(s,run,hypot(ax,az)>.05),vy=target*lift;
  v.x=damp(v.x,dx*rate,ease,dt);v.z=damp(v.z,dz*rate,ease,dt);
  v.y=damp(v.y,min(vy,max(-15,(flyTop(pos.x,pos.z)-pos.y)*4)),8,dt);
  s.turn=damp(s.turn,-ax*.038,5,dt)
 }else if(contact){
  if(!s.grounded)touchDown(s,g,v,pos);
  if(!s.grounded&&v.y< -4){
   s.impact=min(.22,-v.y*.012);
   if(g.land)puff(pos.x,pos.y-sole,pos.z,min(42,Math.floor(-v.y*3)));
  }
  // Enter by slope alone, coast across the runout, regain traction at low speed.
  const climb=g.nx*dx+g.nz*dz;                                                                     // 朝着走的方向：正为上坡。雪场上只有朝下才起滑，朝上照常迈步
  if(!s.slide&&!s.foot&&(down>=23||slope&&down>=9&&(az<-.1&&climb<-.06&&!onPath(pos.x,pos.z)||speed>2.2&&g.nx*v.x+g.nz*v.z<-.06*speed))){if(leaving(s,pos,climb))skisOff(s,'走开');else s.slide=true;if(player.sit)standUp()}
  if(s.slide&&(slope?speed<.6&&(down<8&&az>=-.1||down<22&&az<-.1&&climb>.06):down<16&&speed<1.08)){s.slide=false;if(s.halt||riding(s)&&s.wall&&!s.wall.tree&&s.hitClock-s.wall.t<.6)skisOff(s,s.halt?'脱板':'撞停')}
  if(s.slide)stepOff(s,ax,az,brake,speed);else s.slid=s.skid=s.slip=0;
  if(s.slide){
   if(s.halt)brake=true;
   const steering=clamp(ax,-1,1),nose=skidStep(s,steering,brake,speed,dt),bend=mix(1.73,.73,sat(speed/18));
   const delta=dt*(-steering*mix(bend,min(bend*1.55,15/max(2,speed)),s.skid)+1.35*s.slip*(1-s.skid));
   const vx=v.x*cos(delta)+v.z*sin(delta),vz=v.z*cos(delta)-v.x*sin(delta);
   if(speed>1.2)view.yaw+=delta+nose*.62;
   s.turn=damp(s.turn,-.116*steering*sm(.2,8,speed)*(1+.6*s.skid),6,dt);
   const resistance=(slope?pisteIn(pos.x,pos.z,1)?.62:1.12:down<10?3.05:1.06)+.009*fast*fast+1.1*abs(steering)+6.6*max(0,az);
   const decel=brake?mix(16.5,2+4.6*abs(s.slip),s.skid):resistance;
   const k=fast>.001?max(0,min(19,fast-decel*dt))/fast:0;
   const push=brake?0:max(0,-az)*2.1*dt;
   v.x=vx*k-sin(a)*push;v.z=vz*k-cos(a)*push;v.y*=k;
   if(brake&&fast<.25)v.x=v.z=v.y=0;
  }else{
   const rate=(run?4.42:1.95)*(1-.23*depthAt(pos.x,pos.z))/sqrt(1+(g.nx*dx+g.nz*dz)**2);
   v.x=damp(v.x,dx*rate,20,dt);v.z=damp(v.z,dz*rate,20,dt);
   v.y=s.foot?footRise(s,g,v,run):g.nx*v.x+g.nz*v.z;pressHint(s,ax,az,speed);
   s.turn=damp(s.turn,0,8,dt);
  }
 }else{
  s.turn=damp(s.turn,0,3,dt);
 }
 if(!s.fly)leap(s,v,g,contact);s.air=contact?0:s.air+dt;
 if(s.daze>0){const e=exp(-dt*6.5);v.x*=e;v.z*=e;if(contact)v.y*=e;s.daze=max(0,s.daze-dt);if(!s.daze&&s.slide&&contact)skisOff(s,'撞停')}

 const locked=s.recover>1.04;
 s.recover=max(0,s.recover-dt);
 if(!s.fly&&contact&&s.slide&&!brake){
   if(locked){
    const retain=exp(-dt*8.3);
    v.x*=retain;v.z*=retain;v.y*=retain
   }else if(s.recover>0&&hypot(ax,az)>.1){
    // Short push on either ski: even hard contact on a steep slope leaves
    // a way out. This is a velocity target, never a position change.
    const goal=2.42;
    v.x=damp(v.x,goal*dx,11,dt);v.z=damp(v.z,goal*dz,11,dt);
    v.y=g.nx*v.x+g.nz*v.z
   }else if(speed<1.36&&abs(ax)>.2){
    const push=clamp(ax,-1,1)*dt*4.2;
    v.x+=cos(a)*push;v.z-=sin(a)*push
   }
 }

 const nearEdge=edgeGap(pos.x,pos.z);
 if(nearEdge<2&&now-s.edgeTime>4){s.edgeTime=now;notice('已到雪谷边界　·　转向返回，或按 R 回到观景台')}
 // Firm boot contact on gentle slopes and ski edges when braking.
 const grip=!s.fly&&contact&&(!s.slide&&hypot(ax,az)<.03||s.slide&&brake&&speed<.4);
 if(grip){v.x=v.z=0;v.y=g.grounded?0:-min(.6,max(0,g.gap-.1)*6)}
 if(s.grip!==grip){s.shape.setFriction(grip?3.6:0);s.grip=grip}
 const soft=s.fly?s.speed>20?max(.22,meetSolid(s,b,pos,v)):.22:meetSolid(s,b,pos,v);if(s.soft!==soft){s.soft=soft;b.setSoftCcdPrediction(soft)}
 b.setLinvel(v,true);s.world.step(s.hitQueue);
 readBoughContacts(s,v);solidTouch(s,v);poleStep(s);
 const n=b.translation(),u=b.linvel();
 player.x=n.x;player.z=n.z;s.feet=n.y-sole;
 s.grounded=contact;s.alt=max(0,s.feet-heightAt(n.x,n.z));
 s.speed=hypot(u.x,u.y,u.z);
 if(!Number.isFinite(n.y)||s.alt>(slope?260:145)||s.feet< -55)home();else if(slope&&s.feet<heightAt(n.x,n.z)-2)putBody();
}
function skiMark(x,z,angle,len,fade=1){
 const k=trace;
 k.save();k.translate(((x-u.walkOrigin.value.x)/field+.5)*res,((z-u.walkOrigin.value.y)/field+.5)*res);
 k.rotate(-angle);k.scale(unit,unit);
 k.globalAlpha=fade;
 for(const edge of [-.166,.166]){
  k.fillStyle='#491669';k.fillRect(edge-.07,-len*.5,.14,len);
  k.fillStyle='#cb3806';k.fillRect(edge-.046,-len*.5,.092,len)
 }
 k.restore();trackMat.needsUpdate=true;
}
function controlWalk(dt){
 const s=snowBody,p=player,ox=p.x,oz=p.z;
 if(q('sheet')&&!(q('sheet').hidden&&q('picker').hidden))return;
 const edge=s.slide&&!s.fly&&!!(controls.Space||controls.brake)&&(s.speed>1.5||s.skid>.05);                    // 滑行中按住刹车时，左右方向键也管转向；其余时候仍是环视
 const x=(+!!(controls.KeyD||edge&&controls.ArrowRight))-(+!!(controls.KeyA||edge&&controls.ArrowLeft))+joy.x,z=(+!!controls.KeyS)-(+!!controls.KeyW)+joy.y;
 const run=!!(controls.ShiftLeft||controls.ShiftRight||controls.run);
 if(controls.ArrowLeft&&!edge)view.yaw+=dt*1.39;if(controls.ArrowRight&&!edge)view.yaw-=dt*1.39;
 if(controls.ArrowUp)view.pitch+=dt*1.01;if(controls.ArrowDown)view.pitch-=dt*1.01;
 if(!edge&&(controls.ArrowLeft||controls.ArrowRight)||controls.ArrowUp||controls.ArrowDown)lookingUntil=now+3.3;
 if(hypot(x,z)>.05){if(trekking)setTrek(false);if(p.sit)standUp()}
 const guided=trekking;
 if(guided){
  walkRoad(dt);putBody();s.grade=Math.atan(abs(roadRise(p.z+.5)-roadRise(p.z-.5)))*180/PI;s.speed=hypot(p.x-ox,p.z-oz)/max(.001,dt);
 }else{
  s.carry+=min(.11,dt);
  while(s.carry+1e-8>=tick){
   s.carry-=tick;advanceBody(x,z,run,!!(controls.Space||controls.brake))
  }
 }
 if(s.slide&&!s.fly&&s.recover<=0&&now>lookingUntil&&s.speed>1.06){
  const v=s.body.linvel(),along=atan2(-v.x,-v.z);
  const target=atan2(heightAt(p.x-sin(along)*10,p.z-cos(along)*10)-s.feet,10);
  view.pitch=damp(view.pitch,clamp(target*.72-.085,-.72,-.04),2.85,dt);
  view.yaw+=turn(view.yaw,along+s.slip*.62)*(1-exp(-dt*2.03));
 }
 view.pitch=clamp(view.pitch,-1.48,1.34);
 p.pitch=damp(p.pitch,view.pitch,13,dt);p.yaw=damp(p.yaw,view.yaw,14,dt);
 p.eye=damp(p.eye,p.sit?.94:s.slide?1.38:1.59,5.5,dt);s.impact=damp(s.impact,0,7.2,dt);
 const boost=s.slide?sm(1,17,s.speed)*8.1:s.fly?sm(6,19,s.speed)*4+sm(19,32,s.speed)*5:sm(132,151,-p.z)*min(8.5,max(0,76-fovWanted));
 p.fov=damp(p.fov,fovWanted+boost,6,dt);
 hillStep(dt);updateTrail();drawPoles();
 const dist=hypot(p.x-ox,p.z-oz);
 if(!s.fly&&!s.slide&&s.grounded)step(dist>.0001?p.x-ox:0,dist>.0001?p.z-oz:0,run,dt);
 else{
  p.bob=damp(p.bob,0,14,dt);p.side=0;p.velocity=0;
  p.tilt=damp(p.tilt,s.turn*walkLevel,9,dt);
  if(s.slide&&s.grounded&&dist>.009&&s.alt<.2&&dist<3){
   const xm=(p.x+ox)/2,zm=(p.z+oz)/2,angle=atan2(ox-p.x,oz-p.z);
   skidMark(s,xm,zm,angle,dist);skidSpray(s,player.x,player.z,angle,dist);
   if(s.speed>4&&abs(s.turn)>.03)puff(xm,s.feet+.035,zm,3)
  }
 }
 audio.motion(s.fly||!s.grounded||s.slide?s.speed:0,s.slide&&s.grounded,controls.brake||controls.Space?1:abs(s.turn)*7);
 if(s.fly||s.alt>1)brushCrown(s);
 setCamera();motionFlinch(s);refreshTrek()
}

function standUp(){player.sit=false;seatReturn=null}
function seat(){
 if(player.sit)standUp();else player.sit=true;
 sound('click')
}
function frame(dt){
 now+=dt;shutterVP=null;if(airSolo)soloFrame();else if(film)direct(now,dt);else controlWalk(dt);
 weather(dt);refreshSnow(dt);drift(dt);
 lens();if(film)paintFilm(now);
 if(window.paintHUD)window.paintHUD()
}


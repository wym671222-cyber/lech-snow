
function fullActive(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
async function toggleFull(){
 const el=q('app');
 try{
  if(fullActive())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
 }catch{
  notice('浏览器暂不支持全屏，可用 H 隐藏界面')
 }
}
function fullChanged(){
 const active=fullActive(),b=q('full');
 b.title=active?'退出全屏 · G':'全屏 · G';
 b.setAttribute('aria-label',b.title);
 b.setAttribute('aria-pressed',String(active));
 b.innerHTML=svg(active?'shrink':'full');
 requestAnimationFrame(mobileSize)
}

let muted=false,bgm=true,engaged=false,hiddenHud=false,tMsg=0,hiddenHelp=false;
function notice(msg,duration=1900){let a=q('hint');a.textContent=msg;a.classList.add('up');clearTimeout(tMsg);tMsg=setTimeout(()=>a.classList.remove('up'),duration)}
function wake(){
 if(!engaged){engaged=true;q('tip').hidden=true}
 if(!muted)audio.start()
}
function home(){
 controls.run=false;seatReturn=null;
 Object.assign(player,{x:.12,z:8.73,yaw:0,pitch:.018,eye:1.59,sit:false,velocity:0,side:0,tilt:0,phase:.56,bob:0});view.yaw=0;view.pitch=player.pitch=-.068;player.fov=fovWanted=65.8;uphill=false;lookingUntil=-1;setTrek(false);putBody();updateTrail(true);
}
function toggleHud(v){hiddenHud=v;q('hud').classList.toggle('vanish',v);q('recover').hidden=!v}
function snap(){
 sound('shutter');q('flash').animate([{opacity:.85},{opacity:0}],{duration:390});
 const a=document.createElement('a');a.href=q('gl').toDataURL('image/png');a.download='3D-雪谷实境-'+modeNames[mode]+'-'+Date.now()+'.png';a.click();notice('已保存三维场景画面')
}
function showHelp(v){q('sheet').hidden=!v;if(v)audio.motion();if(v){controls.run=false;joy.x=joy.y=0;Object.keys(controls).forEach(k=>controls[k]=false)}}
function toggleSnow(){fresh=!fresh;q('snow').classList.toggle('on',fresh);notice(fresh?'开始飘雪　·　足迹会慢慢变浅':'雪停了')}
function mainAction(id){
 wake();
 if(id==='full'){toggleFull();return}
 if(trekking&&['start','fly','seat','info'].includes(id))setTrek(false);
 if(film||airSolo){if(id==='vol'||id==='fsound'){muted=!muted;audio.setEnabled(!muted);q('fsound').innerHTML=q('vol').innerHTML=svg(muted?'quiet':'vol');return}if(airSolo)flyEnd();else finishFilm();return}
 switch(id){
 case 'vol':muted=!muted;audio.setEnabled(!muted);q('vol').innerHTML=svg(muted?'quiet':'vol');notice(muted?'已静音':'声音已开启');break;
 case 'bgm':bgm=!bgm;audio.setForest(bgm);q('bgm').lastElementChild.textContent=bgm?'林声开启':'林声关闭';break;
 case 'trek':resumeRoute();break;
 case 'start':startFilm();break;
 case 'fly':toggleFlight();break;
 case 'summit':startPiste();break;
 case 'pick':case 'pickHelp':showHelp(false);openPicker(true);break;
 case 'west':case 'westHelp':showHelp(false);startPiste(true);break;
 case 'peak':case 'peakHelp':showHelp(false);startRun();break;
 case 'plaza':case 'plazaHelp':showHelp(false);goToSquare();break;
 case 'seat':if(exploreState().mode==='walk')seat();break;
 case 'snap':snap();break;
 case 'snow':toggleSnow();break;
 case 'home':home();window.resetSunStrip?.();toMode(WINTER.ids[0]);weather(0,true);notice('回到雪坡起点');break;
 case 'hide':toggleHud(true);break;
 case 'recover':toggleHud(false);break;
 case 'info':showHelp(true);break;
 case 'ok':showHelp(false);break;
 case 'wobble':walkLevel=walkLevel===1?.45:walkLevel===0?1:0;q('wobble').textContent=walkLevel===1?'步伐起伏 · 自然':walkLevel?'步伐起伏 · 轻柔':'步伐起伏 · 关闭';break;
 }
}
function initialize(){
 let ui=q('hud');
 if(!renderMode){
  q('gl').addEventListener('dblclick',toggleFull);
  document.addEventListener('fullscreenchange',fullChanged);
  document.addEventListener('webkitfullscreenchange',fullChanged);
  let timer;
  const active=()=>{
   ui.classList.remove('rest');clearTimeout(timer);
   timer=setTimeout(()=>ui.classList.add('rest'),2700)
  };
  for(const e of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(e,active,{passive:true});
  active()
 }

 if(renderMode)return;
 const strip=q('strip');
 let sunIndex=mode,sunGrip=null,sunFloat=mode,sunDrag=false,sunBefore=now,staleBar=true,sunUpdated=0;
 window.resetSunStrip=()=>{
   if(sunGrip!==null&&strip.hasPointerCapture(sunGrip))strip.releasePointerCapture(sunGrip);
   sunIndex=sunFloat=0;sunGrip=null;sunDrag=false;window.liveSunDrag=null;
   delete strip.dataset.held;knob.style.left='0%';staleBar=true;
 };
 const n=WINTER.ids.length;
 q('gl').setAttribute('data-walk-scene','');q('home').setAttribute('data-walk-reset','');
 const knob=mountStrip(strip,n);
 window.walkState=()=>({progress:sunIndex/Math.max(1,n-1),stops:WINTER.ids.map(i=>modeNames[i]),view:{x:player.x,z:player.z,yaw:view.yaw,pitch:view.pitch,sitting:player.sit}});
 const adjust=(ev)=>{
  const b=strip.getBoundingClientRect();
  sunFloat=clamp((ev.clientX-b.left)/b.width*WINTER.ids.length-.5,0,WINTER.ids.length-1);
  window.liveSunDrag=sunFloat;const i=WINTER.ids[Math.round(sunFloat)];
  if(i!==mode)toMode(i);
  staleBar=true
 };
 strip.onpointerdown=ev=>{
   if(ev.button!==0||film||airSolo)return;
   wake();sunGrip=ev.pointerId;sunDrag=true;strip.dataset.held="true";
   strip.setPointerCapture(sunGrip);adjust(ev);
 };
 strip.onpointermove=ev=>{if(ev.pointerId===sunGrip){sunDrag=true;adjust(ev)}};
 strip.onlostpointercapture=strip.onpointercancel=()=>{sunGrip=null;window.liveSunDrag=null;delete strip.dataset.held;staleBar=true};
 strip.onpointerup=ev=>{if(ev.pointerId===sunGrip){adjust(ev);window.liveSunDrag=null;delete strip.dataset.held;sunGrip=null}};
 let pid=null,jo=null,at={}, keys={KeyZ:'west',KeyL:'peak',KeyB:'plaza',KeyX:'summit',KeyT:'trek',KeyF:'fly',KeyC:'seat',KeyP:'snap',KeyH:'hide',KeyN:'snow',KeyR:'home',KeyM:'vol',KeyV:'start',KeyK:'pick'};
 ui.querySelectorAll('button').forEach(button=>button.onclick=()=>{
  wake();if(button.dataset.mode!==undefined){toMode(+button.dataset.mode);return}
  mainAction(button.id)
 });
 document.addEventListener('keydown',ev=>{
  if(!window.albumReady||(ev.timeStamp>0&&ev.timeStamp<arrival.openedAt&&ev.code!=='KeyK'&&(ev.key!=='Escape'||q('picker').hidden)))return;
  if(!q('picker').hidden){pickerKey(ev);return}
  if(ev.key==='Escape'){if(airSolo)flyEnd();else if(film)finishFilm();else if(!q('sheet').hidden)showHelp(false);else toggleHud(!hiddenHud);return}
  if(ev.code==='Space'&&q('sheet').hidden)ev.preventDefault();
  if(ev.metaKey||ev.ctrlKey||ev.altKey||!q('sheet').hidden||ev.repeat)return;wake();
  let c=ev.code;if(c==='KeyG'){toggleFull();return}if(film||airSolo){if(c==='KeyM')mainAction('vol');else if(airSolo)flyEnd();else finishFilm();return}
  if(c.startsWith('Arrow')||c==='Space')ev.preventDefault();
  if(c==='KeyC'&&snowBody.fly){controls.KeyC=true;return}
  if(c==='KeyE'||c==='KeyQ'){rideKey(c);return}
  if(keys[c])mainAction(c==='KeyH'&&hiddenHud?'recover':keys[c]);else if(/^Digit[1-6]$/.test(c)&&+c.slice(-1)<=WINTER.ids.length)toMode(WINTER.ids[+c.slice(-1)-1]);else controls[c]=true;
 });
 document.addEventListener('keyup',e=>controls[e.code]=false);
 const canvas=q('gl');
 canvas.onpointerdown=ev=>{wake();if(film||airSolo)return;pid=ev.pointerId;at.x=ev.clientX;at.y=ev.clientY;canvas.setPointerCapture(pid);};
 canvas.onpointermove=ev=>{if(pid!==ev.pointerId)return;lookingUntil=now+3.5;let f=1.31/Math.max(460,canvas.clientHeight);view.yaw-=(ev.clientX-at.x)*f;view.pitch-=(ev.clientY-at.y)*f;at.x=ev.clientX;at.y=ev.clientY};
 canvas.onlostpointercapture=()=>pid=null;
 canvas.resumePointer=p=>{
   try{canvas.setPointerCapture(p.id)}catch{return}
   pid=p.id;at.x=p.x;at.y=p.y;
 };
 canvas.onwheel=ev=>{ev.preventDefault();if(!film&&!airSolo)fovWanted=clamp(fovWanted+ev.deltaY*.045,32,76)};
 const stick=q('joystick');
 let offsetX=0,offsetY=0;
 function dragStick(e){if(e.pointerId!==jo)return;let b=stick.getBoundingClientRect(),x=(e.clientX+offsetX-b.left-b.width/2)/(b.width*.42),z=(e.clientY+offsetY-b.top-b.height/2)/(b.width*.42),r=hypot(x,z);
 joy.x=x/max(1,r);joy.y=z/max(1,r);controls.run=r>1.12;q('stick').style.transform='translate('+joy.x*63+'%,'+joy.y*63+'%)'}
 stick.onpointerdown=ev=>{wake();jo=ev.pointerId;stick.setPointerCapture(jo);dragStick(ev)};stick.onpointermove=dragStick;
 // Keep the displacement of the held finger even when the two pads differ in size.
 stick.resumePointer=p=>{
   try{stick.setPointerCapture(p.id)}catch{return}
   const b=stick.getBoundingClientRect();
   jo=p.id;
   offsetX=b.left+b.width*(.5+.42*p.x)-p.clientX;
   offsetY=b.top+b.height*(.5+.42*p.z)-p.clientY;
   dragStick({...p,pointerId:jo});
 };
 function release(){offsetX=offsetY=joy.x=joy.y=0;jo=null;q('stick').style.transform='';controls.run=false}
 stick.onlostpointercapture=release;
 window.addEventListener('blur',()=>{release();for(let k in controls)controls[k]=false});

 const motionKeys=[['liftUp','up'],['liftDown','down'],['skiBrake','brake']];
 const labels={
  walk:['徒步','K 选雪道　·　F 飞行　·　B 广场','摇杆移动　·　滑动环视'],
  foot:['步行','Q 上板继续滑　·　K 选雪道','推摇杆走开　·　点「上板」继续滑'],
  hop:['跃起','空中保持惯性　·　落稳后可再跳','空中保持惯性'],
  trek:['漫步','T 暂停　·　WASD 接管','推动摇杆接管'],
  fly:['飞行','空格升　·　C 降　·　E 快飞　·　Q 慢飞　·　F 下落','按住升降　·　右侧换快慢'],
  fall:['腾空','F 恢复飞行','轻点自由飞行可再次升空'],
  ski:['滑行','A D 转向　·　空格刹车　·　空格加 A D 漂移　·　E 跳　·　Q 步行','摇杆转向　·　刹车加转向漂移']
 };
 const holds=motionKeys.map(([id,key])=>{
  const b=q(id);
  let owner=null;
  const pressKey=pointer=>{
    if(owner!==null||film||hiddenHud||!q('sheet').hidden)return;
    wake();owner=pointer;controls[key]=true;b.setAttribute('aria-pressed','true')
  };
  const releaseKey=ev=>{
    if(ev&&ev.pointerId!==owner)return;
    owner=null;controls[key]=false;b.setAttribute('aria-pressed','false')
  };
  b.onclick=null;
  b.onpointerdown=ev=>{
    if(ev.button!==0||owner!==null)return;
    ev.preventDefault();b.setPointerCapture(ev.pointerId);pressKey(ev.pointerId)
  };
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=releaseKey;
  b.onkeydown=ev=>{if(ev.code==='Enter'){ev.preventDefault();pressKey('Enter')}};
  b.onkeyup=ev=>{if(ev.code==='Enter')releaseKey()};
  b.onblur=()=>{if(owner==='Enter')releaseKey()};
  b.oncontextmenu=e=>e.preventDefault();
  b.setAttribute('aria-pressed','false');
  return {b,releaseKey}
 });
 const liftOff=()=>holds.forEach(h=>h.releaseKey());
 window.addEventListener('blur',liftOff);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)liftOff()});
 q('summit').title='东坡试滑 · X';q('pick').title='选雪道 · K';wirePicker();wireRide();
 q('start').title='看一遍 · V';
 q('home').title='回到雪坡起点 · R';
 const showText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 let sampleAt=-10;
 function paintJourney(){
   const state=window.exploreState();
   const active=state.mode,fly=active==='fly',ski=active==='ski',air=fly||active==='fall';
   const braking=ski||active==='fall';
   const me=snowBody,kind=active==='walk'&&me.foot?'foot':active==='fall'&&me.hop?'hop':active,gear=fly?me.gear:1,riding=ski||kind==='hop',step=riding||active==='walk'&&(me.foot||me.onSlope),skid=ski&&me.skid>.4,face=[kind,gear,step,skid].join();
   if(ui.dataset.journey!==active||ui.dataset.face!==face){
     sampleAt=-10;
     ui.dataset.journey=active;ui.dataset.face=face;
     const words=[(skid?'漂移':labels[kind][0])+(gear===1?'':gear?' · 快':' · 慢'),...labels[kind].slice(1)];
     showText(q('journeyMode'),words[0]);
     showText(q('driveGuide'),words[touch?2:1]);
     const label=fly?'结束飞行':'自由飞行',button=q('fly');
     showText(button.lastElementChild,label);
     button.title=label+' · F';button.setAttribute('aria-label',label);
     button.setAttribute('aria-pressed',String(fly));
     q('seat').hidden=fly||active==='fall'||ski;
     q('motion').hidden=!fly&&!braking&&!step;q('gears').hidden=!fly;q('skiHop').hidden=!riding;q('skiStep').hidden=!step;
     {const b=q('skiStep'),t=riding?'步行':'上板';showText(b.lastElementChild,t);b.title=t+' · Q';b.setAttribute('aria-label',t)}
     ['gearSlow','gearNormal','gearFast'].forEach((id,k)=>q(id).setAttribute('aria-pressed',String(gear===k)));
     for(const h of holds){
       h.b.hidden=h.b.id==='skiBrake'?!braking:!fly;
       if(h.b.hidden)h.releaseKey()
     }
   }
   if(now-sampleAt<.096&&now>=sampleAt)return;
   sampleAt=now;
   showText(q('velocity'),String(Math.round(state.speed*3.6)));
   showText(q('terrainReadout'),routeName()+(snowBody.onSlope?'海拔 '+Math.round(state.y+1460)+' m · ':'')+(air?'离地 '+Math.max(0,state.alt).toFixed(snowBody.onSlope?0:1)+' m':'坡度 '+Math.round(state.slope)+'°'))
 }

 window.paintHUD=()=>{
  const set=(id,t)=>{
    const el=q(id);if(el.lastElementChild.textContent===t)return;
    el.lastElementChild.textContent=t;el.setAttribute('aria-label',t);el.title=t;
    if(id==='seat')el.firstElementChild.outerHTML=svg(player.sit?'stand':'seat');
  };
  set('seat',player.sit?'起身':'蹲下');
  if(!film&&!airSolo)paintJourney();
  if((film||airSolo||hiddenHud||!q('sheet').hidden||!q('picker').hidden)&&holds.some(h=>h.b.getAttribute('aria-pressed')==='true'))liftOff();
  if(!hiddenHud&&!film&&!airSolo){
   const dt=clamp(now-sunBefore,.001,.115);sunBefore=now;
   const target=sunGrip!==null&&sunDrag?sunFloat:WINTER.ids.indexOf(mode);
   sunIndex=sunGrip!==null&&sunDrag?sunFloat:damp(sunIndex,target,15.2,dt);
   if(abs(sunIndex-target)<.001)sunIndex=target;
   if(staleBar||sunIndex!==target||now-sunUpdated>.061||sunUpdated>now||strip.dataset.current!==String(target)){
    knob.style.left=(100*sunIndex/Math.max(1,n-1))+'%';
    staleBar=false;sunUpdated=now;strip.dataset.current=String(target)
   }
  }
  if(ui.dataset.mode!==String(mode)){ui.dataset.mode=mode;q('strip').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===WINTER.ids[i])))}
 }
}


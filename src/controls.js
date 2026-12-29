
const modeNames=WINTER.labels;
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

const icons={
 vol:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
 quiet:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
 cam:'<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01"/>',
 fly:'<path d="M4 5l6 5m4 0 6-5M4 19l6-5m4 0 6 5M8 10h8v4H8z"/><circle cx="4" cy="5" r="3"/><circle cx="20" cy="5" r="3"/><circle cx="4" cy="19" r="3"/><circle cx="20" cy="19" r="3"/>',
 start:'<path d="m7 4 13 8-13 8Z"/>',
 pause:'<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>',
 home:'<path d="M5 8a8 8 0 1 1-1 7M4 4v5h5"/>',
 snow:'<path d="M12 2v20M4 7l16 10M4 17 20 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m13 7-4 1 1 4M4 13l4 1-1 4m13-7-4-1 1-4"/>',
 hide:'<path d="M2 8V3h5M17 3h5v5M2 16v5h5m10 0h5v-5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 seat:'<circle cx="14.5" cy="4.8" r="2.2"/><path d="M12 9 7 14.3q-.8 1.1.7 1.3l7.6-.6-4.1 5.3H6M11.5 9.5l4 3.4 4.5-.4"/>',
 stand:'<circle cx="12" cy="4.6" r="2.2"/><path d="M12 8v6m-5 7 5-7 5 7M5.5 12 12 8l6.5 4"/>',
 music:'<path d="M9 17V6l11-3v13M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.4"/><ellipse cx="17" cy="16" rx="3" ry="2.4"/>'
};
const svg=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[k]+'</svg>';
const btn=(id,icon,label,show=false)=>'<button aria-label="'+label+'" id="'+id+'" title="'+label+'">'+svg(icon)+(show?'<span>'+label+'</span>':'')+'</button>';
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
 icons.full=icons.hide;
 icons.pick='<path d="M12 21s6.6-6.1 6.6-11.2a6.6 6.6 0 0 0-13.2 0C5.4 14.9 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.4"/>';
 icons.skiHop='<path d="M4 20.5h16M12 16.2V4.4M7.2 9.2 12 4.4l4.8 4.8"/>';
 icons.gearSlow='<path d="m9 6 6 6-6 6"/>';icons.gearNormal='<path d="m6 6 6 6-6 6m6-12 6 6-6 6"/>';icons.gearFast='<path d="m3 6 6 6-6 6M9 6l6 6-6 6m6-12 6 6-6 6"/>';
 icons.summit='<path d="M2 19 9.8 5.2 17.6 19ZM13 10.8l2.7-4.3L22 19h-4.4M6.5 11l2.7 1.7 2.6-2.1 2.1 1.8"/>';
 icons.liftUp='<path d="m5 15 7-7 7 7"/>';
 icons.liftDown='<path d="m5 9 7 7 7-7"/>';
 icons.skiBrake='<path d="M7 5.5 3 18.2a1.3 1.3 0 0 0 2.5.8L10 6.4a1.6 1.6 0 1 0-3-.9Zm10 0 4 12.7a1.3 1.3 0 0 1-2.5.8L14 6.4a1.6 1.6 0 1 1 3-.9Z"/>';
 icons.trail='<path d="M4 20h11a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h12m-4-4 4 4-4 4"/>' ;
 icons.shrink='<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/>';
 icons.hide='<path d="M3 3 21 21M9.5 5.3Q16 3.7 22 12q-.8 1.6-3.2 3.9M15.7 18.3Q8.6 21.3 2 12q1-2.4 3.9-4.8M9.7 9.7a3.3 3.3 0 0 0 4.6 4.6"/>';
 icons.eye='<path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>';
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

 ui.innerHTML=`<style>#hud{
 --d:clamp(42px,4.75cqmin,76px);
 --inset:clamp(24px,3.2cqmin,68px);
 --left:max(var(--inset),env(safe-area-inset-left));
 --right:max(var(--inset),env(safe-area-inset-right));
 --upper:max(var(--inset),env(safe-area-inset-top));
 --base:max(var(--inset),env(safe-area-inset-bottom));
 --gap:calc(var(--d)*.21);
 --glass:rgba(15,32,53,.52);
 --line:1px solid #ecf9ff47;
 --shade:inset 0 .5px .5px #fff3,0 3px 16px #0c1c3221;
 --bottom:calc(var(--d)*1.21);
 z-index:3;font-size:calc(var(--d)*.316);font-weight:500;letter-spacing:.055em;
 text-shadow:0 2px 6px #0b1c3485
}
#gl{cursor:grab}
#hud:not(.vanish) #recover{display:none}
#app:has(#hud.vanish.rest) #gl{cursor:none}
#gl:active{cursor:grabbing}
#hud:before{content:"";position:absolute;inset:0;pointer-events:none;
 background:linear-gradient(180deg,#06152c46,transparent 17%,transparent 76%,#081c343d)}
#hud.vanish>*:not(#recover):not(#exitfilm),#hud.vanish:before{display:none!important}
#hud>*{position:absolute}
#hud svg{display:block;width:.49em;height:.49em;font-size:var(--d);flex:none}
#hud button{display:flex;align-items:center;justify-content:center;height:var(--d);width:var(--d);
 gap:.55em;border-radius:99em;transition:background .18s,box-shadow .18s,opacity .32s,color .18s;
 letter-spacing:inherit;white-space:nowrap;flex:none}
#hud button:focus-visible{outline:2px solid white;outline-offset:3px}
#hud button:active{transform:scale(.97)}
#top,#tools,#exitfilm,#options,#strip{display:flex;align-items:center;gap:var(--gap)}
#top{top:var(--upper);left:var(--left);right:var(--right);pointer-events:none}
#top button{pointer-events:auto}
#brand{margin-right:auto;display:grid;gap:.42em;padding-left:.25em;color:#fff;
 text-shadow:0 1px 4px #0a172e9c,0 4px 16px #0e264d8c}
#albumTitle{font:500 calc(var(--d)*.69)/1.15 "Songti SC","STSong","SimSun",serif;letter-spacing:.22em}
#brand small{font:500 calc(var(--d)*.202)/1.2 "Helvetica Neue",system-ui,sans-serif;letter-spacing:.237em}
#top button,#tools button,#exitfilm button,#recover,#hint,#options,#strip,#joystick{
 background:var(--glass);border:var(--line);box-shadow:var(--shade);
 backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-radius:99em}
#hud #seat{width:auto;padding-inline:1.18em 1.45em}
#tools{right:var(--right);bottom:calc(var(--base) + var(--d)*.10)}
#exitfilm,#recover{right:var(--right);top:var(--upper)}
#exitfilm{transition:opacity .38s}
#hud.rest.vanish #recover,#hud.rest #exitfilm{opacity:0}
#hud.vanish #recover:focus-visible,#hud #exitfilm:focus-within{opacity:1}
#hud #options,#hud #strip{bottom:var(--base);height:var(--bottom);gap:0;
 padding:calc(var(--d)*.1);border-radius:99em;background:rgba(17,34,57,.62)}
#options{right:calc(50% - var(--d)*.66)}
#hud #options button{width:auto;padding-inline:1.25em}
#hud #start{background:#fcfdff;color:#172b43;box-shadow:0 1px 5px #05183214}
#hud #start svg{fill:currentColor;width:.405em}
#hud #fly{padding-left:1.05em;padding-right:1.1em}
#hud #strip{width:calc(var(--d)*3.58);left:calc(50% + var(--d)*.9);isolation:isolate;padding:0;touch-action:none}
#strip [data-walk-knob]:before{content:"";position:absolute;inset:calc(var(--d)*.09);border-radius:99em;
 background:#f2f8ff38;box-shadow:inset 0 0 0 1px #eff9ff4d}
#hud #strip button{position:relative;width:50%;height:100%;z-index:1;background:none;touch-action:none;color:#e0e8f3}
#hud #strip button[aria-pressed=true]{color:white}
#hud #strip[data-held] [data-walk-knob]:before{background:#e9f8ff57}
#hud #snow.on{background:#eaf5ff;color:#23344e}
#hud #joystick{left:var(--left);bottom:var(--base);height:calc(var(--d)*2.22);aspect-ratio:1;display:grid;
 place-items:center;cursor:grab;touch-action:none;background:#1a334c42;
 border:1px solid #ffffff9e;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#joystick:after{content:"";position:absolute;inset:8%;border:1px dashed #f6fbff73;border-radius:99em;pointer-events:none}
#stick{width:41%;aspect-ratio:1;border-radius:99em;background:linear-gradient(130deg,#ffffffea,#e8f1ffe0);
 box-shadow:0 2px 9px #1d2d4d42,inset 0 1px 2px #fff;z-index:1;pointer-events:none}
#hud #tip,#hud #hint{left:50%;transform:translateX(-50%);pointer-events:none;white-space:nowrap}
#tip{bottom:calc(var(--base) + var(--bottom) + .95em);font-size:.91em;letter-spacing:.13em;
 text-shadow:0 1px 3px #060e23bf,0 1px 10px #061329bd;animation:fade-hint 1s 8s both}
@keyframes fade-hint{to{opacity:0}}
#hint{top:calc(var(--upper) + var(--d)*1.4);opacity:0;padding:.66em 1.42em;transition:opacity .2s}
#hint.up{opacity:1}
#hud #flash{inset:0;opacity:0;background:white;pointer-events:none}
#sheet{inset:0;display:grid;place-items:center;background:#07142863;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#helpbox{background:#11233be8;padding:1.8em 2em;border:var(--line);border-radius:1.4em;box-shadow:0 10px 60px #05102244;
 width:min(29em,94cqw);max-height:93cqh;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
#helpbox *{touch-action:pan-y}
#helpbox h2{margin:0 0 1em;font:500 1.75em "Songti SC",serif;letter-spacing:.16em}
#helpbox p,#helpbox section{display:flex;justify-content:space-between;align-items:center;margin:.75em 0}
#helpbox b{font-weight:400;color:#c8dbf5}
#helpbox section{gap:.5em;margin:1.15em 0}
#hud #helpbox button{flex:1;background:#eaf4ff21;border:var(--line);font-size:.95em}
#helpbox small{display:block;color:#cedced;line-height:1.65;font-size:.84em}
#hud #helpbox #ok{width:100%;margin-top:1.3em;background:#f6faff;color:#192c49}
@media(hover:hover){
 #hud #top button:hover,#hud #tools button:hover,#hud #recover:hover,#exitfilm button:hover,#fly:hover{background:#111f37ba;color:white}
 #hud #start:hover,#hud #helpbox #ok:hover{background:#dcecff}
}
@container (max-height:550px) or (max-width:800px){
 #hud{--inset:16px;--d:38px;--gap:6px}
 #hud #joystick{height:calc(var(--d)*1.95)}
 #hud #seat{width:var(--d);padding:0}
 #seat span{display:none}
}
@container (max-width:615px){
 #hud{--inset:13px;--d:36px;--gap:5px;font-size:12px}
 #hud #joystick{height:calc(var(--d)*2.1)}
 #hud #options{bottom:calc(var(--base) + 2.8*var(--d));right:50%;transform:translateX(50%)}
 #hud #strip{left:50%;transform:translateX(-50%);bottom:calc(var(--base) + .31*var(--d))}
 #hud #tip{bottom:calc(var(--base) + 4.5*var(--d))}
 #hud #top{align-items:flex-start}
 #brand{gap:.38em}
 #albumTitle{font-size:1.55em}
 #brand small{font-size:.58em}
}
@container (max-width:380px){
 #hud #top{flex-wrap:wrap;justify-content:flex-end}
 #brand{width:100%;margin-bottom:5px}
 #hud #joystick{height:calc(var(--d)*1.7)}
 #hud #tools{gap:0}
 #hud #strip{width:calc(var(--d)*3.15)}
}
@container (min-width:600px) and (max-height:550px) {
 #helpbox{display:grid;grid-template-columns:1fr 1fr;width:min(48em,96cqw);gap:.55em 1.5em;padding:1.25em 1.7em}
 #helpbox h2,#helpbox section,#helpbox small,#helpbox #ok{grid-column:span 2;margin:0}
 #helpbox p{margin:.16em 0;letter-spacing:0}
 #helpbox h2{font-size:1.55em}
 #helpbox section{margin:.35em 0}
 #helpbox small{font-size:.89em}
 #hud #helpbox #ok{margin-top:.35em}
}
#hud #options{right:calc(50% - var(--d)*2.79)}
#hud #strip{left:calc(50% + var(--d)*3.02)}
#hud #trek{background:#fff;color:#182d41;padding-inline:1.17em}
#hud #trek:hover{background:#e2f3ff}
#hud #start{background:none;color:white;box-shadow:none;padding-inline:1em}
#hud #start:hover,#hud #fly:hover{background:#21365386}
#hud #start svg{width:.35em}
#hud #fly{padding-inline:.86em 1.1em}
@container(max-width:940px){
 #hud #options button{padding-inline:1em}
 #hud #options{right:calc(50% - var(--d)*2.6)}
 #hud #strip{left:calc(50% + var(--d)*2.82)}
 #hud #fly,#hud #start{padding-inline:.75em}
}
@container(max-width:740px){
 #hud #options{right:calc(50% - var(--d)*1.72)}
 #hud #strip{left:calc(50% + var(--d)*1.94)}
 #hud #start,#hud #fly{width:var(--d);padding:0}
 #hud #start span,#hud #fly span{display:none}
}
@container(max-width:615px){
 #hud #options{right:50%;bottom:calc(var(--base) + 2.75*var(--d))}
 #hud #strip{left:50%}
 #hud #start,#hud #fly{width:auto;padding-inline:.82em}
 #hud #start span,#hud #fly span{display:block}
}

#hud #brand{margin-right:0}
#hud #gauge{
 display:grid;gap:.35em;margin:0 auto 0 1em;padding:.1em 0 .1em 1.55em;border-left:1px solid #fff8;
 pointer-events:none;text-shadow:0 1px 4px #061633c9,0 1px 12px #081933cc;font-variant-numeric:tabular-nums}
#gauge>div{display:flex;align-items:baseline;gap:1.16em;white-space:nowrap}
#gauge b{font-weight:600;letter-spacing:.12em}
#gauge strong{font-size:1.16em;font-weight:550;letter-spacing:.015em}
#gauge small{letter-spacing:.07em;font-size:.87em;white-space:nowrap}
#hud #journey{
 display:flex;align-items:center;justify-content:center;gap:var(--gap);
 pointer-events:none;left:50%;transform:translateX(-50%);bottom:var(--base)}
#hud #journey #strip,#hud #journey #options{
 position:relative;left:auto;right:auto;bottom:auto;transform:none;pointer-events:auto;flex:none}
#hud #journey #options button{padding-inline:1.13em}
#hud #journey #options button:hover{background:#14233e9c;color:white}
#hud:is([data-journey=fly],[data-journey=fall],[data-journey=ski]) #options #trek{color:white;background:none}
#hud[data-journey=fly] #options #fly,#hud[data-journey=ski] #options #summit{
 color:#172b43;background:#f8fbff;box-shadow:0 2px 10px #11204333}
#hud #motion{
 bottom:calc(var(--base) + max(1.5*var(--d),12cqh));right:var(--right);display:grid;gap:var(--gap);pointer-events:none}
#hud #motion button{
 pointer-events:auto;touch-action:none;-webkit-touch-callout:none;flex-direction:column;gap:0;
 height:max(48px,var(--d)*1.28);width:max(48px,var(--d)*1.28);border:var(--line);
 box-shadow:var(--shade);background:rgba(14,33,57,.65);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
#hud #motion button span{font-size:.87em;line-height:1.1}
#hud #motion button[aria-pressed=true]{background:#f5fcff;color:#10213a}
#hud #hint{white-space:normal;text-align:center;max-width:90cqw;width:max-content}
#hud:is([data-journey=fly],[data-journey=fall],[data-journey=ski]) #tip{display:none}
@container(max-width:1020px) or (max-aspect-ratio:6/5){
 #hud #journey #options button{padding-inline:.88em}
 #hud #tools #seat{width:var(--d);padding:0}
 #tools #seat span{display:none}
}
@container(max-width:860px){
 #hud #journey #options #start{width:var(--d);padding:0}
 #hud #journey #start span{display:none}
 #hud #gauge{margin-left:.56em;padding-left:1.08em}
 #hud #driveGuide{letter-spacing:0}
}
@container(max-width:760px){
 #hud #journey #options button{padding-inline:.75em}
 #hud #journey #strip{width:calc(var(--d)*3.16)}
 #hud #top #vol{margin-left:auto}
 #hud #gauge{position:absolute;left:.25em;top:calc(1.4*var(--d));margin:0;padding:0;border:0}
 #hud #driveGuide{display:none}
 #hud #hint{top:calc(var(--upper) + 2.36*var(--d))}
}
@container(max-width:670px){
 #hud #journey{flex-direction:column;bottom:calc(var(--base) + .16*var(--d))}
 #hud #motion{bottom:calc(var(--base) + 2.91*var(--d))}
 #hud #tip{bottom:calc(var(--base) + 3.32*var(--d))}
}
@container(max-width:540px){
 #hud #journey{gap:calc(var(--d)*1.3)}
 #hud #motion{bottom:calc(var(--base) + 4.4*var(--d))}
 #hud #tip{bottom:calc(var(--base) + 4.46*var(--d))}
}
@container(max-width:400px){
 #hud #journey #options button{padding-inline:.64em;gap:.32em}
 #hud #journey #options #trek svg{display:none}
 #hud #tools{gap:0}
}
@container(max-width:380px){
 #hud #top #brand{position:absolute;top:0;left:0;margin:0;width:auto}
 #hud #top{padding-top:calc(var(--d)*1.26)}
 #hud #gauge{top:.33em;right:0;left:auto}
 #gauge>div{gap:.62em}
 #hud #hint{top:calc(var(--upper) + 2.46*var(--d))}
}

#hud #waymarks{
  inset:var(--upper) auto auto 50%;transform:translateX(-50%);display:flex;align-items:center;padding:.22em;
  background:rgba(13,34,54,.47);border:var(--line);border-radius:99em;box-shadow:var(--shade);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);pointer-events:auto}
 #hud #waymarks button{width:auto;padding-inline:1em;height:calc(var(--d) - .47em)}
 #hud #waymarks kbd{border-radius:4px;border:1px solid #ffffff7a;padding:.09em .29em;font-size:.87em;line-height:1.18}
 #hud #waymarks button:hover{background:#fff2}
 #hud:is([data-journey=fly],[data-journey=trek],[data-journey=fall],[data-journey=ski]) #waymarks{display:none}
 @container(max-width:1130px){#hud #waymarks kbd{display:none}}
 @container(max-width:1060px){#hud #waymarks{display:none}}

/* 1228-C：选雪道面板、滑雪与飞行按钮。间距以 4 px 为一档，组内紧、组间松 */
#hud[data-journey=ski] #options #summit{color:white;background:none;box-shadow:none}
#hud[data-journey=ski] #options #pick{color:#172b43;background:#f8fbff;box-shadow:0 2px 10px #11204333}
#hud #motion{display:flex;align-items:flex-end;gap:12px}
#hud #motion>div{display:grid;gap:8px}
#hud #levers{grid-template-columns:auto auto}
#hud #levers>*{grid-column:2}
#hud #levers #skiHop{grid-column:1;grid-row:2}
#hud #levers #skiStep{grid-row:1}
#hud #levers #skiBrake{grid-row:2}
#hud #motion #gears button{height:44px;width:max(48px,var(--d)*1.28);border-radius:14px;gap:0}
#hud #motion #gears button svg{width:.36em;height:.36em}
#hud #picker{inset:0;display:grid;place-items:center;background:#07142880;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.03em;text-shadow:none;font-size:14px}
#hud #pickbox{width:min(960px,calc(100cqw - 32px));max-height:calc(100cqh - 24px);overflow:auto;touch-action:pan-y;overscroll-behavior:contain;box-sizing:border-box;padding:24px;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(248px,1fr);gap:16px 24px;background:#11233bf2;border:var(--line);border-radius:20px;box-shadow:0 10px 60px #05102266}
#hud #pickbox *{touch-action:pan-y}
#hud #pickbox header{grid-column:1/-1;display:flex;align-items:baseline;gap:12px}
#hud #pickbox h2{margin:0;font:500 24px/1.2 "Songti SC","STSong","SimSun",serif;letter-spacing:.14em}
#hud #pickbox header span{color:#b9cbe2;font-size:12px}
#hud #pickbox #pickClose{margin-left:auto;align-self:center;width:36px;height:36px;background:#ffffff14}
#hud #pickClose svg{width:16px;height:16px}
#hud #pickMap{align-self:start;border-radius:12px;overflow:hidden;line-height:0;box-shadow:0 0 0 1px #ffffff2e;cursor:pointer}
#hud #pickMap canvas{width:100%;height:auto;aspect-ratio:1414/1031}
#hud #pickList{display:grid;gap:8px;align-content:start}
#hud #pickList button{width:100%;height:auto;min-height:56px;padding:8px 12px;display:grid;grid-template-columns:28px 1fr;column-gap:12px;row-gap:4px;justify-content:start;align-items:center;text-align:left;border-radius:12px;background:#ffffff12;border:1px solid #ffffff24;white-space:normal}
#hud #pickList i{grid-row:span 2;width:28px;height:28px;border-radius:99px;display:grid;place-items:center;font:700 14px/1 system-ui,sans-serif;background:#fff;color:#0f8a6a}
#hud #pickList [data-place=chair] i,#hud #pickList [data-place=gates] i{color:#1463c4}
#hud #pickList [data-place=red] i{color:#cf2a26}
#hud #pickList b{font-weight:600;font-size:15px;line-height:1.25;align-self:end}
#hud #pickList kbd{margin-left:8px;padding:0 5px;border:1px solid currentColor;border-radius:4px;font:500 11px/1.5 system-ui,sans-serif;opacity:.72}
#hud #pickList small{grid-column:2;align-self:start;font-size:12px;line-height:1.3;color:#c3d3e8}
#hud #pickList button[aria-checked=true]{background:#f6faff;border-color:#fff;color:#172b43}
#hud #pickList button[aria-checked=true] small{color:#475a74}
#hud #pickList button[aria-checked=true] i{color:#fff;background:#0f8a6a}
#hud #pickList [data-place=chair][aria-checked=true] i,#hud #pickList [data-place=gates][aria-checked=true] i{background:#1463c4}
#hud #pickList [data-place=red][aria-checked=true] i{background:#cf2a26}
#hud #pickbox footer{grid-column:1/-1;display:flex;align-items:center;gap:24px}
#hud #pickNote{flex:1;margin:0;font-size:14px;line-height:1.5;color:#e3ecf7}
#hud #pickbox #pickGo{width:auto;height:48px;padding:0 28px;background:#f6faff;color:#172b43;font-size:15px;font-weight:600}
@media(hover:hover){#hud #pickList button:hover{background:#ffffff24}#hud #pickList button[aria-checked=true]:hover{background:#fff}#hud #pickbox #pickGo:hover{background:#dcecff}}
@container(max-height:560px){
 #hud #pickbox{padding:12px 16px;gap:8px 16px;grid-template-columns:auto minmax(248px,1fr);width:min(860px,calc(100cqw - 24px));max-height:calc(100cqh - 12px)}
 #hud #pickbox h2{font-size:18px}
 #hud #pickMap canvas{width:auto;height:calc(100cqh - 136px)}
 #hud #pickList{gap:4px}
 #hud #pickList button{min-height:44px;padding:4px 12px;row-gap:0;grid-template-columns:24px 1fr}
 #hud #pickList i{width:24px;height:24px;font-size:12px}
 #hud #pickList b{font-size:13px}
 #hud #pickList small{font-size:11px;letter-spacing:0}
 #hud #pickNote{font-size:12px}
 #hud #pickbox #pickGo{height:44px}
}
@container(max-width:720px) and (min-height:560.1px){
 #hud #pickbox{grid-template-columns:minmax(0,1fr);padding:16px;gap:12px}
 #hud #pickbox footer{flex-direction:column;align-items:stretch;gap:12px}
 #hud #pickList{gap:4px}
 #hud #pickList button{min-height:48px;padding:4px 12px;row-gap:0}
 #hud #pickbox #pickGo{width:100%}
}
/* 帮助：四个入口窄屏排成两行；桌面宽屏把说明排成两列，不用滚到底 */
#hud #helpbox section:first-of-type{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#hud #helpbox section:first-of-type button{width:auto;padding-inline:8px}
@container(min-width:600px) and (max-height:550px){#hud #helpbox section:first-of-type{grid-template-columns:repeat(4,1fr)}}
@container(min-width:900px) and (min-height:550.1px){
 #hud #helpbox{display:grid;grid-template-columns:1fr 1fr;column-gap:40px;width:min(760px,94cqw);padding:24px 32px}
 #hud #helpbox h2,#hud #helpbox section,#hud #helpbox small,#hud #helpbox #ok{grid-column:1/-1}
 #hud #helpbox h2{margin-bottom:8px}
 #hud #helpbox section{margin:8px 0}
 #hud #helpbox section:first-of-type{grid-template-columns:repeat(4,1fr)}
 #hud #helpbox p{margin:4px 0}
}
/* 主按钮多了一个：中等宽度收掉图标；最小的手机上收起「东坡试滑」，它在选雪道面板里 */
@container(min-width:900px) and (max-width:1099px){#hud #journey #options :not(#start) svg{display:none}}
@container(max-width:600px) and (max-height:400px){#hud #journey #options #summit{display:none}}
@container(max-width:350px){#hud #journey #options #summit{display:none}}
 @container(max-width:610px){#hud #helpbox section button{padding-inline:5px}}
</style>
 <div id="top"><div id="brand"><span id="albumTitle"></span><small>LECH AM ARLBERG</small></div>
 <div id="gauge" aria-label="运动状态">
  <div><b id="journeyMode"></b><span><strong id="velocity"></strong> km/h</span><span id="terrainReadout"></span></div>
  <small id="driveGuide"></small>
 </div>${btn('vol','vol','声音')}${btn('snow','snow','飘雪')}${btn('home','home','回到原位')}${btn('hide','hide','隐藏界面')}${btn('info','help','操作说明')}${btn('full','full','全屏 · G')}</div>
 <div id="journey">
  <div id="options">${btn('trek','trail','走进村庄',true)}${btn('pick','pick','选雪道',true)}${btn('fly','fly','自由飞行',true)}${btn('summit','summit','东坡试滑',true)}${btn('start','start','看一遍',true)}</div>
  <div id="strip" role="group" aria-label="光景">${WINTER.ids.map((id,i)=>'<button data-mode="'+id+'" aria-pressed="'+(i===0)+'">'+modeNames[id]+'</button>').join('')}</div>
 </div>
 <div id="motion" hidden><div id="gears" role="group" aria-label="飞行速度">${btn('gearFast','gearFast','快飞',true)}${btn('gearNormal','gearNormal','常速',true)}${btn('gearSlow','gearSlow','慢飞',true)}</div>
  <div id="levers">${btn('skiStep','stand','步行',true)}${btn('skiHop','skiHop','跳',true)}${btn('liftUp','liftUp','上升',true)}${btn('liftDown','liftDown','下降',true)}${btn('skiBrake','skiBrake','刹车',true)}</div></div>
 <div id="waymarks"><button id="west" title="西坡林间试滑 · Z">林间试滑<kbd>Z</kbd></button><button id="peak" title="从缆车顶一路滑下来 · L">山顶雪道<kbd>L</kbd></button><button id="plaza" title="前往钟楼广场 · B">钟楼广场<kbd>B</kbd></button></div>
 <div id="tip">${touch?'摇杆移动 · 滑动环视 · 点「选雪道」去滑雪':'WASD 移动　·　拖动环视　·　K 选雪道去滑雪'}</div>
 <div id="hint" role="status"></div>
 <div id="joystick" aria-label="按住拖动方向摇杆"><div id="stick"></div></div>
 <div id="tools">${btn('seat','seat','蹲下',true)}${btn('snap','cam','保存照片')}</div>

 <div id="sheet" hidden><div id="helpbox"><h2>雪谷实境</h2>
 <section><button id="pickHelp">选雪道 · K</button><button id="westHelp">林间试滑 · Z</button><button id="peakHelp">山顶雪道 · L</button><button id="plazaHelp">钟楼广场 · B</button></section>
 <p>自由移动<b>摇杆　/　W A S D</b></p><p>环视<b>拖动画面　/　方向键</b></p>
 <p>自由飞行 · 再按下落<b>F</b></p><p>上升 · 下降<b>空格　·　C</b></p><p>快飞 · 慢飞，再按恢复常速<b>E　·　Q</b></p>
 <p>山顶雪道 · 再按换一条<b>L</b></p><p>东坡试滑<b>X</b></p><p>滑行转向<b>摇杆左右　/　A D</b></p>
 <p>加速 · 减速<b>摇杆前后　/　W S</b></p><p>刹车<b>按住刹车　/　空格</b></p><p>漂移<b>按住刹车再转向（A D 或 ← →）</b></p><p>跳跃<b>点「跳」　/　滑行中按 E</b></p><p>上板 · 换步行<b>点「上板」　/　Q</b></p>
 <p>快走 · 临时加速<b>摇杆推到底　/　Shift</b></p><p>蹲下 · 起身<b>步行时按 C</b></p>
 <p>沿路漫步 · 暂停<b>T</b></p><p>回到雪坡起点<b>R</b></p>
 <p>拍照 · 隐藏界面<b>P　·　H</b></p><p>全屏 · 看一遍<b>G　·　V</b></p>
 <p>切换光景 · 飘雪<b>1–${WINTER.ids.length}　·　N</b></p><p>开关声音<b>M</b></p>
 <section>${btn('bgm','music','林声开启',true)}<button id="wobble">步伐起伏 · 自然</button></section>
 <small>按 K 可在航拍图上挑起点，滑行途中也能随时重选。撞上栏杆、房子停下后会换成步行，走开以后按 Q 上板继续滑。标志杆撞上会弯折回弹，正撞比擦过掉速多。山顶雪道从缆车顶通到村口，过桥进村。西坡树木较多，擦枝会减速，撞上树干会短暂失衡。可用 A、D 或摇杆左右蹬离树干。飞行时按住升降键调节高度。按 T 可回到雪路自动漫步，移动即可接管。</small>
 <button id="ok">回到雪地</button><small style="margin-top:1.1em;opacity:.8">来源：山谷地形、建筑轮廓 © BEV；冬季航拍、缆车线位 © Land Vorarlberg / VoGIS。均为 CC BY 4.0，已改作。教堂街区照片来自 Wikimedia Commons，逐张署名见<a style="color:inherit;text-decoration:underline;pointer-events:auto" target="_blank" rel="noopener noreferrer" href="https://github.com/wym671222-cyber/lech-snow/blob/main/CREDITS.md">素材与署名</a>。</small></div></div>
 <div id="picker" role="dialog" aria-modal="true" aria-labelledby="pickTitle" hidden><div id="pickbox">
  <header><h2 id="pickTitle">从哪里滑</h2><span>橙点是你现在的位置</span>${btn('pickClose','close','关闭 · K')}</header>
  <div id="pickMap"><canvas></canvas></div>
  <div id="pickList" role="radiogroup" aria-labelledby="pickTitle">${board.places.map((p,i)=>'<button role="radio" aria-checked="false" data-place="'+p.id+'"><i>'+(i+1)+'</i><b>'+p.name+(p.key&&!touch?'<kbd>'+p.key+'</kbd>':'')+'</b><small></small></button>').join('')}</div>
  <footer><p id="pickNote"></p><button id="pickGo"></button></footer></div></div>
 ${btn('recover','eye','恢复界面 · H')}<div id="exitfilm" hidden>${btn('fsound','vol','声音')}${btn('exit','close','回到自由行走')}</div><div id="flash"></div>`;
 q('albumTitle').textContent=WINTER.title;
 home();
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
 const track=document.createElement('span'),knob=document.createElement('span');
 track.setAttribute('data-walk-track','');knob.setAttribute('data-walk-knob','');
 track.style.cssText='pointer-events:none;position:absolute;left:'+50/n+'%;right:'+50/n+'%;height:100%;top:0';
 knob.style.cssText='position:absolute;top:50%;left:0;width:100%;height:100%;transform:translate(-50%,-50%);pointer-events:none';
 track.appendChild(knob);strip.appendChild(track);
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


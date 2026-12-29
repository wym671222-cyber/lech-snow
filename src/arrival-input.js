// The DOM stays in place. Only the handlers pass from the walking controls
// to the full simulation; no controls are drawn into a picture.
function bindTrailHud({data,pose,canvas,toggleTrek,reset,options,held,savePhoto}){
  const q=id=>document.getElementById(id);
  const ui=q('hud'),picker=q('picker'),sheet=q('sheet'),hint=q('hint');
  const waitButton=q('wait').querySelector('button');
  const status=q('terrainReadout');
  const readyMap=new Image(),survey=data.survey;
  const pending={action:null,place:null,mode:0,muted:false,snow:false,bgm:true,level:1};
  const guide=touch?'摇杆移动　·　滑动环视':'K 选雪道　·　F 飞行　·　B 广场';
  let timer,loading=false,failed=false;
  ui.dataset.journey='walk';
  q('journeyMode').textContent='徒步';q('velocity').textContent='0';q('driveGuide').textContent=guide;
  q('pick').title='选雪道 · K';q('trek').title='走进村庄 · T';
  mountStrip(q('strip'),WINTER.ids.length);
  for(const route of data.routes)Object.assign(placeOf(route.id),route);
  const put=(el,t)=>{if(el.textContent!==t)el.textContent=t};
  function message(t,ms=2400){
    clearTimeout(timer);hint.textContent=t;hint.classList.add('up');
    timer=setTimeout(()=>hint.classList.remove('up'),ms);
  }
  function cancel(){
    if(pending.action)q(pending.action)?.removeAttribute('data-queued');
    pending.action=pending.place=null;
    put(q('driveGuide'),guide);
  }
  const retryHint=()=>message('完整雪谷尚未载入，点「重新加载」重试');
  function queue(action,place=null){
    if(failed){retryHint();return}
    const same=pending.action===action&&pending.place===place;
    cancel();
    if(same){message('已取消');return}
    pending.action=action;pending.place=place;
    const button=q(action);button.dataset.queued='true';
    const label=place?placeOf(place).name:(button.lastElementChild?.textContent||button.textContent);
    put(q('driveGuide'),label+' · 再点取消');
    message('就绪后进入「'+label+'」');
  }
  const freeze=()=>{Object.keys(held).forEach(k=>delete held[k])};
  const drawMap=()=>{
    if(picker.hidden)return;
    drawRouteMap(pose,w=>{
      const map=document.createElement('canvas');map.width=w;
      map.height=Math.round(w*(board.z1-board.z0)/(board.x1-board.x0));
      const g=map.getContext('2d');
      g.fillStyle='#d6e2f1';g.fillRect(0,0,w,map.height);
      if(readyMap.naturalWidth)g.drawImage(readyMap,0,0,w,map.height);
      return map;
    });
  };
  function choose(id,go=false){
    const p=placeOf(id);if(!p)return;
    board.at=p.id;
    if(go){open(false);toggleTrek(false);queue('pick',id);return}
    for(const b of q('pickList').children){
      const on=b.dataset.place===id;
      b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;
      put(b.querySelector('small'),placeOf(b.dataset.place).facts.join(' · '));
    }
    put(q('pickNote'),p.from+' → '+p.to+'。'+p.tip+'。');
    put(q('pickGo'),pending.place===id?'取消出发':'从「'+p.name+'」出发');
    drawMap();
  }
  function open(v){
    if(!v){picker.hidden=true;document.activeElement?.blur?.();return}
    freeze();sheet.hidden=true;ui.classList.remove('vanish');picker.hidden=false;
    if(!loading){
      loading=true;
      readyMap.addEventListener('load',drawMap,options);
      readyMap.src=survey;
    }
    choose(board.at);
    q('pickList').querySelector('[aria-checked=true]')?.focus({preventScroll:true});
  }
  function mapClick(ev){
    const b=q('pickMap').firstElementChild.getBoundingClientRect(),k=b.width/(board.x1-board.x0);
    const x=(ev.clientX-b.left)/k+board.x0,z=(ev.clientY-b.top)/k+board.z0;
    let closest=26/k,id;
    for(const p of board.places){
      const d=Math.hypot(p.path[0][0]-x,p.path[0][1]-z);
      if(d<closest){closest=d;id=p.id}
    }
    if(!id){
      closest=14/k;
      for(const p of board.places)if(p.id!=='gates')for(const a of p.path){
        const d=Math.hypot(a[0]-x,a[1]-z);if(d<closest){closest=d;id=p.id}
      }
    }
    if(id)choose(id);
  }
  function mode(i){
    if(failed&&i!==0){retryHint();return}
    pending.mode=WINTER.ids[i];
    q('strip').querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
    q('strip').querySelector('[data-walk-knob]').style.left=100*i/(WINTER.ids.length-1)+'%';
    if(i)message('雪谷载入后切换光景');
  }
  function action(id){
    q('tip').hidden=true;
    id=id.replace(/Help$/,'');
    if(failed&&id==='pick'){arrival.retry();return}
    if(failed&&['pickGo','vol','bgm','snow','fly','west','peak','summit','plaza','start','seat'].includes(id)){
      retryHint();return;
    }
    switch(id){
      case 'trek':cancel();toggleTrek();break;
      case 'home':cancel();reset();mode(0);break;
      case 'hide':ui.classList.add('vanish');break;
      case 'recover':ui.classList.remove('vanish');break;
      case 'pick':open(picker.hidden);break;
      case 'pickGo':choose(board.at,true);break;
      case 'pickClose':open(false);break;
      case 'info':freeze();sheet.hidden=false;break;
      case 'ok':sheet.hidden=true;break;
      case 'full':{
        const el=q('app');
        try{
          const full=document.fullscreenElement||document.webkitFullscreenElement;
          const op=full?(document.exitFullscreen||document.webkitExitFullscreen).call(document):
            (el.requestFullscreen||el.webkitRequestFullscreen).call(el);
          op?.catch(()=>message('浏览器暂不支持全屏，可用 H 隐藏界面'));
        }catch{message('浏览器暂不支持全屏，可用 H 隐藏界面')}
        break;
      }
      case 'snap':savePhoto();break;
      case 'vol':pending.muted=!pending.muted;q('vol').innerHTML=svg(pending.muted?'quiet':'vol');
        message(pending.muted?'已静音':'声音将随雪谷开启');break;
      case 'snow':pending.snow=!pending.snow;q('snow').classList.toggle('on',pending.snow);
        message(pending.snow?'雪谷载入后开始飘雪':'已关闭飘雪');break;
      case 'bgm':pending.bgm=!pending.bgm;put(q('bgm').lastElementChild,pending.bgm?'林声开启':'林声关闭');break;
      case 'wobble':pending.level=pending.level===1?.45:pending.level?0:1;
        put(q('wobble'),pending.level===1?'步伐起伏 · 自然':pending.level?'步伐起伏 · 轻柔':'步伐起伏 · 关闭');break;
      case 'fly':case 'west':case 'peak':case 'summit':case 'plaza':case 'start':case 'seat':
        sheet.hidden=true;toggleTrek(false);queue(id);break;
    }
  }
  function keys(e){
    if(!canvas.isConnected||e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    const c=e.code;
    if(!picker.hidden){
      const step=c==='ArrowDown'||c==='ArrowRight'?1:c==='ArrowUp'||c==='ArrowLeft'?-1:0;
      if(c==='KeyK'||c==='Escape'){if(!e.repeat)open(false)}
      else if(step){
        const n=board.places.length,j=(board.places.findIndex(p=>p.id===board.at)+step+n)%n;
        choose(board.places[j].id);q('pickList').children[j].focus();
      }else if(/^(Numpad|Digit)[1-5]$/.test(c)){
        if(!e.repeat)choose(board.places[+c.slice(-1)-1].id);
      }else if(c==='Enter'||c==='NumpadEnter'){
        if(!e.repeat)document.activeElement===q('pickClose')?open(false):choose(board.at,true);
      }else return;
      e.preventDefault();return;
    }
    if(c==='Escape'){
      if(!sheet.hidden)sheet.hidden=true;
      else if(pending.action){cancel();message('已取消')}
      else ui.classList.toggle('vanish');
      return;
    }
    if(!sheet.hidden||e.repeat)return;
    if(c==='KeyH'){ui.classList.toggle('vanish');return}
    if(c==='Digit1'||c==='Digit2'){mode(+c.slice(-1)-1);return}
    const id={KeyZ:'west',KeyL:'peak',KeyB:'plaza',KeyX:'summit',KeyT:'trek',KeyF:'fly',
      KeyC:'seat',KeyP:'snap',KeyN:'snow',KeyR:'home',KeyM:'vol',KeyV:'start',KeyK:'pick',KeyG:'full'}[c];
    if(id){action(id);e.preventDefault()}
    if(/^Key[WASD]$/.test(c))q('tip').hidden=true;
  }
  ui.addEventListener('click',ev=>{
    const b=ev.target.closest('button');
    if(!b){
      if(ev.target===picker)open(false);
      if(ev.target.closest('#pickMap'))mapClick(ev);
      return;
    }
    ev.stopPropagation();
    if(b.dataset.place){choose(b.dataset.place,board.at===b.dataset.place);return}
    if(b.dataset.mode!==undefined){mode(WINTER.ids.indexOf(+b.dataset.mode));return}
    action(b.id);
  },{...options,capture:true});
  window.addEventListener('resize',drawMap,options);
  window.addEventListener('keydown',keys,options);
  window.addEventListener('blur',cancel,options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},options);
  canvas.addEventListener('dblclick',()=>action('full'),options);
  canvas.addEventListener('pointerdown',()=>q('tip').hidden=true,options);
  return {
    arrive(){
      if(waitButton.getAttribute('aria-pressed')==='true')open(true);
    },
    message,
    get blocked(){return !picker.hidden||!sheet.hidden},
    get level(){return pending.level},
    walk(on){
      const b=q('trek');
      b.setAttribute('aria-pressed',String(on));
      put(b.lastElementChild,on?'暂停漫步':'走进村庄');
      b.firstElementChild.outerHTML=svg(on?'pause':'trail');
      put(q('journeyMode'),on?'漫步':'徒步');
      ui.dataset.journey=on?'trek':'walk';
    },
    speed(n){put(q('velocity'),String(Math.round(n*3.6)))},
    status(f,title){
      if(failed)return;
      const percent=Math.min(99,Math.round(f*100));
      const stage=title.includes('重试')?'重连':title.includes('雪路')?'雪路':'雪道';
      put(status,stage+' '+percent+'%');
      ui.style.setProperty('--arrived',percent+'%');
    },
    failure(){
      failed=true;cancel();open(false);sheet.hidden=true;ui.classList.remove('vanish');
      put(status,'载入失败');put(q('pick').lastElementChild,'重新加载');
      q('pick').title='重新加载 · K';put(q('driveGuide'),'步行区可用 · K 重新加载');
      message('山间步行仍可使用，点「重新加载」重试',8000);
    },
    snapshot(){
      return {...pending,picker:!picker.hidden,hidden:ui.classList.contains('vanish'),sheet:!sheet.hidden};
    },
    retire(){
      clearTimeout(timer);hint.classList.remove('up');
      if(pending.action)q(pending.action)?.removeAttribute('data-queued');
      ui.style.removeProperty('--arrived');delete ui.dataset.arriving;
    }
  };
}

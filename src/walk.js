// The first surface is a bounded, interactive part of the same world. Coordinates
// and colliders are exported at build time. No separate camera path or saved game.
(() => {
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const pi = Math.PI;
  // Write the final snowfield directly. MeshBasicMaterial needs position and UV
  // only. Preserve the original plane's triangle order and Float32 rounding.
  function snowGeometry(T,terrain){
    const {left,right,front,back}=terrain;
    const w=right-left,h=back-front,rim=16;
    const nx=w*3+2*rim,nz=h*3+2*rim,count=(nx+1)*(nz+1);
    const width=w+2*rim/3,length=h+2*rim/3;
    const pos=new Float32Array(count*3),uv=new Float32Array(count*2);
    const indices=new Uint32Array(nx*nz*6);
    let i=0,k=0;
    // Extend the snow with a coarser, mirrored rim beyond the collision field.
    for(let row=0;row<=nz;row++){
      const v=Math.fround(Math.fround(row*(length/nz)-length/2)+(front+back)/2);
      const z=clamp(v,front,back),dz=9*(v-z),drop=Math.max(-dz,0)*.039;
      for(let col=0;col<=nx;col++,i++){
        const u=Math.fround(col*(width/nx)-width/2),x=clamp(u,left,right),dx=9*(u-x);
        pos[3*i]=x+dx;pos[3*i+1]=terrain.height(x,z)-drop;pos[3*i+2]=z+dz;
        uv[2*i]=(x-dx*.42-left)/w;uv[2*i+1]=(back-z+dz*.42)/h;
        if(row===nz||col===nx)continue;
        const b=i+nx+1;
        indices[k++]=i;indices[k++]=b;indices[k++]=i+1;
        indices[k++]=b;indices[k++]=b+1;indices[k++]=i+1;
      }
    }
    const snow=new T.BufferGeometry();
    snow.setAttribute('position',new T.BufferAttribute(pos,3));
    snow.setAttribute('uv',new T.BufferAttribute(uv,2));
    snow.setIndex(new T.BufferAttribute(indices,1));
    return snow;
  }
  async function makeScene(T, data, terrain) {
    const scene = new T.Scene();
    const textures={};
    const loader = new T.TextureLoader();
    await Promise.all(Object.keys(data).filter(key=>typeof data[key]==='string').map(async key=>{
      const t=await loader.loadAsync('data:image/webp;base64,'+data[key]);
      t.colorSpace=T.SRGBColorSpace;
      textures[key]=t;
    }));
    const plain=options=>new T.MeshBasicMaterial(options);
    const add=(geo,mat,x=0,y=0,z=0,parent=scene)=>{
      const m=new T.Mesh(geo,mat);
      m.position.set(x,y,z);
      parent.add(m);
      return m;
    };
    // Finite horizon at the distance of the church. The near snowfield and
    // vegetation move independently, with the same world axes as the full scene.
    const sky = new T.Group();
    scene.add(sky);
    for(const [key,yaw,pitch] of [['front',0,0],['right',-1,0],['back',2,0],['left',1,0],['up',0,1],['down',0,-1]]){
      const face=add(new T.PlaneGeometry(286.35,286.35),plain({map:textures[key],depthWrite:false}),0,0,0,sky);
      face.rotation.set(pitch*pi/2,yaw*pi/2,0,'YXZ');
      face.translateZ(-143);
      face.renderOrder=-5;
    }
    const snow=snowGeometry(T,terrain);
    textures.terrain.anisotropy=4;
    const powder=plain({map:textures.terrain});
    // Restore the small, world-locked grain that would otherwise be lost in
    // the orthographic bake. Geometry and collision sample the identical field.
    powder.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 trailPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrailPoint=position;');
      shader.fragmentShader='varying vec3 trailPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 cell=floor(trailPoint.xz*148.);
        float grain=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))))-.5;
        diffuseColor.rgb+=.041*grain*(1.-smoothstep(2.,9.,distance(trailPoint,cameraPosition)));
      `);
    };
    add(snow,powder);
    const boxGeo=new T.BoxGeometry();
    const oak=plain({color:0x59483d}), ice=plain({color:0xe4eaf4});
    const bar=(parent,x,y,z,w,h,d,mat)=>{
      const mesh=add(boxGeo,mat,x,y,z,parent);mesh.scale.set(w,h,d);return mesh;
    };
    const sun = new T.DirectionalLight(0xffedd6,2.05);
    sun.position.fromArray(data.sun);scene.add(sun,new T.HemisphereLight(0xc9dcff,0xc9ccda,2.0));
    // Render depth-separated, intersecting sections, with trunks at collider centres.
    // Batch by section so draw calls do not grow with forest size.
    const matrix=new T.Object3D();
    const trees=data.trees.map(row=>row.map(v=>v/100));
    const stems=new T.InstancedMesh(new T.CylinderGeometry(.57,1,1,7),oak,trees.length);
    trees.forEach(([x,y,z,height,r],i)=>{
      matrix.position.set(x,y+.305*height,z);matrix.scale.set(r*.88,height*.63,r*.88);
      matrix.updateMatrix();stems.setMatrixAt(i,matrix.matrix);
    });
    scene.add(stems);
    const panel=new T.PlaneGeometry(1,1);
    for(const [name,layers,width] of [['spruceleft0',6,6],['pineright',3,7.5]]){
      const rows=trees.filter(t=>(!!t[5])===(layers===6));
      const n=rows.length;
      for(let i=0;i<layers;i++){
        const tx=textures[name+i];
        // Minification should preserve fine white snow cover.
        const leaves=new T.InstancedMesh(panel,plain({map:tx,alphaTest:.30,side:T.DoubleSide}),n*2);
        let used=0;
        for(const [x,y,z,height] of rows){
          const angle=Math.atan2(-x,8.73-z)+.36*Math.sin(x*31+z*7);
          const s=height/10;
          const distance=Math.hypot(x,z-8.73);
          for(let j=0;j<2;j++){
            if(j&&distance>45)continue;
            const a=angle+j*pi/2;
            const offset=s*width*(.5-(i+.5)/layers);
            matrix.position.set(x+Math.sin(a)*offset,y+s*4.95,z+Math.cos(a)*offset);
            matrix.rotation.set(0,a,0);matrix.scale.set(s*width,s*10.4,1);matrix.updateMatrix();
            leaves.setMatrixAt(used++,matrix.matrix);
          }
        }
        leaves.count=used;scene.add(leaves);
      }
    }
    // Rail grain and the direction sign use local, deterministic canvas textures.
    const fabric=(w,h,paint)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
    };
    const grain=fabric(384,96,ctx=>{
      ctx.fillStyle='#75675d';ctx.fillRect(0,0,384,96);
      for(let i=0;i<2100;i++){
        ctx.fillStyle=i%2?'rgba(20,14,9,.16)':'rgba(255,240,215,.14)';
        ctx.fillRect((i*199)%443-59,(i*179)%97,2+i%75,.4+i%6*.16);
      }
    });
    const rail=new T.MeshLambertMaterial({map:grain});
    const cap=new T.MeshLambertMaterial({color:0xf9fcff});
    for(const side of [-1,1]){
      let last;
      for(const [u,z] of data.rail){
        const x=side*u,y=terrain.height(x,z);
        const pole=add(new T.CylinderGeometry(.106,.114,1.08,10),rail,x,y+.40,z);
        const top=add(new T.SphereGeometry(.137,12,6),cap,x,y+.937,z);
        top.scale.y=.56;
        if(last){
          const segment=new T.Group();scene.add(segment);
          segment.position.copy(pole.position).lerp(last.position,.5);
          const axis=new T.Vector3().subVectors(pole.position,last.position);
          const length=axis.length();
          segment.rotation.set(0,Math.atan2(-axis.z,axis.x),Math.asin(axis.y/length),'YXZ');
          for(const y of [-.12,.31]){
            bar(segment,0,y,0,length,.115,.112,rail);
            bar(segment,0,y+.078,0,length,.048,.124,cap);
          }
        }
        last=pole;
      }
    }
    const signY=terrain.height(2.696,-2.6);
    bar(scene,2.696,signY+1.25,-2.60,.142,2.64,.145,rail);
    const signMap=fabric(512,112,g=>{
      g.fillStyle='#463c36';g.fillRect(0,0,512,112);
      g.fillStyle='#ede4d4';g.font='bold 84px Georgia,serif';g.textAlign='center';g.fillText('Lech',256,84);
    });
    const sign=add(boxGeo,plain({map:signMap}),2.696,signY+2.32,-2.48);
    sign.scale.set(1.49,.31,.09);sign.rotation.y=-.28;
    bar(scene,2.696,signY+2.49,-2.48,1.50,.045,.124,cap).rotation.y=-.28;
    // Low-detail envelopes coincide with the houses at the edge of the walk.
    const elevations=[0,1,2].map(style=>new T.MeshLambertMaterial({map:fabric(768,512,ctx=>{
      const fill=(c,...r)=>{ctx.fillStyle=c;ctx.fillRect(...r)};
      const line=style===1?204:247;
      fill(['#c9bfb0','#d3ccba','#b8ada4'][style],0,0,768,512);
      for(let y=0;y<line;y+=9){
        fill(['#503b31','#4b362d','#6c4b39'][style],0,y,768,9);
        fill('#291d19',0,y+8,768,1);
      }
      for(let i=0;i<6800;i++){
        const y=(i*241.135)%512;
        fill(i%2?'#34160414':'#f2deb71c',(i*347.187)%788-20,y,y<line?8+i%71:1+i%5,1+i%2);
      }
      const shade=ctx.createLinearGradient(0,0,0,512);
      for(const [at,c] of [[0,'#120f1bbd'],[.16,'#13162212'],[.65,'#26304508'],[1,'#28314484']])shade.addColorStop(at,c);
      ctx.fillStyle=shade;ctx.fillRect(0,0,768,512);
      const bays=style===0?3:4;
      for(let k=0;k<bays;k++){
        const x=Math.round((k+.5)*768/bays);
        for(const y of [64,267]){
          const lit=(k+style)%4===2 && y===267;
          fill('#22171b66',x-42,y+5,92,103);
          fill('#251e1a',x-42,y-5,84,105);
          fill('#937962',x-36,y,72,95);
          for(const dx of [-31,2])for(const dy of [5,48]){
            fill(lit?'#f1be7d':dy===5?'#3d4958':'#20262e',x+dx,y+dy,29,40);
            fill(lit?'#ffdfa2':'#6d7988',x+dx+4,y+dy,3,40);
          }
          fill('#d2d7e2',x-47,y+96,94,5);
          if(style!==1&&y===267)for(const edge of [-77,45]){
            fill('#43352c',x+edge,y-4,32,103);
            for(let a=1;a<98;a+=6)fill('#735947',x+edge,y+a,32,2);
          }
        }
      }
      fill('#2e2022',0,line-15,768,15);
      fill('#2a222440',0,line,768,12);
      fill('#2a1e1b',0,line-68,768,9);
      fill('#d7d9db',0,line-71,768,4);
      for(let k=0;k<768;k+=13)fill('#45332d',k,line-61,9,48);
    })}));
    const fascia=new T.MeshLambertMaterial({map:grain,color:0x96786c});
    let house=0;
    for(const [xx,zz,ww,dd,round,low,high,angle] of data.ground.boxes){
      if(round||high-low<2500||ww<2000||dd<2000)continue;
      const g=new T.Group();scene.add(g);
      const w=ww/500,d=dd/500,h=(high-low)/1000;
      g.position.set(xx/1000,low/1000,zz/1000);g.rotation.y=angle/1e4;
      bar(g,0,h/2,0,w,h,d,elevations[house++%3]);
      const end=new T.Shape();
      end.moveTo(-w/2,h-.04);end.lineTo(w/2,h-.04);end.lineTo(0,h+w*.212);end.closePath();
      const loft=new T.ExtrudeGeometry(end,{depth:d,bevelEnabled:false});
      add(loft,fascia,0,0,-d/2,g);
      for(const face of [-1,1]){
        const tilt=face*.40;
        const x=face*(w*.25+.16),y=h+w*.106-.08;
        bar(g,x,y,0,w*.55+.44,.25,d+1.35,fascia).rotation.z=-tilt;
        bar(g,x,y+.24,0,w*.55+.51,.29,d+1.43,ice).rotation.z=-tilt;
        bar(g,face*(w*.5+.18),h*.58,0,.44,.15,d+.16,fascia);
        bar(g,face*(w*.5+.18),h*.58+.11,0,.46,.072,d+.19,ice);
      }
    }
    return {scene,sky};
  }

  function layer(){
    const wrap=document.createElement('div');
    wrap.id='firstWalk';
    wrap.innerHTML=`
    <style>
      #firstWalk{position:absolute;inset:0;z-index:12;color:#fff;background:#7891ae;transition:opacity .43s;touch-action:none}
      #firstWalk .mini-head{position:absolute;left:max(20px,env(safe-area-inset-left));top:max(20px,env(safe-area-inset-top));text-shadow:0 1px 6px #04193380;pointer-events:none}
      #firstWalk .mini-head strong{display:block;font:600 24px/1.3 'Songti SC',serif;letter-spacing:.19em}
      #firstWalk .mini-head span{font:600 9px system-ui;letter-spacing:.23em}
      #firstWalk .mini-status,#firstWalk button,#firstWalk .mini-pad,#firstWalk .mini-help{color:#fff;background:#142d47a8;backdrop-filter:blur(12px);border:1px solid #ffffff36;border-radius:32px}
      #firstWalk .mini-status{position:absolute;right:max(20px,env(safe-area-inset-right));top:max(20px,env(safe-area-inset-top));padding:10px 16px;display:flex;gap:10px;align-items:center;font:500 13px/20px system-ui;pointer-events:none}
      #firstWalk .mini-status i{display:block;position:relative;width:18px;height:18px;border-radius:100%;background:conic-gradient(white var(--fraction,0%),#ffffff35 0);mask:radial-gradient(transparent 48%,black 51%)}
      #firstWalk .mini-bar{position:absolute;bottom:max(24px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap}
      #firstWalk button{padding:12px 20px;min-height:44px;font-size:14px;letter-spacing:.06em;display:flex;gap:9px;align-items:center;justify-content:center}
      #firstWalk button:hover,#firstWalk [aria-pressed=true],#firstWalk .trek{background:#f6fbffed;color:#10263c;border-color:transparent;box-shadow:0 2px 16px #1e374428}
      #firstWalk button:hover{background:#fff}
      #firstWalk kbd{font:500 11px system-ui;opacity:.82;padding:1px 4px;border:1px solid;border-radius:4px}
      #firstWalk .mini-help{position:absolute;left:50%;bottom:max(88px,calc(env(safe-area-inset-bottom) + 64px));transform:translateX(-50%);font-size:13px;letter-spacing:.04em;white-space:nowrap;padding:7px 14px;pointer-events:none}
      #firstWalk .mini-pad{position:absolute;width:108px;height:108px;left:max(24px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));border-radius:50%;touch-action:none;display:grid;place-items:center;background:#27436359;box-shadow:inset 0 0 0 7px #ffffff26}
      #firstWalk .mini-pad span{width:42%;height:42%;background:#f0f6ffed;box-shadow:0 2px 12px #24355547;border-radius:50%;pointer-events:none}
      #firstWalk canvas{cursor:grab}
      #firstWalk canvas:active{cursor:grabbing}
      @media(pointer:coarse),(max-width:640px){#firstWalk kbd{display:none}#firstWalk button{font-size:13px;padding:10px 15px}#firstWalk .mini-pad{width:88px;height:88px;left:max(16px,env(safe-area-inset-left))}#firstWalk .mini-head strong{font-size:20px}#firstWalk .mini-head span{font-size:8px}#firstWalk .mini-status{font-size:12px;padding:8px 12px}}
      @media(max-width:540px){#firstWalk .mini-bar{left:auto;right:16px;transform:none;gap:5px}#firstWalk .mini-head{left:16px}#firstWalk .mini-status{right:16px}#firstWalk .mini-help{bottom:132px}#firstWalk button{padding:9px 12px}}
      @media(max-width:359px){#firstWalk .mini-bar{flex-direction:column}#firstWalk .mini-help{bottom:145px}}
    </style>
    <canvas aria-label="雪落莱希，点击拖动画面转头，使用 WASD 行走"></canvas>
    <div class="mini-head"><strong>雪落莱希</strong><span>LECH AM ARLBERG</span></div>
    <div class="mini-status"><i></i><span>步行 · 雪道准备中</span></div>
    <div class="mini-help"></div>
    <div class="mini-pad" aria-label="移动摇杆"><span></span></div>
    <div class="mini-bar"><button type="button" class="trek">沿路漫步</button><button class="pick" type="button">选雪道</button></div>`;
    return wrap;
  }

  window.mountSnowWalk=async function(data){
    const T=window.THREE;
    const ground=window.walkGround(data.ground);
    const {scene,sky}=await makeScene(T,data,ground);
    const root=layer(),q=selector=>root.querySelector(selector);
    const canvas=q('canvas'),pad=q('.mini-pad'),handle=q('.mini-pad span');
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    const camera=new T.PerspectiveCamera(65.8,1,.05,510);
    // The reset key only needs the spawn point, not the packed image strings.
    const spawn=data.spawn,pose={...spawn};
    const abort=new AbortController(),options={signal:abort.signal};
    const held={},stick={x:0,z:0},drag={};
    const help=q('.mini-help'),pick=q('.pick'),trek=q('.trek'),status=q('.mini-status span');
    const prior=document.querySelector('#wait button');
    const syncPick=()=>{
      const pending=prior.getAttribute('aria-pressed')==='true';
      pick.setAttribute('aria-pressed',String(pending));
      pick.innerHTML=(pending?'取消预约':'预约选道')+'<kbd>K</kbd>';
    };
    const observer=new MutationObserver(syncPick);
    observer.observe(prior,{attributes:true,attributeFilter:['aria-pressed']});syncPick();
    let walking=false,last=performance.now(),phase=0,moved=false,raf=0,active=true,tipUntil=last+6900;
    let joyId,lookId,lookUntil=0;
    const message=(text,duration=2600)=>{
      help.textContent=text;tipUntil=performance.now()+duration;help.hidden=false;
    };
    function setTrek(value){
      walking=value;
      trek.innerHTML=(walking?'暂停漫步':'沿路漫步')+'<kbd>T</kbd>';
      trek.setAttribute('aria-pressed',String(value));
    }
    setTrek(false);
    const coarse=matchMedia('(pointer:coarse)').matches;
    message(coarse?'摇杆移动 · 滑动环视':'WASD 移动 · 拖动环视 · Shift 快走',6800);
    trek.onclick=()=>setTrek(!walking);
    pick.onclick=()=>{prior.click();if(prior.getAttribute('aria-pressed')==='true')message('雪道就绪后会自动打开选道地图')};
    window.addEventListener('keydown',ev=>{
      if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.isComposing)return;
      if(/^(Key[WASD]|Arrow(Left|Right|Down|Up)|Shift(Left|Right))$/.test(ev.code)){
        held[ev.code]=true;ev.preventDefault();
      }
      if(ev.repeat)return;
      if(ev.code==='KeyT')setTrek(!walking);
      if(ev.code==='KeyR'){setTrek(false);Object.assign(pose,spawn);phase=0;changed=true}
      if(/^(Key[FLXZBQVE])$/.test(ev.code))message('正在准备滑雪和飞行，当前可以步行');
    },options);
    window.addEventListener('keyup',ev=>{delete held[ev.code]},options);
    canvas.addEventListener('pointerdown',e=>{
      if(lookId!==undefined)return;
      lookId=e.pointerId;canvas.setPointerCapture(lookId);drag.x=e.clientX;drag.y=e.clientY;
    },options);
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==lookId)return;
      changed=true;lookUntil=performance.now()+3500;
      const scale=1.31/Math.max(460,canvas.clientHeight);
      pose.yaw-=(e.clientX-drag.x)*scale;
      pose.pitch=clamp(pose.pitch-(e.clientY-drag.y)*scale,-1.33,1.33);
      drag.x=e.clientX;drag.y=e.clientY;
    },options);
    canvas.addEventListener('lostpointercapture',()=>{lookId=undefined},options);
    canvas.addEventListener('wheel',e=>{
      changed=true;e.preventDefault();pose.fov=clamp(pose.fov+e.deltaY*.045,32,76);
    },{...options,passive:false});
    function joystick(e){
      if(e.pointerId!==joyId)return;
      const b=pad.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(.42*b.width),z=(e.clientY-b.top-b.height/2)/(.42*b.height);
      const m=Math.max(1,Math.hypot(x,z));
      stick.x=x/m;stick.z=z/m;stick.clientX=e.clientX;stick.clientY=e.clientY;
      handle.style.transform='translate('+stick.x*64+'%,'+stick.z*64+'%)';
    }
    pad.addEventListener('pointerdown',e=>{joyId=e.pointerId;pad.setPointerCapture(joyId);joystick(e)},options);
    pad.addEventListener('pointermove',joystick,options);
    const release=()=>{joyId=undefined;stick.x=stick.z=0;handle.style.transform=''};
    pad.addEventListener('lostpointercapture',release,options);
    window.addEventListener('blur',()=>{release();lookId=undefined;Object.keys(held).forEach(k=>delete held[k]);setTrek(false)},options);
    // The foreground layer has no time-dependent shaders. While standing
    // still, leave the displayed frame intact and let the full scene use the GPU.
    let changed=true;
    canvas.addEventListener('webglcontextrestored',()=>{changed=true},options);
    document.addEventListener('visibilitychange',()=>{changed=true},options);
    function resize(){
      changed=true;
      const w=innerWidth,h=innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.55,Math.sqrt(2304000/(w*h))));
      renderer.setSize(w,h,false);camera.aspect=w/h;
    }
    resize();window.addEventListener('resize',resize,options);
    function draw(t){
      if(!active)return;
      const dt=clamp((t-last)/1000,0,.065);last=t;
      const down=(a,b)=>held[a]||held[b]?1:0;
      const pan=(+!!held.ArrowLeft)-(+!!held.ArrowRight);
      const tilt=(+!!held.ArrowUp)-(+!!held.ArrowDown);
      if(pan||tilt){
        pose.yaw+=pan*dt*1.39;
        pose.pitch=clamp(pose.pitch+tilt*dt*1.01,-1.33,1.33);
        lookUntil=t+3300;
      }
      const dx=(+!!held.KeyD)-(+!!held.KeyA)+stick.x;
      const dz=(+!!held.KeyS)-(+!!held.KeyW)+stick.z;
      let speed=down('ShiftLeft','ShiftRight')?4.9:2.45;
      const norm=Math.max(1,Math.hypot(dx,dz));
      const sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw);
      let u=(dx*cos+dz*sin)/norm,v=(dz*cos-dx*sin)/norm;
      if((dx||dz)&&walking)setTrek(false);
      if(walking){
        const aim=Math.abs(pose.x-ground.trailX(pose.z))>1.6?.18:1.37;
        const offset=ground.trailX(pose.z-aim)-pose.x;
        const length=Math.hypot(aim,offset);
        u=offset/length;v=-aim/length;
        speed=down('ShiftLeft','ShiftRight')?3.65:2.05;
        if(t>lookUntil){
          const goal=Math.atan2(ground.trailX(pose.z)-ground.trailX(pose.z-4.6),4.6);
          const delta=goal-pose.yaw;
          pose.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-2.52*dt));
          const slope=(ground.height(pose.x,pose.z-5)-ground.height(pose.x,pose.z))/5;
          pose.pitch+=(Math.atan(slope)*.64-.068-pose.pitch)*(1-Math.exp(-dt*2.1));
        }
      }
      if(u||v){
        const [x,z]=ground.move(pose.x,pose.z,u*dt*speed,v*dt*speed);
        const distance=Math.hypot(x-pose.x,z-pose.z);
        phase+=distance*4.5;moved||=distance>.00001;
        pose.x=x;pose.z=z;
        if(distance<.001&&dt>.01&&Math.min(x-ground.left,ground.right-x,z-ground.front,ground.back-z)<.35){
          message('前方山谷正在载入，可先在雪坡附近探索',1300);
        }
      }
      if(t>tipUntil&&!help.hidden)help.hidden=true;
      raf=requestAnimationFrame(draw);
      if(!changed&&!pan&&!tilt&&!walking&&!u&&!v)return;
      changed=false;
      camera.position.set(pose.x,ground.height(pose.x,pose.z)+pose.eye+.032+Math.sin(phase)*.018,pose.z);
      camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
      camera.fov=360/pi*Math.atan(Math.tan(pose.fov*pi/360)*Math.min(1,Math.pow(1.9/camera.aspect,.73)));
      camera.updateProjectionMatrix();
      const descent=clamp((-pose.z-32)/54,0,1);
      sky.position.set(.12,1.72-12.2*descent*descent,8.73-12*descent);
      renderer.render(scene,camera);
    }
    draw(performance.now());
    document.getElementById('app').append(root);
    document.getElementById('wait').hidden=true;
    return {
      state:()=>({...pose,height:ground.height(pose.x,pose.z),walking,moved}),
      status(f,title){
        const percent=Math.min(99,Math.round(f*100));
        status.textContent=(title.includes('重试')?'重新连接':'雪道与飞行')+' · '+percent+'%';
        q('.mini-status i').style.setProperty('--fraction',percent+'%');
      },
      failure(){
        status.textContent='完整场景载入失败';
        pick.innerText='重新加载';observer.disconnect();pick.onclick=()=>location.reload();
        message('山间步行仍可使用，点「重新加载」重试',8000);
      },
      snapshot(){
        return {pose:{...pose},held:{...held},moved,trek:walking,
                look:lookId==null?null:{...drag,id:lookId},
                pad:joyId==null?null:{...stick,id:joyId}};
      },
      reveal(){
        active=false;cancelAnimationFrame(raf);observer.disconnect();abort.abort();
        root.style.pointerEvents='none';
        root.style.opacity=0;
        setTimeout(()=>{
          root.remove();
          // Retire the first scene only after the full one has taken over.
          // Its mats, maps and meshes are not shared with the full renderer.
          const resources=new Set();
          scene.traverse(o=>{
            if(!o.isMesh)return;
            if(o.isInstancedMesh)resources.add(o);
            resources.add(o.geometry);
            resources.add(o.material);
            if(o.material.map)resources.add(o.material.map);
          });
          for(const resource of resources)resource.dispose();
          sky.clear();scene.clear();
          renderer.dispose();renderer.forceContextLoss();
        },510);
      }
    };
  };
})();

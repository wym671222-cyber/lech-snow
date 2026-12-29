// The first surface is a bounded, interactive part of the same world. Coordinates
// and colliders are exported at build time. No separate camera path or saved game.
(() => {
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const pi = Math.PI;
  window.mountSnowWalk=function(data){
    const T=window.THREE;
    let ground,offset,scene,sky,surface,res=new T.Vector2();
    const q=id=>document.getElementById(id);
    const root=document.createElement('div');root.id='firstWalk';
    const canvas=document.createElement('canvas');root.append(canvas);
    canvas.setAttribute('aria-label','雪落莱希。拖动环视，摇杆或 WASD 步行');
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    const lookout=trailLookout(T,data.spawn,firstLight.image,res);
    const ui=q('hud');mountHud(ui);ui.dataset.arriving='true';
    const pad=q('joystick'),handle=q('stick');
    const camera=new T.PerspectiveCamera(65.8,1,.05,510);
    // The reset key only needs the spawn point, not the packed image strings.
    const spawn=data.spawn,pose={...spawn};
    let lastHint=-3000;
    const abort=new AbortController(),options={signal:abort.signal};
    const held={},stick={x:0,z:0},drag={};
    let walking=false,last=performance.now(),phase=0,moved=false,raf=0,active=true,changed=true;
    let joyId,lookId,lookUntil=0;
    const setTrek=(value=!walking)=>{walking=value;hud.walk(walking)};
    const reset=()=>{setTrek(false);Object.assign(pose,spawn);phase=0;changed=true};
    const savePhoto=()=>{
      renderer.render(scene||lookout.scene,camera);
      const a=document.createElement('a');a.href=canvas.toDataURL('image/png');
      a.download='3D-雪谷实境-原景-'+Date.now()+'.png';a.click();hud.message('已保存三维场景画面');
    };
    const hud=bindTrailHud({data,pose,canvas,toggleTrek:setTrek,reset,options,held,savePhoto});
    hud.status(0,'雪路');
    const awaitingGround=()=>{
      if(!surface&&performance.now()-lastHint>2500){
        lastHint=performance.now();hud.message('正在铺设雪路，可先选雪道或拉近视角',1900);
      }
    };
    window.addEventListener('keydown',ev=>{
      if(!canvas.isConnected||hud.blocked||ev.metaKey||ev.ctrlKey||ev.altKey||ev.isComposing)return;
      if(/^(Key[WASD]|Arrow(Left|Right|Down|Up)|Shift(Left|Right))$/.test(ev.code)){
        held[ev.code]=true;ev.preventDefault();if(ev.code.startsWith("Key"))awaitingGround();
      }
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
      changed=true;e.preventDefault();pose.fov=clamp(pose.fov+e.deltaY*.045,32,surface?76:spawn.fov);
    },{...options,passive:false});
    function joystick(e){
      if(e.pointerId!==joyId)return;
      const b=pad.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(.42*b.width),z=(e.clientY-b.top-b.height/2)/(.42*b.height);
      const m=Math.max(1,Math.hypot(x,z));
      stick.x=x/m;stick.z=z/m;stick.clientX=e.clientX;stick.clientY=e.clientY;
      handle.style.transform='translate('+stick.x*64+'%,'+stick.z*64+'%)';
    }
    pad.addEventListener('pointerdown',e=>{joyId=e.pointerId;pad.setPointerCapture(joyId);joystick(e);awaitingGround()},options);
    pad.addEventListener('pointermove',joystick,options);
    const release=()=>{joyId=undefined;stick.x=stick.z=0;handle.style.transform=''};
    pad.addEventListener('lostpointercapture',release,options);
    window.addEventListener('blur',()=>{release();lookId=undefined;Object.keys(held).forEach(k=>delete held[k]);setTrek(false)},options);
    // The foreground layer has no time-dependent shaders. While standing
    // still, leave the displayed frame intact and let the full scene use the GPU.
    canvas.addEventListener('webglcontextrestored',()=>{changed=true;renderer.shadowMap.needsUpdate=true},options);
    document.addEventListener('visibilitychange',()=>{changed=true},options);
    function resize(){
      changed=true;
      const w=innerWidth,h=innerHeight;
      const scale=Math.min(devicePixelRatio||1,3840/w,2160/h,Math.sqrt((touch?2359296:8294400)/(w*h)));
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
      renderer.getDrawingBufferSize(res);
      camera.aspect=w/h;
    }
    resize();window.addEventListener('resize',resize,options);
    function syncLens(){
      camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
      camera.fov=360/pi*Math.atan(Math.tan(pose.fov*pi/360)*Math.min(1,Math.pow(1.9/camera.aspect,.73)));
      camera.updateProjectionMatrix();
      // A zoom should reveal the geometry behind the optical frame instead
      // of stretching a single pixel into a square of blurred texels.
      if(surface)surface.exposureMix.value=1-T.MathUtils.smoothstep(spawn.fov-pose.fov,1,16);
    }
    function draw(t){
      if(!active)return;
      const dt=clamp((t-last)/1000,0,.065);last=t;
      if(hud.blocked&&!changed){raf=requestAnimationFrame(draw);return}
      const down=(a,b)=>held[a]||held[b]?1:0;
      const pan=(+!!held.ArrowLeft)-(+!!held.ArrowRight);
      const tilt=(+!!held.ArrowUp)-(+!!held.ArrowDown);
      if(pan||tilt){
        pose.yaw+=pan*dt*1.39;
        pose.pitch=clamp(pose.pitch+tilt*dt*1.01,-1.33,1.33);
        lookUntil=t+3300;
      }
      if(!surface){
        raf=requestAnimationFrame(draw);
        if(!lookout||(!changed&&!pan&&!tilt))return;
        changed=false;syncLens();
        lookout.aim(camera,pose);
        renderer.render(lookout.scene,camera);
        return;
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
        if(distance<.001&&dt>.01&&Math.min(x-ground.left,ground.right-x,z-ground.walkLimit,ground.back-z)<.35){
          hud.message('前方山谷正在载入，可先在雪坡附近探索',1300);
        }
      }
      hud.speed(Math.hypot(u,v)*speed);
      raf=requestAnimationFrame(draw);
      if(!changed&&!pan&&!tilt&&!walking&&!u&&!v)return;
      changed=false;
      camera.position.set(pose.x,ground.height(pose.x,pose.z)+pose.eye+offset+Math.sin(phase)*.018*hud.level,pose.z);
      syncLens();
      // The far range tracks the eye, while the church stays in village coordinates.
      sky.position.copy(camera.position);
      renderer.render(scene,camera);
    }
    function display(){
      q('app').insertBefore(root,ui);
      hud.arrive();arrival.walking();q('wait').hidden=true;
      if(!lookout)firstLight.release();
    }
    if(lookout){
      renderer.setClearColor(0x243548);
      firstLight.attach(eye=>{if(active&&!surface){lookout.replace(eye);changed=true}});
      draw(last);display();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!active)return;
        if(!performance.getEntriesByName('lech-light').length)performance.mark('lech-light');
        performance.mark('lech-controls');
      }));
    }
    return {
      async enter(packet,layers){
        ground=window.walkGround(packet.ground);
        offset=packet.from[1]-ground.height(spawn.x,spawn.z)-spawn.eye;
        surface=await arrivalScene(T,packet,ground,renderer,lookout,res,layers);
        if(!active)return;
        ({scene,sky,res}=surface);
        renderer.getDrawingBufferSize(res);
        cancelAnimationFrame(raf);lookout?.dispose();firstLight.release();
        changed=true;last=performance.now();
        draw(performance.now());
        if(!lookout){
          display();
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            if(!active)return;
            performance.mark('lech-light');performance.mark('lech-controls');
          }));
        }
        hud.status(0,'雪道');
      },
      get canWalk(){return !!surface&&active},
      takeSpruces:trunk=>surface?.takeSpruces(trunk),
      state:()=>({...pose,height:ground?.height(pose.x,pose.z),walking,moved}),
      status:hud.status,failure:hud.failure,
      snapshot(){
        return {pose:{...pose},held:{...held},moved,trek:walking,ui:hud.snapshot(),
                look:lookId==null?null:{...drag,id:lookId},
                pad:joyId==null?null:{...stick,id:joyId}};
      },
      reveal(immediate=false){
        if(!active)return;
        active=false;cancelAnimationFrame(raf);hud.retire();abort.abort();
        root.style.pointerEvents='none';
        root.style.opacity=0;
        const dispose=()=>{
          root.remove();
          // Retire the first scene only after the full one has taken over.
          // Its mats, maps and meshes are not shared with the full renderer.
          if(!surface)lookout?.dispose();
          const resources=new Set(surface?.textures||[]);
          if(lookout)resources.add(lookout.map);
          scene?.traverse(o=>{
            if(o.isLight)o.shadow?.dispose();
            if(!o.isMesh)return;
            if(o.isInstancedMesh)resources.add(o);
            resources.add(o.geometry);
            resources.add(o.material);
            if(o.customDepthMaterial)resources.add(o.customDepthMaterial);
            if(o.material.map)resources.add(o.material.map);
          });
          for(const resource of resources){resource.dispose();if(resource.isTexture)resource.image?.close?.()}
          sky?.clear();scene?.clear();
          renderer.dispose();renderer.forceContextLoss();
        };
        if(immediate)dispose();else setTimeout(dispose,345);
      }
    };
  };
})();

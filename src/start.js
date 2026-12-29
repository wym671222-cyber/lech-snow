
(async()=>{
 await atStage(.06,'正在读取山谷');
 mobileSize();
 // Start all independent decoding immediately. Only the height grids gate
 // terrain creation. Report a failed transfer even before its first await.
 const prepare=promise=>{promise.catch(inlineResource.fail);return promise};
 const foreground=prepare(decodeCloseObjects({spruce:inlineResource(81),pine:inlineResource(82),rail:inlineResource(83)}));
 const surfaces=prepare(Promise.all([loadLech(),loadExterior(),loadSpruce()]));
 const photos=prepare(Promise.all([loadValleyPhoto(),loadSlopePhoto()]));
 await Promise.all([loadValley().then(loadSlope),unpack.snow({"desktop":{"width":698,"n":1139834,"stride":1,"size":4,"hash":"e67ea02746638de61290f5db9c030002a553a2741eedbc51fffeef7324bf859d","packed":"a0c17476500647212b09ee6f66a287e73629df70e0e09bca27004436dbd8da20","data":touch?null:inlineResource(84),"check":4122331038},"wall":{"width":610,"n":317200,"stride":1,"size":2,"hash":"8fd30b6470b43de7ffa483ba132be25f9dc9e029b2b3ae2a7c98db554fbdf6ac","packed":"706efaf638c8e7fd2191290be6d94f6ad10b64adbf482d2a0a7982c698dc1bdb","data":inlineResource(85),"check":450345022},"河岸细雪面":{"width":207,"n":142623,"stride":3,"size":4,"hash":"76e5921f8aec4b699342bf502f89907b218a09d8e1233917ebfabbc70beadd61","packed":"ff0b34e1d9f8d64da30f8471739fa6075a602b9d4597bbbcc008af1ccfb85cbc","data":inlineResource(86),"check":2187152390},"雪径细雪面 车道":{"width":171,"n":65835,"stride":3,"size":4,"hash":"06a9f7471a06255f91c1fa50d85bc4416cecc66dae4b26063c946fcc5becbe89","packed":"77d94849dc848b90a68d821712582c81d7bed7adecc4c11e6ba17436e1de6d9d","data":inlineResource(87),"check":4132897665},"雪径细雪面 步道":{"width":171,"n":99522,"stride":3,"size":4,"hash":"fa815b1a6aff3af6a8bfe8b53ffaeaf1a4446d620d0599dbe292001d656bc968","packed":"6bf1b8687819b25b55085e6e9465bc4fb7abe0a080a188879b0fe831f6b9ae84","data":inlineResource(88),"check":1398167335},"雪径细雪面 桥头 公路桥":{"width":171,"n":5472,"stride":3,"size":4,"hash":"1101f8e076e7450f8b0bb18f8579e889df45dccf95a65b7ac6fe2044f4c8d6ad","packed":"baceeb290c7e7006b184f5bc0e62dde6a4e47058ed63c5e4854cdba56c32ce7e","data":inlineResource(89),"check":572844056},"雪径细雪面 桥头 人行桥":{"width":171,"n":5472,"stride":3,"size":4,"hash":"ffaa7995c312f2fcd2304f71715950ceeed7474b23b69afc7291e49f6b34d330","packed":"0ec3592589f8c449f4c9da4c22bc2afc74ecbdbcefdd2961be7674caea8ae4e4","data":inlineResource(90),"check":2715421893},"touch":{"width":503,"n":583480,"stride":1,"size":4,"hash":"1bf2792ff70a525ba0a2236a48fd4f23a6066b3aea3a8ab882b0bfcd4d1b391f","packed":"f8188db63177ade8c8cfc8835d368417ca677ad16eeab35fc322456bf84b55c5","data":touch?inlineResource(91):null,"check":2892190246}},touch)]);
 await atStage(.16,'正在铺设雪面');
 buildLandscape();await yieldScene();await addTerrain();
 await atStage(.30,'正在连接雪道和缆车');
 await buildHill();await yieldScene();buildTown();
 if(sceneNeedsBreak())await yieldScene();
 buildLifts();await yieldScene();
 await hillProps();snowWillow(scene,heightAt);particles();sprayCloud();
 await atStage(.40,'正在布置松林');
 if(typeof buildForest==='function')wood=buildForest(T,scene,heightAt);
 await yieldScene();
 await foreground;await growSpruces();
 await Promise.all([loadProps(),surfaces]);lifePlan();
 await atStage(.47,'正在还原莱希街区');
 await populateRoad();
 await atStage(.56,'正在布置村庄');
 await buildLife();
 await atStage(.64,'正在准备积雪和光照');
 await photos;weather(0,true);installNearSpruces();installFlex();await winterize();bindDaylight();
 const firstReflection=await prepareReflection();
 await atStage(.71,'正在检查雪道和碰撞');
 await bootPhysics();
 await atStage(.80,'正在绘制日光');
 updateWinter();
 await atStage(.87,'正在绘制倒影');
 await bakeReflections(firstReflection);warmShadows();
 await atStage(.92,'正在绘制树影');
 mountHud(q('hud'));home();
 // 组装期间可能旋转了手机或调整过窗口。预热前按最新尺寸同步相机与画布。
 window.addEventListener('resize',mobileSize);
 mobileSize();
 await warmFrames();
 initialize();
 window.paintHUD?.();
 // All image sources are decoded and attached to their textures.
 inlineResource.releaseURLs();
 let stamp=performance.now();
 if(renderMode){
   startFilm();
   window.albumCamera=()=>{
     const angles=new T.Euler().setFromQuaternion(cam.quaternion,"YXZ");
     return {x:cam.position.x,y:cam.position.y,z:cam.position.z,pitch:angles.x*180/Math.PI,roll:angles.z*180/Math.PI,fov:cam.fov};
   };
   // Advance the walking state even when the first requested frame is
   // inside a clip. The exporter normally calls this at 30 Hz.
   let prior=-1/30,previousImage;
   window.albumFrame=(t)=>{
     if(!Number.isFinite(t)||t<0||t>50)throw Error('时间应在 0 至 50 秒之间');
     if(t<prior)throw Error('请按时间递增导出。回到片头时请重载页面。');
     if(t===prior)return previousImage;
     while(t-prior>1/30+1e-8){
       const next=prior+1/30;
       window.movieFrame(next,1/30,t<5.1&&prior<4.5&&next>=4.5,false);
       prior=next;
     }
     previousImage=window.movieFrame(t,t-prior,true,false);
     prior=t;
     return previousImage;
   };
 }
 // Transfer the live walker after warmup, which temporarily moves the camera.
 const walk=window.snowWalk,state=walk?.snapshot();
 if(walk){
   Object.assign(player,state.pose,{velocity:0,side:0,tilt:0,bob:0});
   Object.assign(view,{yaw:player.yaw,pitch:player.pitch});
   fovWanted=player.fov;
   putBody({foot:state.moved});nearSolids(player,true);updateTrail(true);setCamera();
   weather(0,true);lens(true);
   Object.assign(controls,state.held);
   if(state.trek)setTrek(true);
 }
 const pendingPicker=arrival.stop(()=>{if(q('picker').hidden)mainAction('pick');else openPicker(false)});

 stamp=performance.now();
 firstLight?.release();q('wait').hidden=true;window.ready=window.albumReady=true;
 if(walk){
   const options=state.ui;
   const {action,place}=options;
   if(options.muted){muted=true;audio.setEnabled(false)}
   if(!options.bgm){bgm=false;audio.setForest(false)}
   walkLevel=options.level;
   if(options.mode!==mode){toMode(options.mode);weather(0,true)}
   if(options.snow)toggleSnow();
   if(options.hidden)toggleHud(true);
   if(options.picker){
     q('picker').hidden=true;openPicker(true);
   }else if(!options.sheet&&!action){
     if(state.pad)q('joystick').resumePointer(state.pad);
     if(state.look)q('gl').resumePointer(state.look);
   }
   walk.reveal();window.snowWalk=null;
   if(!options.picker&&!options.sheet&&!document.hidden){
     if(place){surveyPlaces();choosePlace(place,true)}
     else if(action)mainAction(action);
   }
   window.paintHUD?.();
 }else if(pendingPicker&&!renderMode)mainAction('pick');
 performance.mark('lech-complete');
 function animate(t){let dt=clamp((t-stamp)*.001,.001,.054);stamp=t;frame(dt);requestAnimationFrame(animate)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.motion()});
 if(!renderMode)requestAnimationFrame(animate)
})().catch(inlineResource.fail);

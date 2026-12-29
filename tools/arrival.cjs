// Bake only with the full scene's actual geometry, light direction and lens.
// The projection may be used from a different resolution and aspect ratio.
module.exports = function extract({configs,onlyLight}) {
  now=.06;setCamera();weather(0,true);updateTrail(true);lens(true);
  const data={version:3,spawn:{x:player.x,z:player.z,yaw:player.yaw,pitch:player.pitch,fov:player.fov,eye:player.eye},
    warm:u.warm.value,from:cam.position.toArray(),sun:daySun.toArray(),images:{},models:{},grove:[],signs:[]};
  const photos=data.images;
  const encode=(c,q)=>c.toDataURL(q?'image/webp':'image/png',q).split(',')[1];
  const tex=(name,image,w,h,q=.90)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,0,0,w,h);
    photos[name]=encode(c,q);
  };
  const store=a=>{
    const view=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
    let s='';for(let i=0;i<view.length;i+=16384)s+=String.fromCharCode(...view.subarray(i,i+16384));
    return btoa(s);
  };
  surveyPlaces();
  data.routes=board.places.map(({id,path,poles,facts})=>({id,path:path.map(p=>p.map(v=>+v.toFixed(2))),
    poles:poles?.map(({x,z,gate})=>({x,z,gate})),facts}));
  data.survey=encode(boardBase(864),.81);
  const meshes=[];
  data.pines=[];
  // Extract each unique pine part once. Preserve the complete crown and the
  // secondary split of the lower boughs instead of scaling a spruce to fit it.
  const pineParts=new Set();
  scene.traverseVisible(o=>{if(o.geometry)meshes.push(o)});
  for(const o of meshes){
    const key=o.name;
    const pine=/^Lech pine\w+ (trunk|branches|needles)$/.exec(key);
    if(pine&&!pineParts.has(o.geometry)){
      const tag=pine[1],g=o.geometry,a=g.attributes,n=a.position.count;
      if(n>65535)throw Error('Unexpected pine vertex count');
      const name='pine-'+tag+(tag==='branches'&&data.models['pine-branches']?'-low':'');
      const channel=(stream,scale)=>Int16Array.from(stream,v=>{
        const q=Math.round(v*scale);if(Math.abs(q)>32767)throw Error('Pine attribute overflow: '+name);
        return q;
      });
      data.models[name]={position:store(channel(a.position.array,2000)),
        normal:store(Int8Array.from(a.normal.array,n=>Math.round(n*127))),
        uv:store(channel(a.uv.array,2048)),
        color:store(Uint8Array.from({length:n},(_,i)=>Math.min(255,Math.round(a.color.getX(i)*110)))),
        index:store(Uint16Array.from(g.index.array))};
      pineParts.add(g);
    }
    if(pine?.[1]==='needles'){
      for(let i=0;i<o.count;i++){
        const m=new T.Matrix4(),color=new T.Color();
        o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);o.getColorAt(i,color);
        data.pines.push([m.elements.map(v=>+v.toFixed(6)),+color.r.toFixed(4)]);
      }
    }
    // Preserve original size, lean, yaw, variation and illumination for every spruce.
    if(o.isInstancedMesh){
      const close=/^Lech spruce\w+(\d) needles$/.exec(key);
      const hillside=/^Lech • 近景云杉 needles(\d)$/.exec(key);
      if(!close&&!hillside)continue;
      for(let i=0;i<o.count;i++){
        const m=new T.Matrix4(),color=new T.Color();
        o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
        if(o.instanceColor)o.getColorAt(i,color);
        data.grove.push([+(close||hillside)[1],m.elements.map(v=>+v.toFixed(6)),...color.toArray().map(v=>+v.toFixed(4))]);
      }
    }
    if(/^(Larch •|Iron •|Powder •)/.test(key)){
      // The actual posts, sign fasteners, benches and the three downhill rails.
      const {attributes:a,index}=o.geometry;
      const table=new Map(),ix=[],xyz=[],rgb=[],uv=[];
      for(let i=0;i<index.count;i+=3){
        const j=index.getX(i);
        if(a.position.getZ(j)<-89||Math.abs(a.position.getX(j))>53)continue;
        for(let k=0;k<3;k++){
          const t=index.getX(i+k);
          if(!table.has(t)){
            table.set(t,table.size);
            for(const key of ['getX','getY','getZ']){
              xyz.push(Math.round(320*a.position[key](t)));
              rgb.push(Math.min(255,Math.round(230*a.color[key](t))));
            }
            if(o.name.startsWith('Larch'))uv.push(Math.round(480*a.uv.getX(t)),Math.round(480*a.uv.getY(t)));
          }
          ix.push(table.get(t));
        }
      }
      data.models[key.split(' ')[0]]={pos:store(new Int16Array(xyz)),color:store(new Uint8Array(rgb)),
        uv:store(new Int16Array(uv)),index:store(new Uint16Array(ix))};
    }
    if(key.startsWith('Wegweiser')){
      data.signs.push([o.position.toArray(),o.rotation.y]);
      tex('sign'+(data.signs.length-1),o.material.map.image,768,168,.95);
    }
  }
  // Spread real, full-size trees along the route. Distant ones use the
  // master renderer's own snow atlas. Neither set changes with eye distance.
  data.stands=[];
  data.birches=routeTrees.filter(t=>!t.pine&&t.z>-124&&Math.abs(t.x)<58)
    .map(t=>[t.x,t.y,t.z,t.h].map(v=>+v.toFixed(3)));
  const replaceRows=[];
  for(const [i,r] of lechTrees.rows.entries()){
    if(r.z>49||r.z< -121||Math.abs(r.x)>59)continue;
    replaceRows.push(i);
    if(lechTrees.shown.includes(i))continue;
    if(Math.abs(r.x)<16&&r.z>-105&&r.z<0){
      const tint=spruceTint(r.yaw,.64+.39*(r.tone-.8));
      data.grove.push([r.kind,r.m.elements.map(v=>+v.toFixed(6)),...tint.toArray().map(v=>+v.toFixed(4))]);
    }else data.stands.push([r.kind,r.x,r.y,r.z,r.s,r.w,r.yaw,r.tone].map(v=>+v.toFixed(4)));
  }
  // Keep the original topology and the spruces' centreline. All subsequent
  // branches, snow mounds and timber joints use the shared generator.
  for(const [name,part] of [['wood',closeAssets.rail[0]],['trunk',closeAssets.spruce.find(p=>p.tag==='trunk')]]){
    const g=part.geometry,a=g.attributes;
    data.models[name]={position:store(name==='trunk'?a.position.array:Int16Array.from(a.position.array,n=>Math.round(n*20000))),
      normal:store(Int8Array.from(a.normal.array,n=>Math.round(n*127))),uv:store(Int16Array.from(a.uv.array,n=>Math.round(n*8192))),
      index:store(Uint16Array.from(g.index.array))};
    if(Math.max(...Array.from(g.index.array.slice(0,1000)))>=65536||a.position.count>65535)throw Error('Unexpected model index range');
    tex(name,part.surface.map.image,name==='wood'?768:256,name==='wood'?768:256,.9);
  }
  if(!data.pines.length||pineParts.size!==4)throw Error('Missing pine parts');
  tex('pine',closeAssets.pine.find(p=>p.tag==='needles').surface.map.image,768,768,.91);
  tex('branch',closeAssets.spruce.find(p=>p.tag==='needles').surface.map.image,768,768,.9);
  tex('grain',closeAssets.detail.image,256,512,.84);
  data.cottages=villageHouses.userData.shells.filter(o=>o.z>-116)
    .map(({x,z,y,w,d,a,levels,style,small,id})=>({x,z,y,w,d,a,levels,style,small,id}));
  for(const name of ['stucco','wood','cap']){
    tex('chalet-'+name,chaletMaps[name].image,384,384,.89);
  }
  data.snowTint=u.snowTint.value.toArray();data.groundShade=u.groundShade.value.toArray();
  data.lights=[hemisphere,bounce,sunLight].map(o=>[o.color.getHex(),o.intensity,o.groundColor?.getHex()]);
  data.rail=railPath.map(([dx,z])=>[dx,z,heightAt(-dx,z),heightAt(dx,z)]);
  const show=fn=>meshes.forEach(o=>o.visible=!!fn(o));
  // Remove only the screen-space part. Reapply it once, in the final viewport.
  const fx=screenPass.children[0].material,un=fx.uniforms;
  fx.fragmentShader=fx.fragmentShader.replace(/c\*=1\.-\.21\*pow\(dot\(v-\.5,v-\.5\),1\.19\);/,'')
   .replace(/c\+=\(jitter\(gl_FragCoord.*?\.009;/,'');
  if(fx.fragmentShader.includes('dot(v-.5,v-.5)'))throw Error('Lens changed. Check projection calibration.');
  fx.needsUpdate=true;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  const view=(w,h)=>{
    renderer.setSize(w,h,false);beauty.setSize(w,h);cam.updateMatrixWorld();
    un.eyeAt.value.copy(cam.position);
    un.eyeRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
    un.sz.value.set(w,h);
    renderer.setRenderTarget(beauty);renderer.render(scene,cam);
    renderer.setRenderTarget(null);renderer.render(screenPass,screenCam);
    return renderer.domElement;
  };
  const capture=(name,yaw,pitch,hx,hy,w,h,quality)=>{
    cam.rotation.set(pitch,yaw,0,'YXZ');cam.aspect=hx/hy;
    cam.fov=360/Math.PI*Math.atan(hy);cam.updateProjectionMatrix();
    photos[name]=encode(view(w,h),quality);
  };
  // Preserve the exact pixel pitch at each reference height. Extra pixels at
  // the edges let a phone and a very wide display crop without changing FOV.
  const eye=Math.tan(player.fov*Math.PI/360);
  window.trailExposure=({width:w,height:h,reference:r,format})=>{
    cam.rotation.set(player.pitch,0,0,'YXZ');cam.aspect=w/h;
    cam.fov=360/Math.PI*Math.atan(eye*h/r);cam.updateProjectionMatrix();
    return encode(view(w,h),format==='webp'?.94:0);
  };
  // Capture the exposures with all objects visible before the ortho and
  // background passes re-use the same scene and render targets.
  const exposures={};
  for(const config of configs)exposures[config.name]=window.trailExposure(config);
  delete window.trailExposure;
  window.trailExposures=exposures;
  if(onlyLight)return;
  const layer=(name,w,h,q)=>{
    const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
    renderer.setRenderTarget(target);renderer.render(screenPass,screenCam);
    const px=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,px);
    renderer.setRenderTarget(null);target.dispose();
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(px.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
    let visible=0;for(let i=3;i<px.length;i+=4)visible+=+(px[i]>0);
    if(!visible||visible>=w*h*.85)throw Error('Unexpected alpha in '+name+': '+visible);
    ctx.putImageData(im,0,0);photos[name]=encode(c,q);
  };
  // Separate the buildings (measured in metres) from the distant range.
  // A single plane for both would make the mountains grow as the eye moves.
  const chalet=/^(Hand-hewn larch|Wind-packed snow|House signs and clocks|Flues and fittings|Limewash and granite|Window light|Icicles)$/;
  const district=new Set();
  villageHouses.traverse(o=>{if(o.geometry&&!chalet.test(o.name))district.add(o)});
  const opaque=fx.fragmentShader;
  fx.fragmentShader=opaque.replace('gl_FragColor=vec4(c,1.);','gl_FragColor=vec4(c,step(.0015,z));');
  fx.needsUpdate=true;
  show(o=>district.has(o));
  cam.rotation.set(0,0,0,'YXZ');cam.aspect=2.25;
  cam.fov=360/Math.PI*Math.atan(.255);cam.updateProjectionMatrix();
  view(1728,768);layer('district',1728,768,.95);
  // Capture actual shaded snow, with the same canopy coverage as the game.
  show(()=>false);
  const cards=cardMesh([0,1,2].map((kind,i)=>({x:(i-1)*5.671,y:-5.06,z:-21,
    w:1,s:1,tone:.93,wild:.095,kind,yaw:0})),lechTrees.mat,'winter canopy');
  scene.add(cards);
  cam.position.set(0,0,0);cam.aspect=1.5;
  cam.fov=360/Math.PI*Math.atan(5.79/21);cam.updateProjectionMatrix();
  view(768,512);layer('canopy',768,512,.92);
  scene.remove(cards);cards.geometry.dispose();
  cam.position.fromArray(data.from);fx.fragmentShader=opaque;fx.needsUpdate=true;
  // Ground irradiance uses the same PCF shadows and wheel tracks. Render
  // vertically so that parallax is driven by the snow mesh at runtime.
  show(o=>o===terrain);
  const down=(name,x,z,width,depth,pix,q)=>{
    const camera=new T.OrthographicCamera(-width/2,width/2,depth/2,-depth/2,.1,260);
    camera.position.set(x,80,z);camera.rotation.x=-Math.PI/2;camera.updateMatrixWorld();
    const w=Math.round(width*pix),h=Math.round(depth*pix);
    const target=new T.WebGLRenderTarget(w,h);target.texture.colorSpace=T.SRGBColorSpace;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    const px=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,px);
    renderer.setRenderTarget(null);target.dispose();
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(px.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
    ctx.putImageData(im,0,0);photos[name]=encode(c,q);
  };
  // An overhead camera is only used for projection. Evaluate the material as
  // seen from the player. Otherwise distant-shadow LOD erases the fence shadows.
  const shaderOf=terrain.material.onBeforeCompile;
  const followRoad={value:0};
  terrain.material.customProgramCacheKey=()=>'trail-orthographic-v1';
  terrain.material.onBeforeCompile=(shader,r)=>{
    shaderOf.call(terrain.material,shader,r);
    shader.uniforms.actualEye={value:new T.Vector3(...data.from)};
    shader.uniforms.followRoad=followRoad;
    shader.fragmentShader='uniform float followRoad;uniform vec3 actualEye;\n'+shader.fragmentShader
     .replace('float dist=distance(snowWorld,cameraPosition);',`
       vec3 roadEye=mix(actualEye,snowWorld+vec3(0.,1.64,2.6),
         followRoad*smoothstep(5.,13.,distance(actualEye,snowWorld)));
       float dist=distance(snowWorld,roadEye);`)
     .replaceAll('distance(snowWorld,cameraPosition)','distance(snowWorld,actualEye)')
     .replaceAll('cameraPosition-snowWorld','roadEye-snowWorld');
  };
  terrain.material.needsUpdate=true;
  down('track',0,3,18,30,84,0);
  // Capture a wider shadow map for the walkable strip. The game's normal
  // shadow projection is only 56 metres across and follows the player.
  const shadow=sunLight.shadow,oldMap=shadow.map,oldCamera=shadow.camera;
  const oldSize=shadow.mapSize.clone(),oldTarget=sunLight.target.position.clone(),oldPos=sunLight.position.clone();
  shadow.map=null;shadow.mapSize.set(5120,5120);
  shadow.camera=new T.OrthographicCamera(-95,95,74,-74,.4,305);
  sunLight.target.position.set(0,-9,-34);
  sunLight.position.copy(daySun).multiplyScalar(144).add(sunLight.target.position);
  shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
  show(()=>true);
  view(16,16);
  show(o=>o===terrain);
  followRoad.value=1;
  down('land',0,-34,112,180,14,0);
  shadow.map.dispose();shadow.map=oldMap;shadow.camera=oldCamera;
  shadow.mapSize.copy(oldSize);followRoad.value=0;
  sunLight.target.position.copy(oldTarget);sunLight.position.copy(oldPos);
  sunLight.target.updateMatrixWorld(true);sunLight.updateMatrixWorld(true);
  shadow.updateMatrices(sunLight);
  terrain.material.onBeforeCompile=shaderOf;terrain.material.needsUpdate=true;
  // Hide the walkable section, keeping the actual distant snow, valleys and
  // mountains. All nearby occluders are drawn by the interactive camera.
  const pos=terrain.geometry.attributes.position,idx=terrain.geometry.index.array;
  const far=[];for(let i=0;i<idx.length;i+=3){
    const x=pos.getX(idx[i]),z=pos.getZ(idx[i]);
    if(Math.abs(x)<58&&z>-126&&z<62)continue;
    far.push(idx[i],idx[i+1],idx[i+2]);
  }
  terrain.geometry.setIndex(new T.BufferAttribute(new Uint32Array(far),1));
  // Timber cottages are reconstructed in metres on the approach, so a
  // stationary young tree or house must not appear again in the horizon.
  const positions=lechTrees.cards.geometry.getAttribute('at');
  for(const i of replaceRows)positions.setX(i,50000);
  positions.needsUpdate=true;
  show(o=>!chalet.test(o.name)&&!district.has(o)&&o.parent!==wood&&!o.name.startsWith('White birch')&&o.parent.name!=='Timber snow guard'&&!/^(Wegweiser|Larch •|Iron •|Powder •|Snow willow|Lech spruce|Lech pine|Lech • 近景云杉)/.test(o.name));
  capture('front',0,0,1.37,1.03,3072,2310,0);
  for(const [name,dir] of [['left',1],['right',-1],['back',2]]){
    capture(name,Math.PI/2*dir,0,1.015,1.015,1216,1216,0);
  }
  capture('up',0,Math.PI/2,1.015,1.015,768,768,0);
  capture('down',0,-Math.PI/2,1.015,1.015,448,448,0);
  if(!data.grove.length||!data.signs.length)throw Error('Missing source objects');
  return data;
};

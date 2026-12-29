// Draw the entrance in world metres. Every visible layer responds to camera motion.
// A projector from the full renderer supplies its original lighting at the trailhead.
const arrivalScene=(()=>{
 const pi=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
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
    snow.setIndex(new T.BufferAttribute(indices,1));snow.computeVertexNormals();
    return snow;
  }
 function read(type,buffer){return new type(buffer)}
 function model(T,m,wood){
   const g=new T.BufferGeometry();
   const pos=wood?Float32Array.from(read(Int16Array,m.position),n=>n/20000):read(Float32Array,m.position);
   g.setAttribute('position',new T.BufferAttribute(pos,3));
   g.setAttribute('normal',new T.BufferAttribute(read(Int8Array,m.normal),3,true));
   g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(read(Int16Array,m.uv),n=>n/8192),2));
   g.setIndex(new T.BufferAttribute(read(Uint16Array,m.index),1));
   return g;
 }
 function lightField(T,data,images,renderer,eye){
   const origin=new T.Vector3(...data.from);
   const f=images.view.image;
   const fov=360/pi*Math.atan(Math.tan(data.spawn.fov*pi/360)*(f.naturalHeight||f.height)/(eye?.reference||1));
   const source=new T.PerspectiveCamera(fov,(f.naturalWidth||f.width)/(f.naturalHeight||f.height),.05,510);
   source.position.copy(origin);source.rotation.set(data.spawn.pitch,0,0,'YXZ');source.updateMatrixWorld();
   const matrix=new T.Matrix4().multiplyMatrices(source.projectionMatrix,source.matrixWorldInverse);
   const res=new T.Vector2();
   const uniforms={exposureMix:{value:1},exposure:{value:images.view},originalLens:{value:matrix},originalEye:{value:origin},frameSize:{value:res}};
   const shades=new Set();
   return {
     res,exposureMix:uniforms.exposureMix,
     shade(material){
       if(shades.has(material))return;
       shades.add(material);
       const apply=material.onBeforeCompile;
       const key=material.customProgramCacheKey();
       const billboard=material.map===images.canopy;
       const sky=[images.front,images.back,images.up,images.down,images.left,images.right].includes(material.map);
       material.customProgramCacheKey=()=>key+'-daylight'+(sky?'sky':billboard?'cards':'');
       material.onBeforeCompile=shader=>{
         apply.call(material,shader,renderer);
         Object.assign(shader.uniforms,uniforms);
         if(billboard)shader.vertexShader=shader.vertexShader.replace('gl_Position=projectionMatrix*mvPosition;',
           'gl_Position=projectionMatrix*mvPosition;pWorld=root+transformed;');
         shader.vertexShader='varying vec3 pWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 pw=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            pw=instanceMatrix*pw;
          #endif
          pWorld=(modelMatrix*pw).xyz;`);
         shader.fragmentShader=`varying vec3 pWorld;uniform mat4 originalLens;uniform vec3 originalEye;
         uniform sampler2D exposure;uniform vec2 frameSize;uniform float exposureMix;
         `+shader.fragmentShader.replace('#include <dithering_fragment>',`
           {
           vec4 clip=originalLens*vec4(${sky?'pWorld-cameraPosition+originalEye':'pWorld'},1.);
           vec2 uv0=.5+.5*clip.xy/max(.002,clip.w);
           vec2 band=abs(uv0-.5);
           float feather=(1.-smoothstep(.478,.499,max(band.x,band.y)))*step(.01,clip.w);
           vec3 toHere=cameraPosition-originalEye;
           float range=clamp(clip.w*.016,.20,.48);
           float blend=${eye?"1.":"0."}*feather*(1.-smoothstep(.004,range,length(toHere)));
           vec3 c=gl_FragColor.rgb,lens=texture2D(exposure,uv0).rgb;
           vec3 ray=pWorld-cameraPosition;
           float ahead=smoothstep(.18,.95,normalize(ray).z);
           float air=smoothstep(3.,69.,length(ray));
           if(length(ray)<135.){
             float behind=smoothstep(4.5,13.,pWorld.z);
             float canopy=smoothstep(1.9,5.7,pWorld.y);
             float wooded=smoothstep(6.,23.,length(ray))*(.6+.4*canopy);
             float mist=.046*air+behind*(.25+.11*ahead)*wooded;
             c=mix(c,vec3(.69,.75,.828),mist);
           }
           c=mix(c,lens,blend*exposureMix);
           vec2 edge=gl_FragCoord.xy/frameSize-.5;
           c*=1.-.21*pow(dot(edge,edge),1.19);
           float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
           gl_FragColor.rgb=c+(noise-.5)*.009;
           }
           #include <dithering_fragment>`);
       };
     }
   };
 }
 function addSnow(T,scene,textures,terrain){
   const daylight=new T.MeshLambertMaterial({map:textures.land,color:0xffffff});
   textures.land.anisotropy=8;textures.track.anisotropy=12;
   daylight.onBeforeCompile=shader=>{
     shader.uniforms.pathPhoto={value:textures.track};
     shader.vertexShader='varying vec3 trailPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrailPoint=position;');
     shader.fragmentShader=`uniform sampler2D pathPhoto; varying vec3 trailPoint;
       float salt(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
       float crystals(vec2 p){
         vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
         return mix(mix(salt(i),salt(i+vec2(1.,0.)),f.x),
           mix(salt(i+vec2(0.,1.)),salt(i+vec2(1.,1.)),f.x),f.y)-.5;
       }
     `+shader.fragmentShader
       .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
       .replace('#include <lights_fragment_begin>','').replace('#include <lights_fragment_end>','')
       .replace('#include <lights_fragment_maps>','')
       .replace('#include <opaque_fragment>',`
         // The original trailhead already has its measured penumbra. Extend
         // it with the shadows of the moving viewpoint's actual trees.
         float density=(1.-getShadowMask())*smoothstep(4.,15.,-trailPoint.z);
         float exposed=smoothstep(.50,.84,diffuseColor.r);
         outgoingLight=diffuseColor.rgb*mix(vec3(1.),vec3(.366,.436,.602),density*exposed);
         #include <opaque_fragment>
       `)
       .replace('#include <map_fragment>',`
       #include <map_fragment>
       vec2 path=(trailPoint.xz-vec2(0.,3.))/vec2(18.,-30.)+.5;
       float edge=max(abs(path.x-.5),abs(path.y-.5));
       vec3 farSnow=diffuseColor.rgb,nearSnow=texture2D(pathPhoto,path).rgb;
       vec3 c=mix(nearSnow,farSnow,smoothstep(.39,.5,edge));
       vec2 cell=floor(trailPoint.xz*225.);
       float grain=salt(cell)-.5;
       vec2 p=trailPoint.xz;float pitch=length(fwidth(p));
       float drift=crystals(p*vec2(6.2,9.1)+p.yx*1.7)*.042*(1.-smoothstep(.065,.17,pitch));
       drift+=crystals(p*vec2(29.,41.)-p.yx*12.)*.054*(1.-smoothstep(.012,.043,pitch));
       c=pow(max(c,vec3(.001)),vec3(1.083))*vec3(.907,.905,.908);

       float away=smoothstep(.0,8.,-p.y);
       float rear=smoothstep(0.,5.,p.y-cameraPosition.z);
       c*=1.-.074*away+.036*rear;
       diffuseColor.rgb=c+vec3(drift+.056*grain*(1.-smoothstep(2.,10.,distance(trailPoint,cameraPosition))));
     `);
   };
   const snow=new T.Mesh(snowGeometry(T,terrain),daylight);snow.receiveShadow=true;scene.add(snow);
 }

 function addValley(T,scene,group,data,textures){
   const distance=175;
   const village=new T.Mesh(new T.PlaneGeometry(.51*distance*2.25,.51*distance),
     new T.MeshBasicMaterial({map:textures.district,alphaTest:.35,side:T.DoubleSide}));
   village.position.fromArray(data.from);village.position.z-=distance;
   scene.add(village);
   const matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=new T.Vector3();
   const v=new T.Vector3(),axis=new T.Vector3(0,1,0);
   // Leafless trees reuse the same generated bark and crown prototypes.
   for(const source of group.children){
     if(!/^Alpine approach [89]$/.test(source.name))continue;
     const kind=+source.name.slice(-1)-8;
     const rows=data.birches.filter((r,i)=>i%2===kind);
     if(!rows.length)continue;
     const trees=new T.InstancedMesh(source.geometry,source.material,rows.length);
     rows.forEach(([x,y,z,h],i)=>{
       rotation.setFromAxisAngle(axis,x*3.71+z*.86);
       matrix.compose(v.set(x,y,z),rotation,scale.setScalar(h/10));
       trees.setMatrixAt(i,matrix);
     });
     scene.add(trees);
   }
   const material=new T.MeshBasicMaterial({map:textures.canopy,side:T.DoubleSide,alphaTest:.32});
   material.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
       vec3 root=instanceMatrix[3].xyz;
       vec3 dir=normalize(cameraPosition-root);
       vec3 across=normalize(vec3(dir.z+.00001,0.,-dir.x));
       vec3 stem=cross(dir,across);
       transformed=across*transformed.x*instanceMatrix[0].x+stem*transformed.y*instanceMatrix[1].y;
       vec4 mvPosition=viewMatrix*vec4(root+transformed,1.);
       gl_Position=projectionMatrix*mvPosition;`);
   };
   const shade=new T.MeshDepthMaterial({map:textures.canopy,side:T.DoubleSide,alphaTest:.42,depthPacking:T.RGBADepthPacking});
   shade.onBeforeCompile=material.onBeforeCompile;
   for(let j=0;j<3;j++){
     const rows=data.stands.filter(r=>r[0]===j);
     if(!rows.length)continue;
     const g=new T.PlaneGeometry(5.79,11.58),uv=g.attributes.uv;
     for(let k=0;k<uv.count;k++)uv.setX(k,(uv.getX(k)+j)/3);
     const trees=new T.InstancedMesh(g,material,rows.length);
     rows.forEach(([,x,y,z,s,w,yaw,tone],i)=>{
       matrix.makeScale(w*(yaw>Math.PI?-1:1),s,1);matrix.setPosition(x,y+5.06*s,z);
       trees.setMatrixAt(i,matrix);trees.setColorAt(i,new T.Color().setScalar(.53+.43*tone));
     });
     trees.castShadow=true;trees.customDepthMaterial=shade;
     scene.add(trees);
   }
 }
 async function addPines(T,scene,data,textures,twig,leaf,snow,models,pause){
   // The pine crowns begin halfway up the trunk. Keep the original
   // topology, material regions and accumulation above the open forest floor.
   const needles=leaf.clone();
   needles.map=textures.pine;needles.onBeforeCompile=leaf.onBeforeCompile;
   for(const part of ['trunk','branches','branches-low','needles','ice']){
     const g=new T.BufferGeometry(),m=models['pine-'+part],ice=part==='ice';
     const xyz=Float32Array.from(read(Int16Array,m.position),v=>v/2000);
     g.setAttribute('position',new T.BufferAttribute(xyz,3));
     g.setAttribute('normal',new T.BufferAttribute(read(Int8Array,m.normal),3,true));
     if(ice)g.setAttribute('rim',new T.BufferAttribute(new Float32Array(xyz.length/3),1));
     if(m.uv)g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(read(Int16Array,m.uv),v=>v/2048),2));
     g.setIndex(new T.BufferAttribute(read(Uint16Array,m.index),1));
     const source=read(Uint8Array,m.color),rgb=new Float32Array(xyz.length);
     for(let j=0;j<source.length;j++){
       const r=Math.min(1,Math.hypot(xyz[3*j],xyz[3*j+2])/3.18);
       const l=ice?(.056+.8*source[j]/255)*(1.02+.17*r+.06*xyz[3*j+1]/12.514):source[j]/110;
       rgb.fill(l,3*j,3*j+3);
     }
     g.setAttribute('color',new T.BufferAttribute(rgb,3));
     const mat=ice?snow:part==='needles'?needles:twig;
     const mesh=new T.InstancedMesh(g,mat,data.pines.length);
     data.pines.forEach(([m,tint],i)=>{
       mesh.setMatrixAt(i,new T.Matrix4().fromArray(m));
       mesh.setColorAt(i,new T.Color().setScalar(ice?.87+.18*(tint-.8)/.31:tint));
     });
     mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
   }
   await pause();
 }
 async function addForest(T,scene,data,textures,pause){
   const grown=[];
   const trunk=model(T,data.models.trunk,false);
   const bark=new T.MeshLambertMaterial({map:textures.trunk,color:0x958881});
   const twig=new T.MeshLambertMaterial({map:textures.trunk,color:0x94857c,vertexColors:true});
   const cover={
     snowGrain:{value:textures.rime=snowCover.grain()},haze:{value:0},
     snowTint:{value:new T.Vector3(...data.snowTint)},groundShade:{value:new T.Vector3(...data.groundShade)}
   };
   const leaf=new T.MeshStandardMaterial({map:textures.branch,vertexColors:true,alphaTest:.415,
     side:T.DoubleSide,color:new T.Color(.85,.95,1.1),roughness:.83});
   const frost=snowCover.drift(true,null,cover);
   leaf.alphaToCoverage=frost.alphaToCoverage=true;
   frost.color.setRGB(.74,.792,.89);
   snowCover.dust(leaf,cover);snowCover.crumble(frost,cover);
   for(let k=0;k<3;k++){
     const rows=data.grove.filter(([kind])=>kind===k);
     if(!rows.length)continue;
     const tree=grown[k]=growSpruce(k,trunk,touch?1:.85);
     await pause();
     // Split the stands into spatial groups so an offscreen crown costs no draws.
     const groups=new Map();
     for(const row of rows){
       const m=row[1],key=(m[12]>0?1:0)+2*Math.floor((m[14]+.2)/10);
       if(!groups.has(key))groups.set(key,[]);
       groups.get(key).push(row);
     }
     for(const [geom,mat] of [[trunk,bark],[tree.branches,twig],[tree.needles,leaf],[tree.snow,frost]]){
       for(const band of groups.values()){
         const parts=new T.InstancedMesh(geom,mat,band.length);
         band.forEach(([,m,r,g,b],j)=>{
           parts.setMatrixAt(j,new T.Matrix4().fromArray(m));
           parts.setColorAt(j,new T.Color(r,g,b));
         });
         parts.castShadow=parts.receiveShadow=true;
         scene.add(parts);
       }
     }
   }
   const finishPines=models=>addPines(T,scene,data,textures,twig,leaf,frost,models,pause);
   // The full renderer uses exactly the same centreline and procedural seed.
   // Geometry wrappers belong to separate GL contexts. Reuse the finished
   // read-only arrays without copying the branch and snow buffers again.
   function share(source){
     const g=new T.BufferGeometry();
     g.setIndex(source.index);
     for(const [name,attribute] of Object.entries(source.attributes))g.setAttribute(name,attribute);
     return g;
   }
   const takeSpruces=full=>{
     if(grown.filter(Boolean).length!==3)return;
     const seed=trunk.attributes.position.array,other=full.attributes.position.array;
     if(other.length!==seed.length||!seed.every((x,i)=>x===other[i]))return;
     return grown.map(tree=>Object.fromEntries(Object.entries(tree).map(([k,g])=>[k,share(g)])));
   };
   return {takeSpruces,finishPines};
 }
 function addWood(T,scene,data,textures,terrain){
   const wood=model(T,data.models.wood,true);
   const timber=new T.MeshLambertMaterial({map:textures.wood,color:0xcdb59e,vertexColors:true});
   timber.onBeforeCompile=shader=>{
     shader.uniforms.woodGrain={value:textures.grain};
     shader.vertexShader='attribute vec3 timber;varying vec3 coord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoord=timber;');
     shader.fragmentShader='uniform sampler2D woodGrain;varying vec3 coord;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       #include <map_fragment>
       vec3 sample0=texture2D(woodGrain,coord.xy).rgb;
       float grain=clamp((dot(sample0,vec3(.265,.62,.115))-.252)*6.25+1.04,.27,2.17);
       float patina=smoothstep(.033,.108,diffuseColor.r);
       diffuseColor.rgb*=mix(vec3(1.),grain*vec3(1.,.978,.939),patina)*coord.z;
       diffuseColor.rgb+=vec3(.009,.013,.02)*(1.-patina);`);
   };
   const heights=(x,z)=>data.rail.find(([a,b])=>a===Math.abs(x)&&b===z)?.[x<0?2:3]??terrain.height(x,z);
   const powder=new T.MeshLambertMaterial({color:0xeaf1ff,vertexColors:true});
   scene.add(snowForms.barrierMesh(wood,heights,timber,powder));
   for(const key of ['Larch','Iron','Powder']){
     const o=data.models[key],g=new T.BufferGeometry();
     g.setAttribute('position',new T.BufferAttribute(Float32Array.from(read(Int16Array,o.pos),n=>n/320),3));
     g.setAttribute('color',new T.BufferAttribute(Float32Array.from(read(Uint8Array,o.color),n=>n/230),3));
     if(o.uv)g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(read(Int16Array,o.uv),n=>n/480),2));
     g.setIndex(new T.BufferAttribute(read(Uint16Array,o.index),1));g.computeVertexNormals();
     const mat=new T.MeshLambertMaterial({vertexColors:true,map:o.uv?textures.grain:null});
     const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
   }
   snowWillow(scene,terrain.height);
   const piece=(parent,geo,mat,...xyz)=>{
     const mesh=new T.Mesh(geo,mat);
     mesh.castShadow=mesh.receiveShadow=true;
     parent.add(mesh);mesh.position.set(...xyz);return mesh;
   };
   data.signs.forEach(([[x,y,z],yaw],i)=>{
     const home=new T.Group();home.position.set(x,y,z);home.rotation.y=yaw;scene.add(home);
     const shape=new T.Shape([[-.755,-.1635],[.755,-.1635],[.755,.1635],[-.755,.1635],[-.955,0]].map(p=>new T.Vector2(...p)));
     const g=new T.ExtrudeGeometry(shape,{depth:.061,bevelEnabled:true,bevelSegments:2,bevelThickness:.006,bevelSize:.006});
     const {uv,position,normal}=g.attributes;
     for(let j=0;j<uv.count;j++)uv.setXY(j,.5+position.getX(j)/1.51,normal.getZ(j)>.95?.5+position.getY(j)/.327:.093+.168*position.getY(j));
     piece(home,g,new T.MeshLambertMaterial({map:textures['sign'+i]}),0,0,0);
   });
 }
 async function assemble(T,data,terrain,renderer,lookout,res,layers){
   if(data.version!==4)throw Error('Unexpected entrance format');
   const scene=new T.Scene(),sky=new T.Group(),textures={};
   let stamp=performance.now();
   const pause=async()=>{
     if(performance.now()-stamp<10)return;
     if(globalThis.scheduler?.postTask)await scheduler.postTask(()=>{},{priority:'user-visible'});
     else await new Promise(done=>setTimeout(done,0));
     stamp=performance.now();
   };
   // Geometry only needs texture handles. Decode and upload each layer while
   // the other requests are still in flight, and bind the complete set at once.
   for(const name of data.maps)textures[name]=new T.Texture();
   // Some browsers accept bitmap options but ignore the Y flip. Probe the
   // exact Blob path before using it to keep the snow and sky upright.
   const bitmaps=(async()=>{
     if(!globalThis.createImageBitmap)return false;
     const strip=document.createElement('canvas');
     strip.width=1;strip.height=2;
     const ctx=strip.getContext('2d',{willReadFrequently:true});
     ctx.fillStyle='#fff';ctx.fillRect(0,0,1,1);
     const blob=await new Promise(ok=>strip.toBlob(ok));
     const flipped=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'});
     ctx.clearRect(0,0,1,2);ctx.drawImage(flipped,0,0);flipped.close();
     return ctx.getImageData(0,1,1,1).data[3]===255;
   })().catch(()=>false);
   // A decoded bitmap pins ~93 MiB across the opening textures. After
   // upload retain just the compressed image for a possible context restore.
   // Switching texture.source.data does not touch the resident GPU pixels.
   function keepSource(texture,payload){
     const bitmap=texture.image;
     if(!bitmap.close||bitmap.width*bitmap.height<128*1024)return;
     const image=new Image(),url=URL.createObjectURL(payload);
     image.decoding='async';
     image.onload=()=>{
       URL.revokeObjectURL(url);
       if(!stopped&&bitmap.width&&texture.image===bitmap){
         texture.image=image;
         bitmap.close();
       }
     };
     image.onerror=()=>URL.revokeObjectURL(url);
     image.src=url;
   }
   let stopped=false;
   const receive=async packet=>{
     const {images}=await packet;
     await Promise.all(Object.entries(images).map(async ([k,payload])=>{
       const map=textures[k];
       const repeat=k.startsWith('chalet-')||['wood','trunk','branch','grain','pine'].includes(k);
       let image;
       if(await bitmaps){
         try{image=await createImageBitmap(payload,{imageOrientation:repeat?'none':'flipY',premultiplyAlpha:'none'})}catch{}
       }
       if(!image){
         image=new Image();
         const url=URL.createObjectURL(payload);
         try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
       }
       if(stopped){image.close?.();return}
       map.image=image;map.needsUpdate=true;
       if(k!=='grain')map.colorSpace=T.SRGBColorSpace;
       if(repeat){map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4}
       if(['front','back','up','down','left','right','district'].includes(k)){
         map.minFilter=T.LinearFilter;map.generateMipmaps=false;
       }
       if(k==='track')map.anisotropy=12;
       if(k==='land')map.anisotropy=8;
     }));
     for(const name of Object.keys(images)){
       if(stopped)return;
       renderer.initTexture(textures[name]);
       keepSource(textures[name],images[name]);
       await pause();
     }
   };
   const loaded=Promise.all(layers.map(receive));
   loaded.catch(()=>{
     stopped=true;
     for(const map of Object.values(textures)){map.dispose();map.image?.close?.()}
   });
   if(!lookout)await loaded;
   const [[upper,h,lower],[bounce,b],[sun,s]]=data.lights;
   const key=new T.DirectionalLight(sun,s),fill=new T.DirectionalLight(bounce,b);
   key.target.position.set(0,0,3);scene.add(key.target);
   key.position.fromArray(data.sun).multiplyScalar(56).add(key.target.position);fill.position.set(0,2,5);
   scene.add(key,fill,new T.HemisphereLight(upper,lower,h));
   key.castShadow=true;key.shadow.mapSize.setScalar(touch?1536:2048);
   Object.assign(key.shadow.camera,{left:-28,right:28,top:25,bottom:-22,near:.4,far:109});
   key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.000056;key.shadow.normalBias=.014;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
   // Match the full camera's moving shadow frustum. The far slope already
   // includes its own shadows, so only nearby branches need this map.
   scene.onBeforeRender=(r,_,camera)=>{
     const p=camera.position,center=key.target.position;
     if(Math.abs(p.x-center.x)>9||Math.abs(p.z-center.z)>9||Math.abs(p.y-center.y)>8){
       center.set(p.x,p.y-1.6,p.z);key.position.fromArray(data.sun).multiplyScalar(56).add(center);
       key.target.updateMatrixWorld(true);key.updateMatrixWorld(true);r.shadowMap.needsUpdate=true;
     }
   };

   scene.add(sky);
   for(const [name,yaw,pitch] of [['front',0,0],['right',-1,0],['back',2,0],['left',1,0],['up',0,1],['down',0,-1]]){
     const [w,h]=name==='front'?[1.37,1.03]:[1.015,1.015];
     const face=new T.Mesh(new T.PlaneGeometry(286*w,286*h),new T.MeshBasicMaterial({map:textures[name],depthWrite:false}));
     face.rotation.set(pitch*pi/2,yaw*pi/2,0,'YXZ');face.translateZ(-143);
     face.renderOrder=name==='front'?-4:-5;sky.add(face);
   }
   const local=buildForest(T,scene,terrain.height,{grain:textures.grain,warm:data.warm});
   addValley(T,scene,local,data,textures);await pause();
   addSnow(T,scene,textures,terrain);await pause();
   const {takeSpruces,finishPines}=await addForest(T,scene,data,textures,pause);
   addWood(T,scene,data,textures,terrain);await pause();
   const cottages=new T.Group();
   // Construct only the lots within sight of the ridge, yielding between
   // houses so selecting a slope or rotating the camera stays responsive.
   await buildWalkVillage(cottages,{
     plots:data.cottages,grade:terrain.height,pause,
     material:(layer,scale,roughness)=>new T.MeshStandardMaterial({
       map:textures['chalet-'+layer],roughness,vertexColors:true,
       color:new T.Color().setScalar(layer==='wood'?2.48:1.12)
     })
   });
   scene.add(cottages);
   await finishPines((await layers[2]).models);
   await loaded;
   // Rotation may have replaced the optical image while the trees decoded.
   textures.view=lookout?.map||textures.front;
   const projector=lightField(T,data,textures,renderer,lookout);
   projector.res.copy(res);
   scene.traverse(o=>{if(o.material&&!o.material.transparent)projector.shade(o.material)});
   if(Object.values(textures).some(t=>!t.image))throw Error('雪路材质不完整');
   return {scene,sky,res:projector.res,exposureMix:projector.exposureMix,textures:Object.values(textures),takeSpruces};
 }
 return assemble;
})();

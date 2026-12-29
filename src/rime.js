// Shared grain, light scattering, needle frost and close-up snow edges.
// Each renderer owns its own uniforms and textures, including during handover.
const snowCover=(()=>{
 const {floor}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function grain(){
 const T=window.THREE;
 const n=512,sz=n*n,mask=n-1;
 let state=0x4277cd19;
 function r(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 let a=new Float32Array(sz),b=new Float32Array(sz),total=new Float32Array(sz);
 const raw=new Uint8Array(4*sz);
 for(let i=0;i<sz;i++){
  a[i]=r()+r()+r()-1.5;
  raw[i*4+3]=floor(256*r());
 }
 for(let stride of [1,2,4,8]){
  for(let j=0;j<n;j++){
    const start=j*n;
    for(let i=0;i<n;i++)
      b[start+i]=.5*a[start+i]+.25*(a[start+((i-stride)&mask)]+a[start+((i+stride)&mask)]);
  }
  for(let j=0;j<n;j++){
    const p=((j-stride)&mask)*n,q=((j+stride)&mask)*n;
    for(let i=0;i<n;i++){
      let k=j*n+i;
      a[k]=.5*b[k]+.25*(b[p+i]+b[q+i]);
      total[k]+=a[k]*stride;
    }
  }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const idx=j*n+i,nx=total[j*n+((i+1)&mask)]-total[j*n+((i-1)&mask)];
   const nz=total[((j+1)&mask)*n+i]-total[((j-1)&mask)*n+i];
   raw[idx*4]=clamp(128-117*nx,0,255);raw[idx*4+1]=clamp(128-117*nz,0,255);
   raw[idx*4+2]=clamp(128+102*total[idx],0,255);
 }
 const tex=new T.DataTexture(raw,n,n,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}

function drift(branch,part,u){
 const T=window.THREE;
 const mat=new T.MeshStandardMaterial({
   roughness:.97,metalness:0,side:T.DoubleSide,vertexColors:true,
   map:part?.surface.map||null,normalMap:part?.surface.normalMap||null,
   normalScale:new T.Vector2(.28,.28)
 });
 mat.customProgramCacheKey=()=>branch?'branchIce':'timberIce';
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{grainMap:u.snowGrain,hazeLevel:u.haze,snowFill:u.groundShade,groundLight:u.snowTint});
   s.vertexShader='varying vec3 icePlace;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 localIce=vec4(position,1.);
    #ifdef USE_INSTANCING
       localIce=instanceMatrix*localIce;
    #endif
    icePlace=(modelMatrix*localIce).xyz;
   `);
   s.fragmentShader='uniform sampler2D grainMap; uniform float hazeLevel; uniform vec3 snowFill,groundLight; varying vec3 icePlace;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 grainPoint=icePlace.xz+icePlace.y*vec2(.437,-.716);
    float powder=texture2D(grainMap,grainPoint*.396).b-.5;
    float textureFlake=texture2D(grainMap,grainPoint*2.33).b-.5;
    float upNormal=inverseTransformDirection(normal,viewMatrix).y;
    vec3 reflected=pow(mix(snowFill,groundLight,.24+.22*upNormal),vec3(2.2));
    vec3 scatter=reflected*diffuseColor.rgb;
    outgoingLight=mix(outgoingLight,scatter,${branch?'.267':'.419'});
    outgoingLight*=${branch?'mix(vec3(.90,1.,1.13),vec3(1.04,1.032,.935),smoothstep(.20,.62,dot(outgoingLight,vec3(.2126,.7152,.0722))))':'vec3(1.057,1.025,1.0)'}*(1.+.103*powder+.059*textureFlake);
    outgoingLight+=vec3(.018,.026,.049)*diffuseColor.rgb;
    outgoingLight*=1.+.17*powder+.116*textureFlake;
    #include <opaque_fragment>
   `);
 };
 return mat;
}
// 枝上的雪团近看是低面数的壳：10 米内让轮廓和掉雪断口按细噪声碎开，表面加细小起伏，不再是一片片平板
function crumble(m,u){
 if(m.crumbled)return;m.crumbled=true;const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=(s,r)=>{prior.call(m,s,r);s.uniforms.crumbMap=u.snowGrain;
  s.vertexShader='attribute float rim;varying float crumbR;varying vec3 crumbP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncrumbP=position;crumbR=rim;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D crumbMap;varying vec3 crumbP;varying float crumbR;\nfloat crumb(vec3 p){return .5*texture2D(crumbMap,p.xz*1.9+p.y*.83).b+.3*texture2D(crumbMap,p.xy*4.7+p.z*1.9).b+.2*texture2D(crumbMap,p.zy*9.3+p.x*3.1).b;}')
   .replace('#include <clipping_planes_fragment>',`float crumbK=1.-smoothstep(5.,11.,length(vViewPosition)),crumbN=.5;if(crumbK>0.)crumbN=crumb(crumbP);
   #include <clipping_planes_fragment>
   if(crumbR>.4&&crumbR-1.+1.5*crumbK*(crumbN-.5)<0.)discard;                                   // 新云杉的雪边：逐像素碎开，不露网格的直边
   if(crumbK>0.&&abs(dot(normalize(vNormal),normalize(vViewPosition)))<crumbK*(1.05*crumbN-.32))discard;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(crumbK>0.){const float e=.006;vec3 g=vec3(crumb(crumbP+vec3(e,0.,0.)),crumb(crumbP+vec3(0.,e,0.)),crumb(crumbP+vec3(0.,0.,e)))-crumbN;g*=min(1.,.10/max(length(g),1e-4));normal=normalize(normal-5.5*crumbK*g*faceDirection);}`)};
 m.customProgramCacheKey=()=>key+'|crumb';m.needsUpdate=true
}
function dust(mat,u){
  mat.onBeforeCompile=s=>{
     s.uniforms.dusted={value:u.snowGrain.value};
     s.vertexShader='varying vec3 bud;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbud=position;');
     s.fragmentShader='varying vec3 bud;uniform sampler2D dusted;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight+=vec3(.004,.009,.013)+diffuseColor.rgb*vec3(.16,.19,.26);
       vec3 pineN=inverseTransformDirection(normal,viewMatrix);
       float frostTip=smoothstep(.16,.9,pineN.y);
       vec3 budN=abs(cross(dFdx(bud),dFdy(bud)));vec2 mossUV=budN.y>=max(budN.x,budN.z)?bud.xz:budN.x>budN.z?bud.zy:bud.xy;
       float dust=texture2D(dusted,mossUV*.207).b;
       float flakes=texture2D(dusted,mossUV*.72).b;
       float flecks=smoothstep(.508,.747,.66*dust+.34*flakes+.073*frostTip);
       float rims=smoothstep(.19,.77,abs(pineN.y));
       outgoingLight+=vec3(.116,.146,.188)*rims*(.04+.95*flecks);
       outgoingLight+=vec3(.206,.253,.344)*flecks*flecks;
       #include <opaque_fragment>
     `);
  };
}
 return {grain,drift,crumble,dust};
})();

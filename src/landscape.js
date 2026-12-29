
// A ground-hugging volume for the approach to the Alpine overlook.
// Depth is in metres. Sunlight passes through the tree geometry before
// illuminating the mist. An orthographic depth atlas is shared by all frames.
function cloudTexture(){
  const N=64,L=N*N*N,vox=new Uint8Array(L);
  let state=0x346d5482;
  for(let j=0;j<L;j++){state^=state<<13;state^=state>>>17;state^=state<<5;vox[j]=state&255}
  const d=new T.Data3DTexture(vox,N,N,N);
  d.format=T.RedFormat;d.type=T.UnsignedByteType;d.wrapS=d.wrapT=d.wrapR=T.RepeatWrapping;
  d.minFilter=d.magFilter=T.LinearFilter;d.unpackAlignment=1;d.needsUpdate=true;return d;
}
function fogKit(){
  const side=renderMode?3072:touch?1024:1536;
  const lightCam=new T.OrthographicCamera(-46,46,32,-32,.05,180);
  const origin=new V(0,6,26);
  const direction=daySun.clone();
  lightCam.position.copy(origin).addScaledVector(direction,84);
  lightCam.lookAt(origin);lightCam.updateMatrixWorld();
  const zmap=new T.WebGLRenderTarget(side,side,{format:renderer.capabilities.isWebGL2?T.RedFormat:T.RGBAFormat,depthTexture:new T.DepthTexture(side,side,T.UnsignedIntType)});
  zmap.texture.generateMipmaps=false;
  // Only timber should occlude skylight in this pass; the mountains are far away.
  const shown=[];
  for(const obj of scene.children)if(obj!==wood&&obj.visible&&!obj.isLight){shown.push(obj);obj.visible=false}
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(zmap);renderer.render(scene,lightCam);renderer.setRenderTarget(previous);
  for(const obj of shown)obj.visible=true;
  const S=new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
  return {treeShadow:{value:zmap.depthTexture},sunFrame:{value:S},windField:{value:cloudTexture()},solar:{value:direction},
    eyeRay:{value:new T.Matrix4()},eyeAt:{value:new V()},morning:u.warm,roseVeil:u.rose,gold:u.sunny,aur:u.northern,
    airMoisture:u.haze,tripTime:{value:-100},invAtlas:{value:1/side},filmClock:{value:0}}
}
const rayFogGL=`
precision highp sampler3D;
uniform sampler3D windField;
uniform sampler2D treeShadow;
uniform mat4 sunFrame,eyeRay;
uniform vec3 eyeAt,solar;
uniform float morning,roseVeil,gold,aur,airMoisture,tripTime,invAtlas,filmClock;
float field(vec3 p){return texture(windField,(p+.5)/64.).r-.5;}
float billow(vec3 p){
 vec3 b=p;
 float a=field(b);
 b=b.yzx*2.09+vec3(11.,27.,18.);
 a+=.522*field(b);
 b=b.zxy*2.17+vec3(5.11,14.7,7.5);
 a+=.256*field(b);
 a+=.126*field(b.yzx*2.04);
 return a;
}
float bell(float x){return exp2(-1.442695*x*x);}
float sunAccess(vec3 p,float r){
 vec3 v=(sunFrame*vec4(p,1.)).xyz*.5+.5;
 float first=texture2D(treeShadow,v.xy).r;
 float next=texture2D(treeShadow,v.xy+vec2(.77,-.91)*invAtlas*r).r;
 float last=texture2D(treeShadow,v.xy+vec2(-1.05,-.37)*invAtlas*r).r;
 float d=v.z-.00062;
 vec3 v1=smoothstep(vec3(d-.00074),vec3(d+.00089),vec3(first,next,last));
 return dot(v1,vec3(.40,.30,.30));
}
float densityAt(vec3 loc,float clock,float fly){
 // Lower curtain sits below the tree tips. A higher, broken filament crosses
 // the ray on the far side. The wind carries both across the trail.
 vec3 p=loc-vec3(.53*clock,0.,.178*clock);
 float lane=loc.z-.27*loc.x;
 float a=sin(.225*p.z-.157*p.x);
 float y=loc.y-.074*(loc.z-9.);
 vec3 q=p*vec3(.156,.297,.182);
 float textureFog=billow(q+vec3(.23*sin(.43*p.z),.36*a,.33*sin(.28*p.x)));
 float vertical=y-9.35-1.48*a-1.22*sin(.48*p.x+.17*p.z)-1.33*textureFog;
 float sheet=bell(vertical/3.04);
 float body=smoothstep(5.,13.5,lane)*(1.-smoothstep(20.,28.,lane));
 float vein=1.-smoothstep(1.,7.3,abs(lane-17.+sin(.5*p.x)-.45*p.x));
 float core=sheet*(.060+.156*body+.109*vein)*smoothstep(-.605,.355,textureFog+.14*body);
 float drape=bell((y-10.48+1.45*a+4.4*textureFog)/2.08)*smoothstep(-.21,.44,textureFog)*.096;
 float gap=smoothstep(-.27,.65,field(p*vec3(.091,.058,.075)-15.)+textureFog*.73);
 float wreath=bell((y-13.1-1.3*a-2.55*textureFog)/2.91)*gap*smoothstep(21.,32.,lane)*.168;
 float low=bell((y-4.72+2.16*textureFog+.92*a)/1.97)*(.004+.044*gap)*smoothstep(5.,11.,lane);
 float cleft=smoothstep(.18,1.15,-sin(.22*p.z+.49*p.x)+.8*textureFog);
 float clearAir=.34+.66*smoothstep(-.63,.21,textureFog+.23*a);
 float base=smoothstep(5.5,11.5,lane)*mix(.22,1.10,clearAir)*(1.-.58*cleft);
 // A lower ribbon of vapour arches over the snow path. Near the trail the
 // ribbon is broken by vortices at the upwind edge of the tall trees.
 float airlane=loc.z-.31*loc.x;
 float curl=1.85*textureFog+.41*sin(p.z*2.43);
 float belt=bell((airlane-15.63+curl+.45*p.x)/3.82)*bell((loc.y-8.24+1.55*sin(.55*p.z+.25*p.x)+curl)/3.03);
 float rip=bell((airlane-12.3+2.9*textureFog)/2.1)*bell((loc.y-6.47+curl+.79*p.x)/1.7);
 float curtain=(.37*belt+.154*rip)*(.52+.61*smoothstep(-.12,.31,textureFog));
 return smoothstep(4.85,12.9,loc.z)*(base*(core+drape+wreath)+low+curtain)*(1.-.79*smoothstep(5.,7.16,tripTime))*(1.28*airMoisture+(.80*morning+.46*roseVeil+.22*gold+.21*n+.08)*(tripTime<-9.?1.-.94*smoothstep(7.,22.,eyeAt.y):1.))*(1.-smoothstep(63.,76.,loc.z));
}
vec3 volume(vec3 raw,float dz){
 vec3 ray=(eyeRay*vec4(v*2.-1.,1.,1.)).xyz;
 float slant=length(ray);ray/=slant;
 float farD=min(63.,slant/max(.0001,dz));
 if(eyeAt.z<4.8&&ray.z<=0.)return raw;
 float cutLo=0.,cutHi=farD;
 if(abs(ray.y)>.0001){
    float lo=(.47-eyeAt.y)/ray.y,hi=(28.-eyeAt.y)/ray.y;
    cutLo=max(0.,min(lo,hi));cutHi=min(farD,max(lo,hi));
 }
 if(cutHi<=cutLo||max(eyeAt.z,eyeAt.z+ray.z*cutHi)<4.5)return raw;
 float day=1.-n;
 float clock=filmClock-16.;
 float around=smoothstep(.08,1.3,tripTime)*(1.-smoothstep(7.12,8.,tripTime));
 float direct=clamp(.94*morning+gold+.61*roseVeil+.11*airMoisture,0.,1.);
 float g=max(.0,dot(ray,solar));
 float halo=g*g*g*g;
 vec3 skylight=mix(vec3(.261,.369,.555),vec3(.106,.192,.358),morning*.79+roseVeil*.65);
 skylight=mix(skylight,vec3(.028,.071,.163)+aur*vec3(.0,.037,.004),n);
 vec3 beam=vec3(2.06,1.10,.397)*morning+vec3(1.29,.97,.62)*gold+vec3(1.04,.357,.379)*roseVeil;
 vec3 L=vec3(0.);float trans=1.;
 const int N=${renderMode?42:touch?15:21};
 float stepD=(cutHi-cutLo)/float(N);
 float dither=jitter(gl_FragCoord.xy);
 float jittered=(.13+.74*dither)*stepD;
 float dist=cutLo+jittered;
 // 距离从近到远累加，越过雾区的出口后余下样本全是零。近乎平行时继续原循环。
 float endD=ray.z<-.0001?(4.80-eyeAt.z)/ray.z:ray.z>.0001?(76.05-eyeAt.z)/ray.z:1.e6;
 for(int j=0;j<N;j++){
    vec3 p=eyeAt+ray*dist;
    float sigma=densityAt(p,clock,around);
    if(sigma>.00008){
      float vis=sunAccess(p,3.55);
      float above=smoothstep(3.,14.,p.y-.067*p.z);
      float transStep=exp(-sigma*stepD);
      float sky=.56+.171*above+.22*vis;
      vec3 source=skylight*sky+beam*(.051+.425*above+.26*halo)*(.045+.955*vis);
      source+=.016*day*vec3(1.,.80,.69);
      L+=trans*(1.-transStep)*source;
      trans*=transStep;
      if(trans<.019)break;
    }
    dist+=stepD;
    if(dist>endD)break;
 }
 // Backlit crowns have crisp, warm edges. Deep fill remains cool.
 if(tripTime>-9.&&dz>.015&&eyeAt.y>2.6){
    vec3 pos=eyeAt+ray*farD;
    float k=smoothstep(4.8,10.,pos.z)*smoothstep(2.6,7.,eyeAt.y)*smoothstep(1.85,7.4,pos.y-.083*(pos.z-8.))*direct*smoothstep(.015,.028,dz);
    if(k>.001){
      float q=sunAccess(pos,2.2);
      raw*=mix(vec3(1.),mix(vec3(.73,.8,.91),vec3(1.19,1.095,1.025),q),k);
    }
 }
 vec3 integrated=raw*trans+L;
 // Gentle exposure compensation as the camera leaves the shade.
 float bias=around*morning;
 vec3 tone=pow(max(vec3(.001),integrated),vec3(1.18,1.163,1.12));
 return mix(integrated,tone*vec3(1.17,1.177,1.145),bias);
}`;


;

let beauty,screenPass,screenCam,focus=2.58,sf=1,steam=[];
function glass(){
 const w=renderer.domElement.width,h=renderer.domElement.height;
 const texDepth=new T.DepthTexture(w,h,T.UnsignedIntType);
 beauty=new T.WebGLRenderTarget(w,h,{depthTexture:texDepth,samples:renderer.capabilities.isWebGL2?(touch?2:4):0,type:T.UnsignedByteType});
 beauty.texture.colorSpace=T.SRGBColorSpace;
 screenPass=new T.Scene();screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const fx=new T.ShaderMaterial({uniforms:{...fogKit(),cabinDepth:{value:null},cabinSun:{value:new T.Matrix4()},localOffset:{value:overlook},img:{value:beauty.texture},dep:{value:texDepth},sz:{value:new T.Vector2(w,h)},focal:{value:focus},T0:{value:0},amount:{value:0},drone:{value:0},motion:{value:new T.Matrix4()},n:u.night,splat:u.splat},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D img,dep;uniform float focal,T0,amount,n;uniform vec2 sz;uniform mat4 motion;uniform float drone;uniform vec4 splat;
 float powder(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}

 float jitter(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.00584))));}
 float invZ(vec2 p){return (1.-texture2D(dep,p).r)/.08+.0000455;}
 ${rayFogGL}
 ${hamletGL}
 void main(){
   float z=invZ(v),f=1./focal;
   float cutoff=abs(f-z);
   float radius=clamp(.27+amount*cutoff*2.15,.27,3.3);
   vec2 px=vec2(1.,.5625)/max(840.,sz.x*.72);;
   vec3 c=texture2D(img,v).rgb,ac=c*1.9;
   float weight=1.9;
   vec2 axis=vec2(0.,1.);
   float oc=0.;vec3 wp=eyeAt+(eyeRay*vec4(v*2.-1.,1.,1.)).xyz/max(.0001,z);bool lech=wp.x>-17.&&wp.x<34.&&wp.z>-203.&&wp.z<-99.;float open=smoothstep(0.,26.,max(max(abs(wp.x)-92.,-wp.z-215.),wp.z-68.));
   for(int i=0;i<20;i++){
     float r=sqrt((float(i)+.25)/20.);
     vec2 d=r*px*axis;
     vec2 st=v+d*radius;
     float dz=invZ(st);
     vec3 s=texture2D(img,st).rgb;
     float wt=(1.-.45*r*r)*(1.-.9*smoothstep(.05,.18,dz-z));
     ac+=s*wt;weight+=wt;
     if(i<12&&z>.025&&open<1.) {
       vec2 dd=d*(9.+19.*z);float zd=invZ(v+dd);if(lech){float zo=invZ(v-dd);if(zd<z&&zo<z)zd=z+min(z-zd,z-zo);}
       float diff=(zd-z)/(z*z+.00001);
       oc+=smoothstep(.001,.055,diff)*(1.-smoothstep(.055,.23,diff));
     }
     axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
   }
   c=ac/weight;
   if(drone>.0){
     vec4 past=motion*vec4(v*2.-1.,texture2D(dep,v).r*2.-1.,1.);
     vec2 delta=.5*past.xy/past.w+.5-v;
     float pixels=length(delta*sz);
     delta*=min(1.,.022*sz.x/max(.01,pixels));
     if(pixels>.8){
       vec3 sum=vec3(0.);
       for(int j=0;j<14;j++){
          float t=(float(j)+.5)/14.-.5;
          sum+=texture2D(img,clamp(v+t*delta,vec2(.001),vec2(.999))).rgb;
       }
       c=mix(c,sum/14.,smoothstep(.8,4.,pixels)*.875);
     }
   }
   c*=1.-min(oc/12.,.47)*.86*(1.-open)*smoothstep(.025,.062,z);
   if(drone>.0&&tripTime<7.74){
      float ridge=smoothstep(6.72,7.74,tripTime);
      vec3 village=hamletAir(c,z);
      if(ridge>0.)c=mix(village,volume(c,z),ridge);else c=village;
   }else c=volume(c,z);
   c=pow(max(c,vec3(.0002)),vec3(.454545));
   float l=dot(c,vec3(.24,.64,.12));
   // 模拟相机的柔和高光肩部和中调对比。仅作用在清晰日景，雾的消光不变。
   float noon=(1.-airMoisture)*(1.-n);
   vec3 curve=c+c*(1.-c)*(c-.52)*.49;
   c=mix(c,curve,noon);
   l=dot(c,vec3(.24,.64,.12));c=mix(vec3(l),c,mix(1.025,.992,noon));
   c=vec3(.006,.008,.011)+pow(max(c,vec3(.0001)),vec3(1.014))*.995;
   c*=1.-.21*pow(dot(v-.5,v-.5),1.19);
   c+=(jitter(gl_FragCoord.xy+floor(T0*24.))-.5)*.009;
   if(splat.y>0.){float m=0.,asp=sz.x/sz.y;for(int i=0;i<15;i++){float h=fract(sin(float(i)*12.7+splat.w)*437.5),g=fract(sin(float(i)*31.3+splat.w)*917.3),a=6.283*(float(i)+h)/15.;vec2 o=vec2(cos(a)*asp,sin(a))*(.30+.26*g);
      o.y-=.05*max(0.,splat.x-.5)*h;vec2 d=(v-.5)*vec2(asp,1.)-o;float r=(.014+.050*h*g)*(1.-.35*splat.x/2.6),q=min(length(d),min(length(d-r*.62*vec2(cos(h*40.),sin(h*40.)))*1.35,length(d-r*.7*vec2(cos(g*37.),sin(g*37.)))*1.7))/r;m=max(m,(1.-smoothstep(.42,1.1,q))*(1.-smoothstep(.5+1.2*g,1.3+1.3*g,splat.x)));}
      c=mix(c,vec3(.88,.92,.97)*(.55+.45*dot(c,vec3(.333))),m*.62*splat.y);
      float A=splat.x,ve=splat.y*smoothstep(0.,.10,A)*exp(-1.7*A);vec2 g=(v-.5)*vec2(asp,1.)*2.2+vec2(splat.w+.35*A,3.1*A-.5*A*A);      // 兜头落下的雪粉
      float n=.56*powder(g)+.29*powder(g*2.3+7.)+.15*powder(g*5.3+3.);c=mix(c,vec3(.80,.86,.94)*(.62+.38*dot(c,vec3(.333))),min(.86,1.5*ve*smoothstep(.30,.74,n)));}
   gl_FragColor=vec4(c,1.);
 }`});
 screenPass.add(new T.Mesh(new T.PlaneGeometry(2,2),fx));
}
function lens(instant=false){
 followLight();
 if(!beauty){glass();sunLight.shadow.needsUpdate=true}
 if(sunLight.userData.solarAngle!==u.sunny.value){
    sunLight.userData.solarAngle=u.sunny.value;
    sunLight.shadow.needsUpdate=true;
 }
 let w=renderer.domElement.width,h=renderer.domElement.height;
 if(w!==beauty.width||h!==beauty.height)beauty.setSize(w,h);
 const target=!film&&(snowBody.fly||snowBody.alt>2)?clamp(snowBody.alt+6,8,65):shutterVP?clamp((cam.position.y-1.7)*.82+2.5,2.1,38):mix(24,1.74,sm(.51,1.25,-player.pitch));focus=instant?target:damp(focus,target,10,.033);
 let un=screenPass.children[0].material.uniforms;
 un.sz.value.set(w,h);un.focal.value=focus;un.T0.value=now;un.amount.value=.16;un.drone.value=shutterVP?1:0;if(shutterVP)un.motion.value.copy(shutterVP);
 cam.updateMatrixWorld();un.eyeAt.value.copy(cam.position);
 un.eyeRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
 un.tripTime.value=airSolo?now-soloStart:film?now-flightIn:-100;
 un.filmClock.value=airSolo?now-soloStart+flightIn:now;
 renderer.setRenderTarget(beauty);
 if(shutterVP){onApproach(un)}else{renderer.render(scene,cam)}
 renderer.setRenderTarget(null);renderer.render(screenPass,screenCam)
}


;

// Alpine • wind-settled snow. Triangular noise avoids axis-aligned patches
// both on the slope and in the small banks beside the walking trail.
const snowPerm=(()=>{
 const a=new Uint8Array(512);let seed=19227;
 for(let i=0;i<256;i++)a[i]=i;
 for(let i=255;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=seed%(i+1),v=a[j];a[j]=a[i];a[i]=v;
 }
 a.set(a.subarray(0,256),256);return a;
})();
function snowCorner(i,j,x,z){
 let r=.5-x*x-z*z;
 if(r<=0)return 0;
 const h=snowPerm[(i&255)+snowPerm[j&255]]&7;
 const a=h&1?-x:x,b=h&2?-z:z;
 r*=r;
 return r*r*(h&4?(a+b)*.70710678:h&1?b:(h&2?-x:x));
}
function snowTemp(x,z){
 const s=(x+z)*.366025404,i=floor(x+s),j=floor(z+s),t=(i+j)*.211324865,
 a=x-i+t,b=z-j+t,p=a>b?1:0,q=1-p;
 return 42*(snowCorner(i,j,a,b)+snowCorner(i+p,j+q,a-p+.211324865,b-q+.211324865)
   +snowCorner(i+1,j+1,a-.57735027,b-.57735027));
}
function gauss(x){return exp(-x*x)}
function pathAt(z){return -1.93+.29*sin(z*.68)+.21*cos(z*.86)+1.75*sm(6,14,z)}
function plateauHeight(x,z){
 const dx=x-pathAt(z),a=.862*x+.507*z,b=.862*z-.507*x;
 const broad=snowTemp(a*.177+14.86,b*.141-6.39);
 const swell=snowTemp(.42*x-3.76,.37*z+10.6);
 const breeze=snowTemp(a*.83+b*.17,b*.37+8.2);
 const edge=sm(3.23,6.84,abs(x)),bank=sm(-.72,-2.74,z);
 const shoulder=.041*gauss((dx-.55)/.296)+.022*gauss((dx+.54)/.25);
 // A shallow, compressed lane and a few smooth asymmetric wind drifts.
 let h=.054+.151*broad+.055*swell+.019*breeze+.011*snowTemp(a*1.69+4.19,b*1.07);
 h+=.0048*snowTemp(3.9*x+6,3.5*z)+.0024*snowTemp(7.4*a,7.2*b);
 h+=shoulder*(.85+.46*breeze)-.049*gauss(dx/.46);
 h+=bank*(.084*sin(1.47*x-1.23*z)+.063*snowTemp(x*1.29,z*.73)+.039*snowTemp(x*3.6,z*2.9));
 h+=(.063+.113*edge)*bank+.104*edge*(.71+swell);
 h+=.175*gauss((x+1.24)/.62)*gauss((z+1.84)/.48)+.136*gauss((x-2.38)/.74)*gauss((z+1.47)/.68);
 h+=.078*gauss((x+.63*z-4.15)/1.23)*gauss((z-1.83)/1.92);
 h+=.060*gauss((x-.28*z+4.41)/1.32)*gauss((z-4.2)/2.46);
 h+=.082*sm(2.6,8,z)+sm(5,12,abs(x))*(1.04+.17*sin(z))+.12*max(0,z-9);
 // Keep the same distant cliff as the valley mesh, with a soft lip at the lookout.
 if(z< -2.55){
  const face=-2.55-z;
  const d=.795*pow(face,1.149)*(1+.023*sin(x*.318+face*.36))+.39*sm(1.1,6.7,face)*snowTemp(.133*x,.155*z);
  const shoulders=sm(.55,5.4,face)*(.98*sin(.452*x+.37*z)+.88*snowTemp(.246*x,.161*z)+.25*sin(1.33*x+.17*z)+.25*snowTemp(.484*x,.433*z));
  h-=min(108,d)*sm(-2.58,-3.19,z)-shoulders;
 }
 if(abs(x)>1.9 && abs(x)<7.49 && z> -1.81 && z<9.2){
   for(const [dx,dz] of railPath){
    const u=(abs(x)-dx)/.273,v=(z-dz)/.309;
    if(u*u+v*v<6.7)h+=.069*exp(-u*u-v*v)*(1.+.21*sin(13*x+17*z));
   }
 }
 h+=sm(11,52,z)*(5.8+sin(x*.071)*2.4);
 return h;
}

// All distances and heights are in the original lookout's metre-based coordinates.
// Road profile, ground mesh, camera, snow, trees and building foundations share this sampler.
function roadX(z){
 const d=-z;
 return .12-3.96*sm(-1,15,d)+8.63*sm(15,35,d)-9.12*sm(35,57,d)
   +5.6*sm(57,79,d)-2.7*sm(79,107,d)+3.07*sm(107,134,d)-1.42*sm(134,155,d);
}
function roadWidth(z){
 const d=-z;
 return 1.55+.41*sm(1,11,d)*(1-sm(66,78,d))+.115*cos(d*.167)+.12*sin(d*.081)+.77*sm(60,86,d)
   +3.58*(sm(137,146,d)-sm(154,162,d));
}
function roadRise(z){
 const d=-z;
 // Integral of an eased grade, feathering the summit and the village approach.
 const ramp=(d,l)=>d<0?0:d>l?d-l*.5:d*d/(2*l);
 return -.233*(ramp(d+1,9)-ramp(d-60,19))-.015*(ramp(d-58,12)-ramp(d-133,13));
}
// Continue the visible terrain past the playable valley. The north shoulder
// screens the lower edge of the photo as the camera gains height.
// Free-standing trees along the last walkable meadows, rooted on the same snow.
function fringe(trees){
 let state=93475;
 const sample=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<185;i++){
  const e=i%5,px=e<2?(e?1:-1)*(76+sample()*39):230*sample()-115;
  const pz=e<2?-221+sample()*260:e===2?54+sample()*29:-205-sample()*27;
  if(pz>36&&abs(px-47)<16)continue;
  const n=2+floor(5*sample()),scale=4.2+sample()*6.2;
  for(let j=0;j<n;j++){
   const x=px+11*(sample()-.5),z=pz+13*(sample()-.5);
   if(z>46&&abs(x-47)<15||abs(x)<74&&z<43&&z> -203)continue;
   if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<13))continue;
   const y=heightAt(x,z);
   trees.push({x,y:y-.125,z,h:scale*(.5+.79*sample()),pine:true,id:trees.length});
  }
 }
}
// Metres. Both the collision mesh and the rendered snow call wildHeight.
// Positive Z is uphill. The open, marked face drains towards the village.
const skiStart = {x:46.7,z:45,yaw:0,pitch:-.42};
function pisteAxis(z) {
  return skiStart.x + 1.1*sin(.061*z-.7) - .54*cos(.104*z);
}
function pisteWidth(z) {
  return 10.45+.88*sin(.142*z)+.52*cos(.069*z)+2.55*sm(-10,-42,z);
}
function clearPiste(x,z) {
  if (z < -68 || z > 58) return false;
  if (abs(x-pisteAxis(z)) < pisteWidth(z) + 2.4 + 1.85*snowTemp(x*.07,z*.071)) return true;
  // The other face has a narrower unmarked glade.
  return z > -53 && abs(x+49+3*sin(z*.07)) < 6.45 + 2.24*cos(.106*z);
}
// Integral of a grade that eases in over the given distance.
function gradeRamp(u,d) {
  if (u<=0) return 0;
  return u>=d ? u-.5*d : u*u/(2*d);
}
function wildHeight(x,z,base) {
  const a=abs(x);
  // Preserve the lookout, undisturbed trail and building foundations.
  if (a<=13 || z<=-69) return base;
  const runout=-51-7*(1-sm(8,17,abs(x-skiStart.x)));
  const mask=sm(-69,runout,z)*sm(13,33,a)*(1-sm(76,125,a))*(1-sm(74,116,z));
  if (!mask) return base;
  if (x<0) {
    const dx=x+49+3*sin(.07*z);
    const hollow=sm(1,24,abs(dx));
    const ridge= -11.05+.047*(z+55)+.46*(gradeRamp(z+50,32)-gradeRamp(z-28,31));
    const rolls=2.08*sin(z*.098+x*.05)+1.07*sin(x*.221-z*.09)+2.33*snowTemp(x*.033+16,z*.031);
    const grove=1.86*snowTemp(x*.07,z*.072)+.5*snowTemp(x*.14,z*.121)+.22*sin(z*.44+x*.28);
    const h=ridge+.21*rolls+hollow*(.78*rolls+grove+1.85)+.12*snowTemp(x*.18,z*.24);
    return mix(base,h,mask);
  }
  // A shallow bowl guides the fall line without steering the skier.
  const dx=x-skiStart.x, r=abs(x-pisteAxis(z)), shoulder=r-pisteWidth(z);
  const outside=sm(-2,11,shoulder);
  const grade= -14.6-.026*(z+35)+.053*gradeRamp(z+36,14)
      +.585*(gradeRamp(z+26,21)-gradeRamp(z-46,22))
      +.135*gradeRamp(z-54,21);
  // Wind-packed roll, then a longer landing. The launch is purely geometric.
  const lip= .96*gauss((z-7.5+.096*dx)/3.24)*gauss(dx/10.2);
  const bowl=.0059*min(dx*dx,256)*sm(-64,-28,z);
  const drift=.041*sin(z*.42+.18*x)+.071*sin(z*.24+.15*x)+.037*snowTemp(x*.18,z*.143);
  const apron=.24*sm(-1.42,1.14,shoulder)*(1-sm(1.14,4.6,shoulder));
  const flank=1.26+2.58*sin(z*.105+x*.06)+2.37*snowTemp(x*.039+38,z*.054)
      +1.09*snowTemp(x*.11,z*.087)+.19*snowTemp(z*.21,x*.196)+.36*sin(x*.41+.19*z);
  const h=grade+lip+bowl+drift+apron+outside*flank;
  return mix(base,h,mask);
}

// The red channel is compacted snow, green is contact shade. Jittered pairs
// trace previous skiers' arcs on either side of the primary line.
function bakePiste(k) {
  for(let i=0;i<7;i++){
    for (const edge of [-1,1]){
      k.beginPath();
      k.strokeStyle='rgba(255,0,0,'+(.155+.065*cos(i*2))+')';
      k.lineWidth=.127+.043*sin(i*2.64);
      for(let j=0;j<390;j++){
        const z=52-j*.283, offset=(i-3)*2.17;
        const x=pisteAxis(z)+offset+edge*.186+1.48*sin(i*2+.17*z)+.69*cos(.11*z+i*.64)+.08*sin(z*.47);
        k.lineTo(x,z)
      }
      k.stroke();
    }
  }
  for(const post of wayside.userData.pistePoles||[]){
    k.fillStyle='rgba(0,255,0,.49)';
    k.beginPath();k.ellipse(post.x,post.z,.18,.12,0,0,PI*2);k.fill();
  }
}

function plantPiste(group,trees,lots) {
  let seed=78298;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Wind breaks form loose, staggered stands, with open gaps out to the view.
  const add=(x,z,h)=>{
    if(clearPiste(x,z)||abs(x)>107 || z>86 || z<-214)return;
    if(z>-8 && abs(x)<29)return;
    if(z>0 && hypot(x,z)<45.5)return;
    if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<10.45))return;
    if(lots.some(t=>abs(t.x-x)<t.w*.5+1.8&&abs(t.z-z)<t.d*.5+1.8))return;
    trees.push({x,y:heightAt(x,z)-.16,z,h,pine:rand()>.115,id:trees.length});
  };
  for(let i=0;i<109;i++){
    const side=i%3?1:-1;
    const z=80-153*rand();
    const x=side*(29+rand()*66);
    if(z<0 && abs(x)<69 && rand()<.76)continue;
    const mature=5.8+rand()*6.27;
    const n=2+floor(6*rand());
    for(let j=0;j<n;j++){
      const a=rand()*PI*2,r=j?3+rand()*7:0;
      add(x+r*cos(a),z+r*sin(a),mature*(.31+.79*rand()));
    }
  }
  for(const side of [-1,1])for(let j=0;j<33;j++){
    const z=51-rand()*89;
    const x=pisteAxis(z)+side*(pisteWidth(z)+3+rand()*6);
    add(x,z,3.1+rand()*7.9);
  }
  // Red patrollers' poles with ivory reflector bands. Use one instanced
  // mesh for all markers, including the little ring below the cap.
  const poles=group.userData.pistePoles=[];
  for(const side of [-1,1])for(const z of [39,23,7,-9,-25,-41]){
    const x=pisteAxis(z)+side*(pisteWidth(z)-.63);
    poles.push({x,z,r:.055,h:1.65});
  }
  const pieces=[[0,1.1,0xaa301f,.032],[1.1,1.25,0xf8f3df,.036],
    [1.25,1.51,0xd83b22,.036],[1.51,1.57,0xfff7e5,.037],[1.57,1.65,0xac211b,.038]];
  const marks=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),new T.MeshLambertMaterial(),poles.length*pieces.length);
  const obj=new T.Object3D();
  let i=0;
  for(const {x,z} of poles) {
    const y=heightAt(x,z);
    for(const [bottom,top,color,radius] of pieces) {
      const b=bottom||-.38;
      obj.position.set(x,y+(top+b)*.5,z);
      obj.scale.set(radius,top-b,radius);
      obj.updateMatrix();
      marks.setMatrixAt(i,obj.matrix);
      marks.setColorAt(i++,new T.Color(color));
    }
  }
  marks.name='Arlberg • piste markers';
  marks.castShadow=true;
  marks.receiveShadow=true;
  marks.computeBoundingSphere();
  group.add(marks);
}

function originalRoadHeight(x,z){
 const d=-z,ax=abs(x),r=abs(x-roadX(z)),w=roadWidth(z),dr=r-w;
 if(d<-1)return plateauHeight(x,z);
 const village=sm(62,81,d),past=sm(184,193,d);
 const bank=max(past,sm(-.24,.78,dr)),open=max(past,sm(.16,5.2,dr));
 const hummock=snowTemp(x*.24+53,z*.18),chop=snowTemp(x*.79+7,z*.49);
 const bankDepth=(.21+.104*hummock+.062*chop*(1-.55*village-.45*sm(196,211,d))+.047*sin(x*1.51+z*.77)*(1-village))*(1-.43*village);
 let elevation=roadRise(z)+.016*hummock+.008*chop+.003*snowTemp(x*2.2,z*1.6);
 elevation+=bankDepth*bank+.07*gauss((dr-.49)/.37)*(1-village*.76)*(1-past);
 elevation+=(.028*(1-sm(.13,w,r))-.018*gauss((r-.68)/.17))*(1-past);
 elevation+=open*(1-.93*village)*(.36+.58*hummock+.11*chop+.38*sin(x*.3+d*.15));
 const side=sm(4.8,21,r)*(1-village);
 elevation+=side*(.86+1.81*snowTemp(x*.059+83,z*.062)*1.5+1.39*sin(.11*z+.12*x));
 elevation+=sm(12,42,ax)*(1-village)*(2.18+2.2*cos(d*.096+x*.071)+2.37*snowTemp(x*.07,z*.04));
 const far=sm(45,120,ax);
 elevation+=far*(14+8*cos(x*.052+z*.042)+11*snowTemp(.025*x,.026*z)+2.1*hummock*(1-sm(82,104,ax)))*(1-.94*sm(50,66,ax)*sm(34,58,d));
 if(d<6.5)elevation=mix(plateauHeight(x,max(-2.5,z)),elevation,sm(-1,4.7,d));
 return elevation;
}
function roadYaw(z,ds=3.2){return atan2(roadX(z)-roadX(z-ds),ds)-.117*sm(134,150,-z)}
function roadPitch(z){return -.069+.72*atan2(roadRise(z-4.3)-roadRise(z),4.3)+.528*sm(122,151,-z)}
function depthAt(x,z){
 const edge=abs(x-roadX(z))-roadWidth(z);
 return sat(.19+.52*sm(-.42,.48,edge)+.13*snowTemp(.34*x+9,.27*z)+.056*snowTemp(.82*x,.66*z+5));
}
async function roadSurface(){
 // Near-square samples over the playable strip; distant fields have a graded falloff.
 const axis=(lo,hi,edgeA,edgeB,start,end)=>{
  const res=[];
  for(const [a,b,step] of [[start,edgeA,3.5],[edgeA,lo,touch?.66:.42],[lo,hi,touch?.21:.146],[hi,edgeB,touch?.66:.42],[edgeB,end,3.5]]){
   let count=Math.ceil((b-a)/step);
   for(let i=0;i<count;i++)res.push(mix(a,b,i/count))
  }
  res.push(end);return res
 };
 const X=axis(-10,10,-99,99,-337,337),Z=axis(-165,12,-220,77,-442,318);
 // 雪面着色器按世界坐标采样，不需要逐顶点 UV。保留原三角形顺序与法线。
 const W=X.length,H=Z.length,n=W*H,g=new T.BufferGeometry();
 g.parameters={width:1,height:1,widthSegments:W-1,heightSegments:H-1};
 const P=new Float32Array(3*n),lane=new Float32Array(3*n);
 const ground=new Float32Array(n),far=new Uint8Array(n),Y=unpack.take(touch?'touch':'desktop',W,H);
 for(let j=0;j<H;j++){
  if(j&&j%(Y?384:64)===0)await yieldScene();
  const z=Z[j],mid=roadX(z),w=roadWidth(z),fade=sm(-8,-2,-z)*(1-sm(157,163,-z));
  for(let i=0,k=j*W;i<W;i++,k++){
   const x=X[i];
   P[3*k]=x;P[3*k+1]=Y?Y[k]:heightAt(x,z);P[3*k+2]=z;
   lane[3*k]=x-mid;lane[3*k+1]=w;lane[3*k+2]=fade;
   // 与原先读回 position 属性一致，在 Float32 坐标上判边界。
   const tx=P[3*k],tz=P[3*k+2];
   if(!valleyInside(tx,tz,-2))ground[k]=1-sm(.8,4.2,abs(P[3*k+1]-valleyGround(tx,tz)));
   far[k]=hypot(tx-valley.cx,tz-valley.cz)>valley.RI+5;
  }
 }
 const idx=new Uint32Array((W-1)*(H-1)*6);
 let used=0;
 for(let j=0;j<H-1;j++)for(let i=0,a=j*W;i<W-1;i++,a++){
  const b=a+W,c=b+1,d=a+1;
  if(!(far[a]&&far[b]&&far[d])){idx[used++]=a;idx[used++]=b;idx[used++]=d}
  if(!(far[b]&&far[c]&&far[d])){idx[used++]=b;idx[used++]=c;idx[used++]=d}
 }
 g.setIndex(new T.BufferAttribute(idx.subarray(0,used),1));
 for(const [name,arr,step] of [['position',P,3],['normal',new Float32Array(3*n),3],
                                ['lane',lane,3],['ground',ground,1],['snowShelter',new Float32Array(n*2),2]]){
  g.setAttribute(name,new T.BufferAttribute(arr,step));
 }
 await yieldScene();
 g.computeVertexNormals();
 return g;
}
let footStrength=1;
function updateTrail(force=false){
 const o=u.walkOrigin.value;
 if(!force&&abs(player.x-o.x)<5.9&&abs(player.z-o.y)<5.9)return;
 o.set(Math.round(player.x),Math.round(player.z));
 trace.fillStyle='#000';trace.fillRect(0,0,res,res);lifeMarks(o);
 for(const [x,z,a,l,dp,t,fade=1] of trail){
  if(fade<.025||abs(x-o.x)>13||abs(z-o.y)>13)continue;
  footStrength=fade;
  if(l===0)skiMark(x,z,a,dp,fade);else if(l===9)clod(x,z,a,l,dp,t,fade);else press(x,z,a,l,dp,false)
 }
 footStrength=1;trackMat.needsUpdate=true;
}
const wayside=new T.Group(),villageHouses=new T.Group(),routeTrees=[],roadObjects=[];
let walkSky;
async function populateRoad(){
 walkSky=scene.children.find(n=>n.renderOrder===-99);
 scene.add(villageHouses,wayside);
 await yieldScene();
 await buildWalkVillage(villageHouses);
 await yieldScene();buildWalkProps(wayside);
 roadObjects.push(...(wayside.userData.props||[]));
 const lots=villageHouses.userData.treeLots;
 let seed=92856941;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const place=(x,z,h,near=false)=>{if(clearPiste(x,z))return;
  if(z>-9&&abs(x)<17||abs(x-roadX(z))<roadWidth(z)+1.95||lots.some(a=>abs(a.x-x)<a.w*.5+1.42&&abs(a.z-z)<a.d*.5+1.42))return;
  if(roadObjects.some(a=>hypot(a.x-x,a.z-z)<1.25+a.r))return;
  const y=roadHeight(x,z);
  const id=routeTrees.length;
  const pine=near||rng()>.18;
  routeTrees.push({x,z,y:y-.11,h,pine,id,near});
  if(near)closeRoots.push([x,y-.065,z,h]);
 };
 for(const side of [-1,1]){
  for(const [d,off,h] of (side===1?[[13,7.3,6.8],[23,5.67,9.27],[38,6.1,7.63],[42,5.9,5.47],[57,6,8.68],[69,5.9,7.86],[75,7.4,5.31]]:[[15,6.7,6.1],[27,6,7.35],[30,7.75,8.99],[46,5.6,6.51],[56,6.91,8.81],[66,7.7,8.22],[72,6.3,6.25]])){
   place(roadX(-d)+off*side,-d,h,true)
  }
 }
 for(let j=0;j<2000;j++){
  const z=3-rng()*205,x=(rng()-.5)*146,r=abs(x-roadX(z));
  if(r<5.38||r<7.3&&z< -74||z< -138&&r<11)continue;
  const woodland=.39+.44*sin(z*.119+x*.17)+.62*snowTemp(x*.069,z*.046);
  if(rng()>woodland+(r>32?.36:0))continue;
  if(routeTrees.some(s=>(s.x-x)**2+(s.z-z)**2<(r<16?10:8)))continue;
  place(x,z,(2.8+rng()**.75*10.4)*(.69+.31*sm(9,30,r)))
 }
 for(const [x,y,z,h] of closeRoots){
  if(z<0)roadObjects.push({x,z,r:.19+h*.021})
 }
 // The old overhanging stands below the lip are replaced by terrain-rooted pines.
 const deck=wood.getObjectByName('Downhill spruce canopy');if(deck)deck.visible=false;
 // Young, free-standing spruces in the breaks between the houses.
 for(const [z,s,apart,h] of [[-73,1,4.8,3.4],[-86,-1,4.9,3.62],[-91,1,5.36,4.45],[-99,-1,5.31,2.68],[-105,1,5.2,3.28],[-114,-1,5.17,4.14],[-121,1,5.66,2.27],[-131,1,5.18,2.61],[-139,-1,6.5,5.9],[-142,1,7.92,4.32],[-154,1,7.54,6.27],[-157,-1,7.03,4.96]]){
  const x=roadX(z)+s*apart,y=roadHeight(x,z);
  if(lots.some(a=>abs(a.x-x)<a.w*.5+.12&&abs(a.z-z)<a.d*.5+.16))continue;
  routeTrees.push({x,y:y-.11,z,h,pine:true,id:routeTrees.length});
  roadObjects.push({x,z,r:.36})
 }
 for(const f of routeTrees)if(!f.near&&abs(f.x-roadX(f.z))<9.6&&!roadObjects.some(o=>abs(o.x-f.x)<.01&&abs(o.z-f.z)<.01))roadObjects.push({x:f.x,z:f.z,r:.3});
 plantPiste(wayside,routeTrees,lots);villageHouses.userData.felled=thinForLech(routeTrees,roadObjects);fringe(routeTrees);for(let i=routeTrees.length;i--;){const t=routeTrees[i];if(abs(t.x)>94&&valleyBlocked(t.x,t.z)||strayTree(t.x,t.z))routeTrees.splice(i,1)}
 const grove=buildVillageTrees(scene,routeTrees.filter(a=>!a.near&&!a.pine));plantSpruces();
 grove.name='Lech • wooded descent';
 installConifers(wood);
 snowBarrier();
 await yieldScene();
 bakeLane();
 villageHouses.userData.smoke=chimneyMist(villageHouses,(villageHouses.userData.chimneys||[]).filter((f,i)=>i%2===0),rng);
}


// Separate channels hold old tracks, contact shadows and broad shadows from the sun.
// Packed snow at doorways, shallow trails of older boot marks. Everything is
// baked in world coordinates so it remains fixed as the viewer moves.
function passage(k){
 let z=81733;
 const rnd=()=>((z=Math.imul(z,1664525)+1013904223>>>0)/4294967296);
 const trail=(x,y,u,v,twist,load)=>{
  const d=hypot(x-u,y-v),n=Math.floor(d/.61),a=atan2(y-v,x-u);
  k.save();
  k.lineCap='round';k.strokeStyle='rgba(255,0,0,.23)';k.lineWidth=.9+load*.42;
  k.beginPath();k.moveTo(x,y);k.quadraticCurveTo((x+u)/2,(y+v)/2+twist*2,u,v);k.stroke();
  for(let j=1;j<n;j++){
   const side=j%2?1:-1,t=(j+rnd()*.22)/n,b=side*.128+.12*(rnd()-.5);
   const px=mix(x,u,t)-b*sin(a),pz=mix(y,v,t)+b*cos(a)+4*twist*t*(1.-t);
   k.fillStyle='rgba(199,81,0,'+((.23+rnd()*.27)*load)+')';
   k.beginPath();k.ellipse(px,pz,.142+rnd()*.07,.065+rnd()*.031,a+side*.17,0,2*PI);k.fill()
  }
  k.restore();
 };
 for(const h of villageHouses.userData.shells){
  if(h.small)continue;
  const reach=h.d*.5+.9;
  const x=h.x+reach*sin(h.a),y=h.z+reach*cos(h.a);
  const road=roadX(y);
  trail(x,y,road,Math.min(-72,y+1.48+3.7*rnd()),rnd()-.5,1);
  if(h.id%3===1)trail(x,y,road+1.12,y-2.1,rnd()-.5,.78)
 }
 trail(-5.2,-143.1,-2.8,-157.4,.13,1);
 trail(-2.8,-157.6,-2.2,-175,.5,1);
 trail(.6,-149.5,-2.6,-157.2,-.6,.82);
 // Low skylight occlusion and the shadow of each bench foot.
 for(const [pz,side,edge] of [[-118,1,3.47],[-148,-1,6.17]]){
  const px=roadX(pz)+edge*side;
  for(let j=0;j<12;j++){
   const f=j/11;
   k.fillStyle='rgba(0,255,255,'+(.122-.078*f)+')';
   k.beginPath();k.ellipse(px,pz,.27+f*.45,.86+f*.54,-roadYaw(pz),0,2*PI);k.fill()
  }
 }
}

function bakeLane(){
 const map=document.createElement('canvas');
 paintLaneMap(map);
 const mapTex=new T.CanvasTexture(map);
 mapTex.flipY=false;mapTex.anisotropy=4;
 param('walkMap',mapTex);
 // These marks are static. Keep the GPU texture, not another full-size drawing
 // surface. The seed and placements are stable, so a lost context can rebuild it.
 mapTex.onUpdate=()=>{map.width=map.height=1};
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
   paintLaneMap(map);
   mapTex.needsUpdate=true;
 });
}
function paintLaneMap(map){
 map.width=touch?2048:4096;map.height=touch?3072:6144;
 const k=map.getContext('2d',{alpha:false});
 k.scale(map.width/250,map.height/342);k.translate(104,250);
 k.globalCompositeOperation='lighter';k.lineCap='round';k.lineJoin='round';
 let state=23568;
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 function soft(x,z,w,d,strength,color='0,255,0',rotation=0){
  k.save();k.translate(x,z);k.rotate(rotation);k.scale(w,d);
  const g=k.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba('+color+','+strength+')');g.addColorStop(1,'rgba('+color+',0)');
  k.fillStyle=g;k.fillRect(-1,-1,2,2);k.restore()
 }
 for(const a of routeTrees){
  if(abs(a.x)>108)continue;
  soft(a.x,a.z,a.h*.27,a.h*.25,.30);
  soft(a.x,a.z,.62,.58,.42);soft(a.x,a.z,.62,.55,.96,'0,0,255');
  for(let j=0;j<11;j++){
   const f=j/11,l=a.h*f*1.55,r=(.24-.165*f)*a.h;
   soft(a.x+l,a.z+l*.81,r*1.25,r,.33,'0,0,255')
  }
 }
 shadeLech(k);
 for(const a of villageHouses.userData.lots||[]){
  if(a.lech)continue;
  for(let i=0;i<16;i++){
   const d=.095*i;
   k.fillStyle='rgba(0,255,0,'+(.065*(1-i/17))+')';
   const h=villageHouses.userData.shells.find(p=>p.x===a.x&&p.z===a.z);k.save();k.beginPath();if(h){k.translate(h.x,h.z);k.rotate(-h.a);k.roundRect(-h.w/2-d,-h.d/2-d,h.w+2*d,h.d+2*d,d)}else k.roundRect(a.x-a.w/2-d,a.z-a.d/2-d,a.w+2*d,a.d+2*d,d);k.fill();k.restore();
  }
  for(let j=0;j<19;j++){
   const s=j*.58;
   k.fillStyle='rgba(0,0,255,.075)';
   k.fillRect(a.x-a.w*.5+s,a.z-a.d*.5+s*.82,a.w,a.d)
  }
  if(abs(a.x-roadX(a.z))<16){
   for(let j=2;j<23;j++)soft(a.x+(j/24-.5)*a.w,a.z+a.d*.5,.52,.40,.13);
   const side=Math.sign(a.x-roadX(a.z));
   for(let i=0;i<18;i++){
    const x=mix(a.x,roadX(a.z)+side*1.24,i/17);
    soft(x,a.z+sin(i*.13)*.66,.86,.92,.065,'255,0,0');
   }
  }
 }
 for(const a of roadObjects){
  soft(a.x,a.z,.77,.57,.79);soft(a.x,a.z,.285,.24,.76);
  for(let j=1;j<9;j++)soft(a.x+j*.22,a.z+j*.171,.33,.22,.26,'0,0,255',.62)
 }
 for(let i=0;i<34;i++){
  const offset=(random()-.5)*2.41,r=random(),t=random()*30;
  k.beginPath();k.lineWidth=.023+random()*.098;k.strokeStyle='rgba(255,0,0,'+(.026+.123*random())+')';
  for(let j=0;j<900;j++){
   const z=11-j*.2;
   const x=roadX(z)+offset*(1+.26*sm(49,94,-z))+.19*sin(z*.19+t)+.12*sin(z*.41+r*4)+.016*random();
   k.lineTo(x,z)
  }
  k.stroke();
 }
 for(let j=0;j<845;j++){
  const z=-random()*165+8;
  soft(roadX(z)+(random()-.5)*roadWidth(z)*1.67,z,.1+random()*.28,.17+random()*.46,.09+random()*.24,'255,0,0',-roadYaw(z))
 }
 for(let s of [-1,1])for(let i=0;i<289;i++){
  const z=10-i*.61+.074*random(),x=roadX(z)+s*(.97+.22*sin(.224*z)+.19*cos(z*.31+s))+(i%2?.119:-.115);
  if(s>0&&z>-37||s<0&&z< -72&&z> -118)continue;
  soft(x,z,.115,.217,.6,'255,0,0',-roadYaw(z)+.19*s)
 }
 passage(k);bakePiste(k);paintLanes(k,soft);
}
function followLight(){
 if(!walkSky)return;
 walkSky.position.copy(cam.position);
 // Follow the observer with a local orthographic shadow frustum.
 const p=cam.position,center=sunLight.target.position;
 if(abs(center.z-p.z)>9||abs(center.x-p.x)>9||abs(center.y-p.y)>8){
  const dir=sunLight.position.clone().sub(center);
  center.set(p.x,p.y-1.6,p.z);
  sunLight.position.copy(center).add(dir);
  sunLight.shadow.needsUpdate=true;
 }
 updateWinter();
 const smoke=villageHouses.userData.smoke;
 if(smoke?.tt){smoke.tt.value=now;smoke.px.value=renderer.domElement.height}
}

// Alpine street. Each façade is built in local coordinates (+Z faces the visitor).
// Uses the project's roof and joinery generators, adapted to a sloping pedestrian street.
let lechStonePlate;
// Scanned maps remain local; small scale structure is shaded in tangent space.
const chaletMaps={};
async function loadExterior(){
 const images={"stone": inlineResource(70), "stoneN": inlineResource(71), "wood": inlineResource(72), "woodN": inlineResource(73), "stucco": inlineResource(74), "stuccoN": inlineResource(75), "oak": inlineResource(76), "cap": inlineResource(77), "capN": inlineResource(78)};
 await Promise.all(Object.entries(images).map(async([name,uri])=>{
  const image=new Image();image.src=await uri;await image.decode();
  const map=new T.Texture(image);
  if(!name.endsWith('N'))map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=touch?3:8;map.needsUpdate=true;
  chaletMaps[name]=map
 }))
}
// Two local reflection probes see the actual opposite façades, snow, sky and bell tower.
// 用首个真实反射目标选择与首次绘制相同的色彩空间与光照变体。
function reflectionTarget(){
 return new T.WebGLCubeRenderTarget(touch?256:512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.SRGBColorSpace});
}
async function prepareReflection(){
 const first=reflectionTarget(),previous=renderer.getRenderTarget();
 const glass=villageHouses.getObjectByName('Window light');
 try{
  glass.visible=false;
  renderer.setRenderTarget(first);
  const batch=new T.Group();
  scene.traverseVisible(obj=>{if(obj.material&&!obj.isLight)batch.children.push(obj)});
  renderer.compile(batch,cam,scene);
 }finally{
  renderer.setRenderTarget(previous);
  glass.visible=true;
 }
 // 这些图片会在第一遍反射和阴影里使用。逐组上传，不重复处理动态画布。
 const images=new Set();
 scene.traverseVisible(o=>{
  const m=o.material;if(!m||!m.visible)return;
  for(const t of [m.map,m.normalMap,m.bumpMap,m.emissiveMap]){
   if(t?.image instanceof HTMLImageElement)images.add(t);
  }
 });
 let start=performance.now();
 for(const t of images){
  renderer.initTexture(t);
  if(performance.now()-start>28){await yieldScene();start=performance.now()}
 }
 return first;
}
async function bakeReflections(first){
 const glass=villageHouses.getObjectByName('Window light');
 glass.visible=false;
 const original=walkSky.position.clone();
 for(let i=0;i<2;i++){
  const z=i?-144.7:-98.5;
  const target=i?reflectionTarget():first;
  const probe=new T.CubeCamera(.13,3800,target);
  probe.position.set(roadX(z),heightAt(roadX(z),z)+3.85,z);
  walkSky.position.copy(probe.position);
  probe.update(renderer,scene);await yieldScene();
  chaletMaps['cube'+i]=target.texture;
 }
 walkSky.position.copy(original);glass.visible=true;
 sunLight.shadow.needsUpdate=true;
}
function alpineSurface(layer,scale,roughness){
 return new T.MeshStandardMaterial({map:chaletMaps[layer],normalMap:chaletMaps[layer+'N'],normalScale:new T.Vector2(scale,scale),roughness,metalness:0,vertexColors:true});
}

// 莱希实拍街区：读取内嵌网格与贴图，落到场景雪面。坐标：x=东，y=上，z=南（真实方位，1:1）。
const lechMaps={};
async function loadLech(){
 const D=window.LECH;D.buf=await unpack.district(D);
 await Promise.all(Object.entries(D.tex).map(async([name,uri])=>{
  const image=new Image();image.src=await uri;await image.decode();
  const map=new T.Texture(image);map.colorSpace=T.SRGBColorSpace;map.flipY=false;
  if(D.tile.includes(name))map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=touch?4:12;map.needsUpdate=true;lechMaps[name]=map;map.userData.lechFullUpload=true;renderer.initTexture(map);await yieldScene()
 }));D.tex=null
}
// 点到占地多边形的距离，内部为 0。
function lechGap(p,x,z){
 const m=window.LECH.meta;let inside=false,best=1e9;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const ax=m.x0+p[j][0],az=m.z0-p[j][1],bx=m.x0+p[i][0],bz=m.z0-p[i][1];
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  const f=clamp(((x-ax)*(bx-ax)+(z-az)*(bz-az))/((bx-ax)**2+(bz-az)**2),0,1);best=min(best,hypot(x-ax-f*(bx-ax),z-az-f*(bz-az)))
 }
 return inside?0:best
}
// 森林按原版地块生成（逐棵与原版一致），再移走压在街区上、或正挡木瓦屋南脸与西巷的树。
function thinForLech(trees,objects){
 const F=window.LECH.meta.foot.filter(f=>f.k==='墓园'||f.k==='木瓦屋'||f.k==='木仓'),gone=[];
 const hit=(x,z)=>F.some(f=>lechGap(f.p,x,z)<1.7)||x>2&&x<31&&z>-132&&z<-112||x>2&&x<10&&z>-152&&z<-128;
 for(let i=trees.length-1;i>=0;i--){
  const t=trees[i];if(!hit(t.x,t.z))continue;
  gone.push([t.x,t.z,t.h]);trees.splice(i,1);
  const j=objects.findIndex(o=>abs(o.x-t.x)<.01&&abs(o.z-t.z)<.01);if(j>=0)objects.splice(j,1)
 }
 return gone
}
// 与街区占地相交的旧屋让位；其余村屋原样保留。
function clearForLech(plots,lots){
 const m=window.LECH.meta,near=(o,p,pad)=>lechGap(p,o.x,o.z)<hypot(o.w,o.d)/2+pad;
 const gone=[];
 for(let i=plots.length-1;i>=0;i--){
  const o=plots[i],hit=m.foot.some(f=>(f.k==='墓园'||f.k==='木瓦屋'||f.k==='木仓')&&near(o,f.p,f.k==='墓园'?.6:2.2));
  const lane=o.x>2&&o.x<34&&o.z<-101&&o.z>-124;                 // 保留大路到木仓的视线与通道
  if(hit||lane){gone.push(o.id);plots.splice(i,1);lots.splice(i+2,1)}
 }
 const box=k=>{const p=m.foot.find(f=>f.k===k).p,x=p.map(q=>m.x0+q[0]),z=p.map(q=>m.z0-q[1]),a=min(...x),b=max(...x),c=min(...z),d=max(...z);return {x:(a+b)/2,z:(c+d)/2,w:b-a,d:d-c,lech:k}};
 lots.splice(0,2,box('墓园'),box('木瓦屋'),box('木仓'));
 return gone
}
// 近处细节层：实拍贴图每像素 4–25 毫米，走到 1–3 米就不够用。这里按材质叠加木纹、裂缝、石面、抹灰和木瓦的细部，并带起伏受光；
// 平均亮度保持为 1，颜色和大块明暗仍由照片决定。细部是补建，只在 10 米内出现。
const lechGrain={邻横:'H',邻竖:'V',旧木:'U',暖木:'U',瓦墙:'W',邻石:'S',石料:'S',灰泥:'P',围墙泥:'P',塔:'P',殿:'P',饰:'P',邻:'P'};
function lechAxes(){                                                             // 各栋墙面的水平方向；按所在建筑取轴线，不受表面起伏影响
 const m=window.LECH.meta,ax=k=>{const p=m.foot.find(f=>f.k===k).p,x=p[1][0]-p[0][0],z=p[0][1]-p[1][1],l=hypot(x,z);return 'vec2('+(x/l).toFixed(4)+','+(z/l).toFixed(4)+')'};
 return `
vec2 lechAlong(vec3 P,vec3 n){
 vec2 a=P.z>-119.&&P.x>18.?${ax('木仓')}:P.z>-151.&&P.x>8.?${ax('木瓦屋')}:${ax('殿')},b=vec2(-a.y,a.x);
 return abs(dot(n.xz,a))>abs(dot(n.xz,b))?b:a;
}
`
}
function lechDetail(mat,name){
 const k=lechGrain[name];if(!k)return;
 const wood=`
 float lechHigh(vec2 m){                                                        // m：顺纹、横纹（米）
  float o=texture2D(oakMap,vec2(m.y*1.55+m.x*.013,m.x*.42)).r/.0498,w=texture2D(oakMap,vec2(m.y*4.3+.37,m.x*1.1+.2)).r/.0498;
  float c=texture2D(grainMap,vec2(m.x*.21,m.y*4.1)).b,e=texture2D(grainMap,vec2(m.x*.07+.4,m.y*1.3+.1)).b;
  float crack=1.-smoothstep(.0,.030,abs(c-.47+.35*(e-.5)));                        // 顺纹干裂
  return .62*clamp(o,.4,2.)+.38*clamp(w,.4,2.)-CRACK*crack;
 }`,rough=`
 float lechHigh(vec2 m){
  float a=dot(texture2D(roughMap,m*.93).rgb,vec3(.33)),b=dot(texture2D(roughMap,m*.93,4.).rgb,vec3(.33)),c=dot(texture2D(roughMap,m*2.7+.3).rgb,vec3(.33)),d=dot(texture2D(roughMap,m*2.7+.3,4.).rgb,vec3(.33));
  return 1.+AMP*(.6*(clamp(a/b,.4,1.9)-1.)+.4*(clamp(c/d,.4,1.9)-1.));
 }`,tile=`
 float lechHigh(vec2 m){return dot(texture2D(tileMap,m/vec2(3.,2.32)).rgb,vec3(.45,.42,.13))/.2100;}`;
 const fn=k==='W'?tile:k==='S'||k==='P'?rough.replace('AMP',k==='S'?'1.0':'.55'):wood.replace('CRACK',k==='H'?'.55':k==='V'?'.30':'.16');
 const at=k==='U'?`vec2 m=vMapUv*vec2(${REPm(name)});vec3 Px=dFdx(nearP),Py=dFdy(nearP);vec2 ux=dFdx(m),uy=dFdy(m);float dt=ux.x*uy.y-ux.y*uy.x;dt=abs(dt)<1e-12?1e-12:dt;
   vec3 Ta=normalize((Px*uy.y-Py*ux.y)/dt+vec3(1e-9)),Tb=normalize((Py*ux.x-Px*uy.x)/dt+vec3(0.,1e-9,0.));`
  :`vec3 gN=inverseTransformDirection(normalize(vNormal),viewMatrix);vec2 al=lechAlong(nearP,gN);vec3 Ta=vec3(al.x,0.,al.y),Tb=vec3(0.,1.,0.);vec2 m=vec2(dot(nearP.xz,al),nearP.y);
   if(abs(gN.y)>.75){m=nearP.xz;Ta=vec3(1.,0.,0.);Tb=vec3(0.,0.,1.);}${k==='V'?'m=m.yx;vec3 Tc=Ta;Ta=Tb;Tb=Tc;':''}`;
 const [tint,bump,far]={H:['.55','.0016',9],V:['.55','.0011',9],U:['.60','.0010',9],W:['1.','.0040',13],S:['.34','.0011',9],P:['.50','.0010',7]}[k];
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{oakMap:{value:chaletMaps.oak},roughMap:{value:chaletMaps.stucco},tileMap:{value:lechMaps.木瓦细},grainMap:u.snowGrain});
  s.vertexShader='varying vec3 nearP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nnearP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 nearP;uniform sampler2D oakMap,roughMap,tileMap,grainMap;\n'+lechAxes()+fn)
   .replace('#include <map_fragment>',`#include <map_fragment>
  float nearK=1.-smoothstep(${(far*.45).toFixed(1)},${far.toFixed(1)},distance(nearP,cameraPosition));vec3 nearB=vec3(0.);
  if(nearK>0.){
   ${at}
   float h0=lechHigh(m);const float e=.0022;
   nearB=(Ta*(lechHigh(m+vec2(e,0.))-h0)+Tb*(lechHigh(m+vec2(0.,e))-h0))/e*${bump}*nearK;
   ${k==='W'?`vec3 soft=texture2D(map,vMapUv,3.6).rgb,fineC=texture2D(tileMap,m/vec2(3.,2.32)).rgb/vec3(.3610,.1220,.0300);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soft*mix(vec3(h0),fineC,.35)*1.03,nearK);`:`diffuseColor.rgb*=mix(1.,clamp(1.+${tint}*(h0-1.),.25,1.8),nearK);`}
  }`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(nearK>0.){vec3 g=nearB-dot(nearB,inverseTransformDirection(normal,viewMatrix))*inverseTransformDirection(normal,viewMatrix);float l=length(g);g*=min(1.,.75/max(l,1e-5));normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*faceDirection);}`)
 };
 mat.customProgramCacheKey=()=>'lech-near-1'+k+(k==='U'?name:'')
}
const REPm=name=>({旧木:'5.4,1.056',暖木:'2.3,3.75'})[name];
// 窗玻璃：看得见室内的墙、地、顶和窗帘（按窗洞位置求交，走动时有视差），外面叠双层玻璃的反射。贴图坐标是整樘窗内的位置，顶点颜色为编号、窗帘、灯光。
function lechGlassMaterial(){
 const m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),cube=i=>({get value(){return chaletMaps['cube'+i]||null}});
 m.customProgramCacheKey=()=>'lech-glass-1';
 m.onBeforeCompile=s=>{
  s.uniforms.nearValley=cube(0);s.uniforms.midTown=cube(1);for(const k of ['night','haze','sunny'])s.uniforms[k]=u[k];
  s.vertexShader='varying vec3 paneP,paneN;varying vec2 paneQ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaneP=(modelMatrix*vec4(position,1.)).xyz;paneN=mat3(modelMatrix)*normal;paneQ=uv;');
  s.fragmentShader='varying vec3 paneP,paneN;varying vec2 paneQ;uniform samplerCube nearValley,midTown;uniform float night,haze,sunny;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   vec3 N=normalize(paneN),V=normalize(cameraPosition-paneP),X=normalize(cross(vec3(0.,1.,0.),N));if(dot(N,V)<0.)N=-N;
   vec3 mark=vColor*1.41667;float id=mark.x,open=mark.y,lamp=step(.5,mark.z),c=max(dot(N,V),.03);
   vec3 Px=dFdx(paneP),Py=dFdy(paneP);vec2 qx=dFdx(paneQ),qy=dFdy(paneQ);
   float W=(abs(dot(Px,X))+abs(dot(Py,X)))/max(abs(qx.x)+abs(qy.x),1e-7),H=(abs(Px.y)+abs(Py.y))/max(abs(qx.y)+abs(qy.y),1e-7);
   W=clamp(W,.2,5.);H=clamp(H,.2,3.);
   float sill=H>1.75?.06:.88,R=max(W*.5+.35,1.75+.7*id),D=3.1+.9*id,top=max(sill+H+.18,2.32);
   vec3 o=vec3((paneQ.x-.5)*W,sill+paneQ.y*H,0.),d=vec3(-dot(V,X),-V.y,c);
   float tx=((d.x>0.?R:-R)-o.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?top:0.)-o.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=D/d.z,t=min(tx,min(ty,tz));vec3 q=o+d*t;
   // 室内：木墙、木地板、浅色顶棚；近窗处被雪地反光照亮，越往里越暗
   vec3 pine=vec3(.40,.235,.115),room=t==tz?mix(pine,vec3(.55,.50,.43),step(.42,id)):t==ty?(d.y>0.?vec3(.62,.50,.37):vec3(.24,.145,.08)):mix(vec3(.55,.50,.43),pine,step(.6,id));
   float board=t==tz?q.x:t==ty?q.x:q.z;room*=.86+.14*smoothstep(.02,.06,abs(fract(board*5.5)-.5));
   float day=1.-.93*night,far=exp(-.62*q.z)*(t==ty&&d.y>0.?1.7:1.);
   if(t==tz&&abs(q.x-R*(id*1.1-.55))<.52&&q.y<.95+.7*id)room*=.42;                                     // 靠墙的柜子
   vec3 inside=room*(.030+.23*far)*day;
   vec3 bulb=vec3(R*(.9*id-.45),1.72,D*.55);float gl=1./(1.+2.6*dot(q-bulb,q-bulb));inside+=room*vec3(1.35,.80,.36)*gl*lamp*mix(.42,1.35,night);
   // 窗帘：两侧布帘，部分窗有上沿短帘；离玻璃 11 厘米，斜看会错开
   vec2 p=o.xy+d.xy/d.z*.11;float px=p.x/W+.5,py=(p.y-sill)/H,fold=sin(p.x*61.+2.6*sin(p.x*8.3+id*21.)+.5*sin(p.y*2.7));
   float cw=.055+.21*open,side=min(px,1.-px)-cw-.012*fold-.045*(py-.5)*(py-.5);
   float cloth=1.-smoothstep(-.006,.006,side),swag=step(.52,id)*smoothstep(-.012,.012,py-.83+.016*sin(p.x*37.)+.01*fold);
   float lace=swag*(.72+.20*step(.45,fract(p.x*24.))*step(.4,fract(p.y*30.)));
   vec3 linen=mix(vec3(.74,.71,.65),vec3(.66,.58,.46),step(.78,fract(id*7.3)));
   vec3 lin=linen*(.70+.30*fold*.8)*(.155*day+vec3(.34,.20,.09)*lamp*mix(.10,.55,night));
   inside=mix(inside,lin,max(cloth*.96,lace*.90));
   // 外层反射：正看约 15%，越斜越强；玻璃略有起伏
   vec3 n2=normalize(N+X*(.0014*sin(paneP.y*4.1+id*13.)+.0030*(fract(id*17.)-.5))+vec3(0.,1.,0.)*(.0012*sin(dot(paneP,X)*4.7+id*29.)+.0030*(fract(id*41.)-.5)));
   vec3 dir=reflect(-V,n2),refl=mix(textureCube(nearValley,dir,.3).rgb,textureCube(midTown,dir,.3).rgb,smoothstep(109.,129.,-paneP.z));
   refl=mix(refl,vec3(.28,.36,.52),haze*.36)*mix(1.,.10,night);
   float F=.15+.80*pow(1.-c,4.2);
   vec2 e=min(vec2(paneQ.x,1.-paneQ.x)*W,vec2(paneQ.y,1.-paneQ.y)*H);
   float dust=smoothstep(.10,.0,paneQ.y*H)*(.5+.5*sin(paneP.x*23.+paneP.z*31.+4.*sin(paneP.x*7.)));
   vec3 surface=mix(inside,refl,F)+vec3(.20,.22,.25)*dust*.10*day;
   diffuseColor.rgb=surface*(.62+.38*smoothstep(.0,.05,min(e.x,e.y)));
  `)
 };
 return m
}
function raiseLech(village,snowMat){
 const D=window.LECH,m=D.meta,B=D.buf,K=255/180,mats={},group=new T.Group();group.name='Lech • 实拍街区';
 const material=k=>{
  if(k==='雪'||k==='雪脚')return snowMat;
  if(mats[k])return mats[k];
  if(k==='窗玻璃')return mats[k]=lechGlassMaterial();
  const plain=k==='素'||k==='铜',page={邻横:'邻',邻竖:'邻',邻石:'邻',瓦墙:'邻'}[k]||k;      // 同一页实拍贴图，按木纹方向与材质分开，供近处细节层使用
  const x=new T.MeshStandardMaterial({map:plain?null:lechMaps[page],vertexColors:true,roughness:k==='铜'?.42:plain?.82:.94,metalness:k==='铜'?.55:0});
  x.color.setRGB(K,K,K);lechDetail(x,k);return mats[k]=x
 };
 for(const e of m.parts){
  const q=new Uint16Array(B,e.o,e.n*3),t=new Uint16Array(B,e.ou,e.n*2),c=new Uint8Array(B,e.oc,e.n*4),ix=new Uint32Array(B,e.oi,e.m);
  const pos=new Float32Array(e.n*3),uv=new Float32Array(e.n*2),snow=e.mat==='雪'||e.mat==='雪脚',col=new Uint8Array(e.n*3);
  for(let i=0;i<e.n;i++){
   const x=m.x0+e.lo[0]+q[3*i]*e.sc[0],y=e.lo[1]+q[3*i+1]*e.sc[1],z=m.z0+e.lo[2]+q[3*i+2]*e.sc[2];
   pos[3*i]=x;pos[3*i+1]=e.mat==='雪脚'?heightAt(x,z)+y:m.y0+y;pos[3*i+2]=z;
   uv[2*i]=e.ulo[0]+t[2*i]*e.us[0];uv[2*i+1]=e.ulo[1]+t[2*i+1]*e.us[1];
   for(let j=0;j<3;j++)col[3*i+j]=snow?(m.skySamples&&e.mat==='雪'?c[4*i+3]:255):c[4*i+j]
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(col,3,true));
  if(m.skySamples&&!snow){
   const access=new Uint8Array(e.n);
   for(let i=0;i<e.n;i++)access[i]=c[4*i+3];
   g.setAttribute('skyFraction',new T.BufferAttribute(access,1,true));
  }
  g.setIndex(new T.BufferAttribute(e.n<=65535?new Uint16Array(ix):new Uint32Array(ix),1));g.computeVertexNormals();g.computeBoundingSphere();
  if(snow){                                                       // 相邻雪面共点处合并法线，屋脊与斜脊的雪连成一片
   const N=g.attributes.normal.array,at=new Map();
   for(let i=0;i<e.n;i++){const k=q[3*i]*4294967296+q[3*i+1]*65536+q[3*i+2],a=at.get(k);a?a.push(i):at.set(k,[i])}
   for(const a of at.values())if(a.length>1){let x=0,y=0,z=0;for(const i of a){x+=N[3*i];y+=N[3*i+1];z+=N[3*i+2]}const l=hypot(x,y,z)||1;for(const i of a){N[3*i]=x/l;N[3*i+1]=y/l;N[3*i+2]=z/l}}
  }
  const foot=e.mat==='雪脚';
  if(foot){                                                       // 墙脚雪直接用原场景雪地材质（按世界坐标着色），与地面无缝
   const lane=new Float32Array(e.n*3);
   for(let i=0;i<e.n;i++){const z=pos[3*i+2];lane[3*i]=pos[3*i]-roadX(z);lane[3*i+1]=roadWidth(z);lane[3*i+2]=sm(-8,-2,-z)*(1-sm(157,163,-z))}
   g.setAttribute('lane',new T.BufferAttribute(lane,3));g.setAttribute('snowShelter',new T.BufferAttribute(new Float32Array(e.n*2),2))
  }
  const mesh=new T.Mesh(g,foot?terrain.material:material(e.mat));mesh.name='Lech '+e.mat;mesh.castShadow=e.mat!=='雪脚';mesh.receiveShadow=true;group.add(mesh)
 }
 village.add(group);D.buf=null
}
// 雪面接触阴影与低角度长影，按真实占地多边形烘进道路贴图。
function shadeLech(k){
 const m=window.LECH.meta;
 for(const f of m.foot){
  const path=(dx,dz)=>{k.beginPath();f.p.forEach((q,i)=>{const x=m.x0+q[0]+dx,z=m.z0-q[1]+dz;i?k.lineTo(x,z):k.moveTo(x,z)});k.closePath()};
  if(f.k==='墓园'){for(let i=0;i<12;i++){path(0,0);k.strokeStyle='rgba(0,255,0,'+(.05*(1-i/13))+')';k.lineWidth=.5+.19*i;k.stroke()}for(let i=0;i<6;i++){path(0,0);k.strokeStyle='rgba(0,255,0,'+(.09*(1-i/7))+')';k.lineWidth=.72+.13*i;k.stroke()}for(let j=0;j<8;j++){const s=j*.9;path(s,s*.86);k.strokeStyle='rgba(0,0,255,.07)';k.lineWidth=1.1;k.stroke()}continue}
  for(let i=0;i<16;i++){path(0,0);k.strokeStyle=k.fillStyle='rgba(0,255,0,'+(.065*(1-i/17))+')';k.lineWidth=.19*i+.01;k.fill();k.stroke()}
  for(let i=0;i<6;i++){path(0,0);k.strokeStyle='rgba(0,255,0,'+(.10*(1-i/7))+')';k.lineWidth=.12+.13*i;k.stroke()}
  const far=f.h*2.9,n=Math.ceil(far/.9);for(let j=0;j<n;j++){const s=j*.9;path(s,s*.86);k.fillStyle='rgba(0,0,255,'+(.10*(1-.6*j/n))+')';k.fill()}
 }
}
function lechColliders(place,D){
 const m=window.LECH.meta;let n=0;
 for(const c of m.col){
  const g=c.k==='木仓梯'||c.k==='墓园'?.05:0,p=[];                 // 木梯扶手、十字架小顶板比代理体多伸出 5–8 cm，外扩补齐
  for(const q of c.p)for(const [a,b] of g?[[g,g],[g,-g],[-g,g],[-g,-g]]:[[0,0]])p.push(m.x0+q[0]+a,m.y0+q[2],m.z0-q[1]+b);
  const h=D.convexHull(new Float32Array(p));if(h){place(h,0,0,0);n++}
 }
 return n
}

// ===== 雪场：缆车下方的山坡，可以从山顶一路滑进村。地形取自激光测高，雪面底色取自冬季航拍；画面、碰撞、树、房、支架共用同一份高度 =====
const hill={};
param('slopeTex',null);param('slopeKeep',null);param('pisteAt',new T.Vector4());param('pisteTo',new T.Vector4());
async function loadSlope(){
 const D=window.SLOPE,z=unpack.bytes(await D.bin);
 const b=(await unpack.inflate(z,D.size));let at=0;
 for(const [name,kind,[rows,w]] of D.head){
  const n=rows*w;if(kind==='u1'){hill[name]=b.slice(at,at+n);at+=n;continue}
  const a=new Int16Array(n);for(let i=0;i<n;i++){const v=b[at+i]<<8|b[at+n+i],d=(v>>>1)^-(v&1),x=i%w;a[i]=d+(i<w?(x?a[i-1]:0):x?a[i-w]+a[i-1]-a[i-w-1]:a[i-w])}
  hill[name]=a;hill[name+'W']=w;at+=2*n
 }
 Object.assign(hill,{x:D.x,z:D.z,s:D.s,w:D.w,n:D.h,x1:D.x+(D.w-1)*D.s,z1:D.z+(D.h-1)*D.s,river:D.river});
 hill.runs=D.runs.map(({name,p})=>{const m=p.length;let s=0;return {name,p,t:p.map((a,i)=>{const b=p[min(m-1,i+1)],c=p[max(0,i-1)],x=b[0]-c[0],z=b[1]-c[1],l=hypot(x,z);return [x/l,z/l]}),s:p.map((a,i)=>i?s+=hypot(a[0]-p[i-1][0],a[1]-p[i-1][1]):0)}});
 const im=new Image();im.src=await D.tex;await im.decode();D.bin=D.tex=null;let pic=im;
 if(touch){pic=document.createElement('canvas');pic.width=im.width>>1;pic.height=im.height>>1;const k=pic.getContext('2d');k.imageSmoothingQuality='high';k.drawImage(im,0,0,pic.width,pic.height)}
 const t=new T.Texture(pic);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=touch?4:min(12,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;u.slopeTex.value=t;t.userData.lechFullUpload=true;renderer.initTexture(t);await yieldScene();
 const mask=new Uint8Array(4*hill.keep.length);for(let i=0;i<hill.keep.length;i++){const x=hill.x+(i%hill.w+.5)*(hill.x1-hill.x)/hill.w,z=hill.z+(floor(i/hill.w)+.5)*(hill.z1-hill.z)/hill.n;const q=x<240&&z>-420?riverNear(x,z):{d:99,side:-1},d=q.d;mask.set([hill.keep[i],hill.fix[i],q.side>0&&d<170?0:255*clamp((d-8.6)/6,0,1),x>-50?255*clamp(d/12,0,1):255],4*i)}      // b：护栏以外、村子这一侧不压雪；a：离河远近，河道两侧改由细雪面与河面呈现
 const k=new T.DataTexture(mask,hill.w,hill.n);k.minFilter=k.magFilter=T.LinearFilter;k.needsUpdate=true;u.slopeKeep.value=k;lifeInit()
}
// 山坡高度：2 m 网格双三次插值，坡面没有折痕
function hillAt(x,z){
 const g=hill,H=g.h,w=g.w,a=clamp((x-g.x)/g.s,0,w-1.001),b=clamp((z-g.z)/g.s,0,g.n-1.001),i=floor(a),j=floor(b),s=a-i,t=b-j;
 const x0=((-.5*s+1)*s-.5)*s,x1=(1.5*s-2.5)*s*s+1,x2=((-1.5*s+2)*s+.5)*s,x3=(.5*s-.5)*s*s,z0=((-.5*t+1)*t-.5)*t,z1=(1.5*t-2.5)*t*t+1,z2=((-1.5*t+2)*t+.5)*t,z3=(.5*t-.5)*t*t;
 const ia=max(0,i-1),ic=min(w-1,i+1),id=min(w-1,i+2),row=q=>{const k=clamp(q,0,g.n-1)*w;return H[k+ia]*x0+H[k+i]*x1+H[k+ic]*x2+H[k+id]*x3};
 return (row(j-1)*z0+row(j)*z1+row(j+1)*z2+row(j+2)*z3)*.0125
}
const hillIn=(x,z)=>!!hill.h&&x>=hill.x&&x<=hill.x1&&z>=hill.z&&z<=hill.z1;
const onSlope=(x,z)=>hillIn(x,z)&&(x>92||z<-215);                                      // 村子以外、可以滑的那部分
function groundAt(x,z){                                                                    // 不含雪径与河岸积雪；对外一律用 heightAt（村景.js）
 if(!hillIn(x,z))return roadHeight(x,z);
 const g=hill,d=hypot(max(0,abs(x)-92),max(0,-215-z,z-68));if(d<4)return roadHeight(x,z);
 if(hypot(x-valley.cx,z-valley.cz)>valley.RI+6)return hillAt(x,z);
 return roadHeight(x,z)+(hillAt(x,z)-valleyGround(x,z))*sm(4,14,d)*sm(0,24,min(x-g.x,g.x1-x,z-g.z,g.z1-z))       // 靠村一侧仍是原来的地面，只叠加压雪抹平的部分
}
// 最近的雪道中线：u 为带符号的横向距离（面朝下滑方向，右手为正）
function pisteNear(x,z,far=70){
 let R=null,I=0,F=0,bd=far*far;
 for(const r of hill.runs||[]){const p=r.p;for(let i=0;i<p.length-1;i++){const ax=p[i][0],az=p[i][1],dx=p[i+1][0]-ax,dz=p[i+1][1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),d=(x-ax-t*dx)**2+(z-az-t*dz)**2;if(d<bd){bd=d;R=r;I=i;F=t}}}
 if(!R)return null;const a=R.p[I],b=R.p[I+1],c=R.t[I],d=R.t[I+1],cx=mix(a[0],b[0],F),cz=mix(a[1],b[1],F);let tx=mix(c[0],d[0],F),tz=mix(c[1],d[1],F);const l=hypot(tx,tz);tx/=l;tz/=l;
 return {r:R,x:cx,z:cz,tx,tz,s:mix(R.s[I],R.s[I+1],F),u:(z-cz)*tx-(x-cx)*tz,left:mix(a[2],b[2],F),right:mix(a[3],b[3],F),bend:(c[0]*d[1]-c[1]*d[0])/hypot(b[0]-a[0],b[1]-a[1])}
}
const pisteIn=(x,z,m=0)=>{const q=hillIn(x,z)&&pisteNear(x,z,40);return !!q&&q.u>-q.left-m&&q.u<q.right+m};
const flyTop=(x,z)=>{if(!hillIn(x,z))return 80;const g=hill,w=g.ceilW,h=g.ceil.length/w,a=clamp((x-g.x)/16,0,w-1.001),b=clamp((z-g.z)/16,0,h-1.001),i=floor(a),j=floor(b),s=a-i,t=b-j,k=j*w+i,d=g.ceil;return max(80,((d[k]*(1-s)+d[k+1]*s)*(1-t)+(d[k+w]*(1-s)+d[k+w+1]*s)*t)*.1+70)};
// ---- 山坡网格：128 m 一块，近处 2 m 一格，远处 4、8、16 m；块间用裙边盖缝。镇子周围 318 m 以内仍是原来的细网格 ----
const hillCell=k=>{const g=hill;return (x,z)=>x>g.x+k&&x<g.x1-k&&z>g.z+k&&z<g.z1-k};
function buildHill(){
 const g=hill,N=64,V1=N+1,Q=V1*V1,rim=valley.RI-2,H=(i,j)=>g.h[clamp(j,0,g.n-1)*g.w+clamp(i,0,g.w-1)]*.0125,group=new T.Group();group.name='真实山谷 雪场';
 const weave=(st,ok)=>{const I=[];
  for(let j=0;j<N;j+=st)for(let i=0;i<N;i+=st){if(ok&&!ok(i,j,st))continue;const a=j*V1+i,b=a+st,c=a+st*V1,d=c+st;I.push(a,c,b,b,c,d)}
  for(let e=0;e<4;e++)for(let i=0;i<N;i+=st){if(ok&&!(e<2?ok(i,e?N-st:0,st):ok(e===3?N-st:0,i,st)))continue;const v=q=>e===0?q:e===1?N*V1+q:e===2?q*V1:q*V1+N,a=v(i),b=v(i+st),c=Q+e*V1+i,d=c+st;I.push(a,b,c,b,d,c,a,c,b,b,c,d)}
  return new T.BufferAttribute(new Uint16Array(I),1)},shared=[2,4,8].map(v=>0),steps=[1,2,4,8].slice(touch?1:0),whole=steps.map(s=>weave(s));
 for(let cj=0;cj*N<g.n-1;cj++)for(let ci=0;ci*N<g.w-1;ci++){
  const P=new Float32Array(3*(Q+4*V1)),M=new Float32Array(P.length),far=[];let lo=1e9,hi=-1e9,inside=0;
  const at=(i,j)=>{const x=min(g.x1,g.x+(ci*N+i)*g.s),z=min(g.z1,g.z+(cj*N+j)*g.s);return [x,z]};
  for(let j=0;j<V1;j++)for(let i=0;i<V1;i++){const k=j*V1+i,[x,z]=at(i,j),a=ci*N+i,b=cj*N+j,y=H(a,b),nx=(H(a-1,b)-H(a+1,b))/(2*g.s),nz=(H(a,b-1)-H(a,b+1))/(2*g.s),l=1/hypot(nx,1,nz);P.set([x,y,z],3*k);M.set([nx*l,l,nz*l],3*k);lo=min(lo,y);hi=max(hi,y);if(hypot(x-valley.cx,z-valley.cz)<rim)inside++}
  for(let e=0;e<4;e++)for(let i=0;i<V1;i++){const a=e===0?i:e===1?N*V1+i:e===2?i*V1:i*V1+N,k=Q+e*V1+i;P.copyWithin(3*k,3*a,3*a+3);P[3*k+1]-=5;M.copyWithin(3*k,3*a,3*a+3)}
  if(inside===Q)continue;
  const near=(i,j,st)=>{for(const [a,b] of [[i,j],[i+st,j],[i,j+st],[i+st,j+st]]){const k=3*(b*V1+a);if(hypot(P[k]-valley.cx,P[k+2]-valley.cz)>rim)return true}return false};
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(M,3));G.setAttribute('ground',new T.BufferAttribute(new Float32Array(Q+4*V1).fill(2),1));
  const [ax,az]=at(0,0),[bx,bz]=at(N,N),mid=new V((ax+bx)/2,(lo+hi)/2,(az+bz)/2);G.boundingSphere=new T.Sphere(mid,hypot(bx-ax,hi-lo+10,bz-az)/2);
  const m=new T.Mesh(G,terrain.material);m.name='真实山谷 雪场 '+ci+'-'+cj;m.receiveShadow=true;m.userData={ax,az,bx,bz,lo,hi,level:-1,plain:max(ax-92,-215-bz,az-68)>58||bx<-92-58,index:inside?steps.map(s=>weave(s,near)):whole};G.setIndex(m.userData.index.at(-1));group.add(m)
 }
 const f0=v=>v.toFixed(2);
 // 150 m 以外的块颜色全由航拍决定，换一份只取航拍色的材质，结果与雪面着色器的远处分支相同
 hill.far=new T.ShaderMaterial({fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...u},vertexShader:`varying vec3 at;varying vec2 st;
#include <fog_pars_vertex>
void main(){at=position;vec2 q=position.xz-vec2(${valley.cx.toFixed(2)},${valley.cz.toFixed(2)});st=vec2(atan(q.x,-q.y)*.15915494,log(length(q)/${valley.R0.toFixed(2)})/${Math.log(valley.R1/valley.R0).toFixed(6)});vec4 mvPosition=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:valleyConst()+hillGL()+`varying vec3 at;varying vec2 st;uniform float haze;
#include <fog_pars_fragment>
void main(){
 vec2 P=at.xz,q=slopeUV(P);float far=max(texture2D(slopeKeep,q).g,smoothstep(330.,420.,length(P-vec2(${f0(valley.cx)},${f0(valley.cz)}))));vec3 c;      // 极坐标在顶点上算好，逐像素反算要贵三倍
 if(far<=0.)c=texture2D(valleyTex,st).rgb;else{c=texture2D(slopeTex,q).rgb;if(far<1.)c=mix(texture2D(valleyTex,st).rgb,c,far);}
 gl_FragColor=vec4(valleyAir(valleyFlat(c,haze),distance(at,cameraPosition)),1.);
#include <fog_fragment>
}`});
 scene.add(group);hill.group=group
}
// ---- 人在山上时，村子只占几十个像素：雪面换成约 1.7 m 一格的稀索引（同一批顶点，隔行隔列取，不会裂缝），观景台的围栏、灌木不画 ----
function thinSnow(){
 const g=terrain.geometry,p=g.attributes.position,W=g.parameters.widthSegments+1,H=g.parameters.heightSegments+1,pick=(n,f)=>{const o=[0];for(let i=1;i<n;i++)if(i===n-1||f(i)-f(o.at(-1))>1.62)o.push(i);return o},X=pick(W,i=>p.getX(i)),Z=pick(H,j=>p.getZ(j*W)),I=[],out=k=>hypot(p.getX(k)-valley.cx,p.getZ(k)-valley.cz)>valley.RI+5;
 for(let j=1;j<Z.length;j++)for(let i=1;i<X.length;i++){const a=X[i-1]+W*Z[j-1],b=X[i-1]+W*Z[j],c=X[i]+W*Z[j],d=X[i]+W*Z[j-1];const w=hill.cut||[];if(!(out(a)&&out(b)&&out(d)||w[a]&&w[b]&&w[d]))I.push(a,b,d);if(!(out(b)&&out(c)&&out(d)||w[b]&&w[c]&&w[d]))I.push(b,c,d)}
 hill.snow=[g.index,new T.BufferAttribute(new Uint32Array(I),1)];if(hill.skirts){hill.skirts[1]=skirtMesh(openEdges(g.attributes,I,hill.cut),'接缝雪裙 远',.8);hill.skirts[1].visible=false}if(hill.patch){const m=hill.patch[1]=carve(g,I,hill.cut,'雪径细雪面 补片 远',true);hill.snow[1]=new T.BufferAttribute(new Uint32Array(m.userData.keep),1);m.visible=false}      // 稀网格的挖口边不一样，雪裙另配一套
 hill.small=[];scene.traverse(o=>{if(o.name==='Snow willow'||o.name==='Timber snow guard')hill.small.push(o)})
}
function villageGear(){
 const p=cam.position,d=hypot(max(0,abs(p.x)-99),max(0,p.y-45),max(0,-220-p.z,p.z-77)),e=hypot(p.x,p.y,p.z+12);if(!hill.snow)thinSnow();
 const n=d>(hill.thin?222:232)?1:0;                                                     // 镇区网格铺到 318 m，换稀索引要等人离开它：站在上面时，看到的和踩到的是同一张面
 if(n!==(hill.thin||0)){hill.thin=n;terrain.geometry.setIndex(hill.snow[n]);hill.skirts?.forEach((m,i)=>m.visible=i===n);hill.patch?.forEach((m,i)=>m.visible=i===n)}
 const s=e<(hill.tiny?250:260);if(s===!!hill.tiny){hill.tiny=!s;for(const o of hill.small)o.visible=s}
 flexGear()
}
function updateHill(){
 if(!hill.group)return;villageGear();const p=cam.position,k=touch?.55:1;
 for(const m of hill.group.children){const a=m.userData,d=hypot(max(0,a.ax-p.x,p.x-a.bx),max(0,a.lo-p.y,p.y-a.hi),max(0,a.az-p.z,p.z-a.bz)),n=min(a.index.length-1,d<110*k?0:d<330*k?1:d<900*k?2:3);if(n!==a.level){a.level=n;m.geometry.setIndex(a.index[n])}const w=d>150.5&&a.plain?hill.far:terrain.material;if(m.material!==w)m.material=w}
 // 镜头附近这段雪道的方位交给雪面着色：压雪纹顺着雪道走
 const q=hillIn(p.x,p.z)&&p.y<heightAt(p.x,p.z)+60&&pisteNear(p.x,p.z,70);
 if(q){u.pisteAt.value.set(q.x,q.z,q.tx,q.tz);u.pisteTo.value.set(q.bend,q.left,q.right,1)}else u.pisteTo.value.w=0
}
// ---- 雪面着色：近处是有起伏、会反光的雪，明暗沿用航拍里的树影；远处就是航拍本身 ----
const hillGL=()=>{const g=hill,f=v=>v.toFixed(2);return `
uniform sampler2D slopeTex,slopeKeep;uniform vec4 pisteAt,pisteTo;
const vec2 slopeSize=vec2(${f(g.x1-g.x)},${f(g.z1-g.z)});
bool slopeHas(vec2 P){return P.x>${f(g.x)}&&P.x<${f(g.x1)}&&P.y>${f(g.z)}&&P.y<${f(g.z1)};}
vec2 slopeUV(vec2 P){return (P-vec2(${f(g.x)},${f(g.z)}))/slopeSize;}
vec3 slopeMix(vec2 P,vec2 q,float fix,vec2 dx,vec2 dy){float far=max(fix,smoothstep(330.,420.,length(P-vec2(${f(valley.cx)},${f(valley.cz)}))));if(far<=0.)return valleyMap(P);vec3 region=textureGrad(slopeTex,q,dx/slopeSize,dy/slopeSize).rgb;return far>=1.?region:mix(valleyMap(P),region,far);}      // 镇子周围用原来的航拍，往外换成雪场那张；只采用得上的
vec3 slopeFar(vec2 P,vec2 dx,vec2 dy){vec2 q=slopeUV(P);return slopeMix(P,q,texture2D(slopeKeep,q).g,dx,dy);}
`};
// ---- 碰撞：山坡、桥面、河岸栏杆、房屋、支架、树 ----
const bridges=[{a:[82.75,-227.75],b:[93.75,-241.25],half:2.85,name:'公路桥'},{a:[122,-134.5],b:[138.4,-131.8],half:2.3,name:'人行桥'}];
function bridgeLine(o){
 if(o.pts)return o;const L=hypot(o.b[0]-o.a[0],o.b[1]-o.a[1]),tx=(o.b[0]-o.a[0])/L,tz=(o.b[1]-o.a[1])/L,at=d=>[o.a[0]+tx*d,o.a[1]+tz*d],G=d=>{const [x,z]=at(d);return (heightAt(x,z)+heightAt(x-tz*1.5,z+tx*1.5)+heightAt(x+tz*1.5,z-tx*1.5))/3};
 const ya=G(-1.5)+.03,yb=G(L+1.5)+.03,y=d=>d<0?ya:d>L?yb:mix(ya,yb,d/L)+.18*Math.sin(PI*d/L);      // 桥面两端与桥头雪面齐平，引桥就是地形本身
 return Object.assign(o,{L,tx,tz,at,y,pts:[-1,0,L/3,2*L/3,L,L+1]})
}
const onBridge=(x,z,m=0)=>bridges.find(o=>{bridgeLine(o);const d=(x-o.a[0])*o.tx+(z-o.a[1])*o.tz,q=(z-o.a[1])*o.tx-(x-o.a[0])*o.tz;return d>-4.6&&d<o.L+4.6&&abs(q)<o.half+m});
function riverNear(x,z){let bd=1e9,o=null;const R=hill.river;for(let i=0;i<R.length-1;i++){const [ax,az]=R[i],dx=R[i+1][0]-ax,dz=R[i+1][1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),ux=x-ax-t*dx,uz=z-az-t*dz,d=hypot(ux,uz);if(d<bd){bd=d;const l=hypot(dx,dz);o={d,x:ax+t*dx,z:az+t*dz,nx:-dz/l,nz:dx/l,side:(uz*dx-ux*dz)>0?1:-1}}}return o}      // side=1 为村子一侧
// 河两岸的栏杆折线（离河心 7.3 m），桥口断开
function riverRails(){
 if(hill.rails)return hill.rails;const R=hill.river,out=[],dense=[];for(let i=0;i<R.length-1;i++){const L=hypot(R[i+1][0]-R[i][0],R[i+1][1]-R[i][1]);for(let d=0;d<L;d+=.3)dense.push([mix(R[i][0],R[i+1][0],d/L),mix(R[i][1],R[i+1][1],d/L)])}
 for(const side of [-1,1]){let run=[],last=null;const end=()=>{if(run.length>2){if(hypot(last[0]-run.at(-1)[0],last[1]-run.at(-1)[1])>.05)run.push(last);out.push(run)}run=[]};
  dense.forEach((p,i)=>{const a=dense[max(0,i-16)],b=dense[min(dense.length-1,i+16)],l=hypot(b[0]-a[0],b[1]-a[1]),x=p[0]-(b[1]-a[1])/l*7.3*side,z=p[1]+(b[0]-a[0])/l*7.3*side;
   const ok=x>hill.x+6&&z<hill.z1-6&&!onBridge(x,z,-.1)&&(side<0||(x>70&&z<-82&&!(x<92.5&&z>-215.5)));if(!ok)return end();if(!run.length||hypot(x-run.at(-1)[0],z-run.at(-1)[1])>2.3)run.push([x,z]);last=[x,z]});end()}
 const top=out.filter(r=>r.some(p=>p[1]<-215&&p[0]<84&&p[1]>-244)),low=out.reduce((b,r)=>r.at(-1)[1]>-90&&r.at(-1)[0]<118&&(!b||r.at(-1)[1]>b.at(-1)[1])?r:b,null);
 const first=top.sort((a,b)=>a[0][0]-b[0][0])[0];if(first)out.push(rail2([70,-215.5],first[0]));if(low)out.push(rail2([92.5,-82],low.at(-1)));return hill.rails=out
}
const rail2=(a,b)=>{const n=max(1,Math.round(hypot(b[0]-a[0],b[1]-a[1])/2.4));return Array.from({length:n+1},(_,i)=>[mix(a[0],b[0],i/n),mix(a[1],b[1],i/n)])};
// 方杆 a→b 的八个角点：设施的画面和碰撞共用
function barCorners(a,b,w,h){
 const t=b.clone().sub(a).normalize(),x=new V(0,1,0).cross(t);if(x.lengthSq()<1e-3)x.set(1,0,0);x.normalize();const y=t.clone().cross(x);
 return [a,b].flatMap(o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>o.clone().addScaledVector(x,i*w/2).addScaledVector(y,j*h/2)))
}
// 支架根部的防撞垫：吊椅支架外包一圈；格构塔四根塔柱各包一段，跟着塔柱倾斜
function liftPads(){
 const round=[],leg=[];for(const {l,dir,side} of valley.lifts)if(l.t<2)l.p.forEach(([x,z,y,h],i)=>{if(!onSlope(x,z)||!i||i===l.p.length-1)return;
  if(!l.t){const g=heightAt(x,z);round.push([x,z,.62,g-.5,g+1.95]);return}
  for(const a of [-1,1])for(const b of [-1,1]){const at=e=>{const k=mix(h*.22+1.2,1.5,e);return new V(x+dir.x*a*k+side.x*b*k*1.15,mix(y-1.2,y+h,e),z+dir.z*a*k+side.z*b*k*1.15)},m=at(1.2/(h+1.2)),g=heightAt(m.x,m.z),e=v=>clamp((v-y+1.2)/(h+1.2),0,1);leg.push([at(e(g-.6)),at(e(g+1.95))])}});
 return {round,leg}
}
// 撞上钢梁时，以梁上离身体最近的一点为撞击点（树干用的是树心）
function steelTouch(t,p){
 if(!t?.seg)return;const {a,b}=t.seg;let best=1e9;for(let i=0;i<=40;i++){const f=i/40,x=mix(a.x,b.x,f),y=mix(a.y,b.y,f),z=mix(a.z,b.z,f),d=hypot(x-p.x,max(0,abs(y-p.y)-sole+radius),z-p.z);if(d<best){best=d;t.x=x;t.z=z}}
}
// 凸体的顶点用以自身为中心的坐标，再放到原处。形状和位置不变；直接写世界坐标时离原点几百米，单精度只剩十分之一毫米，量距离会偏几毫米到几厘米
const ownHull=(D,p)=>{const c=[0,0,0],n=p.length/3;for(let i=0;i<p.length;i++)c[i%3]+=p[i]/n;const h=D.convexHull(new Float32Array(Array.from(p,(v,i)=>v-c[i%3])));return h&&[h,...c]};
async function hillPhysics(D,place,box,grow){
 const s=snowBody,g=hill,q=touch?2:1,nx=(g.x1-g.x)/q,nz=(g.z1-g.z)/q,H=new Float32Array((nx+1)*(nz+1));
 for(let i=0;i<=nx;i++){
  if(i&&i%128===0)await yieldScene();
  for(let j=0;j<=nz;j++)H[i*(nz+1)+j]=bedAt(g.x+i*q,g.z+j*q);
 }
 s.slope=place(D.heightfield(nz,nx,H,{x:nx*q,y:1,z:nz*q},RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES),(g.x+g.x1)/2,0,(g.z+g.z1)/2);s.ground=new Set([s.field.handle,s.slope.handle]);fineGround(D,place);      // 哪些碰撞体算地面
 const wall=(x0,z0,x1,z1,low=0,thick=1)=>{const y=low?heightAt((x0+x1)/2,(z0+z1)/2):240;box((x0+x1)/2,y,(z0+z1)/2,thick,low?2*low:900,hypot(x1-x0,z1-z0)+thick,atan2(x1-x0,z1-z0))};
 // 村界：东北角到河边、东侧河岸一段打开，与雪场相通；其余照旧
 wall(-92.5,-224,-92.5,76);wall(-100,68.5,100,68.5);wall(92.5,-82,92.5,76);wall(-100,-215.5,-61,-215.5);wall(-61,-215.5,70,-215.5,14);
 const a=g.x+6,b=g.x1-6,c=g.z+6,d=g.z1-6;wall(a,-215,a,c);wall(a,c,b,c);wall(b,c,b,d);wall(92.5,d,b,d);
 for(const r of riverRails())for(let i=1;i<r.length;i++)wall(...r[i-1],...r[i],5,.16);
 const own=p=>ownHull(D,p),solid=p=>{const h=own(p);if(h)place(...h)};
 for(const o of bridges){bridgeLine(o);const P=o.pts,n=[-o.tz,o.tx];
  for(let i=1;i<P.length;i++)solid([P[i-1],P[i]].flatMap(e=>{const [x,z]=o.at(e),y=o.y(e);return [-1,1].flatMap(k=>[y,y-.7].flatMap(v=>[x+n[0]*k*o.half,v,z+n[1]*k*o.half]))}));
  for(const k of [-1,1]){const [x0,z0]=o.at(-.6),[x1,z1]=o.at(o.L+.6),e=k*(o.half-.12);box((x0+x1)/2+n[0]*e,o.y(o.L/2)+1.6,(z0+z1)/2+n[1]*e,.14,5.4,o.L+1.3,atan2(x1-x0,z1-z0))}}
 // 房屋：一栋一个带双坡屋顶的凸体，与画面里的屋形同参数
 const h=valley.house,m=h.length/14,col=(k,i)=>h[k*m+i];let houses=0;
 for(let i=0;i<m;i++){const x=col(0,i)*.06,z=col(1,i)*.06;if(!onSlope(x,z))continue;const near=hypot(x-valley.cx,z-valley.cz)<valley.RI+4,lift=near?valleyLift(x,z):0;if(abs(lift)>2.4)continue;
  const l=hypot(col(2,i),col(3,i)),dx=col(2,i)/l,dz=col(3,i)/l,A=col(4,i)*.01,B=col(5,i)*.01,C1=col(6,i)*.01,lo=col(7,i)*.02+lift-1.4,eL=col(9,i)*.02+lift,eR=col(10,i)*.02+lift,top=col(11,i)*.02+lift,p=[];
  for(const e of [-A,A])for(const [k,y] of [[-B,lo],[B,lo],[-B,eL],[B,eR],[C1,top+.35]])p.push(x+dx*e+dz*k,y,z+dz*e-dx*k);solid(p);houses++}
 // 索道支架：画面里的每一根钢梁（塔柱、横杆、斜撑、横担）各做一个同尺寸的凸体，外加根部的防撞垫
 const iron=(desc,x,y,z,seg)=>{const c=s.world.createCollider(desc.setTranslation(x,y,z).setRestitution(.16).setFriction(.31).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(475));s.trunkByHandle.set(c.handle,{x:seg?seg.a.x:x,z:seg?seg.a.z:z,h:3,r:.3,base:seg?0:y,reach:.3,limbs:[],pine:false,pole:true,seg,contact:-100,handle:c.handle})};
 let steel=0;for(const e of valley.steel)if(onSlope(e.a.x,e.a.z)&&onSlope(e.b.x,e.b.z)){const h=own(e.p);if(h){iron(...h,e);steel++}}
 const pads=liftPads();for(const [x,z,r,y0,y1] of pads.round)iron(D.cylinder((y1-y0)/2,r),x,(y0+y1)/2,z);
 for(const [a,b] of pads.leg)iron(...own(barCorners(a,b,.68,.68).flatMap(p=>[p.x,p.y,p.z])),{a,b});
 // 树：画面里有的树都挡人，只在身边 70 m 内建碰撞体
 g.grid=new Map();for(const r of lechTrees.hillRows||[]){const k=floor(r.x/32)+','+floor(r.z/32);g.grid.has(k)?g.grid.get(k).push(r):g.grid.set(k,[r])}
 g.grow=grow;g.live=new Map();g.count={houses,steel,rows:lechTrees.hillRows?.length}
}
const hillTrees=(x,z,r)=>{const o=[],n=Math.ceil(r/32),i=floor(x/32),j=floor(z/32);if(hill.grid)for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(const t of hill.grid.get((i+a)+','+(j+b))||[])if((t.x-x)**2+(t.z-z)**2<r*r)o.push(t);return o};
function streamTrees(force=false){
 const g=hill,s=snowBody,p=player;if(!g.grid||!force&&g.at&&hypot(p.x-g.at[0],p.z-g.at[1])<14)return;g.at=[p.x,p.z];
 for(const [r,t] of g.live)if(hypot(r.x-p.x,r.z-p.z)>96){s.world.removeCollider(t.collider,false);s.trunkByHandle.delete(t.handle);s.trees.splice(s.trees.indexOf(t),1);g.live.delete(r)}
 for(const r of hillTrees(p.x,p.z,72))if(!g.live.has(r)){const t=g.grow(r.x,r.z,10.127*r.s,true,true);t.hill=r;g.live.set(r,t)}
}
// ---- 固定碰撞体按远近启用 ----
// 物理引擎每走一步都要把启用着的碰撞体过一遍，开销跟个数成正比。人够不着的先停用，走近再打开；形状和位置都不变。整块地面一直开着，雪场上的树另有 streamTrees 管
function listSolids(){
 const s=snowBody,L=s.still=[],v=new V(),q=new T.Quaternion();
 s.world.forEachCollider(c=>{
  if(c.parent()||s.ground.has(c.handle)||s.trunkByHandle.get(c.handle)?.hill)return;
  const t=c.translation(),o=c.rotation(),h=c.shape,tilt=abs(o.x)+abs(o.z)>1e-5;let x=t.x,z=t.z,r=99;
  if(h.vertices){q.set(o.x,o.y,o.z,o.w);let a=1e9,b=-1e9,e=1e9,d=-1e9;for(let i=0;i<h.vertices.length;i+=3){v.fromArray(h.vertices,i).applyQuaternion(q);a=min(a,v.x);b=max(b,v.x);e=min(e,v.z);d=max(d,v.z)}x+=(a+b)/2;z+=(e+d)/2;r=hypot(b-a,d-e)/2}
  else if(h.halfExtents)r=hypot(h.halfExtents.x,tilt?h.halfExtents.y:0,h.halfExtents.z)+(h.borderRadius||0);
  else if(h.radius)r=h.radius+(tilt?h.halfHeight||0:0);
  if(r<30)L.push({c,x,z,r,on:true})})
}
function nearSolids(p,force){
 const s=snowBody,a=s.stillAt;if(!s.still||!force&&a&&(p.x-a[0])**2+(p.z-a[1])**2<25)return;s.stillAt=[p.x,p.z];
 for(const q of s.still){const on=(q.x-p.x)**2+(q.z-p.z)**2<(q.r+(q.on?36:32))**2;if(on!==q.on)q.c.setEnabled(q.on=on)}
}
// 滑行一步能走十几厘米，正好在两步之间碰上东西时，要陷进去整整一步才被推出来。走这一步之前先沿去向量一量：够得着的障碍，就先贴到它表面，再照常算这次碰撞。
// 只改「从哪里开始撞」，撞击力度、反弹、减速仍由原来的求解算出，障碍的形状、位置、大小都不动。距离按「身体中线到障碍的最近点」一步步逼近，不用引擎自带的扫掠（圆弧面上会量短，偶尔漏报）。
// 返回值是这一步要提前看多远：撞上第一根梁后顺着它滑向夹角里的第二根，也不会再陷进去；身边没有东西时是 0，手感与原来一样
const coreGap=(c,x,y,z)=>{
 let a=radius-sole,b=sole-radius;const d=e=>{const r=c.projectPoint({x,y:y+e,z},false),o=r.point;return hypot(o.x-x,o.y-y-e,o.z-z)*(r.isInside?-1:1)};
 for(let i=0;i<13;i++){const m=a+(b-a)/3,n=b-(b-a)/3;d(m)<d(n)?b=n:a=m}return d((a+b)/2)-radius
};
function meetSolid(s,b,p,v){
 const speed=hypot(v.x,v.y,v.z),run=speed*tick,k=tick/2,near=[];if(run<.03)return 0;                                       // 一步不到 3 厘米的不用管
 s.world.collidersWithAabbIntersectingAabb({x:p.x+v.x*k,y:p.y+v.y*k,z:p.z+v.z*k},{x:radius+abs(v.x)*k+.01,y:sole+abs(v.y)*k+.01,z:radius+abs(v.z)*k+.01},c=>{if(c.handle!==s.shape.handle&&c.isEnabled()&&!s.ground.has(c.handle))near.push(c);return true});
 if(!near.length)return 0;let go=run;const gap=(c,d)=>coreGap(c,p.x+v.x*d/speed,p.y+v.y*d/speed,p.z+v.z*d/speed);
 for(const c of near){let d=0,g=gap(c,0);if(g<.0015)continue;for(let i=0;i<24&&g>6e-4;i++){d+=g;if(d>=go)break;g=gap(c,d)}if(d<go)go=d}      // 一开始就贴着的，由原来的求解管
 if(go<run)b.setTranslation({x:p.x+v.x*go/speed,y:p.y+v.y*go/speed,z:p.z+v.z*go/speed},true);
 return run+.02
}
// 每帧：换上身边的树；掉进河里就回到岸上
function hillStep(dt){
 streamTrees();const s=snowBody,p=player;if(s.fly||!onSlope(p.x,p.z)){hill.wet=0;return}
 if(hill.going&&s.grounded){const e=hill.runs[hill.last].p.at(-1);if(hypot(p.x-e[0],p.z-e[1])<26){hill.going=false;notice('滑到底了　·　前面过桥就进村'+(touch?'':'　·　K 再选一条'),3200)}}
 const q=riverNear(p.x,p.z);hill.wet=q.d<5.4&&s.grounded&&s.alt<.8&&!onBridge(p.x,p.z)?(hill.wet||0)+dt:0;
 if(hill.wet>.5){hill.wet=0;const k=q.side*9.6,x=q.x+q.nx*k,z=q.z+q.nz*k;p.x=clamp(x,hill.x+8,hill.x1-8);p.z=clamp(z,hill.z+8,hill.z1-8);putBody();updateTrail(true);notice('河面不能走　·　已回到岸边',1900)}
}
const edgeGap=(x,z)=>onSlope(x,z)?min(x-hill.x-6,hill.x1-6-x,z-hill.z-6,x>92.5?hill.z1-6-z:99):min(x-bounds.left,z>-82||!hill.h?bounds.right-x:99,x>70&&hill.h?99:z-bounds.front,bounds.back-z);
// ---- 从山顶出发：L 键；在山上再按一次换到另一条 ----
function startRun(k){
 const s=snowBody;if(k===undefined)k=onSlope(player.x,player.z)&&hill.last===0?1:0;hill.last=k;hill.going=true;const r=hill.runs[k],a=r.p[1],b=r.p[5];
 setTrek(false);standUp();uphill=false;refillTrees();const yaw=atan2(a[0]-b[0],a[1]-b[1]);
 Object.assign(player,{x:a[0],z:a[1],yaw,pitch:-.17,fov:61,eye:1.47,velocity:0,bob:0,tilt:0,side:0,phase:0});view.yaw=yaw;view.pitch=-.17;lookingUntil=-1;fovWanted=61;
 putBody();streamTrees(true);const v=s.body.linvel();s.body.setLinvel({x:-Math.sin(yaw)*2.2,y:v.y,z:-cos(yaw)*2.2},true);s.slide=true;updateTrail(true);
 notice((k?'红色缆车线　·　全长 0.6 公里，落差 190 米':'吊椅线　·　全长 1.3 公里，落差 380 米')+(touch?'　·　摇杆转弯，按住刹车':'　·　A D 转弯　空格刹车　E 跳　·　K 看地图重选'),4200)
}
// ---- 设施：桥、栏杆、支架防撞垫、雪道边杆（均为补建） ----
async function hillProps(){
 const hard=[[],[],[],[]],soft=[[],[],[],[]],quad=(a,b,c,d,col)=>{const [P,N,K,I]=col===white?soft:hard,n=b.clone().sub(a).cross(d.clone().sub(a)).normalize(),k=P.length/3;for(const p of [a,b,c,d]){P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);K.push(...col)}I.push(k,k+1,k+2,k,k+2,k+3)};
 const beam=(a,b,w,h,col)=>{const q=barCorners(a,b,w,h),A=q.slice(0,4),B=q.slice(4);for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i],col)}quad(A[3],A[2],A[1],A[0],col);quad(B[0],B[1],B[2],B[3],col)};
 const wood1=[.23,.165,.11],steel=[.20,.22,.23],white=[1,1,1],up=(x,z,y=0)=>new V(x,heightAt(x,z)+y,z);
 const pill={soft:{P:soft[0],N:soft[1],K:soft[2],I:soft[3]}};life.R=lifeRng(311);
 // 河岸栏杆：旧木纹贴图；桩顺着地面埋，横杆的高度沿程平滑过，桥头不再一段一段地折；积雪做成圆的
 riverRails().forEach((r,ri)=>{const G=r.map(([x,z])=>heightAt(x,z)),S=smoothRow(G,4).map((v,i)=>max(v,G[i]-.12)),Q=r.map(([x,z],i)=>new V(x,S[i],z)),lift=(p,y)=>p.clone().add(new V(0,y,0));
  r.forEach(([x,z],i)=>{const g=.85+.3*treeHash(x,z,4),col=[.80*g,.70*g,.59*g],bag=lifeBag('河岸栏杆 '+ri+'-'+floor(i/30)),p=Q[i];lifeBar(bag,up(x,z,-.4),lift(p,1.14),.11,.11,{col});lifePillow(pill,lift(p,1.14),new V(1,0,0),new V(0,0,1),.155,.155,.07);if(!i)return;const a=Q[i-1];lifeBar(bag,lift(a,1.02),lift(p,1.02),.06,.13,{col});lifeBar(bag,lift(a,.55),lift(p,.55),.05,.11,{col});if(treeHash(x,z,6)<.86){const X=p.clone().sub(a),L=X.length();X.normalize();lifePillow(pill,lift(a.clone().lerp(p,.5),1.083),X,new V(-X.z,0,X.x).normalize(),L*(.70+.28*treeHash(x,z,8)),.095,.055)}})});
 for(const o of bridges){bridgeLine(o);const n=[-o.tz,o.tx],v=(d,k,y)=>{const [x,z]=o.at(d);return new V(x+n[0]*k,o.y(d)+y,z+n[1]*k)},Q=Array.from({length:17},(_,i)=>i/16*o.L),h=o.half;
  for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i];if(a<0||b>o.L)continue;for(const k of [-1,1]){const A=[v(a,k*h,-.03),v(b,k*h,-.03),v(b,k*h,-.7),v(a,k*h,-.7)];quad(...(k<0?A:A.reverse()),[.40,.40,.39])}quad(v(a,h,-.7),v(a,-h,-.7),v(b,-h,-.7),v(b,h,-.7),[.3,.3,.3])}
  deckSnow(o);
  for(const k of [-1,1]){const e=k*(h-.12),m=Math.round((o.L+1.2)/1.6);for(let i=0;i<=m;i++){const d=-.6+i*(o.L+1.2)/m;beam(v(d,e,-.1),v(d,e,1.08),.07,.07,steel);if(i){const c=d-(o.L+1.2)/m;for(const y of [.3,.56,.82])beam(v(c,e,y),v(d,e,y),.025,.025,steel);beam(v(c,e,1.10),v(d,e,1.10),.09,.06,steel);if(treeHash(o.at(d)[0]+k,o.at(d)[1],3)<.88){const A=v(c,e,1.128),B=v(d,e,1.128),X=B.clone().sub(A),l=X.length();X.normalize();lifePillow(pill,A.lerp(B,.5),X,new V(-X.z,0,X.x).normalize(),l*(.80+.20*treeHash(d,k,5)),.105,.062)}}}}}
 // 支架根部的防撞垫：深蓝，顶上积一层雪
 const drum=(x,z,r,y0,y1,col)=>{const c=(i,y)=>new V(x+r*cos(i*PI/5),y,z+r*Math.sin(i*PI/5));for(let i=0;i<10;i++)quad(c(i+1,y0),c(i,y0),c(i,y1),c(i+1,y1),col);for(let i=0;i<10;i+=2)quad(new V(x,y1,z),c(i+2,y1),c(i+1,y1),c(i,y1),col)};
 const pads=liftPads();for(const [x,z,r,y0,y1] of pads.round){drum(x,z,r,y0,y1,[.025,.075,.24]);drum(x,z,r+.01,y1-.70,y1-.50,[.75,.77,.80]);drum(x,z,r-.02,y1,y1+.11,white)}
 for(const [a,b] of pads.leg){const at=e=>a.clone().lerp(b,e);beam(a,b,.68,.68,[.025,.075,.24]);for(const e of [.42,.78])beam(at(e),at(e+.075),.70,.70,[.75,.77,.80]);beam(at(.985),at(1.035),.66,.66,white)}
 plantPoles();
 const snow=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});lechSnowMaterial(snow);
 for(const [name,[P,N,K,I],mat] of [['雪场设施',hard,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})],['雪场积雪',soft,snow]]){
  const g=new T.BufferGeometry();for(const [n,a] of [['position',P],['normal',N],['color',K]])g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),3));g.setIndex(mat===snow?windRight(P,N,I):I);
  const m=new T.Mesh(g,mat);m.name=name;m.castShadow=mat!==snow;m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
 riverBanks();await yieldScene();laneSheets();await yieldScene();snowSkirts();riverWater()
}
// ===== 村景：河面与河岸、两座桥头、从桥尾到钟楼广场的雪径、停车处和村里的零碎。全部补建；凹凸统一写在 heightAt 里，画面与碰撞一致 =====
const life={hulls:[],marks:new Map(),groups:[]};
const lanes=[
 {name:'车道',half:1.62,deep:.13,berm:.17,in:3,out:4,p:[[82.12,-226.97],[80.95,-225.3],[80,-222.6],[80,-218.5],[81.3,-213],[85.2,-203.5],[88.4,-191],[90,-175],[90.7,-158],[91,-145],[91.2,-134],[91.6,-124],[92.2,-114.4]]},
 {name:'步道',half:1.0,pad:[71.1,-105.4,2.1,-22.32,-.10],wide:[69,9,.65],deep:.11,berm:.08,in:3,out:4,p:[[121.4,-134.6],[112,-136.2],[103.5,-136.6],[96,-134.6],[90.6,-131],[85.4,-126.4],[81,-120.8],[77.6,-114.8],[75.2,-109.6],[73.8,-106.2],[71.9,-104],[69.8,-104],[68.5,-106.2],[68,-109.6],[67.8,-112.2],[67.5,-115],[66.3,-119.8],[64.5,-125.2],[62,-130.2],[57.8,-132.5],[52.5,-133.4],[46.5,-134.7],[40.5,-135.3],[35.6,-134.2],[32,-131.8],[29.7,-128.9],[28.4,-126],[26,-123.8],[22.6,-123.7],[16.5,-125.9],[10.5,-128.4],[6,-130.2],[3,-131.4]]}];
const wob=(x,z)=>.5*Math.sin(x*.93+1.3*Math.sin(z*.57))+.5*Math.sin(z*1.13+1.7*Math.sin(x*.41));                                // −1…1 的缓起伏
const lifeRng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const smoothRow=(a,r)=>a.map((_,i)=>{let s=0,w=0;for(let j=-r;j<=r;j++){const k=clamp(i+j,0,a.length-1),g=Math.exp(-2*j*j/(r*r));s+=a[k]*g;w+=g}return s/w});
function denseLine(p,step,soft){
 const q=[],n=p.length;for(let i=0;i<n-1;i++){const a=p[max(0,i-1)],b=p[i],c=p[i+1],d=p[min(n-1,i+2)],m=Math.ceil(hypot(c[0]-b[0],c[1]-b[1])/step*2);for(let k=0;k<m;k++){const t=k/m;q.push([0,1].map(e=>.5*(2*b[e]+(c[e]-a[e])*t+(2*a[e]-5*b[e]+4*c[e]-d[e])*t*t+(3*b[e]-a[e]-3*c[e]+d[e])*t*t*t)))}}q.push(p[n-1]);
 const L=[0];for(let i=1;i<q.length;i++)L.push(L[i-1]+hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));const m=Math.round(L.at(-1)/step),o=[];let j=0;
 for(let k=0;k<=m;k++){const s=L.at(-1)*k/m;while(j<q.length-2&&L[j+1]<s)j++;const t=(s-L[j])/max(1e-6,L[j+1]-L[j]);o.push([mix(q[j][0],q[j+1][0],t),mix(q[j][1],q[j+1][1],t)])}
 let X=o.map(a=>a[0]),Z=o.map(a=>a[1]);if(soft){X=smoothRow(X,soft);Z=smoothRow(Z,soft)}const S=[0],TX=[],TZ=[];for(let i=0;i<=m;i++){if(i)S.push(S[i-1]+hypot(X[i]-X[i-1],Z[i]-Z[i-1]));const a=max(0,i-1),b=min(m,i+1),l=hypot(X[b]-X[a],Z[b]-Z[a]);TX.push((X[b]-X[a])/l);TZ.push((Z[b]-Z[a])/l)}
 return {X,Z,S,TX,TZ,n:m+1,len:S.at(-1)}
}
// 雪场高度读好以后调用一次：路面纵断面、河面水位、离河远近
function lifeInit(){
 for(const L of lanes){const d=denseLine(L.p,.5,4);Object.assign(L,d);{                                                    // 路面纵坡：陡处一半挖一半填，压到 12° 上下，走得上去
   const base=smoothRow(d.X.map((x,i)=>groundAt(x,d.Z[i])),7),cut=base.slice(),fill=base.slice(),n=d.n,g=.20;for(let i=1;i<n;i++){const e=g*(d.S[i]-d.S[i-1]);cut[i]=min(cut[i],cut[i-1]+e);fill[i]=max(fill[i],fill[i-1]-e)}for(let i=n-2;i>=0;i--){const e=g*(d.S[i+1]-d.S[i]);cut[i]=min(cut[i],cut[i+1]+e);fill[i]=max(fill[i],fill[i+1]-e)}
   L.y=smoothRow(cut.map((v,i)=>(v+fill[i])/2),5).map(v=>v-L.deep);
   if(L.pad){const [px,pz,pr,py,pg]=L.pad,hit=d.X.map((x,i)=>hypot(x-px,d.Z[i]-pz)<pr+.3),i0=hit.indexOf(true),i1=hit.lastIndexOf(true),at=i=>py+pg*(d.X[i]-px);L.y=smoothRow(L.y.map((v,i)=>{if(i>=i0&&i<=i1)return at(i);const k=i<i0?i0:i1,e=g*abs(d.S[k]-d.S[i]);return clamp(v,at(k)-e,at(k)+e)}),3);const ia=(i0+i1)>>1;L.turn={x:px,z:pz,ia,i0:max(0,ia-34),i1:min(d.n-1,ia+34)}}      // 急弯处整出一小块平台
   L.fill=L.y.map((v,i)=>v+L.deep-base[i])}
  const R=L.half+3.2,x0=min(...d.X)-R,z0=min(...d.Z)-R,w=Math.ceil((max(...d.X)+R-x0)/1.5)+1,h=Math.ceil((max(...d.Z)+R-z0)/1.5)+1,g=new Int16Array(w*h).fill(-1),far=new Float32Array(w*h).fill(1e9);
  for(let i=0;i<d.n;i++){const a=floor((d.X[i]-x0)/1.5),b=floor((d.Z[i]-z0)/1.5),k=Math.ceil(R/1.5);for(let j=max(0,b-k);j<=min(h-1,b+k);j++)for(let e=max(0,a-k);e<=min(w-1,a+k);e++){const q=hypot(x0+(e+.5)*1.5-d.X[i],z0+(j+.5)*1.5-d.Z[i]);if(q<R+1.1&&q<far[j*w+e]){far[j*w+e]=q;g[j*w+e]=i}}}
  Object.assign(L,{gx:x0,gz:z0,gw:w,gh:h,g})}
 // 河：中线取自航拍河道，水位取激光测得的水面，沿程平滑且只降不升
 const r=life.river=denseLine(hill.river.map(p=>[p[0],p[1]]),1,6),lv=[];for(let i=0;i<r.n;i++){let y=1e9;for(let d=-3;d<=3;d+=1.5)y=min(y,groundAt(r.X[i]-r.TZ[i]*d,r.Z[i]+r.TX[i]*d));lv.push(i?min(y,lv[i-1]+.004):y)}r.y=smoothRow(lv,14).map(v=>v+.10);
 r.end=r.Z.findIndex((z,i)=>z>-79&&r.X[i]>100);if(r.end<0)r.end=r.n-1;r.from=r.X.findIndex(x=>x>-57);
 // 两岸水边离中线多远：从激光地面量出（往外 0.8 m 都高出水面才算岸），去掉零星高低再顺平。人行桥下原始地面反而比水面高，河在那里断了十来米，按最窄 2.7 m 留出水道
 r.shore=[-1,1].map(e=>{const a=[];for(let i=0;i<r.n;i++){let s=6.4;for(let d=2.7;d<7.4;d+=.2)if([0,.4,.8].every(k=>groundAt(r.X[i]-r.TZ[i]*(d+k)*e,r.Z[i]+r.TX[i]*(d+k)*e)>r.y[i]+.07)){s=d;break}a.push(s)}return smoothRow(a.map((_,i)=>{const w=a.slice(max(0,i-4),i+5).sort((p,q)=>p-q);return w[w.length>>1]}),5)});
 const x0=-66,z0=-332,w=112,h=132,g=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)g[j*w+i]=min(30,riverNear(x0+2*i,z0+2*j).d);Object.assign(r,{gx:x0,gz:z0,gw:w,gh:h,g});life.ready=true;bridges.forEach(bridgeLine)
}
const nearestOn=(L,x,z,i0,i1)=>{
 let bd=1e9,s=0,u=0,y=0,f=0;for(let i=i0;i<i1;i++){const ax=L.X[i],az=L.Z[i],dx=L.X[i+1]-ax,dz=L.Z[i+1]-az,l=dx*dx+dz*dz,t=clamp(((x-ax)*dx+(z-az)*dz)/l,0,1),ux=x-ax-t*dx,uz=z-az-t*dz,d=ux*ux+uz*uz;if(d<bd){bd=d;s=mix(L.S[i],L.S[i+1],t);u=(uz*dx-ux*dz)/sqrt(l);y=mix(L.y[i],L.y[i+1],t);f=mix(L.fill[i],L.fill[i+1],t)}}
 return {s,u:(u<0?-1:1)*sqrt(bd),y,f}
};
// 急弯内侧离好几段折线都差不多远，最近点会一跳一跳；按远近加权取平均，高度就连续了
const nearestSoft=(L,x,z,i0,i1)=>{
 const q=nearestOn(L,x,z,i0,i1),m=q.u*q.u;let W=0,s=0,y=0,f=0;for(let i=i0;i<i1;i++){const ax=L.X[i],az=L.Z[i],dx=L.X[i+1]-ax,dz=L.Z[i+1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),d=(x-ax-t*dx)**2+(z-az-t*dz)**2-m;if(d<.24){const w=Math.exp(-d/.03);W+=w;s+=w*mix(L.S[i],L.S[i+1],t);y+=w*mix(L.y[i],L.y[i+1],t);f+=w*mix(L.fill[i],L.fill[i+1],t)}}
 q.s=s/W;q.y=y/W;q.f=f/W;return q
};
const atTurn=(L,x,z)=>!!L.turn&&(x-L.turn.x)**2+(z-L.turn.z)**2<81;                                      // 离急弯 9 m 以内：上坡、下坡两条腿挨得近，各找各的最近点
function trackAt(L,x,z){
 if(atTurn(L,x,z)){const t=L.turn,a=nearestOn(L,x,z,t.i0,t.ia),b=nearestOn(L,x,z,t.ia,t.i1);return abs(a.u)<=abs(b.u)?a:b}
 const a=floor((x-L.gx)/1.5),b=floor((z-L.gz)/1.5);if(a<0||b<0||a>=L.gw||b>=L.gh)return null;const c=L.g[b*L.gw+a];if(c<0)return null;
 return nearestOn(L,x,z,max(0,c-4),min(L.n-1,c+4))
}
const laneWide=(L,s)=>L.wide?L.wide[2]*(1-sm(.45,1,abs(s-L.wide[0])/L.wide[1])):0;                       // 急弯处放宽
const laneEdge=(L,s,side)=>L.half+laneWide(L,s)+.10*Math.sin(s*.83+side)+.07*Math.sin(s*2.1+side*2);          // 路面到雪坎的边在哪里（side：左 0 右 9）
function laneShape(x,z,h){
 let prior=0;for(const L of lanes){
  // 急弯处两条腿高差近一米，以前按格子只认最近的一条，两条的分界上高度会突然跳十来厘米；现在两条都算，在分界两侧各半米内渐变
  let q,q2=null,m=1;if(atTurn(L,x,z)){const t=L.turn;q=nearestSoft(L,x,z,t.i0,t.ia);q2=nearestSoft(L,x,z,t.ia,t.i1);m=sm(-1,1,abs(q2.u)-abs(q.u))}else if(!(q=trackAt(L,x,z)))continue;
  const side=(q2&&abs(q2.u)<abs(q.u)?q2:q).u<0?0:9,part=q=>{const a=abs(q.u),w=laneEdge(L,q.s,side),e=sm(0,L.in,q.s)*sm(0,L.out,L.len-q.s);
   return [(1-sm(w-.20,w+.34,a))*e,q.f*(1-sm(w+.1,w+2.3,a))*e+L.berm*sm(w-.06,w+.34,a)*(1-sm(w+.40,w+1.25,a))*(.50+.32*Math.sin(q.s*.47+side*1.7)+.22*Math.sin(q.s*1.71+side))*e,q.y-(L.half>1.3?.022*(1-sm(.10,.34,abs(a-.74))):0)]};
  const A=part(q),B=q2&&part(q2),on=B?max(A[0],B[0]):A[0];h+=(B?mix(B[1],A[1],m):A[1])*(1-prior);
  if(on>0)h=mix(h,(B?mix(B[2],A[2],m):A[2])+.012*wob(x*2.6,z*2.6),on);prior=max(prior,on);if(L.pad){const [px,pz,pr,py,pg]=L.pad,f=1-sm(pr,pr+1.9,hypot(x-px,z-pz));if(f>0)h=mix(h,py+pg*(x-px)+.012*wob(x*2.6,z*2.6),f*(1-on))}}
 return h
}
const onPath=(x,z)=>!!onBridge(x,z,.3)||lanes.some(L=>{const q=trackAt(L,x,z);return q&&abs(q.u)<L.half+laneWide(L,q.s)+.5});      // 踩实的雪径和桥上按走路算，不因缓坡就滑起来
// 脚下的坡度。原先固定取前后左右各 0.54 m 的高差，贴着路边走时会把旁边的雪坎也算进去，10° 的路面被当成 24° 的陡坡滑出去；踩实的路面上改取两侧里平缓的那一面
const landSlope=(x,z)=>{
 if(!lanes.some(L=>{const q=trackAt(L,x,z);return q&&abs(q.u)<L.half+laneWide(L,q.s)}))return [(heightAt(x+.54,z)-heightAt(x-.54,z))/1.08,(heightAt(x,z+.54)-heightAt(x,z-.54))/1.08];
 const h=heightAt(x,z),e=.3,pick=(a,b)=>a*b<=0?0:abs(a)<abs(b)?a/e:b/e;return [pick(heightAt(x+e,z)-h,h-heightAt(x-e,z)),pick(heightAt(x,z+e)-h,h-heightAt(x,z-e))]
};
const riverGap=(x,z)=>{const r=life.river,a=(x-r.gx)/2,b=(z-r.gz)/2;if(a<0||b<0||a>=r.gw-1||b>=r.gh-1)return 30;const i=floor(a),j=floor(b),s=a-i,t=b-j,k=j*r.gw+i,g=r.g;return (g[k]*(1-s)+g[k+1]*s)*(1-t)+(g[k+r.gw]*(1-s)+g[k+r.gw+1]*s)*t};
function riverS(x,z){const r=life.river;let b=0,bd=1e9;for(let i=0;i<r.n;i+=6){const d=(r.X[i]-x)**2+(r.Z[i]-z)**2;if(d<bd){bd=d;b=i}}let c=b;for(let i=max(0,b-6);i<=min(r.n-1,b+6);i++){const d=(r.X[i]-x)**2+(r.Z[i]-z)**2;if(d<bd){bd=d;c=i}}return c}
const deckGap=(x,z)=>{let m=9;for(const o of bridges){const L=hypot(o.b[0]-o.a[0],o.b[1]-o.a[1]),tx=(o.b[0]-o.a[0])/L,tz=(o.b[1]-o.a[1])/L,d=(x-o.a[0])*tx+(z-o.a[1])*tz,q=abs((z-o.a[1])*tx-(x-o.a[0])*tz);m=min(m,max(q-o.half,-d-5,d-L-5))}return m};
// 河岸积雪：出水以后很快堆到 40 厘米厚，水边成一道雪坎；桥口不加
function lifeShape(x,z,h){
 if(x>-1&&x<126&&z>-229&&z<-97)h=laneShape(x,z,h);
 if(x>-64&&x<154&&z>-331&&z<-74){const d=riverGap(x,z);if(d<10.4){const r=life.river,i=riverS(x,z),w=r.y[i],on=sm(1,7,i-r.from)*sm(1,7,r.end-i)*(1-sm(8.2,10.2,d));
  if(on>0){const a=x-r.X[i],b=z-r.Z[i],u=b*r.TX[i]-a*r.TZ[i],t=a*r.TX[i]+b*r.TZ[i],S=r.shore[u<0?0:1],q=abs(u)-mix(S[i],S[clamp(i+(t<0?-1:1),0,r.n-1)],min(1,abs(t)))-.20*wob(x*.8,z*.8)-.07*wob(x*2.3+5,z*2.3);h=mix(h,q<0?min(h,w-.02-.20*sm(0,1,-q)):clamp(h,w+.02+.33*min(q,.9),w+.02+q),on)}      // 水边以内压到水下，以外逐步抬起
  h+=.42*sm(.02,.32,h-w)*(1-sm(6.8,10.2,d))*(.72+.34*wob(x*.55,z*.55)+.20*wob(x*1.9+3,z*1.9))*max(sm(.3,2.4,deckGap(x,z)),.7*(1-sm(.5,1.4,h-w)))}}
 return approach(x,z,h)
}
// 桥头引道：桥面外 1.4 m 内与桥面齐平，再用 3.4 m 接回原地面，上下桥没有坎
const approach=(x,z,h)=>{for(const o of bridges){if(!o.pts)continue;const dx=x-o.a[0],dz=z-o.a[1],d=dx*o.tx+dz*o.tz,q=abs(dz*o.tx-dx*o.tz),e=d<o.L/2?-d:d-o.L,over=max(q-o.half-.3,e);if(over<2)h=min(h,o.y(clamp(d,0,o.L))-.03+.6*max(0,over));if(e<-.8||e>5||q>o.half+2)continue;h=mix(h,o.y(d<o.L/2?0:o.L)-.03,sm(-.8,-.15,e)*(1-sm(1.4,4.8,e))*(1-sm(o.half-.1,o.half+1.8,q)))}return h};
function heightAt(x,z){const h=groundAt(x,z);return life.ready?lifeShape(x,z,h):h}
// ---- 细雪面：沿河 ±26 m 一条细网格，替下界外 3.5 m 一格的粗网格 ----
function snowSheet(P,cols,name,ground=2){
 const n=P.length/3,rows=n/cols,cache=unpack.take(name,cols*3,rows),N=cache||new Float32Array(3*n),I=[],e=.22;if(!cache)for(let i=0;i<n;i++){const x=P[3*i],z=P[3*i+2],a=(heightAt(x-e,z)-heightAt(x+e,z))/(2*e),b=(heightAt(x,z-e)-heightAt(x,z+e))/(2*e),l=1/hypot(a,1,b);N.set([a*l,l,b*l],3*i)}
 for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){const d=j*cols+i;I.push(d-cols-1,d-cols,d-1,d-cols,d,d-1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('ground',new T.BufferAttribute(new Float32Array(n).fill(ground),1));g.setIndex(I);
 const m=new T.Mesh(g,terrain.material);m.name=name;m.receiveShadow=true;g.computeBoundingSphere();scene.add(m);return m
}
// 桥上踩实的雪：与雪地同一种材质，两侧圆边，两端压到桥头雪面底下，看不出接缝
function deckSnow(o){
 const n=[-o.tz,o.tx],W=22,C=W+7,P=[],D=[],Q=[],F=[],La=[],coarse=groundGrid(),A=terrain.geometry.attributes;for(let d=-1.7;d<o.L+1.7;d+=.28)D.push(d);D.push(o.L+1.7);
 for(const d of D){const e=clamp((d<0?-d:d>o.L?d-o.L:0)/1.7,0,1);for(let c=0;c<C;c++){const j=c<3?3-c:c>W+3?c-W-3:0,g=c<W/2+3?-1:1,k=j?g*(o.half+[0,.045,.06,.02][j]):((c-3)/W*2-1)*o.half,[x,z]=o.at(d),X=x+n[0]*k,Z=z+n[1]*k,rut=o.half>2.6?.022*(1-sm(.10,.34,abs(abs(k)-.74))):.018*(1-sm(.35,1.1,abs(k)));const f=e*e*(3-2*e);Q.push(3-.49*sm(.1,.85,e));F.push(f);for(let q=0;q<3;q++)La.push(coarse(X,Z,A.lane,q)*(q<2?1:sm(.1,.85,e)));P.push(X,mix(o.y(d)+.012*wob(X*2.4,Z*2.4)-rut+.05*sm(o.half-.5,o.half-.05,abs(k)),heightAt(X,Z)+(e>.999?-.03:.006),f)-[0,.03,.10,.19][j],Z)}}
 const m=D.length,N=[],at=(i,c)=>3*(clamp(i,0,m-1)*C+clamp(c,0,C-1));for(let i=0;i<m;i++)for(let c=0;c<C;c++){const a=at(i-1,c),b=at(i+1,c),p=at(i,c-1),q=at(i,c+1),v=new V(P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]).cross(new V(P[q]-P[p],P[q+1]-P[p+1],P[q+2]-P[p+2])).normalize();N.push(v.x,v.y,v.z)}
 if(N[3*((m>>1)*C+(C>>1))+1]<0)for(let i=0;i<N.length;i++)N[i]*=-1;                                 // 整片同向：两侧圆边的法线朝外、略朝下，不能逐点翻
 for(let i=0;i<F.length;i++)if(F[i]&&i%C>2&&i%C<C-3){const X=P[3*i],Z=P[3*i+2],h=.22,a=(heightAt(X-h,Z)-heightAt(X+h,Z))/(2*h),b=(heightAt(X,Z-h)-heightAt(X,Z+h))/(2*h),l=1/hypot(a,1,b),v=new V(mix(N[3*i],a*l,F[i]),mix(N[3*i+1],l,F[i]),mix(N[3*i+2],b*l,F[i])).normalize();N[3*i]=v.x;N[3*i+1]=v.y;N[3*i+2]=v.z}      // 两端明暗、路面属性都接到地面，看不出桥面雪在哪里收边
 const I=[];for(let i=1;i<m;i++)for(let c=1;c<C;c++){const w=i*C+c;I.push(w-C-1,w,w-1,w-C-1,w-C,w)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(N),3));g.setAttribute('ground',new T.BufferAttribute(new Float32Array(Q),1));g.setAttribute('lane',new T.BufferAttribute(new Float32Array(La),3));g.setIndex(windRight(P,N,I));      // 两端由桥面雪的颜色渐变到地面雪
 const q=new T.Mesh(g,terrain.material);q.name='桥面积雪 '+o.name;q.receiveShadow=true;g.computeBoundingSphere();scene.add(q)
}
// 粗网格（terrain）在任意点的插值：高度、法线和着色用的属性
function groundGrid(){
 const g=terrain.geometry,p=g.attributes.position,W=g.parameters.widthSegments+1,H=g.parameters.heightSegments+1,X=Array.from({length:W},(_,i)=>p.getX(i)),Z=Array.from({length:H},(_,j)=>p.getZ(j*W)),seek=(a,v)=>{let l=0,h=a.length-1;while(h-l>1){const m=(l+h)>>1;a[m]<=v?l=m:h=m}return l};
 const get=(x,z,A=p,c=1)=>{const i=seek(X,x),j=seek(Z,z),s=(x-X[i])/(X[i+1]-X[i]),t=(z-Z[j])/(Z[j+1]-Z[j]),k=j*W+i,v=q=>A.array[q*A.itemSize+c],a=v(k),b=v(k+W),e=v(k+W+1),d=v(k+1);return s+t<1?a+(d-a)*s+(b-a)*t:e+(b-e)*(1-s)+(d-e)*(1-t)};
 get.cell=(x,z)=>{const i=seek(X,x),j=seek(Z,z);return max(X[i+1]-X[i],Z[j+1]-Z[j])};return get
}
// 沿雪径的细雪面，从桥头一直铺到村口。坡上路边是切出来的雪坎，半米里能差几十厘米：路边 0.7 m 内每 7–8 cm 一列，列跟着路边走，其余放宽；原来 22 cm 一列、固定位置，折线比真实的坎高出或低下好几厘米。
// 原来桥头进来 8–24 m 那一段没有铺（底下是 3.5 m 宽的粗格子），这次一并补上。靠雪坡的两个桥头没有雪径，也各铺 8 m
const EDGE=[-.28,-.20,-.12,-.05,.02,.09,.16,.23,.30,.37,.45,.55,.67,.81,.97,1.15,1.37,1.63,1.94,2.3];
function laneRow(L,s){
 if(L.o)return Array.from({length:57},(_,c)=>(c-28)/28*5.1);
 const half=side=>{const w=laneEdge(L,s,side),t=w+2.3;return [...[.24,.46,.66,.84].map(k=>k*(w-.28)),...EDGE.map(k=>w+k),t+(5-t)*.34,t+(5-t)*.67,5,5.1]};return [...half(0).reverse().map(v=>-v),0,...half(9)]
}
const laneTrack=(L,x,z)=>{if(!L.o){const q=trackAt(L,x,z);if(q&&q.s<1e-6){const a=x-L.X[0],b=z-L.Z[0],t=a*L.TX[0]+b*L.TZ[0];if(t<0){q.s=t;q.u=b*L.TX[0]-a*L.TZ[0]}}return q}const o=L.o,a=x-o.a[0],b=z-o.a[1];return {s:a*o.tx+b*o.tz-o.L-.3,u:b*o.tx-a*o.tz}};
// 离最近一段铺了细雪面的雪径中线多远（桥头也算）；没有就是 9。tail：离铺面尽头不到这么远的不算
const laneGap=(x,z,tail=0)=>{let m=9;for(const {L,s0,s1} of life.spans||[]){const q=laneTrack(L,x,z);if(q&&q.s>=s0+tail&&q.s<=s1-tail)m=min(m,abs(q.u))}return m};
function laneSheets(){
 const heads=bridges.map(o=>Object.assign(denseLine([.3,4,8.3].map(d=>o.at(o.L+d)),.5),{name:'桥头 '+o.name,o})),all=[...lanes,...heads];
 const coarse=life.coarse=groundGrid(),A=terrain.geometry.attributes,p=A.position,C=57,bank=life.bank.geometry,kp=bank.attributes.position.array,kn=bank.attributes.normal.array,ki=bank.index.array,bins=new Map(),by=(x,z)=>x*4096+z;
 // 铺到步道实际终点。原先在 x=13 截止，靠广场一段的雪坎会被触屏粗网格跨过。
 life.spans=all.map(L=>({L,s0:-1.2,s1:L.len}));
 const close=(x,z)=>all.some(L=>{for(let i=0;i<L.n;i+=4)if((L.X[i]-x)**2+(L.Z[i]-z)**2<60)return true;return false});
 for(let t=0;t<ki.length;t+=3){const q=[3*ki[t],3*ki[t+1],3*ki[t+2]];if(!close(kp[q[0]],kp[q[0]+2]))continue;const X=q.map(k=>kp[k]),Z=q.map(k=>kp[k+2]);for(let a=floor(min(...X));a<=floor(max(...X));a++)for(let b=floor(min(...Z));b<=floor(max(...Z));b++){const k=by(a,b);bins.has(k)||bins.set(k,[]);bins.get(k).push(q)}}
 // 河边细网格在任意点的高度与法线
 const bankAt=(x,z)=>{for(const [a,b,c] of bins.get(by(floor(x),floor(z)))||[]){const d=(kp[b+2]-kp[c+2])*(kp[a]-kp[c])+(kp[c]-kp[b])*(kp[a+2]-kp[c+2]),u=((kp[b+2]-kp[c+2])*(x-kp[c])+(kp[c]-kp[b])*(z-kp[c+2]))/d,v=((kp[c+2]-kp[a+2])*(x-kp[c])+(kp[a]-kp[c])*(z-kp[c+2]))/d,w=1-u-v;if(u>-1e-4&&v>-1e-4&&w>-1e-4)return [kp[a+1]*u+kp[b+1]*v+kp[c+1]*w,...[0,1,2].map(e=>kn[a+e]*u+kn[b+e]*v+kn[c+e]*w)]}return null};
 const under=(x,z)=>(riverGap(x,z)<25.5&&bankAt(x,z))||[coarse(x,z),...[0,1,2].map(c=>coarse(x,z,A.normal,c))];
 for(const {L,s1} of life.spans){
  // 桥头一端多铺 1.2 m，压在桥面雪底下；急弯外侧行距会被拉开，行加密一倍
  const S=[],lead=1.2;for(let s=-lead;s<s1-.05;s+=L.turn&&abs(s-L.S[L.turn.ia])<7?.16:.3)S.push(s);S.push(s1);
  const P=[],E=[],off=[];for(const s of S){const [x,z,tx,tz]=along(L,s),q=1-min(sm(0,.6,s+lead),sm(0,1.2,s1-s));for(const u of laneRow(L,s)){const a=x-tz*u,b=z+tx*u,d=min(abs(u),laneGap(a,b)),e=max(q,sm(3.1,4.2,d)),y=heightAt(a,b);P.push(a,e?mix(y,under(a,b)[0]-.0015-(d>5?.05:0),e):y,b);E.push(e);off.push(abs(u)-d>.3)}}
  const m=snowSheet(P,C,'雪径细雪面 '+L.name),G=m.geometry,N=G.attributes.normal,k=E.length,la=new Float32Array(3*k),sh=new Float32Array(2*k);
  // 弯道内侧、两条路交叉的地方，离别的一段更近的部分交给那一段去画：每一处都由最近的那条路按它自己的路边来分列
  {const src=G.index.array,keep=[];for(let i=0;i<src.length;i+=3)if(!(off[src[i]]&&off[src[i+1]]&&off[src[i+2]]))keep.push(src[i],src[i+1],src[i+2]);G.setIndex(keep)}
  for(let i=0;i<k;i++){const x=P[3*i],z=P[3*i+2],f=24.2-1.4*coarse.cell(x,z);for(let c=0;c<3;c++)la[3*i+c]=coarse(x,z,A.lane,c);for(let c=0;c<2;c++)sh[2*i+c]=coarse(x,z,A.snowShelter,c);G.attributes.ground.setX(i,mix(2,coarse(x,z,A.ground,0),sm(f-2.4,f+.1,riverGap(x,z))));if(E[i]){const w=under(x,z),v=new V(...[0,1,2].map(c=>mix(N.array[3*i+c],w[c+1],E[i]))).normalize();N.setXYZ(i,v.x,v.y,v.z)}}
  G.setAttribute('lane',new T.BufferAttribute(la,3));G.setAttribute('snowShelter',new T.BufferAttribute(sh,2))
 }
 const cut=life.cut=(x,z)=>x>-1&&x<150&&z>-254&&z<-98&&life.spans.some(({L,s1})=>{const q=laneTrack(L,x,z);return q&&abs(q.u)<4.75&&q.s>-.55&&q.s<s1-1.25});
 const flag=hill.cut||new Uint8Array(p.count);for(let k=0;k<p.count;k++)if(cut(p.getX(k),p.getZ(k)))flag[k]=2;hill.cut=flag;
 hill.patch=[carve(terrain.geometry,terrain.geometry.index.array,flag,'雪径细雪面 补片 近')];
 const fk=new Uint8Array(kp.length/3);for(let k=0;k<fk.length;k++)if(cut(kp[3*k],kp[3*k+2]))fk[k]=2;carve(bank,ki,fk,'雪径细雪面 补片 河边')
}
// 被细雪面换下来的旧格子：整块在里面的不画；跨在边上的大三角形切到半米以内，只留外面的碎块。切开的点都在原来的平面上，看不出来
function carve(geo,src,flag,name,keepIndex){
 const A=geo.attributes,B=[],at=new Map(),I=[],read=k=>[A.position.getX(k),A.position.getY(k),A.position.getZ(k),A.normal.getX(k),A.normal.getY(k),A.normal.getZ(k),A.ground.getX(k),...[0,1,2].map(c=>A.lane?A.lane.array[3*k+c]:0),...[0,1].map(c=>A.snowShelter?A.snowShelter.array[2*k+c]:0)],far=(a,b)=>hypot(a[0]-b[0],a[2]-b[2]);
 const put=v=>{const k=v[0].toFixed(4)+','+v[2].toFixed(4);let i=at.get(k);if(i===undefined){i=B.length;at.set(k,i);B.push(v)}return i};
 const chop=(a,b,c)=>{const x=far(a,b),y=far(b,c),z=far(c,a),m=max(x,y,z);if(m>.5){if(m===x){const d=a.map((v,i)=>(v+b[i])/2);chop(a,d,c);chop(d,b,c)}else if(m===y){const d=b.map((v,i)=>(v+c[i])/2);chop(a,b,d);chop(a,d,c)}else{const d=c.map((v,i)=>(v+a[i])/2);chop(a,b,d);chop(d,b,c)}return}
  if(!(life.cut(a[0],a[2])&&life.cut(b[0],b[2])&&life.cut(c[0],c[2])))I.push(put(a),put(b),put(c))};
 let used=0;
 const keep=new Uint32Array(src.length);
 for(let i=0;i<src.length;i+=3){
  const i0=src[i],i1=src[i+1],i2=src[i+2];
  const k=(flag[i0]===2)+(flag[i1]===2)+(flag[i2]===2);
  if(k===3)continue;
  if(k){
   const a=read(i0),b=read(i1),c=read(i2);
   if(max(far(a,b),far(b,c),far(c,a))>.5){chop(a,b,c);continue}
  }
  keep[used++]=i0;keep[used++]=i1;keep[used++]=i2
 }
 const kept=keep.subarray(0,used);
 if(!keepIndex)geo.setIndex(new T.BufferAttribute(kept,1));
 const g=new T.BufferGeometry(),set=(n,o,w)=>g.setAttribute(n,new T.BufferAttribute(Float32Array.from(B.flatMap(v=>v.slice(o,o+w))),w));set('position',0,3);set('normal',3,3);set('ground',6,1);set('lane',7,3);set('snowShelter',10,2);g.setIndex(I);g.computeBoundingSphere();
 const m=new T.Mesh(g,terrain.material);m.name=name;m.receiveShadow=true;m.userData.keep=keepIndex?kept:0;scene.add(m);return m
}
// ---- 脚底的地面 ----
// 看到的就是踩到的：雪径、桥头和河岸的细雪面，镇子外圈 318 m 以内的 3.5 m 粗格子，碰撞都直接用画出来的那批三角形。原来那里踩的是 1 m（触屏 2 m）一格的高度网格，路边、桥头和第二条雪道快到村口的一段能差十到三十厘米
function fineGround(D,place){
 const s=snowBody,c=[60,-25,-170],lay=(P,I)=>{const m=place(D.trimesh(new Float32Array(P),new Uint32Array(I),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),...c);s.ground.add(m.handle);return m};
 const up=(p,a,b,e)=>(p[b+2]-p[a+2])*(p[e]-p[a])-(p[b]-p[a])*(p[e+2]-p[a+2]);                                       // 三角形朝上还是朝下
 {const P=[],I=[];scene.traverse(o=>{if(!o.isMesh||!o.name.includes('细雪面')||o===hill.patch?.[1])return;const p=o.geometry.attributes.position.array,ix=o.geometry.index.array,k=P.length/3;for(let i=0;i<p.length;i++)P.push(p[i]-c[i%3]);
  for(let i=0;i<ix.length;i+=3){const n=up(p,3*ix[i],3*ix[i+1],3*ix[i+2]);if(abs(n)>1e-7)n>0?I.push(k+ix[i],k+ix[i+1],k+ix[i+2]):I.push(k+ix[i],k+ix[i+2],k+ix[i+1])}});
  s.fine=lay(P,I)}
 {const P=[],I=[],p=terrain.geometry.attributes.position.array,ix=terrain.geometry.index.array,at=new Map(),v=k=>{let i=at.get(k);if(i===undefined){i=P.length/3;at.set(k,i);P.push(p[3*k]-c[0],p[3*k+1]-c[1],p[3*k+2]-c[2])}return i},out=k=>(p[k]>93.4||p[k+2]<-216.4)&&hillIn(p[k],p[k+2]);
  for(let i=0;i<ix.length;i+=3){const a=3*ix[i],b=3*ix[i+1],e=3*ix[i+2];if(!(out(a)||out(b)||out(e)))continue;const n=up(p,a,b,e);if(abs(n)>1e-7)n>0?I.push(v(a/3),v(b/3),v(e/3)):I.push(v(a/3),v(e/3),v(b/3))}
  s.ring=lay(P,I)}
}
// 村内的高度网格逐格取画面网格的高度；细雪面和外圈底下让 3 m，只兜底
const villageBed=(x,z,cell)=>life.coarse(x,z)-((x>94.2||z<-217.2)&&hillIn(x,z)||x>-1&&z<-97&&laneGap(x,z,.2+1.45*cell)<4.9-1.45*cell?3:0);
// 318 m 以外是山坡网格，画的是桌面 2 m、触屏 4 m 一格：雪道上与平滑的细地形差不到 1.5 cm，仍踩细地形，滑起来顺；坑洼处差得多了才往画的面上靠
function bedAt(x,z){
 const h=heightAt(x,z);if(hypot(x-valley.cx,z-valley.cz)<valley.RI-3)return h-3;const e=hillDrawn(x,z)-h;return h+Math.sign(e)*max(0,abs(e)-.015)
}
// 碰撞网格的格点正好落在画的大格子的顶点、边中点和对角线中点上
const hillDrawn=(x,z)=>{const g=hill,k=touch?2:1,q=g.s*k/2,H=(i,j)=>g.h[clamp(j*k/2,0,g.n-1)*g.w+clamp(i*k/2,0,g.w-1)]*.0125,i=Math.round((x-g.x)/q),j=Math.round((z-g.z)/q),a=i&1,b=j&1;return a&&b?(H(i+1,j-1)+H(i-1,j+1))/2:a?(H(i-1,j)+H(i+1,j))/2:b?(H(i,j-1)+H(i,j+1))/2:H(i,j)};
// 粗细两种格子的边对不齐，两条折线之间会差几毫米到几厘米，低角度看过去是一条透光的发丝缝。沿每条边往下垂一道雪裙，明暗照抄边上的雪面，把缝堵死
function skirtMesh(L,name,drop){
 const P=[],N=[],D=[],La=[],Sh=[],I=[],G=new T.BufferGeometry(),set=(n,a,c)=>G.setAttribute(n,new T.BufferAttribute(new Float32Array(a),c));
 for(const [A,a,b] of L){const k=P.length/3;for(const v of [a,b])for(const d of [0,drop]){P.push(A.position.getX(v),A.position.getY(v)-d,A.position.getZ(v));N.push(A.normal.getX(v),A.normal.getY(v),A.normal.getZ(v));D.push(A.ground.getX(v));for(let c=0;c<3;c++)La.push(A.lane?A.lane.array[3*v+c]:0);for(let c=0;c<2;c++)Sh.push(A.snowShelter?A.snowShelter.array[2*v+c]:0)}I.push(k+1,k,k+2,k+1,k+2,k+3)}
 set('position',P,3);set('normal',N,3);set('ground',D,1);set('lane',La,3);set('snowShelter',Sh,2);G.setIndex(I);G.computeBoundingSphere();
 const m=new T.Mesh(G,terrain.material);m.name=name;m.receiveShadow=true;m.userData.skirt=true;scene.add(m);return m
}
// 只属于一个三角形的边就是外沿；朝外挂。only：只看两头顶点都在挖口里的边
const openEdges=(A,q,only)=>{const E=new Map();for(let t=0;t<q.length;t+=3){if(only&&(only[q[t]]?1:0)+(only[q[t+1]]?1:0)+(only[q[t+2]]?1:0)<2)continue;for(let e=0;e<3;e++){const a=q[t+e],b=q[t+(e+1)%3];if(only&&!(only[a]&&only[b]))continue;const k=min(a,b)*4194304+max(a,b);E.set(k,E.has(k)?null:[A,b,a])}}return [...E.values()].filter(Boolean)};
function snowSkirts(){
 const L=[];scene.traverse(o=>{if(o.isMesh&&o.name.includes('细雪面'))L.push(...openEdges(o.geometry.attributes,o.geometry.index.array))});skirtMesh(L,'接缝雪裙',.4);
 hill.skirts=[skirtMesh(openEdges(terrain.geometry.attributes,terrain.geometry.index.array,hill.cut),'接缝雪裙 近',.4)]
}
function riverBanks(){
 const tg=terrain.geometry,coarse=groundGrid();
 const r=life.river,R=[],P=[],U=[];
 // 先找准每一行的水边，让一列顶点正好落在雪坎脚下，坎面上再加密几列：水边是一条顺滑的线，不是按格子折出来的齿
 const shore=(q,e)=>{const h=d=>heightAt(q.x-q.tz*d*e,q.z+q.tx*d*e)>q.w+.01;let a=2.4,b=0;for(let d=2.4;d<9.2;d+=.12)if(h(d)){b=d;break}else a=d;if(!b)return 6;for(let k=0;k<6;k++){const m=(a+b)/2;h(m)?b=m:a=m}return b};
 const ladder=s=>{const q=s+1.7,g=11.3-q;return [.4*(s-.8),.75*(s-.8),s-.8,s-.45,s-.22,s-.09,s-.01,s+.05,s+.12,s+.2,s+.3,s+.42,s+.6,s+.85,s+1.2,q,q+.3*g,q+.63*g,11.3,12.1,12.9,13.7,14.6,15.5,16.4,17.3,18.2,19.2,20.2,21.2,22.2,23.3,24.6,26.6]};
 // 到哪里换回粗网格：村内每格 0.42 m，可以细到 23.6 m；界外每格 3.5 m，一个三角形就伸进来好几米，得早些接上
 const seam=(x,z)=>24.2-1.4*max(...[-2,2].flatMap(a=>[-2,2].map(b=>coarse.cell(x+a,z+b))));
 for(let i=r.from;i<=r.end;i++)for(const h of i<r.end?[0,.5]:[0]){const f=k=>mix(r[k][i],r[k][i+1]??r[k][i],h),q={i,h,x:f('X'),z:f('Z'),tx:f('TX'),tz:f('TZ'),w:f('y')};q.s=[-1,1].map(e=>shore(q,e));R.push(q)}
 {const lap=(q,k)=>({...q,h:1,lap:1,x:q.x+q.tx*k,z:q.z+q.tz*k});R.unshift(lap(R[0],-1.5));R.push(lap(R.at(-1),1.5))}      // 两头各多铺 1.5 m，压在粗格子下面
 const easy=[0,1].map(e=>R.map((q,k)=>.5*q.s[e]+.25*(R[k-1]||q).s[e]+.25*(R[k+1]||q).s[e]));r.rim=[new Map(),new Map()];
 R.forEach((q,k)=>{const L=ladder(easy[0][k]).reverse().map(v=>-v),off=[...L,0,...ladder(easy[1][k])];if(!q.h)for(const e of [0,1])r.rim[e].set(q.i,easy[e][k]);const tail=min(q.i+q.h-r.from,r.end-q.i-q.h);for(const d of off){const a=q.x-q.tz*d,b=q.z+q.tx*d,f=seam(a,b),w=easy[+(d>0)][k],e=q.lap?1:max(sm(f-1.2,f,abs(d)),(1-sm(5.8,9,tail))*sm(w+.8,w+2.4,abs(d))),y=heightAt(a,b);P.push(a,e?mix(y,coarse(a,b)-.002-(abs(d)>26||q.lap?.08:0),e):y,b);U.push(d)}});      // 河的两头，水边以外最后几米也接回粗格子的高度
 {const m=life.bank=snowSheet(P,U.length/R.length,'河岸细雪面'),q=m.geometry.attributes.ground,nn=m.geometry.attributes.normal;for(let i=0;i<q.count;i++){const x=P[3*i],z=P[3*i+2],o=onBridge(x,z,.15),f=seam(x,z),e=sm(f-2.4,f+.1,abs(U[i]));if(e){const c=[0,1,2].map(j=>coarse(x,z,tg.attributes.normal,j)),v=new V(mix(nn.getX(i),c[0],e),mix(nn.getY(i),c[1],e),mix(nn.getZ(i),c[2],e)).normalize();nn.setXYZ(i,v.x,v.y,v.z)}if(o){const d=(x-o.a[0])*o.tx+(z-o.a[1])*o.tz;if(d>-.4&&d<o.L+.4&&o.y(clamp(d,0,o.L))-P[3*i+1]>.45)q.setX(i,2.4)}}}
 // 粗网格里整块落在这条带子内的三角形不再画
 const g=terrain.geometry,p=g.attributes.position,src=g.index.array,hid=k=>{const x=p.getX(k),z=p.getZ(k);if(riverGap(x,z)>24.4)return false;const s=riverS(x,z);return s>r.from+.3&&s<r.end-.3};
 const flag=new Uint8Array(p.count);for(let k=0;k<p.count;k++){const x=p.getX(k),z=p.getZ(k);if(x>-64&&x<154&&z>-331&&z<-74&&hid(k))flag[k]=1}
 let used=0;
 for(let i=0;i<src.length;i+=3){
  const a=src[i],b=src[i+1],c=src[i+2];
  if(!(flag[a]&&flag[b]&&flag[c])){src[used++]=a;src[used++]=b;src[used++]=c}
 }
 hill.cut=flag;g.setIndex(new T.BufferAttribute(src.subarray(0,used),1))
}
// ---- 河面 ----
function riverWater(){
 const r=life.river,R=lifeRng(9137),rocks=life.rocks=[];
 for(let i=r.from+3;i<r.end-3;i++){const busy=.5+.5*Math.sin(i*.071+1.2)*Math.sin(i*.023+.4);if(R()>.10+.34*busy)continue;const mid=R()<.26,d=(R()<.5?-1:1)*(mid?R()*2.6:3.1+R()*2.7),x=r.X[i]-r.TZ[i]*d,z=r.Z[i]+r.TX[i]*d;if(heightAt(x,z)>r.y[i]-.04)continue;const s=(mid?.26:.32)+.62*R()**2.2;rocks.push({x,z,y:r.y[i]-(.16+.22*R())*s,s,a:R()*6.283,k:R()<.55?'石甲':'石乙',i,d,tint:.62+.34*R()})}
 const edge=[-1,1].map(e=>{const o=[];for(let i=0;i<r.n;i++){o.push(r.rim[e<0?0:1].get(i)??0)}return o});
 const P=[],A=[],B=[],I=[],C=33;let row=0;
 for(let i=r.from;i<=r.end;i++,row++){const near=rocks.filter(q=>abs(q.i-i)<9);for(let c=0;c<C;c++){const f=c/(C-1)*2-1,d=8.6*f,x=r.X[i]-r.TZ[i]*d,z=r.Z[i]+r.TX[i]*d;let foam=0;for(const q of near){const a=i-q.i,b=d-q.d,l=.55*q.s+.12;foam+=Math.exp(-(((hypot(a,b)-l)/.16)**2))*.9;if(a>0)foam+=.8*q.s*Math.exp(-a/(2.2+3*q.s))*Math.exp(-((b/(.18+.10*a+.3*q.s))**2))}
   P.push(x,r.y[i],z);A.push(r.S[i],d);B.push(min(edge[0][i]+d,edge[1][i]-d),min(1.4,foam));if(row&&c){const k=row*C+c;I.push(k-C-1,k-C,k-1,k-C,k,k-1)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('flow',new T.BufferAttribute(new Float32Array(A),2));g.setAttribute('bed',new T.BufferAttribute(new Float32Array(B),2));g.setIndex(I);
 const w=new T.ShaderMaterial({fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...u},vertexShader:`attribute vec2 flow,bed;varying vec2 fl,bd;varying vec3 at;
#include <fog_pars_vertex>
void main(){fl=flow;bd=bed;at=position;vec4 mvPosition=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:valleyConst()+`varying vec2 fl,bd;varying vec3 at;uniform vec3 sunDir,groundShade,snowTint;uniform float tm,haze,night,sunny,warm;uniform sampler2D snowGrain;
#include <fog_pars_fragment>
vec3 skyAt(vec3 d){float y=max(d.y,0.),g=max(dot(d,sunDir),0.),air=1./(y+.075+.12*exp(-y*22.));vec3 c=(1.-exp(-vec3(.052,.118,.288)*air))*vec3(.96,.99,1.10);c=mix(c,vec3(.70,.80,.92),.62*exp(-y*6.5));return mix(c,vec3(.62,.66,.72),haze*.8)+vec3(1.,.93,.80)*.05*pow(g,5.)*(1.-haze);}
void main(){
 float dist=distance(at,cameraPosition),near=1.-smoothstep(10.,45.,dist);vec2 a=fl;float bend=.35*sin(a.x*.13)+.2*sin(a.x*.31+1.);a.y+=bend*.4;
 float t=tm*1.05;vec4 n1=texture2D(snowGrain,vec2((a.x-t*1.15)*.034,a.y*.075+.13)),n2=texture2D(snowGrain,vec2((a.x-t*.92)*.071+.3,a.y*.135+.6)),n3=texture2D(snowGrain,vec2((a.x-t*1.3)*.21,a.y*.37)),n0=texture2D(snowGrain,vec2((a.x-t*.6)*.012+.7,a.y*.030+.2));
 float rapid=smoothstep(.44,.62,texture2D(snowGrain,vec2(a.x*.0042,.37)).b);                                                                     // 有的河段浅而急
 vec2 s=(n1.xy-.5)*.20+(n2.xy-.5)*(.17+.17*rapid)+(n3.xy-.5)*.12*near;vec3 N=normalize(vec3(s.x,1.,s.y)),V=normalize(cameraPosition-at),Rf=reflect(-V,N);Rf.y=abs(Rf.y);
 float fres=.022+.978*pow(1.-clamp(dot(N,V),0.,1.),5.);
 vec3 bank=mix(groundShade,snowTint,.42);bank*=bank;float low=1.-smoothstep(.0,.62,Rf.y+(n2.b-.5)*.10);vec3 refl=mix(skyAt(Rf),bank*.55,low*.8);                        // 低角度映出对岸的雪和林带
 float deep=bd.x+(n0.b-.5)*1.6,shoal=1.-smoothstep(.5,2.7,deep);
 float peb=texture2D(snowGrain,at.xz*.36+.2).b*.65+texture2D(snowGrain,at.xz*.93).b*.35;vec3 bedC=mix(vec3(.013,.022,.021),mix(vec3(.050,.052,.044),vec3(.120,.112,.092),smoothstep(.40,.62,peb)),shoal*(.55+.35*near));
 vec3 c=mix(bedC*(1.+.5*(n1.b-.5)),refl,fres);
 float n4=texture2D(snowGrain,vec2((a.x-t*1.25)*.52,a.y*.78)).b,lace=mix(.60,1.3*smoothstep(.40,.68,n3.b*.55+n4*.45),near),streak=texture2D(snowGrain,vec2((a.x-t*1.2)*.026,a.y*.24)).b*.55+n2.b*.45,crest=smoothstep(.575,.72,streak+.05*rapid)*(.03+.46*rapid)*lace,foam=clamp(bd.y*smoothstep(.40,.60,n2.b*.5+n3.b*.3+n4*.2+.10*bd.y)+crest,0.,1.);
 vec3 white=mix(groundShade,snowTint,.70);white*=white;c=mix(c,white*.84,foam*.78);
 vec4 ia=texture2D(snowGrain,at.xz*.055+.4),ib=texture2D(snowGrain,at.xz*.31);float rim=bd.x+1.5*(ia.b-.5)+.42*(ib.b-.5),ice=1.-smoothstep(.10,.20,rim);
 c*=1.-.45*(1.-smoothstep(.15,.62,rim));vec3 iceC=white*(.80+.34*(ib.b-.35)+.16*(ia.b-.5))*mix(vec3(.80,.92,1.02),vec3(1.),smoothstep(.18,-.35,rim));c=mix(c,iceC,ice);            // 水边一圈薄冰和雪泥
 c+=vec3(1.,.95,.85)*pow(max(dot(Rf,sunDir),0.),380.)*1.8*sunny*(1.-ice)*(1.-haze);
 gl_FragColor=vec4(valleyAir(c*mix(1.,.34,night),dist),1.);
#include <fog_fragment>
}`});
 const m=new T.Mesh(g,w);m.name='河面';g.computeBoundingSphere();scene.add(m)
}
// 三角形绕向与顶点法线对齐（双面材质按绕向翻法线，反了会发黑）
function windRight(P,N,I){for(let i=0;i<I.length;i+=3){const a=3*I[i],b=3*I[i+1],c=3*I[i+2],x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u1=P[c]-P[a],v1=P[c+1]-P[a+1],w1=P[c+2]-P[a+2],d=(y*w1-z*v1)*(N[a]+N[b]+N[c])+(z*u1-x*w1)*(N[a+1]+N[b+1]+N[c+1])+(x*v1-y*u1)*(N[a+2]+N[b+2]+N[c+2]);if(d<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}return I}
// ---- 旧脚印、雪橇印、车辙：先排好位置，走近时画进脚印图 ----
const markKey=(x,z)=>floor(x/8)+','+floor(z/8);
function mark(x,z,a,k,leg,f){const key=markKey(x,z),l=life.marks.get(key);const m=[x,z,a,k,leg,f];l?l.push(m):life.marks.set(key,[m])}
function along(L,s){let i=clamp(floor(s/L.len*(L.n-1)),0,L.n-2);while(i<L.n-2&&L.S[i+1]<s)i++;while(i>0&&L.S[i]>s)i--;const t=(s-L.S[i])/(L.S[i+1]-L.S[i]);return [mix(L.X[i],L.X[i+1],t),mix(L.Z[i],L.Z[i+1],t),mix(L.TX[i],L.TX[i+1],t),mix(L.TZ[i],L.TZ[i+1],t)]}
function stroll(p,R,f=.8,step=.66){                                                                    // 沿折线走一趟，留下左右脚印
 const L=denseLine(p,.4,2);let leg=R()<.5?-1:1;for(let s=.2+R()*.5;s<L.len-.1;s+=step*(.9+.2*R())){const [x,z,tx,tz]=along(L,s),e=leg*(.105+.03*R());mark(x-tz*e,z+tx*e,atan2(-tx,-tz)+leg*(.10+.10*R()),0,leg,f*(.75+.25*R()));leg=-leg}
}
function lifeTracks(){
 const R=lifeRng(5521),[road,foot]=lanes,shift=(L,a,b,u,w)=>{const o=[];const q=R()*6;for(let s=a;;s+=(b>a?3:-3)){const e=b>a?min(s,b):max(s,b),[x,z,tx,tz]=along(L,clamp(e,0,L.len)),d=u+w*Math.sin(e*.19+q)+.08*(R()-.5);o.push([x-tz*d,z+tx*d]);if(e===b)break}return o};
 for(let i=0;i<13;i++)stroll(i%2?shift(foot,0,foot.len,(R()-.5)*.9,.16):shift(foot,foot.len,0,(R()-.5)*.9,.16),R,.45+.45*R());
 for(let i=0;i<4;i++)stroll(i%2?shift(road,0,road.len*.8,(i<2?-1.2:1.25),.10):shift(road,road.len*.8,0,(i<2?-1.2:1.25),.10),R,.4+.3*R());
 for(const [u,a,b,f] of [[.05,0,1,.95],[-.16,0,1,.7],[.22,0,.93,.55]])for(let s=a*road.len;s<b*road.len;s+=.42){const [x,z,tx,tz]=along(road,s),d=u+.10*Math.sin(s*.13+u*9);mark(x-tz*d,z+tx*d,atan2(-tx,-tz),2,0,f)}
 for(let s=8;s<foot.len*.62;s+=.34){const [x,z,tx,tz]=along(foot,s),d=.30+.14*Math.sin(s*.11);mark(x-tz*d,z+tx*d,atan2(-tx,-tz),1,0,.7)}                               // 雪橇
 for(const o of bridges){bridgeLine(o);const f=(u,g)=>[-3,o.L*.3,o.L*.7,o.L+3.5].map(d=>{const [x,z]=o.at(d);return [x-o.tz*(u+g*Math.sin(d)),z+o.tx*(u+g*Math.sin(d))]});for(let i=0;i<(o.half>2.6?4:8);i++){const p=f((R()-.5)*o.half*1.5,.15);stroll(i%2?p:p.reverse(),R,.35+.4*R())}
  if(o.half>2.6)for(const [u,g] of [[-.09,.9],[.26,.7],[-.31,.5]])for(let d=-1;d<o.L+4.2;d+=.42){const [x,z]=o.at(d);mark(x-o.tz*u,z+o.tx*u,atan2(-o.tx,-o.tz),2,0,g*(1-sm(o.L+1,o.L+4.6,d)))}}      // 三道车辙与车道上的对齐，上了雪坡渐渐看不见
 for(const [p,n] of life.trips||[])for(let i=0;i<n;i++){const q=p.map(a=>[a[0]+(R()-.5)*.3,a[1]+(R()-.5)*.3]);stroll(i%2?q.reverse():q,R,.5+.35*R())}
}
function lifeMarks(o){                                                                                 // updateTrail 重画脚印图时先画这些
 for(let i=floor((o.x-12)/8);i<=floor((o.x+12)/8);i++)for(let j=floor((o.y-12)/8);j<=floor((o.y+12)/8);j++)for(const [x,z,a,k,leg,f] of life.marks.get(i+','+j)||[]){footStrength=f;if(!k){press(x,z,a,leg,.6,false);continue}
  if(abs(x-o.x)>10.7||abs(z-o.y)>10.7)continue;const c=trace;c.save();c.translate(((x-o.x)/field+.5)*res,((z-o.y)/field+.5)*res);c.rotate(-a);c.scale(unit,unit);
  if(k===1){c.globalAlpha=f*.8;for(const e of [-.19,.19]){c.fillStyle='#2a0c3c';c.fillRect(e-.035,-.18,.07,.36);c.fillStyle='#8c2606';c.fillRect(e-.018,-.18,.036,.36)}}
  else{c.globalAlpha=f*.85;for(const e of [-.74,.74]){c.fillStyle='#250b34';c.fillRect(e-.15,-.22,.30,.44);c.fillStyle='#7d2305';c.fillRect(e-.115,-.22,.23,.44);c.fillStyle='#4a1503';for(let b=0;b<6;b++){c.fillRect(e-.10+(b%2)*.105,-.22+b*.073,.095,.030)}}}
  c.restore()}
 footStrength=1
}
// 道路大图：踩实的路面、边缘的阴影，远看也认得出这条路
function paintLanes(k,soft){
 const R=lifeRng(771);k.save();k.lineCap='round';k.lineJoin='round';
 for(const L of lanes){const o=bridgeLine(bridges[lanes.indexOf(L)]),far=o.at(o.L+6),near=o.at(o.L-1),line=(u,w,c0)=>{const col=k.createLinearGradient(...far,...near);col.addColorStop(0,c0.replace(/[\d.]+\)$/,'0)'));col.addColorStop(1,c0);k.beginPath();for(let d=o.L+6;d>1;d-=.5){const [x,z]=o.at(d);k.lineTo(x+o.tz*u,z-o.tx*u)}for(let i=0;i<L.n;i+=2){const d=u+.05*Math.sin(L.S[i]*.7+u*5);k.lineTo(L.X[i]-L.TZ[i]*d,L.Z[i]+L.TX[i]*d)}k.lineWidth=w;k.strokeStyle=col;k.stroke()},wide=L.half>1.3;
  line(0,2*L.half,'rgba(255,0,0,.34)');line(0,1.5*L.half,'rgba(255,0,0,.26)');for(const e of [-1,1])line(e*(L.half+.10),.16,'rgba(0,255,0,.07)');
  if(wide)for(const e of [-.74,.74]){line(e,.34,'rgba(255,0,0,.40)');line(e+.03,.17,'rgba(0,255,0,.10)')}
  for(let i=0;i<L.len*7;i++){const [x,z,tx,tz]=along(L,R()*L.len),d=(R()+R()-1)*L.half*1.05;soft(x-tz*d,z+tx*d,.10+R()*.26,.16+R()*.42,.10+.24*R(),R()<.86?'255,0,0':'0,255,0',atan2(tx,tz))}}
 for(const [p,n] of life.trips||[]){k.beginPath();p.forEach(q=>k.lineTo(q[0],q[1]));k.lineWidth=.42;k.strokeStyle='rgba(255,0,0,.20)';k.stroke()}
 for(const [x,z,a,b,r] of life.worn||[])soft(x,z,a,b,.5,'255,0,0',r||0);
 for(const [x,z,a,,s] of life.cars||[]){k.save();k.translate(x,z);k.rotate(-a);k.fillStyle='rgba(0,255,0,.23)';for(let i=0;i<8;i++){const g=.30-.085*i,w=.80*s+g,l=2.10*s+g,r=.34+g*.5;k.beginPath();k.moveTo(-w+r,-l);k.arcTo(w,-l,w,l,r);k.arcTo(w,l,-w,l,r);k.arcTo(-w,l,-w,-l,r);k.arcTo(-w,-l,w,-l,r);k.closePath();k.fill()}k.restore()}                              // 车底不见天光
 for(const [x,z,a,b,r] of life.shade||[]){soft(x,z,a*1.25,b*1.25,.42,'0,255,0',r||0);soft(x,z,a*.8,b*.8,.30,'0,255,0',r||0)}
 k.restore()
}
// ---- 道具：CC0 模型（盖布的车、桌椅、桶、梯……）加自制的木柴、路牌、雪板架、栅栏、雪堆；同一张贴图，按地点合并 ----
async function loadProps(){
 const D=window.PROPS,z=unpack.bytes(await D.bin);const b=(await unpack.inflate(z,D.size)).buffer,kit=life.kit={};
 const open=e=>{const q=new Uint16Array(b,e.p,3*e.n),v=new Int8Array(b,e.v,4*e.n),P=new Float32Array(3*e.n),N=new Float32Array(3*e.n);for(let i=0;i<e.n;i++)for(let j=0;j<3;j++){P[3*i+j]=e.lo[j]+q[3*i+j]*e.s[j];N[3*i+j]=v[4*i+j]/127}const t=e.t===undefined?null:new Uint16Array(b,e.t,2*e.n);return {P,N,U:t&&Float32Array.from(t,k=>k/65535),K:e.k===undefined?null:new Uint8Array(b,e.k,2*e.n),I:new Uint16Array(b,e.i,e.m)}};
 for(const [k,e] of Object.entries(D.item))kit[k]={body:open(e.body),snow:e.snow&&open(e.snow),hull:e.hull,lo:e.lo,hi:e.hi,wheel:e.wheel};
 const pic=async(src,srgb)=>{const im=new Image();im.src=await src;await im.decode();const t=new T.Texture(im);t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=touch?4:8;t.needsUpdate=true;t.userData.lechFullUpload=true;renderer.initTexture(t);return t};
 const mat=life.mat=new T.MeshStandardMaterial({map:await pic(D.tex,true),normalMap:await pic(D.nor,false),vertexColors:true,roughness:.80,metalness:0});lechWallMaterial(mat,0,0);
 life.snow=new T.MeshStandardMaterial({vertexColors:true,roughness:1});lechSnowMaterial(life.snow);D.bin=D.tex=D.nor=null
}
const lifeBag=name=>life.groups.find(g=>g.name===name)||(life.groups.push({name,hard:{P:[],N:[],U:[],K:[],I:[]},soft:{P:[],N:[],K:[],I:[]}}),life.groups.at(-1));
const TILE=(c,r,u,v)=>[(c+clamp(u,.004,.996))/4,(r+clamp(v,.004,.996))/5],SW=i=>[[(3+(i%4+.5)/4)/4,(4+(floor(i/4)+.5)/4)/5]];          // SW：纯色格
function lifeStamp(bag,e,M,tint=[1,1,1],ground=null){
 const n=new T.Matrix3().getNormalMatrix(M),p=new V(),q=new V();for(const [src,to] of [[e.body,bag.hard],[e.snow,bag.soft]]){if(!src)continue;const k=to.P.length/3,m=src.P.length/3;
  for(let i=0;i<m;i++){p.fromArray(src.P,3*i).applyMatrix4(M);q.fromArray(src.N,3*i).applyMatrix3(n).normalize();to.P.push(p.x,p.y,p.z);to.N.push(q.x,q.y,q.z);const o=(ground===null?1:.62+.38*sm(0,.34,p.y-ground))*(src.K?src.K[2*i+1]/255:1),w=src.K?src.K[2*i]/255:1;if(src.U){to.U.push(src.U[2*i],src.U[2*i+1]);for(const t of tint)to.K.push(mix(1,t,w)*o)}else for(let j=0;j<3;j++)to.K.push(src.K?src.K[2*i+1]/255:1)}
  for(const i of src.I)to.I.push(k+i)}
}
function lifeFace(bag,pts,uvs,col=[1,1,1],soft=false){                                                   // 一块平面多边形（逆时针朝外）
 const to=soft?bag.soft:bag.hard,k=to.P.length/3,n=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();pts.forEach((p,i)=>{to.P.push(p.x,p.y,p.z);to.N.push(n.x,n.y,n.z);to.K.push(...col);if(!soft){const q=uvs.length===1?uvs[0]:uvs[i];to.U.push(q[0],q[1])}});for(let i=2;i<pts.length;i++)to.I.push(k,k+i-1,k+i)
}
function lifeBar(bag,a,b,w,h,o={}){                                                                     // 方木：长边沿木纹取旧木板贴图；o.sw 给纯色
 const q=barCorners(a,b,w,h),A=q.slice(0,4),B=q.slice(4),L=a.distanceTo(b),R=life.R,u0=R()*max(0,1-L/4.08),v0=R()*.8,col=(o.col||[1,1,1]).map(v=>v*(.86+.28*R())),uv=o.sw!==undefined?()=>SW(o.sw):i=>{const s=(i%2?h:w)/1.03;return [TILE(1,4,u0,v0),TILE(1,4,u0,v0+s),TILE(1,4,u0+min(1,L/4.08),v0+s),TILE(1,4,u0+min(1,L/4.08),v0)]};
 for(let i=0;i<4;i++){const j=(i+1)%4;lifeFace(bag,[A[i],A[j],B[j],B[i]],uv(i),col)}const e=o.sw!==undefined?SW(o.sw):[TILE(0,4,.35,.35),TILE(0,4,.65,.35),TILE(0,4,.65,.65),TILE(0,4,.35,.65)];lifeFace(bag,[A[3],A[2],A[1],A[0]],e,col);lifeFace(bag,[B[0],B[1],B[2],B[3]],e,col)
}
function lifeRod(bag,pts,r,sw,n=7,col=[1,1,1]){
 const to=bag.hard,k0=to.P.length/3,X=new V(),Y=new V();pts.forEach((p,j)=>{const t=(pts[j+1]||p).clone().sub(pts[j-1]||p).normalize();X.set(0,1,0);if(abs(t.y)>.9)X.set(1,0,0);X.cross(t).normalize();Y.crossVectors(t,X);const rr=Array.isArray(r)?r[j]:r;for(let i=0;i<=n;i++){const a=i/n*2*PI,c=cos(a),s=Math.sin(a),v=X.clone().multiplyScalar(c).addScaledVector(Y,s);to.P.push(p.x+v.x*rr,p.y+v.y*rr,p.z+v.z*rr);to.N.push(v.x,v.y,v.z);to.U.push(...SW(sw)[0]);to.K.push(...col);if(j&&i){const d=k0+j*(n+1)+i;to.I.push(d-n-2,d-n-1,d-1,d-n-1,d,d-1)}}})
}
// 去皮圆木：旧木纹贴图，粗细和走向略有起伏，贴图接缝藏在底下
function lifePole(bag,a,b,r,col,s=0){
 const to=bag.hard,k0=to.P.length/3,L=a.distanceTo(b),t=b.clone().sub(a).normalize(),X=new V(-t.z,0,t.x).normalize(),Y=new V().crossVectors(X,t);if(Y.y<0)Y.negate();
 const m=max(2,Math.ceil(L/.4)),n=8,l=min(1,L/4.08),u0=treeHash(s,1.7,3)*(1-l),v0=treeHash(s,2.9,4)*.7,w=.86+.28*treeHash(s,4.3,5);
 for(let j=0;j<=m;j++){const f=j/m,e=4*f*(1-f),c=a.clone().lerp(b,f).addScaledVector(X,.010*e*Math.sin(f*7+s)).addScaledVector(Y,-.010*e),q=r*(1+.07*Math.sin(f*9+s*3)+.10*(f-.5));
  for(let i=0;i<=n;i++){const g=(i/n*2-.5)*PI,v=X.clone().multiplyScalar(cos(g)).addScaledVector(Y,Math.sin(g));to.P.push(c.x+v.x*q,c.y+v.y*q,c.z+v.z*q);to.N.push(v.x,v.y,v.z);to.U.push(...TILE(1,4,u0+f*l,v0+i/n*.22));to.K.push(col[0]*w,col[1]*w,col[2]*w);if(j&&i){const d=k0+j*(n+1)+i;to.I.push(d-n-2,d-n-1,d-1,d-n-1,d,d-1)}}}
}
// 雪枕：横放在木条、柴垛、长凳上的一层雪，四边圆收，厚薄不匀；细长的一条，两头陡收
function lifePillow(bag,c,ax,ay,w,d,t,sag=0){
 const R=life.R,nx=max(3,Math.ceil(w/.11)),nz=max(3,Math.ceil(d/.055)),to=bag.soft,k=to.P.length/3,ph=R()*9,pw=d<.16&&w>.5?20:5,up=new V().crossVectors(ay,ax).normalize(),pt=[];if(up.y<0)up.negate();
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const a=i/nx*2-1,u=a*(1.5-.5*a*a),v=j/nz*2-1,e=(1-abs(u)**pw)*(1-abs(v)**4),h=t*sqrt(max(0,e))*(.80+.20*Math.sin(u*w*4.1+ph)+.12*Math.sin(v*9+u*w*9+ph*2)),bulge=1+.035*(1-abs(u))*sqrt(max(0,e));pt.push(c.clone().addScaledVector(ax,u*w/2).addScaledVector(ay,v*d/2*bulge).addScaledVector(up,h-.012).add(new V(0,-sag*(1-e)*.6,0)))}
 pt.forEach((p,q)=>{const i=q%(nx+1),j=floor(q/(nx+1)),a=pt[j*(nx+1)+max(0,i-1)],b=pt[j*(nx+1)+min(nx,i+1)],e=pt[max(0,j-1)*(nx+1)+i],f=pt[min(nz,j+1)*(nx+1)+i],n=b.clone().sub(a).cross(f.clone().sub(e)).normalize();if(n.dot(up)<0)n.negate();to.P.push(p.x,p.y,p.z);to.N.push(n.x,n.y,n.z);to.K.push(1,1,1);if(i&&j){const d=k+q;to.I.push(d-nx-2,d-nx-1,d-1,d-nx-1,d,d-1)}})
}
const hullOf=pts=>life.hulls.push(pts.flatMap(p=>[p.x,p.y,p.z]));
const boxHull=(M,x0,y0,z0,x1,y1,z1)=>hullOf([x0,x1].flatMap(x=>[y0,y1].flatMap(y=>[z0,z1].map(z=>new V(x,y,z).applyMatrix4(M)))));
// 落地：按四角地面拟合倾斜；upright 只取高度
function lifeSeat(x,z,yaw,w=.4,d=.4,o={}){
 const c=cos(yaw),s=Math.sin(yaw),X=new V(c,0,-s),Z=new V(s,0,c),h=(a,b)=>heightAt(x+X.x*a+Z.x*b,z+X.z*a+Z.z*b),q=[h(-w,-d),h(w,-d),h(-w,d),h(w,d)],y=o.upright?min(...q):(q[0]+q[1]+q[2]+q[3])/4,M=new T.Matrix4();
 if(!o.upright){X.y=(q[1]+q[3]-q[0]-q[2])/(4*w);Z.y=(q[2]+q[3]-q[0]-q[1])/(4*d);X.normalize();const Y=new V().crossVectors(Z,X).normalize();Z.crossVectors(X,Y);M.makeBasis(X,Y,Z)}else M.makeBasis(X,new V(0,1,0),Z);
 if(o.lean)M.multiply(new T.Matrix4().makeRotationX(o.lean));if(o.roll)M.multiply(new T.Matrix4().makeRotationZ(o.roll));const S=o.scale||1;M.scale(new V(S,S,S));M.setPosition(x,y+(o.lift||0),z);return M
}
function lifeProp(bag,name,x,z,yaw,o={}){
 const e=life.kit[name],hw=(e.hi[0]-e.lo[0])*.36,hd=(e.hi[2]-e.lo[2])*.36,M=o.M||lifeSeat(x,z,yaw,hw,hd,o);lifeStamp(bag,o.bare?{body:e.body}:e,M,o.tint,o.M?null:heightAt(x,z));if(!o.ghost)for(const h of e.hull)hullOf(h.map(p=>new V(...p).applyMatrix4(M)));return M
}
// 雪堆：铲车和雪铲一趟趟推出来的。几铲高低错开，朝路的一面陡、背面缓；面上是大小不一、棱面分明的雪块，背风处和顶上又落过一层新雪，埋掉一部分棱角；坡脚散着碎块。
// 画出来的面就是能踩、能撞的面（同一份三角网）。用自己的随机数，不牵动其他摆件
const blockAt=(x,z,q,sd)=>{                                                                             // 碎块：每块一个随机的高低和倾斜；第二个数是离缝多远
 const a=x/q,b=z/q,i0=floor(a),j0=floor(b);let d1=9,d2=9,v=0;for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){const h=k=>treeHash(i*1.37+sd,j*1.71-sd,k),dx=a-i-.1-.8*h(1),dz=b-j-.1-.8*h(2),t=h(3)*3.14,c=cos(t),s=Math.sin(t),u=(dx*c+dz*s)*1.25,w=(dz*c-dx*s)*.86,d=u*u+w*w;if(d<d1){d2=d1;d1=d;v=(h(4)-.5)*1.5+(h(5)-.5)*2.2*dx+(h(6)-.5)*2.2*dz}else if(d<d2)d2=d}
 return [v,sqrt(d2)-sqrt(d1)]
};
const chunkBase=[1,2].map(n=>{const at=[],F=[],m=new Map(),id=p=>{const k=p.join();if(!m.has(k)){m.set(k,at.length);at.push(p)}return m.get(k)};
 for(const [a,b,c] of [[0,1,2],[1,2,0],[2,0,1]])for(const s of [-1,1])for(let i=0;i<n;i++)for(let j=0;j<n;j++){const q=(u,v)=>{const p=[0,0,0];p[a]=2*u/n-1;p[b]=2*v/n-1;p[c]=s;return id(p)},A=q(i,j),B=q(i+1,j),C=q(i+1,j+1),D=q(i,j+1);s>0?F.push(A,B,C,A,C,D):F.push(A,C,B,A,D,C)}return {at,F}});
// 一块断开的雪：长宽高不等，随机削出几个断面，棱角略磨圆
function snowChunk(o,x,y,z,r,R){
 const {at,F}=chunkBase[r>.055?1:0],E=new T.Euler(R()*.9-.45,R()*6.28,R()*.9-.45),S=new V(1,.42+.32*R(),.58+.34*R()),cut=Array.from({length:4},()=>{const n=new V(R()-.5,R()-.5,R()-.5).normalize();return [n,.62+.34*R()]}),q=at.map(p=>{const v=new V(...p),l=v.length();v.multiplyScalar(.60+.46/l);v.x+=.22*(R()-.5);v.y+=.22*(R()-.5);v.z+=.22*(R()-.5);for(const [n,d] of cut){const k=v.dot(n)-d;if(k>0)v.addScaledVector(n,-k)}return v.multiply(S).multiplyScalar(r).applyEuler(E).add(new V(x,y,z))});
 const N=q.map(()=>new V()),flat=[];for(let i=0;i<F.length;i+=3){const m=q[F[i+1]].clone().sub(q[F[i]]).cross(q[F[i+2]].clone().sub(q[F[i]]));for(let k=0;k<3;k++)N[F[i+k]].add(m);flat.push(m.normalize())}N.forEach(v=>v.normalize());
 for(let i=0;i<F.length;i+=3){const k=o.P.length/3;for(let j=0;j<3;j++){const p=q[F[i+j]],w=flat[i/3].clone().addScaledVector(N[F[i+j]],.7).normalize();o.P.push(p.x,p.y,p.z);o.N.push(w.x,w.y,w.z);o.S.push(.42*sm(.5*r,-.5*r,p.y-y))}o.I.push(k,k+1,k+2)}
}
function lifeHeap(bag,x,z,a,b,h,yaw,blocks=14,solid=true){
 for(let i=0;i<1+10*blocks;i++)life.R();
 const R=life.R2||=lifeRng(5127),ph=R()*40,c=cos(yaw),s=Math.sin(yaw),big=max(a,b),fit=min(1,big/1.5),q1=.20+.17*fit,q2=.085+.065*fit,A1=.42*q1*min(1,h*1.7),A2=.40*q2*min(1,h*2),M=[];
 let fx=0,fz=0,near=9;for(const L of lanes)for(let t=0;t<=L.len;t+=1){const [px,pz]=along(L,t),d=hypot(px-x,pz-z);if(d<near){near=d;fx=(px-x)/d;fz=(pz-z)/d}}      // 朝路的方向
 for(let i=0,n=big>2.4?8:big>1.1?6:4;i<n;i++){const t=6.28*(i+R())/n,r=i?.26+.40*R():.10*R();M.push([r*cos(t),r*Math.sin(t),i?.40+.26*R():.74,i?.42+.44*R():1,.6+.5*R()])}
 const body=(X,Z)=>{let dx=X-x,dz=Z-z;const w=dx*fx+dz*fz,k=w>0?.20:-.10;dx+=fx*w*k;dz+=fz*w*k;const e=.16*min(1,.6+.3*big);dx+=e*snowTemp(X*.8+ph,Z*.8)+.07*fit*snowTemp(X*2.3,Z*2.3-ph);dz+=e*snowTemp(X*.8-7,Z*.8+ph)+.07*fit*snowTemp(X*2.3+ph,Z*2.3);
  const u=(dx*c-dz*s)/a,v=(dx*s+dz*c)/b;let t=0;for(const [p,q,r,g,m] of M){const d=((u-p)**2+((v-q)*m**.3)**2)/(r*r);if(d<1.07)t+=(g*max(0,1.06-sqrt(d+.055))/.8255)**4}return t**.25};
 let top=0;for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++)top=max(top,body(x+(i*a*c+j*b*s)/14,z+(j*b*c-i*a*s)/14));
 const at=(X,Z)=>{                                                                                      // [离地高, 缝里的暗]
  const e=body(X,Z)/top;if(e<=0)return [0,0];const H=h*e,m=sm(.02,.22,H),soft=sm(-.25,.55,snowTemp(X*.62+ph,Z*.62-ph)+.55*sm(.62,.98,e)-.30*((X-x)*fx+(Z-z)*fz)/b),open=m*(1-.82*soft),[v1,g1]=blockAt(X+.05*snowTemp(X*4,Z*4),Z,q1,ph),[v2,g2]=blockAt(X,Z+.02*snowTemp(X*9,Z*9),q2,ph+31),k1=ex1(g1/.13),k2=ex1(g2/.16);
  return [max(0,H+open*(A1*(v1-.75*k1)+A2*(v2-.6*k2))+m*(.022*snowTemp(X*1.9,Z*1.9+ph)+.007*snowTemp(X*7,Z*7))),open*(.62*k1+.34*k2)+.16*(1-m)]
 };
 const st=big>2.4?.062:big>1.2?.052:.044,W=1.34*hypot(a,b)>1.5*big?1.5*big:1.34*hypot(a,b),n=Math.ceil(2*W/st),P=[],S=[],I=[],Q=new Int32Array((n+1)*(n+1)).fill(-1),up=new Float32Array((n+1)*(n+1)),sh=new Float32Array((n+1)*(n+1));
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const [y,w]=at(x-W+i*st,z-W+j*st);up[j*(n+1)+i]=y;sh[j*(n+1)+i]=w}
 const put=(i,j)=>{const k=j*(n+1)+i;if(Q[k]<0){const X=x-W+i*st,Z=z-W+j*st;Q[k]=P.length/3;P.push(X,heightAt(X,Z)+up[k]-.045*(1-sm(0,.03,up[k])),Z);S.push(sh[k])}return Q[k]};
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;if(max(up[k],up[k+1],up[k+n+1],up[k+n+2])<.002)continue;const A=put(i,j),B=put(i+1,j),C=put(i+1,j+1),D=put(i,j+1);abs(up[k]-up[k+n+2])<abs(up[k+1]-up[k+n+1])?I.push(A,C,B,A,D,C):I.push(A,D,B,B,D,C)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setIndex(I);g.computeVertexNormals();const o={P,S,I,N:Array.from(g.attributes.normal.array)};
 // 碎块：多数是几厘米的渣，少数拳头到脸盆大；大的滚在坡脚，成片散开而不是均匀一圈
 const lean=atan2(fz,fx);for(let i=0;i<blocks*2.4;i++){const k=R(),r=(k<.70?.016+.030*R():k<.92?.046+.045*R():.09+.085*R())*min(1.25,.55+h*.6),t=lean+(R()+R()+R()-1.5)*2.6,d=(.62+.62*R()**.8+(r<.05?.25*R():0)),X=x+a*d*(cos(t)*c*c+cos(t)*s*s)*.92,Z=z+b*d*Math.sin(t)*.92,[y]=at(X,Z);snowChunk(o,X,heightAt(X,Z)+y+r*(.05+.22*R()),Z,r,R)}
 const m=o.P.length/3,set=(k,v,w)=>g.setAttribute(k,new T.BufferAttribute(v,w));g=new T.BufferGeometry();set('position',new Float32Array(o.P),3);set('normal',new Float32Array(o.N),3);set('lane',new Float32Array(3*m),3);set('snowShelter',Float32Array.from({length:2*m},(_,i)=>min(1,o.S[i>>1])),2);set('ground',new Float32Array(m).fill(x>92||z<-215?2:0),1);g.setIndex(o.I);(bag.ground||=[]).push(g);
 if(solid)(life.nets||=[]).push([o.P,o.I,x,heightAt(x,z),z])
}
const ex1=v=>Math.exp(-v*v);
// 停着的车四周的雪：下雪时车挡着，车底只有薄薄一层，车身外缘积起一圈，车轮陷在里面；旁边有从车顶滑下来的碎块。同一份面也用来踩
function carNest(bag,x,z,yaw,s){
 const R=life.R2||=lifeRng(5127),c=cos(yaw),q=Math.sin(yaw),W=life.kit['车'].wheel,ph=R()*30,st=.065,A=1.72*s,B=3.02*s,na=Math.ceil(2*A/st),nb=Math.ceil(2*B/st),P=[],S=[],I=[],up=[],O=[];
 const at=(a,b)=>{const n=snowTemp(a*1.7+ph,b*1.7),m=snowTemp(a*5-ph,b*5),i=abs(a)-.80*s,j=abs(b)-2.06*s,d=hypot(max(i,0),max(j,0))+min(max(i,j),0),far=.80+.22*n+.10*snowTemp(a*.7-ph,b*.55);let k=0;for(const w of W){const e=hypot(max(abs(a-w[0]*s)-.095,0),max(abs(b-w[2]*s)-.15,0));k=max(k,ex1(e/.12))}
  return [(.024+.012*m)*sm(far,.1,d)+(.092+.055*n+.016*m+.05*snowTemp(a*.6,b*.6+ph))*sm(-.18,.10,d)*sm(far,.12,d)+k*(.082+.02*m)*sm(far,.2,d),.95*sm(.40,-.20,d)+.3*k*k*sm(.4,.0,d)]};
 for(let j=0;j<=nb;j++)for(let i=0;i<=na;i++){const a=-A+2*A*i/na,b=-B+2*B*j/nb,[h,o]=at(a,b),X=x+c*a+q*b,Z=z-q*a+c*b;up.push(h);O.push(o);P.push(X,heightAt(X,Z)+h-.045*(1-sm(0,.03,h)),Z);S.push(min(1,o))}
 for(let j=0;j<nb;j++)for(let i=0;i<na;i++){const k=j*(na+1)+i,l=k+na+1;if(max(up[k],up[k+1],up[l],up[l+1])<.002)continue;(i+j)%2?I.push(k,l,k+1,k+1,l,l+1):I.push(k,l,l+1,k,l+1,k+1)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setIndex(I);g.computeVertexNormals();const o={P,S,I,N:Array.from(g.attributes.normal.array)};
 for(let i=0;i<16;i++){const e=R()<.5?-1:1,t=R(),r=.018+.055*R()**2,a=e*(.93+.34*R()**1.5)*s,b=(t*3.4-1.7)*s,X=x+c*a+q*b,Z=z-q*a+c*b;snowChunk(o,X,heightAt(X,Z)+at(a,b)[0]+r*.15,Z,r,R)}
 const m=o.P.length/3,set=(k,v,w)=>g.setAttribute(k,new T.BufferAttribute(v,w));g=new T.BufferGeometry();set('position',new Float32Array(o.P),3);set('normal',new Float32Array(o.N),3);set('lane',new Float32Array(3*m),3);set('snowShelter',Float32Array.from({length:2*m},(_,i)=>o.S[i>>1]),2);set('ground',new Float32Array(m).fill(x>92||z<-215?2:0),1);g.setIndex(o.I);(bag.ground||=[]).push(g);(life.nets||=[]).push([o.P,o.I,x,heightAt(x,z),z])
}
// 柴垛：两端立柱，劈柴一根根码起来，端面大小、深浅、朝向都不一样，顶上盖雪
function lifeWood(bag,x,z,yaw,len,high,deep=.38,o={}){
 const R=life.R,M=lifeSeat(x,z,yaw,len/2,deep/2),P=(u,v,d)=>new V(u,v,d).applyMatrix4(M),X=new V(1,0,0).transformDirection(M),Z=new V(0,0,1).transformDirection(M),rows=[];let y=.05;
 for(const e of [-1,1])lifeBar(bag,P(e*(len/2+.03),-.12,deep*.28*e),P(e*(len/2+.05),high+.10*R(),deep*.28*e),.07,.07,{col:[.8,.74,.68]});
 const step=.105,top=u=>high*(1-.10*Math.sin(u*2.1+1)-.07*Math.sin(u*5.3));
 for(let j=0;y<high;j++){const r0=step*(.9+.2*R());for(let u=-len/2+.05+(j%2)*step*.5;u<len/2-.03;){const r=r0*(.42+.17*R());if(y+r<top(u)){const kind=R(),n=kind<.32?9:kind<.7?5:4,t0=R()*6.28,sh=.012+.03*R(),z0=-deep/2+(R()-.5)*.05,z1=deep/2+(R()-.5)*.06,b=.80+.45*R(),warm=R(),col=[1.55*b,(1.30+.10*warm)*b,(1.02+.16*warm)*b],bark=[.62*b,.52*b,.44*b],ring=d=>Array.from({length:n},(_,i)=>{const a=t0+i/n*2*PI,k=kind<.32?1:1+(i%2?.10:-.12);return P(u+r*1.02*k*cos(a),y+r*k*Math.sin(a),d)}),A=ring(z0),B=ring(z1),cu=TILE(0,4,.5,.5),uv=Array.from({length:n},(_,i)=>{const a=t0*2+i/n*2*PI,k=kind<.32?.46:.30;return TILE(0,4,.5+k*cos(a)+(kind<.32?0:.08),.5+k*Math.sin(a))});
     lifeFace(bag,B,uv,col);lifeFace(bag,A.slice().reverse(),uv.slice().reverse(),col.map(v=>v*.8));const v0=R()*.85,u0=R()*.8;for(let i=0;i<n;i++){const k=(i+1)%n,rough=kind<.32||i<n*.4;lifeFace(bag,[A[i],A[k],B[k],B[i]],[TILE(1,4,u0,v0),TILE(1,4,u0,v0+.06),TILE(1,4,u0+.10,v0+.06),TILE(1,4,u0+.10,v0)],rough?bark:col.map(v=>v*.72))}}
    u+=r*2.02+.004}y+=step*.86}
 for(let i=0,n=Math.ceil(len/.9);i<n;i++){const u=-len/2+(i+.5)*len/n;lifePillow(bag,P(u,top(u)-.045,0),X,Z,len/n+.16,deep+.10,.17+.05*R(),.03)}
 boxHull(M,-len/2-.06,-.2,-deep/2-.03,len/2+.06,high+.06,deep/2+.03)
}
function lifeSled(bag,M){                                                                               // 木雪橇
 const P=(u,v,d)=>new V(u,v,d).applyMatrix4(M);for(const e of [-1,1]){lifeRod(bag,[[-.44,.03],[.28,.03],[.42,.07],[.50,.16],[.49,.26]].map(([d,y])=>P(e*.17,y,-d)),.013,9);for(const d of [-.30,.08,.30])lifeRod(bag,[P(e*.17,.03,-d),P(e*.14,.22,-d)],.012,10)}
 for(let i=0;i<5;i++)lifeBar(bag,P(-.13+i*.065,.235,.44),P(-.13+i*.065,.235,-.36),.045,.018,{sw:10});for(const d of [-.30,.30])lifeBar(bag,P(-.18,.215,-d),P(.18,.215,-d),.04,.025,{sw:9});lifeRod(bag,[P(-.15,.25,-.49),P(-.10,.16,-.72),P(.02,.05,-.90),P(.12,.04,-.82),P(.15,.25,-.49)],.006,2,5);boxHull(M,-.20,-.10,-.50,.20,.26,.46)
}
function lifeSki(bag,foot,dir,side,len,sw,sw2){                                                         // 一副雪板：板头上翘
 const w=.052,t=.012,n=new V().crossVectors(side,dir).normalize();for(const e of [0,1]){const q=k=>{const s=k*len,curl=max(0,k-.88)/.12;return foot.clone().addScaledVector(dir,s-.02*curl*curl).addScaledVector(n,(e?1:-1)*(.012+.045*curl*curl+.012*4*k*(1-k)))};for(let i=0;i<10;i++){const a=q(i/10),b=q((i+1)/10),wa=w*(i/10<.08?.8:1),wb=w*(i>8?.45:1),A=[a.clone().addScaledVector(side,-wa),a.clone().addScaledVector(side,wa)],B=[b.clone().addScaledVector(side,-wb),b.clone().addScaledVector(side,wb)],h=n.clone().multiplyScalar(e?t:-t);const f=[A[0],A[1],B[1],B[0]],g=f.map(p=>p.clone().add(h));const o=e?1:-1;lifeFace(bag,o>0?g:g.slice().reverse(),SW(i===4||i===5?1:i<3?sw2:sw));lifeFace(bag,o>0?f.slice().reverse():f,SW(1));for(const [i0,i1] of [[0,3],[1,2]])lifeFace(bag,[f[i0],f[i1],g[i1],g[i0]],SW(6))}}
}
function lifeBoard(bag,c,dir,nrm,row,len=1.0,h=.15,right=true){                                        // 黄色箭头路牌，两面有字
 const up=new V(0,1,0),t=.016,sh=h*.55,q=(s,y,o)=>c.clone().addScaledVector(dir,s).addScaledVector(up,y).addScaledVector(nrm,o),pts=[[0,-h/2],[len,-h/2],[len+sh,0],[len,h/2],[0,h/2]],v0=row*.146+.004,v1=v0+.138,uv=(s,y,m)=>TILE(2,4,clamp((m?1-(s/(len+sh)):s/(len+sh)),.004,.996),mix(v1,v0,(y+h/2)/h));
 const flip=nrm.clone().cross(dir).dot(up)<0;const F=pts.map(([s,y])=>q(s,y,t)),B=pts.map(([s,y])=>q(s,y,-t));
 lifeFace(bag,flip?F.slice().reverse():F,(flip?pts.slice().reverse():pts).map(([s,y])=>uv(s,y,flip)));lifeFace(bag,flip?B:B.slice().reverse(),(flip?pts:pts.slice().reverse()).map(([s,y])=>uv(s,y,!flip)));for(let i=0;i<5;i++){const j=(i+1)%5;lifeFace(bag,[F[i],F[j],B[j],B[i]],SW(8))}
}
function lifePost(bag,x,z,h,r=.032,sw=6){const y=heightAt(x,z);lifeRod(bag,[new V(x,y-.4,z),new V(x,y+h,z)],r,sw,9);lifePillow(bag,new V(x,y+h,z),new V(1,0,0),new V(0,0,1),r*2.8,r*2.8,.045);hullOf(Array.from({length:8},(_,i)=>[y-.3,y+h].map(v=>new V(x+(r+.012)*cos(i*PI/4),v,z+(r+.012)*Math.sin(i*PI/4)))).flat());return y}
function lifeRail(bag,pts,o={}){                                                                       // 木桩扶手：桩高按地面，横杆顺着平滑过的高度走
 const g=pts.map(([x,z])=>heightAt(x,z)),t=smoothRow(g,2).map((v,i)=>max(v,g[i]-.06));pts.forEach(([x,z],i)=>{const lean=(treeHash(x,z,2)-.5)*.05;lifeBar(bag,new V(x,g[i]-.4,z),new V(x+lean,t[i]+.98,z+lean),.09,.09,{col:[.86,.80,.74]});lifePillow(bag,new V(x+lean,t[i]+.98,z+lean),new V(1,0,0),new V(0,0,1),.12,.12,.05);if(!i)return;const [a,b]=pts[i-1],A=new V(a,t[i-1],b),B=new V(x,t[i],z),L=A.distanceTo(B),X=B.clone().sub(A).normalize(),Z=new V(-X.z,0,X.x).normalize();for(const y of [.46,.86])lifePole(bag,A.clone().add(new V(0,y,0)),B.clone().add(new V(0,y,0)),.036,[.84,.76,.68],x+y*3.1+z);if(treeHash(x,z,6)<.8)lifePillow(bag,A.clone().lerp(B,.5).add(new V(0,.893,0)),X,Z,L*(.6+.36*treeHash(x,z,8)),.07,.035);hullOf([A,B].flatMap(p=>[-.4,1.0].flatMap(y=>[-.05,.05].map(e=>p.clone().add(new V(Z.x*e,y,Z.z*e))))))})
}
function lifeFence(bag,pts){                                                                            // 尖头木栅，缺几根、歪几根
 const L=denseLine(pts,.135,0);let last=null;for(let i=0;i<L.n;i++){const x=L.X[i],z=L.Z[i],tx=L.TX[i],tz=L.TZ[i],y=heightAt(x,z),k=treeHash(x,z,3),post=i%15===0;if(post){lifeBar(bag,new V(x,y-.35,z),new V(x,y+1.02,z),.085,.085,{col:[.80,.74,.68]});lifePillow(bag,new V(x,y+1.02,z),new V(1,0,0),new V(0,0,1),.12,.12,.06);if(last){const [a,c,b]=last,A=new V(a,c,b),B=new V(x,y,z),X=B.clone().sub(A).normalize(),Z=new V(-X.z,0,X.x).normalize();for(const h of [.28,.74])lifeBar(bag,A.clone().add(new V(0,h,0)),B.clone().add(new V(0,h,0)),.032,.075,{col:[.76,.70,.64]});lifePillow(bag,A.clone().lerp(B,.5).add(new V(0,.785,0)),X,Z,A.distanceTo(B)*.92,.05,.03);hullOf([A,B].flatMap(p=>[-.3,1.0].flatMap(h=>[-.06,.06].map(e=>p.clone().add(new V(Z.x*e,h,Z.z*e))))))}last=[x,y,z];continue}
  if(k<.05)continue;const tilt=(treeHash(x,z,5)-.5)*(k<.14?.22:.05),h=.88+.05*treeHash(x,z,7),nx=-tz*.032,nz=tx*.032,b=.82+.36*treeHash(x,z,9),e=.036,top=y+h,u0=treeHash(x,z,11)*.7,v0=treeHash(x,z,12)*.85,q=(s,v,o)=>new V(x+nx+tx*(s+tilt*(v-y))-tz*o,v,z+nz+tz*(s+tilt*(v-y))+tx*o),f=o=>[q(-e,y+.04,o),q(e,y+.04,o),q(e,top-.05,o),q(0,top,o),q(-e,top-.05,o)],uv=[TILE(1,4,u0,v0),TILE(1,4,u0,v0+.07),TILE(1,4,u0+.21,v0+.07),TILE(1,4,u0+.23,v0+.035),TILE(1,4,u0+.21,v0)],col=[.84*b,.80*b,.76*b],A=f(.009),B=f(-.009);lifeFace(bag,B,uv,col);lifeFace(bag,A.slice().reverse(),uv.slice().reverse(),col);for(let j=1;j<5;j++){const m=(j+1)%5;lifeFace(bag,[A[j],B[j],B[m],A[m]],uv.slice(0,4),col.map(v=>v*.8))}}
}
function lifeBench(bag,x,z,yaw){
 const M=lifeSeat(x,z,yaw,.7,.2),P=(u,v,d)=>new V(u,v,d).applyMatrix4(M),X=new V(1,0,0).transformDirection(M),Z=new V(0,0,1).transformDirection(M);for(const e of [-.62,.62]){lifeBar(bag,P(e,-.2,.16),P(e,.41,.16),.09,.09);lifeBar(bag,P(e,-.2,-.17),P(e,.86,-.25),.09,.08);lifeBar(bag,P(e,.38,-.2),P(e,.38,.2),.07,.07)}
 for(const d of [-.12,.02,.16])lifeBar(bag,P(-.86,.44,d),P(.86,.44,d),.125,.045);for(const [v,d] of [[.62,-.205],[.80,-.225]])lifeBar(bag,P(-.86,v,d),P(.86,v,d),.045,.12);lifePillow(bag,P(-.05,.462,.02),X,Z,1.62,.40,.11);lifePillow(bag,P(.1,.862,-.232),X,Z,1.45,.075,.05);boxHull(M,-.88,-.2,-.27,.88,.60,.24);boxHull(M,-.88,.3,-.31,.88,.92,-.16)
}
// ---- 旧屋墙脚的积雪：原来是一圈硬边白条，改用雪地同一种材质，贴着真实雪面起伏，转角收圆，遇到雪径和门口让开 ----
function houseDrifts(){
 // 檐下（两侧墙）是屋顶滑下来的雪：离墙半米多一道高低不平、带棱块的雪埂，埂和墙之间留一条浅沟；山墙脚是风吹的：有的地方堆起来，有的地方刮得露出石脚
 const coarse=groundGrid(),A=terrain.geometry.attributes,sets=new Map(),W=[.02,.07,.13,.21,.31,.43,.57,.73,.91,1.12,1.36,1.62],m=W.length,out=[0,0,0,0,0,0,0,.05,.15,.38,.7,1];
 for(const o of villageHouses.userData.shells){
  const w=o.w/2,d=o.d/2,ca=cos(o.a),sa=Math.sin(o.a),ph=13.3*Math.sin(o.x*71.23+o.z*19.4),st=o.small?.74:.90+.10*cos(4*o.x),C=[],key=floor(o.x/56)+','+floor(o.z/56),g=sets.get(key)||{P:[],I:[],E:[],L:[]};sets.set(key,g);
  for(let f=0;f<4;f++){const bx=[1,0,-1,0][f],bz=[0,1,0,-1][f],h=f%2?d:w,r=f%2?w:d,n=Math.ceil(2*h/.25);for(let i=0;i<=n;i++)C.push([bx*(2*i/n-1)*h+bz*r,-bz*(2*i/n-1)*h+bx*r,bz,bx,f,sm(0,1.1,h-abs(2*i/n-1)*h)]);for(let k=1;k<5;k++){const t=k/5*PI/2;C.push([bx*h+bz*r,-bz*h+bx*r,bz*cos(t)+bx*Math.sin(t),bx*cos(t)-bz*Math.sin(t),-1,0])}}
  const free=(x,z)=>{let k=1;for(const L of lanes){const t=trackAt(L,x,z);if(t)k*=sm(L.half+laneWide(L,t.s)-.1,L.half+laneWide(L,t.s)+1.1,abs(t.u))}return k};
  const lay=(px,pz,nx,nz,f,mid,q0)=>{                                                                    // 某处的雪高与缝里的暗
   const wide=st*(.92+.20*snowTemp(px*.55+ph,pz*.55)+.10*snowTemp(px*1.9,pz*1.9+ph)),r=q0/wide,n1=snowTemp(px*.42+ph,pz*.42-ph),n2=snowTemp(px*1.25-ph,pz*1.25),n3=snowTemp((px+nx*q0)*3.1,(pz+nz*q0)*3.1+ph);
   const wind=.29*max(.10,.66+.62*n1+.28*n2)*Math.exp(-((r/.60)**1.5)),slid=f%2?mid*(.24*max(.25,.72+.55*n2+.30*n1)*ex1((r-.66-.14*n1)/.33)+.10*Math.exp(-r*5)):0,e=f%2?mix(wind,slid,mid):wind,lx=px+nx*q0,lz=pz+nz*q0,[v,c]=blockAt(lx+ph,lz,.23,7),rough=f%2?mid*sm(.04,.16,slid)*sm(-.35,.35,n1+.5*n2):0;
   return [e+rough*(.085*(v-.7*ex1(c/.15)))+.016*n3*sm(1.6,.5,r),rough*.45*ex1(c/.15)+(f%2?.52*mid*sm(.42,.02,r):0)+.50*sm(.30,.0,r)]
  };
  const at=g.P.length/3,n=C.length;for(const [px,pz,nx,nz,f,mid] of C)for(let j=0;j<m;j++){
   const q=W[j]*(j>2?1+.10*snowTemp(px*1.1,pz*1.1-ph):1),lx=px+nx*q,lz=pz+nz*q,x=o.x+lx*ca+lz*sa,z=o.z+lz*ca-lx*sa,[y,dark]=lay(px,pz,nx,nz,f,mid,q);
   let k=f===0?.20+.80*sm(.4,1.64,abs(px)):1;if(o.id===8&&f===0)k*=.3;k*=free(x,z);
   g.P.push(x,heightAt(x,z)+(j<m-1?k*st*max(0,y):-.05),z);g.E.push(out[j]);g.L.push(min(.85,dark)*(.45+.55*k))}
  for(let c=0;c<n;c++)for(let j=1;j<m;j++){const a=at+c*m+j,b=at+(c+1)%n*m+j;g.I.push(a-1,a,b,a-1,b,b-1)}
  // 雪埂外脚滚落的碎块
  const R=lifeRng(floor(abs(o.x*131+o.z*977))+17),bit={P:[],S:[],I:[],N:[]};for(let i=0;i<14;i++){const e=i%2?1:-1,b=(2*R()-1)*(d-.7),q=.75+.75*R()**1.4,r=.016+.055*R()**2.2,lx=e*(w+q),x=o.x+lx*ca+b*sa,z=o.z+b*ca-lx*sa;if(free(x,z)<.95)continue;snowChunk(bit,x,heightAt(x,z)+st*max(0,lay(e*w,b,e,0,1,1,q)[0])+r*.2,z,r,R)}
  const k0=g.P.length/3;for(const v of bit.P)g.P.push(v);for(const v of bit.S){g.E.push(0);g.L.push(v)}for(const i of bit.I)g.I.push(k0+i)
 }
 for(const [k,{P,I,E,L}] of sets){const n=P.length/3,g=new T.BufferGeometry(),la=new Float32Array(3*n),sh=new Float32Array(2*n),gr=new Float32Array(n);g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setIndex(new T.BufferAttribute(new Uint32Array(I),1));g.computeVertexNormals();const N=g.attributes.normal;let up=0;for(let i=0;i<n;i++)up+=N.getY(i);if(up<0){for(let i=0;i<I.length;i+=3)[I[i],I[i+1]]=[I[i+1],I[i]];g.setIndex(new T.BufferAttribute(new Uint32Array(I),1));g.computeVertexNormals()}
  for(let i=0;i<n;i++){const x=P[3*i],z=P[3*i+2];for(let c=0;c<3;c++)la[3*i+c]=coarse(x,z,A.lane,c);for(let c=0;c<2;c++)sh[2*i+c]=min(1,max(coarse(x,z,A.snowShelter,c),L[i])+.35*L[i]);gr[i]=coarse(x,z,A.ground,0);if(E[i]){const v=new V(...[0,1,2].map(c=>mix(N.array[3*i+c],coarse(x,z,A.normal,c),E[i]))).normalize();N.setXYZ(i,v.x,v.y,v.z)}}
  g.setAttribute('lane',new T.BufferAttribute(la,3));g.setAttribute('snowShelter',new T.BufferAttribute(sh,2));g.setAttribute('ground',new T.BufferAttribute(gr,1));g.computeBoundingSphere();const q=new T.Mesh(g,terrain.material);q.name='旧屋墙脚雪 '+k;q.receiveShadow=true;scene.add(q);(life.far||=[]).push(q)}
}
// ---- 摆放 ----
const laneSide=(L,s,u)=>{const [x,z,tx,tz]=along(L,s);return [x-tz*u,z+tx*u,atan2(tx,tz)]};
function lifePlan(){                                                                                    // 位置先定好：道路大图的脚印、压痕、阴影要用
 life.cars=[[96.7,-121.6,1.60,[1.20,1.23,1.28],1],[96.6,-118.4,-1.55,[.16,.25,.47],1.02],[96.8,-112.5,1.53,[.60,.575,.39],.98],[8.4,-117.4,.13,[.44,.42,.385],1]];
 life.lamps=[[88.6,-135.4],[73.2,-101.9],[33.7,-136.9]];
 life.trips=[[[[91.6,-122],[93.4,-120.4],[95.2,-120]],6],[[[91.5,-116],[93.4,-116.9],[95,-116.9]],5],[[[118.5,-135.2],[117.6,-133.2],[116.4,-132.7]],7],[[[114.6,-135.8],[115.2,-137.6],[115.6,-138.5]],5],[[[44.2,-135],[43.2,-134.3],[41.6,-133.9]],8],[[[58.6,-131.4],[57.4,-130.6],[55.8,-130.2]],6],[[[32.6,-132.4],[31,-133.6],[29.6,-134.6]],6],[[[29.6,-129.3],[28.8,-130.4],[28,-130.9]],5],[[[16.2,-126],[14.9,-124.4],[16.4,-121.8],[18.2,-119.6]],7],[[[2.6,-120.5],[4.6,-119.4],[6.9,-118.6]],5],[[[1.4,-138],[5.4,-141.6],[10,-142.6]],8],[[[1,-133],[-2,-132],[-3.6,-131.4]],7],[[[0,-150],[-3,-153.4],[-5.2,-156.6]],6],[[[2.5,-146],[7,-149.3],[11,-150]],4]];
 life.worn=[[95.6,-115.6,2.3,1.0,0],[93.7,-121.5,1.5,1,0],[93.7,-118.4,1.5,1,0],[93.7,-112.6,1.5,1,0],[5.4,-117.8,2.2,1.0,-.25],[18.3,-119.4,1.7,1.4,.4],[-4.4,-131.6,1.5,2.6,0],[116.9,-132.4,2,.9,-.15],[54.6,-130.4,2,.8,-.15]];
 life.cafe={board:[-3.35,-130.15,1.30],table:[-4.35,-135.55,.3],chairs:[[-4.45,-136.45,.15],[-3.55,-135.25,1.9]],broom:[-5.13,-133.62,1.57,{lean:-.17,ghost:true}],box:[-5.02,-130.35,1.60]};
 lifeTracks()
}
async function buildLife(){
 const R=life.R=lifeRng(40961),[road,foot]=lanes,W=(x,z,y=0)=>new V(x,heightAt(x,z)+y,z);let g;
 // 停车处：三辆盖布过冬的车，一个刚开走的空位，路尽头是铲雪车推出来的大雪堆
 g=lifeBag('停车处');life.cars.slice(0,3).forEach(([x,z,a,t,s])=>{lifeProp(g,'车',x,z,a,{tint:t,scale:s,lift:-.03});carNest(g,x,z,a,s);lifeHeap(g,x+2.5,z+.1,.95,1.15,.42+.2*R(),0,3,false)});
 lifeHeap(g,91.9,-109.5,3.3,2.0,1.75,.12,46);lifeHeap(g,88.7,-117.3,1.2,1.9,.72,.05,16);lifeHeap(g,88.9,-111.6,1.0,1.3,.55,.4,9);{const y=heightAt(90.3,-111.3);lifeRod(g,[new V(90.3,y+.15,-111.3),new V(90.52,y+1.38,-111.12)],.017,10);lifeBar(g,new V(90.24,y+.02,-111.35),new V(90.33,y+.42,-111.28),.44,.035,{sw:2})}
 // 岔口：路牌、灯
 g=lifeBag('岔口');{const [x,z]=[93.4,-136.4],y=lifePost(g,x,z,2.62),d=new V(-.86,0,.51),e=new V(.99,0,-.14),f=new V(-.10,0,-.995);lifeBoard(g,new V(x,y+2.44,z).addScaledVector(d,-.14),d,new V(-d.z,0,d.x),0,1.04);lifeBoard(g,new V(x,y+2.24,z).addScaledVector(e,-.14),e,new V(-e.z,0,e.x),1,.98);lifeBoard(g,new V(x,y+2.04,z).addScaledVector(f,-.14),f,new V(-f.z,0,f.x),2,.94);lifePillow(g,new V(x,y+2.515,z).addScaledVector(d,.36),d,new V(-d.z,0,d.x),.92,.05,.045);lifeHeap(g,x+.2,z-.1,.62,.55,.26,.3,3,false)}
 // 车道边的雪杆：左右错开，有的被撞歪
 g=lifeBag('车道');for(let s=7.4,i=0;s<road.len-6;s+=13+4*R(),i++){const [x,z]=laneSide(road,s,(i%2?-1:1)*(road.half+1.05+.2*R()));if(abs(z+133)<4.5||hypot(x-88.6,z+135.4)<1.5)continue;const y=heightAt(x,z),lean=[(R()-.5)*(R()<.2?.5:.12),(R()-.5)*.14],at=h=>new V(x+lean[0]*h,y+h,z+lean[1]*h);lifeRod(g,[at(-.3),at(1.62)],.021,10);lifeRod(g,[at(1.62),at(1.98)],.022,11);lifeRod(g,[at(1.70),at(1.78)],.024,1);hullOf([-.3,1.98].flatMap(h=>[0,1,2,3,4].map(k=>at(h).add(new V(.035*cos(k*1.257),0,.035*Math.sin(k*1.257))))))}
 for(const [s,u,a,b,h] of [[6.4,3.0,1.0,1.5,.62],[6.9,-3.1,.9,1.7,.7],[33.4,3.0,.8,2.3,.45],[54.4,-2.9,.8,2.6,.5],[80.4,2.9,.7,1.9,.38]]){const [x,z,t]=laneSide(road,s,u);lifeHeap(g,x,z,a,b,h,t,9)}
 {const [x,z]=laneSide(road,11.9,-2.9),y=lifePost(g,x,z,2.35),n=new V(-.35,0,-.937),t=new V(n.z,0,-n.x),q=(a,b,o)=>new V(x,y+b,z).addScaledVector(t,a).addScaledVector(n,o),disc=(o,rev)=>{const p=[],v=[];for(let i=0;i<20;i++){const a=i/20*2*PI;p.push(q(.29*cos(a),2.0+.29*Math.sin(a),o));v.push(TILE(2,4,.75+.226*cos(a),.689-.226*Math.sin(a)))}lifeFace(g,rev?p.reverse():p,rev?SW(6):v)};const s=n.clone().cross(t).y>0;disc(.045,!s);disc(.035,s);lifeFace(g,[q(-.24,1.56,.045),q(.24,1.56,.045),q(.24,1.70,.045),q(-.24,1.70,.045)],[TILE(2,4,.505,.995),TILE(2,4,.995,.995),TILE(2,4,.995,.932),TILE(2,4,.505,.932)])}
 // 人行桥两头：雪板架、长凳、铲开的雪
 g=lifeBag('人行桥头');{const x=116.3,z=-131.6,a=.17,X=new V(cos(a),0,-Math.sin(a)),Z=new V(Math.sin(a),0,cos(a)),P=(u,v,d)=>{const px=x+X.x*u+Z.x*d,pz=z+X.z*u+Z.z*d;return new V(px,heightAt(x,z)+v,pz)};for(const e of [-1.15,1.15]){lifeBar(g,P(e,-.3,0),P(e,1.02,0),.10,.10);lifeBar(g,P(e,.03,-.34),P(e,.03,.34),.10,.08)}lifeBar(g,P(-1.35,.98,0),P(1.35,.98,0),.09,.07);lifePillow(g,P(0,1.03,0),X,Z,2.55,.10,.055);lifeBar(g,P(-1.25,.10,.30),P(1.25,.10,.30),.05,.09);
  const kinds=[[2,1,1.72],[3,0,1.66],[8,1,1.55],[0,7,1.78],[4,1,1.30],[14,0,1.68]];kinds.forEach(([c1,c2,l],i)=>{const u=-.92+i*.36+(R()-.5)*.08,dir=P(u+(R()-.5)*.10,.98,.055).sub(P(u,.02,.24)).normalize(),f=P(u,.0,.24);lifeSki(g,f,dir,X.clone().addScaledVector(dir,-X.dot(dir)).normalize(),l,c1,c2);if(i%2)for(const e of [-.09,.10])lifeRod(g,[P(u+e+.15,.0,.20),P(u+e*.6+.15,1.18,.03)],.0085,c1===0?1:c1)});const M=new T.Matrix4().makeBasis(X,new V(0,1,0),Z).setPosition(x,heightAt(x,z),z);boxHull(M,-1.4,-.2,-.12,1.4,1.62,.30)}
 lifeBench(g,115.7,-139.5,.12);lifeHeap(g,119.3,-131.2,1.1,.9,.62,.3,14);lifeHeap(g,119.7,-138.6,1.3,1.0,.80,-.2,18);lifeHeap(g,112.2,-133.4,.8,1.2,.34,1.4,6);lifeHeap(g,141.3,-126.7,1.75,.85,.62,.5,12);lifeHeap(g,142.7,-137.5,.95,.72,.40,.2,12);
 // 坡上：下坡一侧的木扶手
 g=lifeBag('坡道');{const p=[];for(let s=0;s<foot.len;s+=.5){const [x,z]=along(foot,s);if(x<68.9&&x>61.6&&z<-107.2)p.push(s)}const a=p[0],b=p.at(-1),n=Math.round((b-a)/1.9),row=Array.from({length:n+1},(_,i)=>laneSide(foot,a+(b-a)*i/n,1.42+laneWide(foot,a+(b-a)*i/n)).slice(0,2)),end=laneSide(foot,b+1.5,2.15);lifeRail(g,[[72.2,-107.75],[71.1,-107.95],...row.slice(1),end.slice(0,2)])}
 // 村口：柴垛、劈柴墩、梯子；东墙的柴垛和长凳见于实拍照片
 g=lifeBag('村口');lifeWood(g,55.3,-129.62,-.15+PI,2.7,1.18);{const x=52.7,z=-130.9,y=heightAt(x,z),n=11,ring=(h,r)=>Array.from({length:n},(_,i)=>new V(x+r*cos(-i/n*2*PI),y+h,z+r*Math.sin(-i/n*2*PI))),A=ring(-.1,.25),B=ring(.44,.235);lifeFace(g,B,B.map((_,i)=>TILE(0,4,.5+.44*cos(-i/n*2*PI),.5+.44*Math.sin(-i/n*2*PI))),[1.45,1.25,1.0]);for(let i=0;i<n;i++){const j=(i+1)%n;lifeFace(g,[A[i],A[j],B[j],B[i]],[TILE(1,4,.1+i*.06,.1),TILE(1,4,.16+i*.06,.1),TILE(1,4,.16+i*.06,.6),TILE(1,4,.1+i*.06,.6)],[.55,.47,.40])}hullOf([...A,...B]);const M=new T.Matrix4().makeTranslation(x+.02,y+.405,z).multiply(new T.Matrix4().makeRotationY(2.2)).multiply(new T.Matrix4().makeRotationX(2.12)).multiply(new T.Matrix4().makeTranslation(0,-.60,-.113));          // 斧刃劈进墩面
 lifeProp(g,'斧',x,z,0,{M,ghost:true});for(let i=0;i<9;i++){const t=R()*6.28,r=.42+.45*R(),X=x+r*cos(t),Z=z+r*Math.sin(t),q=R()*3.14,h=heightAt(X,Z)+.045;lifeBar(g,new V(X-.17*cos(q),h,Z-.17*Math.sin(q)),new V(X+.17*cos(q),h+.02*R(),Z+.17*Math.sin(q)),.06+.03*R(),.05+.03*R(),{col:[1.35,1.1,.86]})}}
 lifeProp(g,'梯',58.6,-129.45,1.35,{});lifeHeap(g,49.6,-131.3,1.0,.8,.5,.2,10);
 g=lifeBag('木瓦屋旁');lifeWood(g,29.05,-135.62,PI/2-.374,2.75,1.34,.40);lifeBench(g,27.55,-130.85,PI/2-.374);lifeProp(g,'桶',28.55,-129.5,.7,{});lifeProp(g,'花箱',26.35,-127.75,PI/2-.374,{});
 lifeFence(g,[[23.4,-121.6],[19.6,-122.9],[16.4,-124.1]]);lifeFence(g,[[14.6,-124.9],[11.2,-126.3],[8.4,-127.5]]);
 {const x=18.9,z=-119.4,y=heightAt(x,z);for(const [r,h] of [[.42,.33],[.30,.86],[.21,1.25]]){const to=g.soft,k=to.P.length/3,n=18,m=11;for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const a=i/n*2*PI,b=j/m*PI,w=1+.03*Math.sin(3*a+j)+.03*Math.sin(5*b+a),N=new V(Math.sin(b)*cos(a),cos(b),Math.sin(b)*Math.sin(a));to.P.push(x+r*w*N.x,y+h+r*w*N.y*.95,z+r*w*N.z);to.N.push(N.x,N.y,N.z);to.K.push(1,1,1);if(i&&j){const d=k+j*(n+1)+i;to.I.push(d-n-2,d-n-1,d-1,d-n-1,d,d-1)}}}
  const f=new V(-.80,0,.60),s=new V(-f.z,0,f.x),q=(a,b,c)=>new V(x,y+b,z).addScaledVector(s,a).addScaledVector(f,c);lifeRod(g,[q(0,1.27,.17),q(.01,1.26,.29),q(.012,1.25,.40)],[.026,.017,.003],11,7);for(const e of [-.075,.075])lifeRod(g,[q(e,1.33,.165),q(e,1.33,.212)],[.022,.012],1,7);for(let i=0;i<3;i++)lifeRod(g,[q(0,.74+i*.13,.27+.012*i),q(0,.74+i*.13,.316)],[.020,.012],1,7);for(const e of [-1,1])lifeRod(g,[q(e*.22,.93,.02),q(e*.50,1.10,.06),q(e*.70,1.30+.05*e,.03)],[.014,.011,.006],12,6);lifeProp(g,'桶',0,0,0,{M:new T.Matrix4().makeRotationFromEuler(new T.Euler(PI+.10,.4,.12)).scale(new V(.86,.62,.86)).setPosition(x+.02,y+1.60,z),ghost:true,bare:true,tint:[.8,.8,.8]});hullOf([[.42,.02],[.45,.33],[.32,.95],[.2,1.62]].flatMap(([r,h])=>Array.from({length:8},(_,i)=>new V(x+r*cos(i*PI/4),y+h,z+r*Math.sin(i*PI/4)))));lifeSled(g,lifeSeat(20.4,-120.3,.9,.2,.4));lifeHeap(g,20.9,-118.3,1.25,1.0,.55,.5,12)}
 // 街边和广场
 g=lifeBag('街边');{const [x,z,a,t,s]=life.cars[3];lifeProp(g,'车',x,z,a,{tint:t,scale:s,lift:-.03});carNest(g,x,z,a,s);lifeHeap(g,x+.2,z+3.4,1.3,.9,.55,.1,10);lifeHeap(g,x+.1,z-3.3,1.2,.8,.40,.1,6)}
 g=lifeBag('广场');lifeHeap(g,12.4,-151.0,1.9,1.15,.98,-.28,24);lifeHeap(g,-6.6,-141.3,1.2,.9,.55,.4,12);
 if(life.cafe){const {board,table,chairs,broom,box}=life.cafe;if(board){const M=lifeProp(g,'黑板',...board),q=(u,y,s)=>new V(s*u,y,s*(.3612-.208*y)/.978).applyMatrix4(M);                       // 粉笔字写在两面板上
  for(const s of [-1,1])for(const [y0,y1,v0,v1] of [[.326,.45,.46,.46],[.45,1.312,.995,.445],[1.312,1.436,.46,.46]]){const f=(u,v)=>v0===v1?TILE(2,4,.03,.46):TILE(2,4,u,v);lifeFace(g,[q(-.385,y0,s),q(.385,y0,s),q(.385,y1,s),q(-.385,y1,s)],[f(.006,v0),f(.494,v0),f(.494,v1),f(.006,v1)])}}table&&lifeProp(g,'桌',...table);for(const c of chairs||[])lifeProp(g,'椅',...c);broom&&lifeProp(g,'扫帚',...broom);box&&lifeProp(g,'花箱',...box)}
 for(const e of life.groups){for(const [k,b,mat] of [['村景道具',e.hard,life.mat],['村景积雪',e.soft,life.snow]]){if(!b.I.length)continue;const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array(b.P),3));q.setAttribute('normal',new T.BufferAttribute(new Float32Array(b.N),3));q.setAttribute('color',new T.BufferAttribute(new Float32Array(b.K),3));if(b.U)q.setAttribute('uv',new T.BufferAttribute(new Float32Array(b.U),2));q.setIndex(new T.BufferAttribute(new Uint32Array(windRight(b.P,b.N,b.I)),1));const m=new T.Mesh(q,mat);m.name=k+' '+e.name;m.castShadow=m.receiveShadow=true;q.computeBoundingSphere();wayside.add(m);if(!/^河岸/.test(e.name))(life.far||=[]).push(m)}
  for(const q of e.ground||[]){const m=new T.Mesh(q,terrain.material);m.name='清雪堆 '+e.name;m.castShadow=m.receiveShadow=true;q.computeBoundingSphere();wayside.add(m);(life.far||=[]).push(m)}}
 // 各组的顶点和索引已经复制到网格，远近切换使用 life.far 中的网格。
 life.groups.length=0;
 await yieldScene();
 houseDrifts();
 // 河里的石头
 for(const kind of ['石甲','石乙']){const l=life.rocks.filter(q=>q.k===kind),e=life.kit[kind];for(const [src,mat,n] of [[e.body,life.mat,'河石'],[e.snow,life.snow,'河石积雪']]){const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(src.P,3));q.setAttribute('normal',new T.BufferAttribute(src.N,3));if(src.U)q.setAttribute('uv',new T.BufferAttribute(src.U,2));q.setAttribute('color',new T.BufferAttribute(new Float32Array(src.P.length).fill(1),3));q.setIndex(new T.BufferAttribute(src.I,1));const m=new T.InstancedMesh(q,mat,l.length),M=new T.Matrix4(),c=new T.Color();l.forEach((r,i)=>{M.makeRotationY(r.a).scale(new V(r.s,r.s*(.85+.3*treeHash(r.x,r.z,1)),r.s)).setPosition(r.x,r.y,r.z);m.setMatrixAt(i,M);m.setColorAt(i,c.setScalar(src.U?r.tint:1))});m.name=n+' '+kind;m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();scene.add(m)}
  for(const r of l){const M=new T.Matrix4().makeRotationY(r.a).scale(new V(r.s,r.s,r.s)).setPosition(r.x,r.y,r.z);hullOf(e.hull[0].map(p=>new V(...p).applyMatrix4(M)))}}
 // 河石仍由 BufferAttribute 持有自己的视图，其余模型模板已用完。
 life.kit=null;
}
// 载入时把每一种会投影的材质组合缩成一点先画几遍，以后走到哪里都不会因为临时编译阴影着色器顿一下。
// 第一遍阴影画在灯光就位之前，编出来的程序之后用不上，所以第一遍之后让材质重编一次，画满三遍再撤；共用的深度材质只有实例化状态变了才会换程序，每一种前面先插一个相反的
function warmShadows(){
 for(const [k,n] of [['nearStucco','stucco'],['nearStone','stone'],['nearOak','oak']])u[k].value=chaletMaps[n];
 const L=new Map(),tris=o=>o.geometry.index?.count||o.geometry.attributes.position.count,shared=([o,m])=>!o.customDepthMaterial&&!(m.alphaTest>0);
 scene.traverse(o=>{if(!o.isMesh||!o.castShadow||o.name==='预热')return;for(const m of [].concat(o.material)){const d=o.customDepthMaterial,k=[!!o.isInstancedMesh,!!o.instanceColor,m.side,m.shadowSide,!!m.map,!!m.alphaMap,m.alphaTest>0,d?d.customProgramCacheKey():''].join();if(!L.has(k)||tris(o)<tris(L.get(k)[0]))L.set(k,[o,m])}});
 const all=[...L.values()],one=all.find(e=>shared(e)&&!e[0].isInstancedMesh),many=all.find(e=>shared(e)&&e[0].isInstancedMesh),put=([o,m])=>{
  const d=o.isInstancedMesh?new T.InstancedMesh(o.geometry,m,1):new T.Mesh(o.geometry,m);if(o.isInstancedMesh){d.setMatrixAt(0,new T.Matrix4().makeScale(0,0,0));if(o.instanceColor)d.setColorAt(0,new C(1,1,1))}else d.scale.setScalar(1e-6);
  d.castShadow=true;d.receiveShadow=o.receiveShadow;if(o.customDepthMaterial)d.customDepthMaterial=o.customDepthMaterial;d.frustumCulled=false;d.name='预热';let a=0,b=0;d.onAfterShadow=(r,q,c1,c2,g,deep)=>{if(++a===1)deep.needsUpdate=true};d.onAfterRender=(r,s,c)=>{if(c!==cam)return;b++;if(a>2&&b>1)d.visible=false;else sunLight.shadow.needsUpdate=true};scene.add(d)};
 for(const e of all){if(shared(e)){const t=e[0].isInstancedMesh?one:many;if(t)put(t)}put(e)}
}
// 载入的最后几帧：前两遍把别的东西都收起来，只画那些缩成一点的预热件，第三遍才画完整画面。编译的着色器一样多，省下两遍整幅绘制
async function warmFrames(){
 const hid=scene.children.filter(o=>o.visible&&o.name!=='预热'&&!o.isLight&&!o.isCamera&&!o.children.some(c=>c.isLight));
 for(const o of hid)o.visible=false;frame(.004);await yieldScene();frame(.004);await atStage(.98,'正在进入雪村');for(const o of hid)o.visible=true;frame(.008);
}
function lifePhysics(D,place){let n=0;for(const [P,I,x,y,z] of life.nets||[]){place(D.trimesh(Float32Array.from(P,(v,i)=>v-[x,y,z][i%3]),new Uint32Array(I),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),x,y,z);n++}life.nets=null;for(const p of life.hulls){const h=ownHull(D,p);if(h){place(...h);n++}}life.solid=n;life.hulls=null}
function lifeGear(){const p=cam.position;for(const m of life.far||[]){const s=m.geometry.boundingSphere,d=hypot(p.x-s.center.x,p.y-s.center.y,p.z-s.center.z)-s.radius,on=d<(m.visible?235:220);if(on!==m.visible)m.visible=on}}
// ===== 撞树反馈：树干弯曲回弹、枝条抖动、积雪成团掉落、雪尘、落地雪窝；被撞的树此后一直是掉过雪的样子 =====
// 每次撞击占一个槽位（最多 4 棵同时晃），着色器按树根位置认树，实体网格、图集贴片、分片合并的树共用一套位移公式。
const flex={slots:[],clods:[],until:-1,near:new Map(),worn:new Map(),tick:0,bulky:[],far:new Map()};
param('hitN',0);for(const k of ['hitA','hitB','hitC'])param(k,[0,1,2,3].map(()=>new T.Vector4()));param('flakeClock',0);param('splat',new T.Vector4());param('flexBody',new T.Vector4());
let flexGL=`
#ifndef FLEX_GL
#define FLEX_GL
uniform int hitN;uniform vec4 flexBody,hitA[4],hitB[4],hitC[4];                                    // A 树根 x,z、地面 y、树高；B 受力方向 x,z、一阶与二阶位移；C 撞后秒数、力度、受力高度、待掉雪量
float flexLoose(int i,float y){return hitC[i].w*smoothstep(0.,.42,hitC[i].x-.03-abs(y-hitC[i].z)/11.);}      // 震动沿树干上传，雪由下往上依次松脱
vec3 flexBy(int i,vec3 w){
 vec4 a=hitA[i],b=hitB[i],c=hitC[i];vec2 r=w.xz-a.xy;float R=length(r)+1e-4,y=w.y-a.z,k=clamp(y/a.w,0.,1.08),kk=pow(k,.8);
 float sway=b.z*k*k+b.w*sin(3.9*k)*kk,lean=(b.z*2.*k+b.w*3.9*cos(3.9*k)*kk)/a.w;
 vec3 o=vec3(b.x*sway,-dot(r,b.xy)*lean,b.y*sway);                                       // 树干带着枝条一起转
 float t=c.x-abs(y-c.z)/16.;if(t<=0.)return o;
 float az=atan(r.y,r.x),ph=3.*az+2.3*sin(5.*az+y*.7)+y*3.1,q=min(R,2.6),e=c.y*(1.-exp(-26.*t))*exp(-2.2*t),f=16.5+4.*sin(ph*1.3);
 o.y+=e*.092*q*sin(f*t+.6*sin(ph))*(.55+.45*cos(ph))+c.y*.05*q*(1.-exp(-3.*t))*exp(-.9*t);  // 卸了雪的枝先弹起
 o.xz+=vec2(-r.y,r.x)/R*e*.034*q*sin(f*.8*t+ph);
 float side=max(0.,-dot(r,b.xy)/R)*exp(-1.1*(y-c.z)*(y-c.z));o.xz+=b.xy*side*c.y*.34*smoothstep(.1,1.3,R)*exp(-4.6*c.x)*cos(8.5*c.x);      // 迎面那几枝被推开再弹回
 return o;
}
vec3 flexPush(vec3 w,vec2 root){                                                          // 人挤进树冠：身子周围一圈枝条被拨开，树干不动
 vec3 d=w-vec3(flexBody.x,clamp(w.y,flexBody.y-1.5,flexBody.y+.15),flexBody.z);float L=length(d)+1e-4;return d/L*max(0.,flexBody.w-L)*.3*smoothstep(.16,.5,distance(w.xz,root));
}
vec3 flexTree(vec3 w,vec2 root){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(i>=hitN)break;vec2 d=root-hitA[i].xy;if(dot(d,d)<.1)o+=flexBy(i,w);}return o;}
vec3 flexNear(vec3 w){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(i>=hitN)break;float m=1.-smoothstep(.85,1.15,distance(w.xz,hitA[i].xy)/(.24*hitA[i].w+.3));if(m>0.&&w.y>hitA[i].z-.1)o+=m*flexBy(i,w);}return o;}
vec3 flexTrunk(vec3 w,vec2 root){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(i>=hitN)break;vec2 d=root-hitA[i].xy;if(dot(d,d)<.1){float k=clamp((w.y-hitA[i].z)/hitA[i].w,0.,1.08);vec2 p=hitB[i].xy*(hitB[i].z*k*k+hitB[i].w*sin(3.9*k)*pow(k,.8));o.xz+=p;}}return o;}      // 图集贴片只弯树干
float flexShed(vec2 root,float y){float s=0.;for(int i=0;i<4;i++){if(i>=hitN)break;vec2 d=root-hitA[i].xy;if(dot(d,d)<.1)s+=flexLoose(i,y-hitA[i].z);}return s;}
#endif
`;
const flexUniforms=s=>{for(const k of ['hitN','hitA','hitB','hitC','flexBody'])s.uniforms[k]=u[k]};
// 给已有材质加上位移：实例化的树按树根位置认；多棵合并成一个网格的，按离树干的距离认
function flexMaterial(m,tag=''){
 const near=/needles|snow|crown|Alpine/.test(tag);if(flex.near.has(m))return;flex.near.set(m,1);const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=(s,r)=>{prior.call(m,s,r);flexUniforms(s);
  s.vertexShader=flexGL+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   if(hitN>0||flexBody.w>0.){
    #ifdef USE_INSTANCING
     mat4 flexM=modelMatrix*instanceMatrix;vec3 flexW=(flexM*vec4(transformed,1.)).xyz,flexO=flexTree(flexW,flexM[3].xz);if(flexBody.w>0.)flexO+=flexPush(flexW+flexO,flexM[3].xz);
    #else
     mat4 flexM=modelMatrix;vec3 flexO=flexNear((flexM*vec4(transformed,1.)).xyz);
    #endif
    if(dot(flexO,flexO)>0.)transformed+=inverse(mat3(flexM))*flexO;
   }`);
  if(near&&s.fragmentShader.includes('#include <clipping_planes_fragment>')){                                           // 贴到眼前的枝叶不画，免得糊住镜头；边缘按雪团大小打碎
   s.vertexShader='varying vec3 flexP;varying float flexD;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n flexP=position;flexD=length(mvPosition.xyz);');
   s.fragmentShader='uniform vec4 flexBody;varying vec3 flexP;varying float flexD;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(flexBody.w>0.&&flexD<.86+.26*sin(flexP.x*23.+2.*sin(flexP.y*17.))*sin(flexP.z*21.+2.*sin(flexP.x*19.)))discard;')}};
 m.customProgramCacheKey=()=>key+'|flex'+near;m.needsUpdate=true
}
// 场景里所有带树干碰撞体的树种都接上；观景台周围的实体云杉、松树原先雪层不会掉，也换成可掉雪的
function installFlex(){
 {const solid=lechTrees.solid=[],M=new T.Matrix4(),P=new V(),Q=new T.Quaternion(),K=new V(),E=new T.Euler();wood.traverse(o=>{if(!o.isInstancedMesh||!/^Lech (spruce|pine)\w* trunk$/.test(o.name))return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);M.decompose(P,Q,K);E.setFromQuaternion(Q,'YXZ');const pine=/pine/.test(o.name),r=spruceRow({x:P.x,y:P.y,z:P.z,h:K.y*(pine?12.514:10.127)},0);r.yaw=E.y+8*PI;r.w=K.x*(pine?.9:1);r.kind=pine?2:+o.name.match(/(\d) trunk$/)[1];r.at=solid.length;solid.push(r)}});
  const m=lechTrees.solidCards=cardMesh(solid,lechTrees.mat,'Lech • 云杉（图集，实体树远看）');m.renderOrder=1;m.visible=false;for(const r of solid)m.geometry.attributes.kind.setY(r.at,1);scene.add(m)}      // 观景台一带的实体树各配一张贴片，离得远时换上
 const kinds=/^(Lech (spruce|pine)\w+ (needles|branches|trunk|snow)|Lech • 近景云杉 \w+|White birch \d+ \w+|Alpine approach [89]|Spruce • \w+|Frosted birches.*)$/,list=[];
 scene.traverse(o=>{if(o.isMesh&&kinds.test(o.name)&&!/^阴影/.test(o.name))list.push(o)});flex.meshes=list;const swap=new Map();
 const deckMaterials=new Map();
 for(const o of list){
  if(o.isInstancedMesh&&/^Lech (spruce|pine)\w+ (needles|snow|trunk|branches)$/.test(o.name)){
   const src=o.material;
   if(!deckMaterials.has(src))deckMaterials.set(src,spruceDetail(src,false,true));
   o.material=deckMaterials.get(src)
  }
  if(/^Lech (spruce|pine)\w+ snow$/.test(o.name)){
   const g=new T.BufferGeometry(),src=o.geometry,n=o.count,a=new Float32Array(2*n),M=new T.Matrix4();g.setIndex(src.index);for(const [k,v] of Object.entries(src.attributes))g.setAttribute(k,v);g.boundingSphere=src.boundingSphere;
   for(let i=0;i<n;i++){o.getMatrixAt(i,M);a[2*i]=-.35;a[2*i+1]=6.283*treeHash(M.elements[12],M.elements[14],2)}                          // −0.35：满枝积雪，一处也不缺
   g.setAttribute('shed',new T.InstancedBufferAttribute(a,2));o.geometry=g
  }
  if(/^Lech (spruce|pine)\w+ (snow|needles)$/.test(o.name)){                                  // 这几组三角形最多：平时原样不动，被碰到的那一棵才挪到能弯、能掉雪的另一份里
   const src=o.material;let q=swap.get(src);if(!q){q={full:/snow$/.test(o.name)?shedSnow(src):likeMaterial(src),deep:flexDepth(src)};swap.set(src,q);flexMaterial(q.full,o.name);warmUp(o,q)}
   const snow=o.geometry.attributes.shed,g=new T.BufferGeometry(),n=o.count,M=new T.Matrix4(),at=[];g.setIndex(o.geometry.index);for(const [k,v] of Object.entries(o.geometry.attributes))g.setAttribute(k,v===snow?new T.InstancedBufferAttribute(new Float32Array(2*n),2):v);
   for(let i=0;i<n;i++){o.getMatrixAt(i,M);const e=M.elements;at.push([e[12],e[14],.24*(/pine/.test(o.name)?12.514:10.127)*hypot(e[4],e[5],e[6])+1.6])}
   const one=new T.InstancedMesh(g,q.full,n);one.name=o.name+'（被碰到的）';one.count=0;one.visible=false;one.castShadow=o.castShadow;one.receiveShadow=o.receiveShadow;one.renderOrder=o.renderOrder;one.customDepthMaterial=q.deep;if(o.instanceColor)one.setColorAt(0,new C(1,1,1));o.parent.add(one);
   flex.bulky.push({o,one,at,snow,...solidHome(o)});continue
  }
  if(/^Lech (spruce|pine)\w+ (branches|trunk)$/.test(o.name)){const M=new T.Matrix4(),at=[];for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);at.push([M.elements[12],M.elements[14],0])}flex.bulky.push({o,at,...solidHome(o)})}
  flexMaterial(o.material,o.name);
  if(o.castShadow)o.customDepthMaterial=flexDepth(o.material)      // 影子跟着晃
 }
 buildFlakes()
}
function flexDepth(m){const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});if(m.alphaTest){d.map=m.map;d.alphaTest=m.alphaTest}flexMaterial(d);return m.userData.spruceDetail?spruceDetail(d,true,m.userData.spruceDeck):d}
function likeMaterial(src){const m=src.clone();m.onBeforeCompile=(s,r)=>src.onBeforeCompile.call(src,s,r);m.customProgramCacheKey=()=>src.customProgramCacheKey();return m}
// 重的那套先画一次缩成一点的实例，着色器在载入时就编译好，第一次撞树不会顿一下
function warmUp(o,q){const d=new T.InstancedMesh(o.geometry,q.full,1);d.castShadow=o.castShadow;d.customDepthMaterial=q.deep;d.setMatrixAt(0,new T.Matrix4().makeScale(0,0,0));if(o.instanceColor)d.setColorAt(0,new C(1,1,1));d.receiveShadow=o.receiveShadow;d.frustumCulled=false;d.name='预热';let n=0;d.onAfterRender=(r,s,c)=>{if(c===cam&&++n>1)d.visible=false};scene.add(d)}
const solidHome=o=>({home:o.instanceMatrix.array.slice(),tint:o.instanceColor?.array.slice(),key:''});
// 观景台一带的实体树，每帧理一遍：140 m 以外的换成贴片；正在晃、掉过雪，或人挤到跟前的，挪到「被碰到的」那一份；其余在原网格里照常画
function flexGear(){
 const c=u.flexBody.value,p=cam.position,F=flex.far,L=lechTrees.solidCards,kind=L?.geometry.attributes.kind;if(!flex.bulky.length)return;
 let drawCards=false;
 for(const r of lechTrees.solid){
  const k=r.x.toFixed(1)+','+r.z.toFixed(1),d=hypot(r.x-p.x,r.y-p.y,r.z-p.z),far=d>=deckEnd;
  if(d>deckStart)drawCards=true;
  if(far!==F.get(k)){F.set(k,far);kind.setY(r.at,far?0:1);kind.needsUpdate=true}
 }
 L.visible=drawCards;
 for(const b of flex.bulky){
  const on=[],keep=[];b.at.forEach((q,i)=>{if(F.get(q[0].toFixed(1)+','+q[1].toFixed(1)))return;(b.one&&(c.w>0&&hypot(q[0]-c.x,q[1]-c.z)<q[2]||b.snow&&flex.worn.has(b.o.name+i)||flex.slots.some(s=>(q[0]-s.t.x)**2+(q[1]-s.t.z)**2<.1))?on:keep).push(i)});
  const key=on.join()+'|'+keep.join();if(key===b.key)continue;b.key=key;const {o,one}=b;
  const fill=(m,list)=>{m.count=list.length;m.visible=list.length>0;list.forEach((i,j)=>{m.instanceMatrix.array.set(b.home.subarray(16*i,16*i+16),16*j);if(b.tint&&m.instanceColor)m.instanceColor.array.set(b.tint.subarray(3*i,3*i+3),3*j)});m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true};
  fill(o,keep);if(one){fill(one,on);one.boundingSphere=null;if(b.snow){const a=one.geometry.attributes.shed;on.forEach((i,j)=>a.setXY(j,b.snow.getX(i),b.snow.getY(i)));a.needsUpdate=true}}
  sunLight.shadow.needsUpdate=true
 }
}
// ---- 雪块与雪尘：位置由发射参数在着色器里解析算出，发射之后不再占用主线程 ----
let flakeGL=`
attribute vec4 a,b,c;uniform float flakeClock,liftPix;varying vec2 q;varying vec4 k;varying vec3 rel;
vec3 flakeAt(float t,out vec3 v){float g=b.w;vec3 vt=vec3(.42,-9.81/g,.16),e=b.xyz-vt;float x=exp(-g*t);v=vt+e*x;return a.xyz+vt*t+e*(1.-x)/g;}      // 线性阻力下的落体，带一点风
`;
let flakeLight=`uniform vec3 sunC,skyC,lowC,toSun,mistC;uniform float mistD;uniform sampler2D snowGrain;varying vec2 q;varying vec4 k;varying vec3 rel;${mistGL}
vec3 flakeLit(vec3 N,float vis,float wrap){return .90*((mix(lowC,skyC,.5+.5*N.y)+sunC*vis*(max(dot(N,toSun),0.)*(1.-wrap)+wrap*.62))*.31831+vec3(.050,.060,.080));}
`;
function buildFlakes(){
 const pool=(n,vs,fs,opt)=>{
  const g=new T.InstancedBufferGeometry(),p=new T.PlaneGeometry(2,2);g.index=p.index;g.setAttribute('position',p.attributes.position);const B={};
  for(const k of 'abc'){B[k]=new T.InstancedBufferAttribute(new Float32Array(4*n),4);B[k].setUsage(T.DynamicDrawUsage);g.setAttribute(k,B[k])}for(let i=0;i<n;i++)B.a.setW(i,-1e4);g.instanceCount=n;
  const q=lechTrees.mat.uniforms,m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{flakeClock:u.flakeClock,liftPix:u.liftPix,snowGrain:u.snowGrain,sunC:q.sunC,skyC:q.skyC,lowC:q.lowC,toSun:q.toSun,mistC:u.mistC,mistD:u.mistD},vertexShader:flakeGL+vs,fragmentShader:flakeLight+fs,...opt}));
  m.frustumCulled=false;scene.add(m);return {n,B,m,at:0,put(A,V,C){const i=this.at;this.at=(i+1)%n;B.a.setXYZW(i,...A);B.b.setXYZW(i,...V);B.c.setXYZW(i,...C)}}
 };
 // 雪块、碎雪、断枝：c = 半径、随机数（负数为断枝）、落地秒数、落地后并入雪面的秒数
 flex.lumps=pool(touch?700:1700,`void main(){
   float t=flakeClock-a.w,end=c.z+c.w;q=position.xy;k=vec4(0.);rel=vec3(0.);if(t<0.||t>end){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec3 v,P=flakeAt(min(t,c.z),v);if(t>c.z)v=vec3(0.);float r=c.x*(1.-.8*smoothstep(c.z+.35*c.w,end,t)),twig=step(c.y,0.);
   vec4 m=viewMatrix*vec4(P,1.);vec3 vv=mat3(viewMatrix)*v;float d=max(.05,-m.z),px=.62*d*liftPix,al=1.;if(r<px){al=max(.12,r*r/(px*px));r=px;}
   vec2 u1=length(vv.xy)>.02?normalize(vv.xy):vec2(0.,1.);float L=min(length(vv.xy)*.010,2.6*r);if(twig>.5){float w=c.y*40.+t*(5.+3.*sin(c.y*90.));u1=vec2(cos(w),sin(w));L=r*7.;}
   al*=mix(1.,r/(r+.5*L),1.-twig)*smoothstep(.16,.5,d);m.xy+=u1*q.y*(r+L)+vec2(u1.y,-u1.x)*q.x*r;k=vec4(c.y,al,twig,fract(c.y*7.31));rel=P-cameraPosition;gl_Position=projectionMatrix*m;}`,
  `void main(){
   float n=texture2D(snowGrain,q*.045+k.x*3.7).b-.5,R=length(q)+(k.z>.5?0.:1.1*n),e=1.-smoothstep(.70,1.,R);if(e*k.y<.03)discard;
   vec3 N=normalize(vec3(q*.9+n,sqrt(max(.06,1.-min(1.,dot(q,q))))));N=normalize((vec4(N,0.)*viewMatrix).xyz);vec3 col=k.z>.5?vec3(.030,.034,.022)*(.6+.8*max(dot(N,toSun),0.)):flakeLit(N,.30+.70*k.w,.35)*(1.+.25*n);
   col=mix(mistC,col,exp(-mistDepth(rel,mistD)));gl_FragColor=vec4(col,e*k.y);}`,{transparent:true,depthWrite:false});
 // 雪尘：c = 终了半径、随机数、地面高、寿命
 flex.dust=pool(touch?90:280,`varying float low;void main(){
   float t=flakeClock-a.w,x=t/c.w;q=position.xy;k=vec4(0.);rel=vec3(0.);low=1.;if(t<0.||x>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec3 v,P=flakeAt(t,v);float r=c.x*(.22+.78*(1.-exp(-1.9*t)));P.y=max(P.y,c.z+.18*r);vec4 m=viewMatrix*vec4(P,1.);float d=max(.05,-m.z);r=min(r,d*.85);
   float w=c.y*40.+t*.5*sin(c.y*50.);vec2 o=mat2(cos(w),sin(w),-sin(w),cos(w))*q*r;vec2 f=(mat3(viewMatrix)*v).xy;float F=length(f);if(F>.05){f/=F;o+=f*dot(o,f)*min(1.5,.42*F);}m.xy+=o;vec3 W=P+(vec4(o,0.,0.)*viewMatrix).xyz;low=smoothstep(-.02,.42,W.y-c.z);
   float al=smoothstep(0.,.09,t)*pow(1.-x,1.25)*smoothstep(.18,.95,d);k=vec4(c.y,al,x,fract(c.y*7.31));rel=P-cameraPosition;gl_Position=projectionMatrix*m;}`,
  `varying float low;void main(){
   float n=texture2D(snowGrain,q*.028+k.x*3.7+k.z*.01).b*.55+texture2D(snowGrain,q*.075-k.x*2.1-k.z*.02).b*.45-.5,D=(1.-smoothstep(.12,1.,length(q)+1.9*n))*(1.-smoothstep(.62,.98,length(q)));float al=min(.93,D*k.y*low*.95);if(al<.004)discard;
   vec3 c=flakeLit(normalize((vec4(q*.6+n,.8,0.)*viewMatrix).xyz),.35+.55*k.w,1.);c=mix(mistC,c,exp(-mistDepth(rel,mistD)));gl_FragColor=vec4(c,al);}`,{transparent:true,depthWrite:false});
 flex.lumps.m.name='落雪';flex.dust.m.name='雪尘';flex.lumps.m.renderOrder=3;flex.dust.m.renderOrder=4;flex.until=now+.3      // 开场先空画几帧，着色器提前编译
}
// ---- 找到这棵树在画面里的雪层：近景云杉、观景台实体树有雪网格，其余按锥形树冠估计 ----
function flexSource(t){
 const L=lechTrees,hit=(x,z)=>(x-t.x)**2+(z-t.z)**2<.1;
 const r=(t.hill!==undefined?[t.hill]:L.rows).find(r=>hit(r.x,r.z));if(r){r.m||=rowMatrix(r);const o=L.near.find(m=>/snow/.test(m.name)&&m.userData.kind===r.kind);return {row:r,geo:o?.geometry,m:r.m,wild:r.wild,yaw:r.yaw,tall:10.127,span:2.55*abs(r.w),h:10.127*r.s,y:r.y}}
 const M=new T.Matrix4();for(const {o,at,snow:s,home} of flex.bulky)if(s)for(let i=0;i<at.length;i++){if(hit(at[i][0],at[i][1])){const e=M.fromArray(home,16*i).elements,H=/pine/.test(o.name)?12.514:10.127,k=hypot(e[4],e[5],e[6]);return {obj:o,i,geo:o.geometry,m:M,wild:s.getX(i),yaw:s.getY(i),tall:H,span:2.5*k,h:H*k,y:e[13]}}}
 return {geo:null,wild:.35,yaw:0,span:.24*t.h+.3,h:t.h,y:t.base}
}
function shedCutJS(h,x,sd,shed){return -.10+1.25*shed+.9*(.25*sin(h*15+sd*5+x*6)+.25*sin(h*31-sd*9-x*11))}
function lumpJS(x,y,z,yaw){return .5+.5*sin(x*7.1+sin(y*5.3+yaw))*sin(z*6.7+cos(y*4.1-yaw))}
// 撞击：P 力度 0–1，(dx,dz) 受力方向，at 受力点高度（世界坐标）
function shakeTree(t,P,dx,dz,at){
 if(renderMode||!flex.lumps||t.pole)return;const S=flex.slots,L=hypot(dx,dz)||1;dx/=L;dz/=L;let s=S.find(s=>s.t===t);const age=s?now-s.start:9;
 if(s&&age<.45&&P<=s.P+.12)return;                                                      // 同一下接触不重复触发
 if(s)settleTree(s,true);else{if(S.length>3)settleTree(S[0],true);s={t}}
 const src=flexSource(t),h=max(1.5,src.h),yc=clamp(at-src.y,.3,.92*h),f=min(1.9,(.095+7.55/h)*.85);       // 自振频率按 Moore & Maguire (2004) 针叶树经验式，积雪时略低
 const left=clamp(1.05-max(0,src.wild),0,1),shed=src.wild<0?.35+.62*P:min(.95-src.wild,.62*P+.05)*(left>.12?1:.3);
 Object.assign(s,{src,P,dx,dz,h,yc,f,start:now,shed:max(0,shed),top:P*h*(.034+.10*exp(-h/3.5))*(1+.5*yc/h),done:false});S.push(s);flex.until=now+7;
 dropSnow(s,left);if(typeof trackMat!=='undefined')updateFlex(0);return s
}
// 晃动结束或被新的一下顶替：掉过的雪记到树上，图集贴片同步，走远了也还是秃的
function settleTree(s,drop){
 if(!s.done){const k=s.src.row||s.src.obj&&s.src.obj.name+s.src.i;if(k&&!flex.worn.has(k))flex.worn.set(k,s.src);s.done=true;const w=min(.95,s.src.wild+s.shed);
  if(s.src.row){const L=lechTrees,r=s.src.row,i=r.at??L.rows.indexOf(r);r.wild=w;L.cards.geometry.attributes.kind.setX(i,w);L.cards.geometry.attributes.kind.needsUpdate=true;for(const m of L.near){const a=m.geometry.attributes.shed,j=a?nearOwn(m).indexOf(i):-1;if(j>=0){a.setX(j,w);a.needsUpdate=true}}}
  else if(s.src.obj){s.src.obj.geometry.attributes.shed.setX(s.src.i,w);for(const b of flex.bulky)if(b.o===s.src.obj){b.key=null;const q=b.at[s.src.i],r=lechTrees.solid.find(r=>hypot(r.x-q[0],r.z-q[1])<.3);if(r){const a=lechTrees.solidCards.geometry.attributes.kind;a.setX(r.at,max(0,w));a.needsUpdate=true}}}
  s.shed=0}
 if(drop){const i=flex.slots.indexOf(s);if(i>=0)flex.slots.splice(i,1)}
}
// 从起点重新出发：掉光的树重新积上雪
function refillTrees(){
 for(const s of [...flex.slots])settleTree(s,true);
 for(const c of flex.worn.values())settleTree({done:false,src:{...c,wild:c.wild},shed:0},false);flex.worn.clear()
}
function dropSnow(s,left){
 const {src,P,h,yc,dx,dz,t}=s,A=[],k=touch?.45:1,rad=.24*h+1.2,G=[],n=5,x0=t.x-rad,z0=t.z-rad,e=2*rad/(n-1);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)G.push(heightAt(x0+i*e,z0+j*e));                    // 树下 5×5 点的雪面，粒子落地时间据此求
 const ground=(x,z)=>{const a=clamp((x-x0)/e,0,n-1.001),b=clamp((z-z0)/e,0,n-1.001),i=floor(a),j=floor(b),u1=a-i,v1=b-j,q=j*n+i;return (G[q]*(1-u1)+G[q+1]*u1)*(1-v1)+(G[q+n]*(1-u1)+G[q+n+1]*u1)*v1};
 const want=floor((26+230*P**1.25)*k*(.25+.75*left)),p=new V();
 if(src.geo){                                                                            // 直接取雪层网格上「这一下会松脱」的那些雪块
  const q=src.geo.attributes.position,to=min(.95,src.wild+s.shed);
  for(let i=0;i<want*14&&A.length<want;i++){const j=floor(rand(0,q.count)),x=q.getX(j),y=q.getY(j),z=q.getZ(j),l=lumpJS(x,y,z,src.yaw),c0=shedCutJS(y/10.127,x/5.67+.5,src.yaw,src.wild),c1=shedCutJS(y/10.127,x/5.67+.5,src.yaw,to);if(l<c0||l>=c1)continue;p.set(x,y,z).applyMatrix4(src.m);A.push([p.x,p.y,p.z])}
 }
 while(A.length<want*.8){const v=rand(.14,.97),r=src.span*(1-v)**.9*sqrt(rand(.25,1))+.05,a=rand(0,2*PI);A.push([t.x+r*cos(a),src.y+v*h,t.z+r*sin(a)])}
 const fall=(x,y,z,vx,vy,vz,g)=>{const wt=-9.81/g,Y=q=>y+wt*q+(vy-wt)*(1-exp(-g*q))/g,X=(q,p0,v0,w0)=>p0+w0*q+(v0-w0)*(1-exp(-g*q))/g;let lo=0,hi=7;for(let i=0;i<15;i++){const m=(lo+hi)/2;Y(m)>ground(X(m,x,vx,.42),X(m,z,vz,.16))?lo=m:hi=m}return [hi,X(hi,x,vx,.42),X(hi,z,vz,.16),Y(hi)]};
 const mark=[];
 for(const [x,y,z] of A){
  const rx=x-t.x,rz=z-t.z,r=hypot(rx,rz)+.05,go=.03+abs(y-src.y-yc)/11+rand(0,.16)+(R()<.22?rand(.2,1.5):0),kick=P*rand(.2,1.25),out=rand(.1,.9)*(.3+P),size=.014+.082*R()**2.7;
  const vx=dx*kick+rx/r*out,vz=dz*kick+rz/r*out,vy=rand(-.5,.75)*(.4+P),g=clamp(.022/size,.3,3.2),[T0,X,Z,Y]=fall(x,y,z,vx,vy,vz,g),born=now+go;
  flex.lumps.put([x,y,z,born],[vx,vy,vz,g],[size,R()+.001,T0,rand(.6,2.2)]);
  if(size>.034&&mark.length<(touch?14:38))mark.push([born+T0,X,Z,size]);
  // 碎雪从同一处散开，慢慢飘下
  for(let i=0,m=R()<k?floor(rand(1,3.4)):0;i<m;i++){const a=x+rand(-.16,.16),b=y+rand(-.1,.1),c=z+rand(-.16,.16),ux=vx*.6+rand(-.5,.5),uy=vy*.5+rand(-.2,.5),uz=vz*.6+rand(-.5,.5),gg=rand(3.4,8.5);flex.lumps.put([a,b,c,born+rand(0,.12)],[ux,uy,uz,gg],[rand(.0035,.0095),R()+.001,fall(a,b,c,ux,uy,uz,gg)[0],.5])}
  // 大块砸到下层枝条会碎开
  if(size>.05&&T0>.35&&R()<.5){const q=T0*rand(.3,.75),wt=-9.81/g,E=(1-exp(-g*q))/g,a=x+.42*q+(vx-.42)*E,b=y+wt*q+(vy-wt)*E,c=z+.16*q+(vz-.16)*E;flex.dust.put([a,b,c,born+q],[rand(-.3,.3),-.5,rand(-.3,.3),rand(4,6)],[rand(.22,.5),R()+.001,ground(a,c),rand(.7,1.4)])}
 }
 // 雪尘：整个树冠抖出一层，树脚再腾起一圈
 for(let i=0,m=Math.ceil((5+92*P)*k*(.3+.7*left));i<m;i++){const v=i/m*.86+rand(.04,.12),r=src.span*(1-v)**.9*rand(.35,1.05),a=rand(0,2*PI),y=src.y+v*h,x=t.x+r*cos(a),z=t.z+r*sin(a);
  flex.dust.put([x,y,z,now+.05+abs(v*h-yc)/11+rand(0,.45)],[cos(a)*rand(.2,1.)+dx*P*1.1,rand(-2.6,.2),sin(a)*rand(.2,1.)+dz*P*1.1,rand(2.6,7.5)],[rand(.42,1.05)*(.55+.6*P),R()+.001,ground(x,z),rand(1.5,3.6)*(.55+.5*P)])}
 for(let i=0,m=Math.ceil(9*P*k);i<m;i++){const a=rand(0,2*PI),x=t.x+rand(.2,1.1)*cos(a),z=t.z+rand(.2,1.1)*sin(a),y=ground(x,z);flex.dust.put([x,y+.12,z,now+.3+rand(0,.9)],[cos(a)*rand(.6,1.7),rand(.5,1.3),sin(a)*rand(.6,1.7),rand(4,7)],[rand(.45,.95),R()+.001,y,rand(1.1,2.3)])}
 if(P>.5)for(let i=0;i<14*k;i++){const a=rand(0,2*PI),y=src.y+yc+rand(-.5,1.6),x=t.x+rand(.1,.7)*cos(a),z=t.z+rand(.1,.7)*sin(a),V0=[cos(a)*rand(.3,1.6)+dx*rand(0,1.8),rand(.2,2.2),sin(a)*rand(.3,1.6)+dz*rand(0,1.8),rand(.9,2.2)];flex.lumps.put([x,y,z,now+rand(0,.08)],V0,[rand(.0022,.0042),-R()-.001,fall(x,y,z,...V0)[0],rand(4,8)])}      // 折断的细枝
 for(const o of [flex.lumps,flex.dust])for(const q of 'abc')o.B[q].needsUpdate=true;
 flex.clods.push(...mark)
}
// 每帧：推进槽位、写入着色器参数、让影子跟着重画、到点落地的雪块在雪面上留下雪窝
function updateFlex(dt){
 u.flakeClock.value=now;const S=flex.slots;
 for(let i=S.length;i--;)if(now<S[i].start||now-S[i].start>7)settleTree(S[i],true);
 S.forEach((s,i)=>{const a=now-s.start,w=2*PI*s.f,w2=w*3.6,end=1-sm(5,7,a);u.hitA.value[i].set(s.t.x,s.t.z,s.src.y,s.h);
  u.hitB.value[i].set(s.dx,s.dz,s.top*end*sin(w*a)*exp(-.11*w*a),.24*s.top*end*sin(w2*a)*exp(-.075*w2*a));
  if(!s.done&&a>.6+s.h/11)settleTree(s,false);u.hitC.value[i].set(a,s.P*end,s.yc,s.shed)});
 if((S.length||u.hitN.value)&&(!touch||++flex.tick%3===0))sunLight.shadow.needsUpdate=true;u.hitN.value=S.length;
 const c=cam.position;u.flexBody.value.set(c.x,c.y,c.z,!renderMode&&snowBody?.trees?.some(t=>abs(t.x-c.x)<.3*t.h+1.3&&abs(t.z-c.z)<.3*t.h+1.3&&c.y<t.base+t.h+1)?1.12:0);
 if(flex.lumps)flex.lumps.m.visible=flex.dust.m.visible=now<flex.until&&now>flex.until-9;
 if(flex.clods.length){flex.clods=flex.clods.filter(([t,x,z,r])=>{if(now<t-9)return false;if(now<t)return true;const e=[x,z,6.283*treeHash(x,z,3),9,r,now];clod(...e);trail.push(e);if(trail.length>720)trail.shift();return false})}
 const g=u.splat.value;if(g.y>0){g.x=now-g.z;if(g.x>2.6||g.x<0)g.set(0,0,0,0)}
}
// 雪面痕迹图：雪块砸出的小坑和周围拱起的碎雪
function clod(x,z,a,l,r,t,fade=1){
 const o=u.walkOrigin.value;if(!trace||abs(x-o.x)>10.7||abs(z-o.y)>10.7)return;const k=trace,s=max(.03,r*1.5);k.save();k.translate(((x-o.x)/field+.5)*res,((z-o.y)/field+.5)*res);k.rotate(a);k.scale(unit*s,unit*s);k.globalAlpha=.8*fade;
 k.fillStyle='rgba(20,30,235,.85)';for(let i=0;i<7;i++){const b=i*.9+a*5,d=.75+.35*sin(i*2.7+a*9),q=.34+.22*sin(i*4.1+a*3);k.beginPath();k.ellipse(d*cos(b),d*sin(b),q,q*.7,b,0,2*PI);k.fill()}
 k.fillStyle='rgba(120,30,60,.7)';k.beginPath();k.ellipse(0,0,.62,.5,0,0,2*PI);k.fill();k.restore();trackMat.needsUpdate=true
}
// 走路蹭到、飞行中扫过树冠：只有画面反馈，不改动运动
function lightTouch(s,t,v){
 const sp=hypot(v.x,v.y,v.z),first=now-(t.seen??-9)>.7;t.seen=now;if(!first||trekking||sp<.6)return;
 shakeTree(t,s.fly?clamp(sp/22,.12,.75):clamp(sp*.055,.06,.24),v.x,v.z,s.feet+1.05)
}
function brushCrown(s){
 if(now<(s.brushed||0)&&s.brushed-now<1||s.speed<2.2)return;const v=s.body.linvel(),p=s.body.translation();
 for(const t of nearTrees(p.x,p.z)){const y=p.y-t.base;if(y<.12*t.h||y>t.h+.3||now-(t.seen??-9)<1.1&&now>=t.seen)continue;
  if(hypot(p.x-t.x,p.z-t.z)<radius+(t.pine?.25:.2)*t.h*max(0,1-y/t.h)**.85+.1){t.seen=now;s.brushed=now+.12;shakeTree(t,clamp(.10+.016*s.speed,.12,.42),v.x,v.z,p.y);return}}
}
function nearTrees(x,z){return snowBody.trees.filter(t=>abs(t.x-x)<5&&abs(t.z-z)<5)}
function splashLens(k){u.splat.value.set(0,k,now,rand(0,50))}
// ===== 雪景统一层：全村太阳阴影图、雪面共用光照、墙脚雪沫与接触遮蔽、云杉图集与近景实体、可玩区外林带 =====
const lechArea={x0:-100,z0:-248,w:244,d:208,n:.4};               // 雪面高度图覆盖范围（米）
param('lechSun',new T.Matrix4());param('lechSun2',new T.Matrix4());param('lechDepth',null);param('lechTop',null);param('lechOn',0);
const lechGL=`
uniform mat4 lechSun,lechSun2;uniform sampler2D lechDepth,lechTop;uniform float lechOn;
float lechEdge(vec3 q){return max(max(abs(q.x),abs(q.y)),abs(q.z));}
float lechCover(vec3 p){float e=min(lechEdge((lechSun*vec4(p,1.)).xyz),lechEdge((lechSun2*vec4(p,1.)).xyz));return lechOn*(1.-smoothstep(.97,1.,e));}
// 真实几何的太阳可见度：16 点旋转采样，半影约 0.15 m 起随遮挡距离变宽
float lechShadow(vec3 p,vec3 N,float bias){
 float cover=lechCover(p);if(cover<=0.)return 1.;                                // 图外不采样
 vec4 P4=vec4(p+N*bias,1.);vec3 q=(lechSun*P4).xyz;float part=0.;if(lechEdge(q)>.985){q=(lechSun2*P4).xyz;part=.5;}
 q=q*.5+.5;q.y=q.y*.5+part;                                                         // 图集：下半村内，上半观景坡
 float a=6.2831*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec2 texel=vec2(1./4096.);float wide=0.,cnt=0.;
 for(int i=0;i<4;i++){float t=a+1.5708*float(i);float d=texture2D(lechDepth,q.xy+vec2(cos(t),sin(t))*texel*9.).r;if(d<q.z){wide+=q.z-d;cnt+=1.;}}
 float r=1.3+clamp(cnt>0.?wide/cnt*420.*.075:0.,0.,8.),s=0.;
 for(int i=0;i<12;i++){float f=sqrt((float(i)+.5)/12.),t=a+2.39996*float(i);s+=step(q.z,texture2D(lechDepth,q.xy+vec2(cos(t),sin(t))*texel*f*r).r);}
 return mix(1.,s/12.,cover);
}
float lechGround(vec2 p){vec2 q=(p-vec2(${lechArea.x0.toFixed(1)},${lechArea.z0.toFixed(1)}))/vec2(${lechArea.w.toFixed(1)},${lechArea.d.toFixed(1)});return texture2D(lechTop,q).r-14.;}
`;
// 地面、屋顶、墙帽、窗台的雪用同一套色板与受光公式（与原版雪地一致：groundShade→snowTint）
const lechSnowGL=`
uniform vec3 groundShade,snowTint;uniform float night,sunny,haze,warm,rose;uniform sampler2D snowGrain;
vec3 lechSnow(inout vec3 N,vec3 P,vec3 L,float sunVis,float dist){
 vec2 tilt=vec2(.31,-.57),face=vec2(-N.z,N.x);if(abs(dot(face,vec2(.478,-.878)))>.74*length(face)&&N.y<.86)tilt=vec2(.57,.31)*1.35;       // 陡面朝向正好与斜投影同向时，雪粒会拉成一条条毛发，换个方向投
 vec2 A=P.xz+P.y*tilt;mat2 R=mat2(.844,.536,-.536,.844);
 vec4 broad=texture2D(snowGrain,(R*A)*.031+.17),drift=texture2D(snowGrain,(R*A)*vec2(.21,.12)+.4),dust=texture2D(snowGrain,A*.83+.3),fine=texture2D(snowGrain,(R*A)*2.4);
 float near=1.-smoothstep(3.,16.,dist);
 vec3 T1=normalize(cross(N,vec3(0.,.02,1.))),B1=cross(N,T1);
 vec2 g=(broad.xy-.5)*.20+(drift.xy-.5)*.26+((dust.xy-.5)*.17+(fine.xy-.5)*.08)*near;
 N=normalize(N+T1*g.x+B1*g.y);
 float cloud=saturate(haze),facing=dot(N,L),sky=.5+.5*N.y;
 float direct=.62*smoothstep(-.17,.61,facing)+.38*saturate(.53+1.48*(facing-L.y));
 float shade=.11+.19*cloud+.045*night;
 float lit=.55+.188*sunny-.094*night+(.76+.28*sunny)*(direct-.55)+.16*(facing-L.y);
 lit=mix(lit,.58+.33*(facing-L.y),cloud*.87);
 lit=mix(shade,saturate(lit),mix(1.,sunVis,clamp(.38+.72*sunny-.345*haze-.193*night,.035,1.)));
 vec3 c=mix(groundShade,snowTint,saturate(lit));
 float scatter=smoothstep(-.16,.47,facing)*sunVis;
 c+=vec3(.093,.027,-.012)*(warm+.69*rose)*scatter*.62+vec3(-.031,-.013,.023)*(1.-scatter)*(1.-.85*cloud)*(1.-.82*night);
 c*=mix(.70,1.,smoothstep(.12,.80,sky));                                            // 雪檐底面见不到天空
 c*=1.+near*((dust.b-.5)*.05+(fine.b-.5)*.07)+.035*(drift.b-.5)+.05*(broad.b-.5);
 c+=vec3(.06,.08,.09)*smoothstep(.79,.966,dust.a)*smoothstep(.42,.69,dust.b)*(1.-smoothstep(1.8,5.,dist))*sunVis*(1.-cloud)*(1.-.8*night);
 return pow((clamp(c,vec3(.018),vec3(1.))+.055)/1.055,vec3(2.4));
}`;
function lechPatch(mat,key,body,extra=''){
 const prior=mat.onBeforeCompile,priorKey=mat.customProgramCacheKey?.call(mat)||'';
 mat.onBeforeCompile=(s,r)=>{
  prior?.call(mat,s,r);
  for(const k of ['lechSun','lechSun2','lechDepth','lechTop','lechOn','groundShade','snowTint','night','sunny','haze','warm','rose','snowGrain'])s.uniforms[k]=u[k];
  s.vertexShader='varying vec3 lechP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlechP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 lechP;\n'+lechGL+lechSnowGL+extra)
   .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
   // 近处用原阴影图，8–18 m 过渡到全村阴影图；两图来自同一批几何
   .replace('#include <lights_fragment_begin>',`
    vec3 lechN=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix),lechL=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
    float lechD=distance(lechP,cameraPosition),lechFar=1.;if(lechD>8.)lechFar=mix(1.,lechShadow(lechP,lechN,.10),smoothstep(8.,18.,lechD));
    `+T.ShaderChunk.lights_fragment_begin.replace('RE_Direct( directLight,','if(UNROLLED_LOOP_INDEX==0)directLight.color*=lechFar;\n\t\tRE_Direct( directLight,').replace(/(#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS[\s\S]*?#pragma unroll_loop_end)/,m=>m.replace('if(UNROLLED_LOOP_INDEX==0)directLight.color*=lechFar;','')))
   .replace('#include <opaque_fragment>',body+'\n#include <opaque_fragment>')
 };
 mat.customProgramCacheKey=()=>priorKey+'|'+key;mat.needsUpdate=true
}
function lechSnowMaterial(mat){
 lechPatch(mat,'lech-snow-2',`
  vec3 sN=inverseTransformDirection(normal,viewMatrix);float vis=min(getShadowMask(),lechFar);
  #ifdef USE_COLOR
   float occ=clamp(dot(vColor.rgb,vec3(.333)),.25,1.);
  #else
   float occ=1.;
  #endif
  outgoingLight=lechSnow(sN,lechP,lechL,vis,lechD)*mix(.72,1.,occ);
 `)
}
// 墙、木作、石作：贴地处的遮蔽、潮痕、风吹上墙的雪沫；wall=1 时另加抹灰墙的水渍与色差
function lechWallMaterial(mat,wall=0,lech=0){
 lechPatch(mat,'lech-wall-2'+wall+lech,`
  {
   float gy=lechGround(lechP.xz+lechN.xz*.22),h=lechP.y-gy,side=1.-smoothstep(.35,.75,abs(lechN.y));
   float qa=floor(atan(lechN.z,lechN.x)*2.5465+.5)*.3927;vec2 A=vec2(dot(lechP.xz,vec2(-sin(qa),cos(qa))),lechP.y);          // 水平坐标的方向按 22.5° 取整，墙面起伏不再把纹样扭成旋涡
   ${lech?'A.x=dot(lechP.xz,lechAlong(lechP,lechN));':''}
   ${wall?'':'if(h<1.35&&side>0.){'}                                                    // 更高处以下各项权重均为 0
   float n1=texture2D(snowGrain,A*vec2(.045,.06)+.2).b,n2=texture2D(snowGrain,A*vec2(.23,.31)+.6).b,n3=texture2D(snowGrain,A*1.7).b;
   ${wall?`
   float n4=texture2D(snowGrain,A*vec2(.33,.012)+.1).b;
   outgoingLight*=mix(vec3(.87,.865,.85),vec3(1.08,1.07,1.045),smoothstep(.30,.72,n1*.6+n2*.4));
   float streak=smoothstep(.52,.74,n4)*smoothstep(.2,1.9,h);outgoingLight*=1.-streak*vec3(.13,.125,.115);
   outgoingLight*=1.+.10*(n3-.5);`:''}
   float damp=(1.-smoothstep(.10,.55+.75*n1,h))*side;outgoingLight*=mix(vec3(1.),vec3(.70,.71,.75),damp*(.55+.45*n2));
   outgoingLight*=mix(1.,.58+.42*smoothstep(-.02,.62,h),side);                      // 接触遮蔽
   float reach=.022+.060*smoothstep(.38,.70,n1)+.030*(n2-.5);
   float cling=(1.-smoothstep(reach-.012,reach+.016+.02*n3,h))*side;                  // 贴地一圈薄雪边，边缘缓缓起伏
   if(cling>.002){
    vec3 sN=normalize(lechN+vec3(0.,.55,0.));float vis=min(getShadowMask(),lechFar);
    outgoingLight=mix(outgoingLight,lechSnow(sN,lechP,lechL,vis,lechD),saturate(cling)*.80);
   }
   ${wall?'':'}'}
  }`)
}
// ---- 雪面高度图：地形 + 墙脚雪坡，供墙面查询离雪面多高 ----
function lechTopMap(){
 const a=lechArea,w=round2(a.w/a.n),h=round2(a.d/a.n);
 let half=unpack.take('wall',w,h);
 if(!half){const f=new Float32Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)f[j*w+i]=heightAt(a.x0+(i+.5)*a.n,a.z0+(j+.5)*a.n);
 villageHouses.traverse(o=>{if(o.name!=='Lech 雪脚')return;const p=o.geometry.attributes.position;
  for(let k=0;k<p.count;k++){const i=floor((p.getX(k)-a.x0)/a.n),j=floor((p.getZ(k)-a.z0)/a.n);if(i>=0&&j>=0&&i<w&&j<h)f[j*w+i]=max(f[j*w+i],p.getY(k))}});
 half=new Uint16Array(w*h);for(let i=0;i<half.length;i++)half[i]=T.DataUtils.toHalfFloat(f[i]+14)}
 const t=new T.DataTexture(half,w,h,T.RedFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;u.lechTop.value=t
}
const round2=x=>Math.round(x);
// ---- 云杉 ----
const lechTrees={rows:[],near:[],tex:{}};
async function loadSpruce(){
 for(const [k,uri] of Object.entries(window.LECH.spruce)){const im=new Image();im.src=await uri;await im.decode();let src=im;if(touch){const w=im.width/2,h=im.height/2;try{src=await createImageBitmap(im,{resizeWidth:w,resizeHeight:h,resizeQuality:'high',premultiplyAlpha:'none'})}catch{src=document.createElement('canvas');src.width=w;src.height=h;const c=src.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(im,0,0,w,h)}}      // 先用位图缩小：画布会把透明处的颜色抹成黑，枝叶边上就有一圈黑边
 const t=new T.Texture(src);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;if(k==='c')t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;lechTrees.tex[k]=t;t.userData.lechFullUpload=true;renderer.initTexture(t);await yieldScene();}
 window.LECH.spruce=null;
}
const treeHash=(x,z,k)=>{const s=sin(x*127.1+z*311.7+k*74.7)*43758.5453;return s-floor(s)};
function spruceRow(t,wild=0){
 const a=treeHash(t.x,t.z,1),b=treeHash(t.x,t.z,2),c=treeHash(t.x,t.z,3),s=t.h/10.127;
 return {x:t.x,y:t.y,z:t.z,s,w:s*(.64+.34*a),yaw:2*PI*b,tone:.80+.30*c,wild,kind:spruceKind(t.x,t.z,t.h,wild===1)}
}
// 三种冠形按树位分配：林子里多是细高的和一侧稀的，空旷处多是枝到地面的；五米以下的小树不用下部露干的那种
function spruceKind(x,z,h,dense){const e=treeHash(x,z,5),k=dense?e<.24?0:e<.64?1:2:e<.40?0:e<.72?1:2;return h<5&&k===2?(e<.86?0:1):k}
// 先把三种云杉长出来：实体网格、碰枝条用的外轮廓、远景图集（90_松树图集.py）都出自同一份几何
async function growSpruces(){
 const trunk=closeAssets.spruce.find(p=>p.tag==='trunk').geometry;lechTrees.grown=spruceKinds.map((_,k)=>growSpruce(k,trunk));await yieldScene();lechTrees.deck=touch?lechTrees.grown:spruceKinds.map((_,k)=>growSpruce(k,trunk,.85));
 lechTrees.grown.forEach((g,k)=>closeAssets['spruce'+k]=[{tag:'needles',geometry:g.needles}])
}
// 每棵树自己的样子都由朝向角推出来，贴片（着色器）和近处的实体树用同一套：树干略歪，针叶偏蓝或偏黄
const fraction=v=>v-floor(v),spruceTint=(yaw,v)=>{const h=fraction(yaw*3.77);return new C(v*mix(.88,1.10,h),v*mix(1.02,1.,h),v*mix(1.07,.84,h))};
function rowMatrix(r){const o=new T.Object3D(),k=.032*fraction(r.yaw*7.31);o.position.set(r.x,r.y,r.z);o.rotation.y=r.yaw;o.scale.set(abs(r.w),r.s,abs(r.w));o.updateMatrix();const m=o.matrix.clone();m.elements[4]+=k*sin(r.yaw*3)*r.s;m.elements[6]+=k*cos(r.yaw*3)*r.s;return m}
// 掉雪（wild：0 满枝积雪，1 无雪）：整枝成片地掉，阈值之上只留雪团的核心；远处缩小后按图集标定的平均保雪量接上，走近走远亮度不跳
const shedGL=`
 float shedCut(float h,float x,float sd,float shed){return -.10+1.25*shed+.9*(.25*sin(h*15.+sd*5.+x*6.)+.25*sin(h*31.-sd*9.-x*11.));}
 // 冠形起伏：左右两侧、每棵树各不相同的收放和歪梢，避免一排树影成锯齿
 // 每棵树自己的冠形：有的上半瘦、有的下半稀、有的收腰，两侧不对称，偶尔缺一枝
 float crownHash(float v){return fract(sin(v)*43758.5453);}
 float crownOwn(float h,float s,float sd){bool l=s<0.;float e=crownHash(l?sd*73.1+.7:sd*29.9+2.3),a=crownHash(sd*91.7),g=(h-.42)/.17,k=(h-.14-.55*crownHash(sd*17.9+(l?3.:0.)))/.04;
  return (a<.34?.75*smoothstep(.28,.92,h):a<.67?.80*(1.-smoothstep(.03,.48,h)):.50*exp(-g*g))*(.35+.65*crownHash(sd*47.3))*(.4+1.2*e)+1.5*step(.6,e)*exp(-k*k);}
 float crownSway(float h,float x,float sd,float amp,float own){float s=x-.5,q=s<0.?sd:sd*1.7+2.,n=.5+.28*sin(h*17.+q*5.)+.22*sin(h*39.-q*8.);
  return clamp(.5+s*(1.+amp*(n*n+.34+.34*sin(sd*13.))+(own>0.?own*crownOwn(h,s,sd):0.))+.07*amp*sin(sd*5.)*h*h,.012,.988)-x;}
`;
// 山坡上的树高常有 20–30 m。整棵换模型会让积雪和树冠在一帧内跳变。
// 按同一根部、高度、视点算权重，利用已有多重采样逐步换掉树枝，共用深度与阴影。无多重采样时改用互补的像素。
// 在密林里按实体名额以外最近一棵树的距离收紧过渡区，避免排位交换时又变成硬切。
const spruceBand={value:new T.Vector3()};
// 观景坡原有的 39 棵常驻大树，不占动态树池名额。两套绘制都按根部距离过渡。
const deckStart=108,deckEnd=140;
const spruceBlendGL=`
 uniform vec3 spruceBand;
 float deckBlend(vec3 root){
  return 1.-smoothstep(${deckStart.toFixed(1)},${deckEnd.toFixed(1)},length(cameraPosition-root));
 }
 float spruceBlend(vec3 root,float h){
  if(spruceBand.y<=0.)return 1.;
  float d=length((cameraPosition-root-vec3(0.,4.*h,0.))*vec3(1.,.8,1.));
  return 1.-smoothstep(spruceBand.x,spruceBand.y,d);
 }
`;
const sprucePixel='fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))';
function spruceDetail(src,depth=false,deck=false){
 const mat=depth?src:src.clone(),prior=src.onBeforeCompile,key=src.customProgramCacheKey();
 if(!depth){mat.alphaToCoverage=true;mat.userData.spruceDetail=true;mat.userData.spruceDeck=deck}
 mat.onBeforeCompile=(s,r)=>{
  prior.call(mat,s,r);s.uniforms.spruceBand=spruceBand;
  const vary='varying float spruceAlpha;\n';
  if(depth)s.uniforms.spruceEye={value:cam.position};      // 画影子时取玩家位置，不能用太阳相机
  const blend=depth?'uniform vec3 spruceEye;\n'+spruceBlendGL.replaceAll('cameraPosition','spruceEye'):spruceBlendGL;
  s.vertexShader=vary+blend+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   spruceAlpha=${deck?'deckBlend(instanceMatrix[3].xyz)':'spruceBlend(instanceMatrix[3].xyz,instanceMatrix[1].y)'};`);
  s.fragmentShader=vary+'uniform vec3 spruceBand;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   if(spruceAlpha<=0.||(spruceAlpha<1.&&${depth?'':'spruceBand.z==0.&&'}${sprucePixel}>=spruceAlpha))discard;`);
  if(!depth)s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
   gl_FragColor.a=(spruceAlpha>=1.||spruceBand.z==0.)?1.:clamp(spruceAlpha*1.60+spruceBand.z*(.5-${sprucePixel}),0.,1.);`)
 };
 mat.customProgramCacheKey=()=>key+(deck?'|spruce-deck':'|spruce-detail');return mat
}
function cardMaterial(cast){
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{spruceBand,colorMap:{value:lechTrees.tex.c},shapeMap:{value:lechTrees.tex.n},toSun:{value:new V()},cut:{value:lechTrees.cut},
   sunC:{value:new V()},skyC:{value:new V()},lowC:{value:new V()},airC:u.airC,airB:u.airB,mistC:u.mistC,mistD:u.mistD,lechSun:u.lechSun,lechSun2:u.lechSun2,lechDepth:u.lechDepth,lechTop:u.lechTop,lechOn:u.lechOn,snowGrain:u.snowGrain,hitN:u.hitN,hitA:u.hitA,hitB:u.hitB,hitC:u.hitC},
  vertexShader:flexGL+`attribute vec4 at,form;attribute vec3 kind;uniform vec3 toSun;varying float sunVis;
   ${cast?'':spruceBlendGL+lechGL.replace('gl_FragCoord.xy','p.xz*97.')}
   varying vec2 t0,t1,t2,t3;varying float fa,fe,tone,wild,gone,mir,tall,seed,across,rag,own;varying vec3 bx,by,bz,mid,rel;
   const float HH=5.671,HW=2.8356;
   void main(){
    vec3 root=at.xyz;float s=at.w;mid=root+vec3(0.,5.06*s,0.);
    vec3 d=${cast?'toSun':'cameraPosition-mid'};float dist=length(d);d/=dist;
    float el=clamp(asin(clamp(d.y,-1.,1.)),-.12,1.25);vec3 flatD=normalize(vec3(d.x,0.,d.z)+1e-5);
    bx=vec3(flatD.z,0.,-flatD.x);vec3 view=normalize(flatD*cos(el)+vec3(0.,sin(el),0.));by=cross(view,bx);bz=view;
    float a=(atan(flatD.x,flatD.z)-form.y)/.78539816;a=mod(a,8.);float i0=floor(a);fa=smoothstep(.22,.78,a-i0);float i1=mod(i0+1.,8.);
    fe=smoothstep(.18,.62,el);
    vec2 q=uv;vec2 cell=vec2(.125,1./6.),pad=vec2(.0008,.002);q=clamp(q,pad*4.,1.-pad*4.);float row=2.*kind.z;                   // 每种冠形占两行：平视、俯视
    t0=(vec2(i0,row)+q)*cell;t1=(vec2(i1,row)+q)*cell;t2=(vec2(i0,row+1.)+q)*cell;t3=(vec2(i1,row+1.)+q)*cell;
    tone=form.z;wild=kind.x;gone=kind.y;mir=sign(form.x);tall=uv.y;seed=form.y;across=uv.x;rag=${cast?'.95':'.38*smoothstep(26.,60.,dist)*(1.-smoothstep(500.,900.,dist))'};own=form.y>20.?0.:${cast?'1.':'smoothstep(27.,52.,dist)*(1.-smoothstep(500.,900.,dist))'};      // 27 米内换实体树，冠形到那里还原；朝向角加了 8π 的是观景台实体树的贴片，不变形
    vec3 P=mid+bx*(uv.x-.5)*2.*HW*form.x+by*(uv.y-.5)*2.*HH*s;if(form.y<20.)P.xz+=.032*fract(form.y*7.31)*(uv.y*2.*HH-.611)*s*vec2(sin(form.y*3.),cos(form.y*3.));
    ${cast?'':'if(hitN>0){wild=min(.98,wild+flexShed(root.xz,P.y));P+=flexTrunk(P,root.xz);}'}
    vec4 mv=viewMatrix*vec4(P,1.);rel=P-cameraPosition;gl_Position=projectionMatrix*mv;
    sunVis=1.;
    ${cast?'':'if(gone>.5)gone=form.y>20.?deckBlend(root):spruceBlend(root,s);if(gone>=1.||mv.z>12.)gl_Position=vec4(2.,2.,2.,1.);else sunVis=form.w*lechShadow(mid+vec3(0.,1.5,0.),vec3(0.),0.);'}
   }`,
  fragmentShader:`uniform vec3 spruceBand;uniform sampler2D colorMap,shapeMap,snowGrain;uniform vec3 sunC,skyC,lowC,toSun,airC,airB,mistC;uniform float mistD;
   varying vec2 t0,t1,t2,t3;varying float fa,fe,tone,wild,gone,mir,tall,sunVis,seed,across,rag,own;varying vec3 bx,by,bz,mid,rel;${mistGL}${shedGL}
   vec4 pair(sampler2D m,vec2 a,vec2 b){return fa<=0.?texture2D(m,a):fa>=1.?texture2D(m,b):mix(texture2D(m,a),texture2D(m,b),fa);}
   vec4 pick(sampler2D m,vec2 o){return fe<=0.?pair(m,t0+o,t1+o):fe>=1.?pair(m,t2+o,t3+o):mix(pair(m,t0+o,t1+o),pair(m,t2+o,t3+o),fe);}         // 权重为 0 的视角不采样
   void main(){
    vec2 o=rag+own>0.?vec2(crownSway(tall,across,seed,rag,own)*.125,0.):vec2(0.);vec4 c=pick(colorMap,o);vec2 fp=fwidth(t0)*vec2(textureSize(colorMap,0));float lod=max(0.,.5*log2(max(dot(fp,fp)*.5,1e-6)));
    float al=c.a*(1.+.32*lod);                                                      // 远处 mip 会把枝叶磨没，按级补回覆盖
    if(al<.42)discard;
    ${cast?'':`if(gone>0.&&spruceBand.z==0.&&${sprucePixel}<gone)discard;`}
    ${cast?'float rim=abs(across+o.x*8.-.5)*2./(.10+.80*(1.-tall));if(fract(sin(dot(floor(vec2(across*62.,tall*118.)),vec2(12.9898,78.233))+seed)*43758.5453)<.62*smoothstep(.35,1.,rim))discard;gl_FragColor=vec4(1.);      // 冠缘枝叶稀疏，影子边缘透光':`
    vec4 k=pick(shapeMap,o);vec2 e=k.xy*2.-1.;vec3 N=normalize(bx*e.x*mir+by*e.y+bz*sqrt(max(.05,1.-dot(e,e))));
    // 图集的蓝通道是降采样后的雪覆盖面积，不是近景网格上雪团的厚度。
    // 先用相同的掉雪阈值算保留量，再对缩小的树冠做面积平均，避免稀疏雪枝被二次抹去。
    float cut=shedCut(tall,across+o.x*8.,seed,wild);
    float keep=mix(1.-smoothstep(.15,.91,cut),1.-smoothstep(.18,.86,wild),smoothstep(.65,3.5,lod));
    float ice=clamp(max(k.b,smoothstep(.105,.55,c.b)),0.,1.);
    vec3 bare=mix(mix(vec3(.042,.060,.050),vec3(.030,.040,.024),wild),mix(vec3(.060,.080,.066),vec3(.078,.080,.046),wild),k.b)*tone*tone*1.3*mix(.55,1.,smoothstep(.05,.70,tall));
    vec3 hue=seed>20.?vec3(1.):mix(mix(vec3(.88,1.02,1.07),vec3(1.10,1.,.84),fract(seed*3.77)),vec3(1.),smoothstep(.10,.60,k.b));bare*=hue;      // 只给针叶上色，雪不变
    float coat=keep*ice;
    vec3 base=mix(c.rgb*mix(tone,.91+.14*(tone-.8),ice)*hue,bare,(1.-keep)*smoothstep(.015,.34,ice));
    float inner=smoothstep(-.1,.75,dot(N,vec3(0.,1.,0.))*.5+.5);
    float vis=sunVis;
    vec3 light=mix(lowC,skyC,.5+.5*N.y)*(.62+.38*inner)+sunC*vis*(.92*max(0.,dot(N,toSun))+.02);
    // 按照实体雪的天空光与雪地反射补足贴片的背阴面。保留松针和枝间阴影。
    vec3 col=base*light*.31831+base*vec3(.040,.066,.108);
    col+=mix(lowC,skyC,.56)*vec3(.056,.064,.073)*(coat*(1.-.31*smoothstep(1.,3.8,lod))+.085*keep);
    float deep=length(rel);col=col*exp(-airB*deep)+airC*(1.-exp(-airB*deep));col=mix(mistC,col,exp(-mistDepth(rel,mistD)));
    float cover=smoothstep(.36,.60,al);
    if(gone>0.&&spruceBand.z>0.)cover*=clamp((1.-gone)*1.60+spruceBand.z*(${sprucePixel}-.5),0.,1.);
    gl_FragColor=vec4(col,cover);`}
   }`});
 if(!cast){m.alphaToCoverage=true;m.extensions.derivatives=true}
 return m
}
function cardMesh(rows,mat,name){
 const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);
 const uv=q.attributes.uv;g.setAttribute('uv',uv);
 const at=new Float32Array(rows.length*4),form=new Float32Array(rows.length*4),kind=new Float32Array(rows.length*3);
 rows.forEach((r,i)=>{at.set([r.x,r.y,r.z,r.s],4*i);form.set([r.w,r.yaw,r.tone,r.lit??1],4*i);kind.set([r.wild,0,r.kind],3*i)});
 g.setAttribute('at',new T.InstancedBufferAttribute(at,4));g.setAttribute('form',new T.InstancedBufferAttribute(form,4));g.setAttribute('kind',new T.InstancedBufferAttribute(kind,3));
 g.instanceCount=rows.length;const m=new T.Mesh(g,mat);m.frustumCulled=false;m.name=name;return m
}
function plantSpruces(){
 lechTrees.cut=.42;const rows=[];
 for(const t of routeTrees){
  if(t.near||!t.pine)continue;const r=spruceRow(t,treeShed(t.x,t.z));rows.push(r);
  r.m=rowMatrix(r);treeLimbs(r.m,modelLimbs('spruce'+r.kind))
 }
 // 观景台后方的针叶贴片（保留位置、高度与朝向）换成同一套云杉
 for(const [x,z,h] of wood.userData.farStand||[]){const r=spruceRow({x,y:heightAt(x,z)-.06,z,h},treeShed(x,z));r.m=rowMatrix(r);rows.push(r)}
 const M=new T.Matrix4(),P=new V(),Q=new T.Quaternion(),K=new V(),E=new T.Euler();
 wood.traverse(o=>{const k=o.name.match(/^Alpine approach ([0-7])$/);if(!k)return;o.visible=false;if(lechTrees['k'+k[1]])return;lechTrees['k'+k[1]]=1;
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);M.decompose(P,Q,K);E.setFromQuaternion(Q,'YXZ');const r=spruceRow({x:P.x,y:P.y,z:P.z,h:K.y*10},treeShed(P.x,P.z));r.yaw=E.y;r.m=rowMatrix(r);rows.push(r)}});
 lechTrees.rows=rows;const wild=valleyForest();
 lechTrees.wild=wild.length;lechTrees.all=[...rows,...wild];for(const r of lechTrees.hillRows)r.at+=rows.length;
 lechTrees.cards=cardMesh([...rows,...wild],lechTrees.mat=cardMaterial(false),'Lech • 云杉（图集）');lechTrees.cards.renderOrder=1;scene.add(lechTrees.cards);
 lechTrees.cast=cardMesh(rows,cardMaterial(true),'阴影云杉');
 lechTrees.cast2=cardMesh([...rows,...wild].filter(r=>abs(r.x)<175&&r.z>-95&&r.z<205),lechTrees.cast.material,'阴影云杉（观景坡）')
}
// 枝上的雪团近看是低面数的壳：10 米内让轮廓和掉雪断口按细噪声碎开，表面加细小起伏，不再是一片片平板
function crumbleSnow(m){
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
function shedSnow(src){
 const m=src.clone();m.customProgramCacheKey=()=>src.customProgramCacheKey()+'|shed';
 m.onBeforeCompile=(s,r)=>{src.onBeforeCompile.call(src,s,r);
  s.vertexShader='attribute vec2 shed;varying vec2 shedOf;varying vec3 shedP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshedOf=shed;shedP=position;if(hitN>0){mat4 M=modelMatrix*instanceMatrix;shedOf.x=min(.98,shed.x+flexShed(M[3].xz,(M*vec4(position,1.)).y));}');
  s.fragmentShader='varying vec2 shedOf;varying vec3 shedP;\n'+shedGL+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   {float lump=.5+.5*sin(shedP.x*7.1+sin(shedP.y*5.3+shedOf.y))*sin(shedP.z*6.7+cos(shedP.y*4.1-shedOf.y));if(lump+1.1*crumbK*(crumbN-.45)<shedCut(shedP.y/10.127,shedP.x/5.67+.5,shedOf.y,shedOf.x))discard;}`)
 };
 return m
}
function installNearSpruces(){
 const n=lechTrees.cap=touch?5:14,detail=new Map();
 wood.traverse(o=>{if(o.isInstancedMesh&&/^Lech (spruce|pine)\w* snow$/.test(o.name))crumbleSnow(o.material)});
 for(const tag of ['trunk','branches','needles','snow']){let shed=null;for(const kind of tag==='trunk'?[-1]:[0,1,2]){                     // 树干三种共用，其余各是各的
  let src=null;wood.traverse(o=>{if(!src&&o.isInstancedMesh&&/^Lech spruce/.test(o.name)&&o.name.endsWith(' '+tag))src=o});if(!src)continue;
  let g=kind<0?src.geometry:lechTrees.grown[kind][tag],mat=src.material;
  if(tag==='trunk')for(const q of [mat.map,mat.normalMap,mat.bumpMap])if(q){q.wrapS=q.wrapT=T.RepeatWrapping;q.repeat.set(3,3.4);q.needsUpdate=true}                          // 云杉树皮是一两厘米的小鳞片，原贴图放得太大
  if(tag==='snow'){const own=g;g=new T.BufferGeometry();g.setIndex(own.index);for(const [k,a] of Object.entries(own.attributes))g.setAttribute(k,a);g.setAttribute('shed',new T.InstancedBufferAttribute(new Float32Array(2*n),2));mat=shed||=shedSnow(mat)}
  if(!detail.has(mat))detail.set(mat,spruceDetail(mat));
  const m=new T.InstancedMesh(g,detail.get(mat),n);m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.name='Lech • 近景云杉 '+tag+(kind<0?'':kind);m.userData.kind=kind;m.setColorAt(0,new C(1,1,1));lechTrees.near.push(m);scene.add(m)
 }}
}
// 某个近景网格里依次放着哪几棵树：树干网格放全部，枝叶和雪按冠形分开
const nearOwn=m=>(lechTrees.shown||[]).filter(i=>m.userData.kind<0||lechTrees.all[i].kind===m.userData.kind);
// 山上、村西和村东用同一个连续过渡。实体候选发生变化时，被替换的树已完全退到贴片。
function updateSpruces(){
 const p=cam.position,L=lechTrees;if(!L.near.length)return;
 const lim=touch?15:27,slope=p.x>92-lim-2||p.z< -215+lim+2;
 if(L.at&&L.at.distanceToSquared(p)<.0625)return;(L.at||=new V()).copy(p);
 const list=[];const pick=(r,i)=>{const x=r.x-p.x,z=r.z-p.z;if(abs(x)>=lim||abs(z)>=lim)return;const d=hypot(x,z,(r.y+4*r.s-p.y)*.8);if(d<lim)list.push([d,i])};L.rows.forEach(pick);if(slope)for(const r of hillTrees(p.x,p.z,lim))pick(r,r.at);
 list.sort((a,b)=>a[0]-b[0]);
 const outer=max(1,(list[L.cap]?.[0]??lim)-.55);
 const samples=min(beauty?.samples||0,renderer.capabilities.maxSamples||0);
 spruceBand.value.set(max(.43*outer,outer-(touch?7:12)),outer,samples>1?.92/samples:0);
 list.length=min(list.length,L.cap);
 const key=list.map(a=>a[1]).sort((a,b)=>a-b).join();if(key===L.key)return;L.key=key;
 const kind=L.cards.geometry.attributes.kind;for(const i of L.shown||[])kind.setY(i,0);L.shown=list.map(a=>a[1]);for(const i of L.shown)kind.setY(i,1);kind.needsUpdate=true;
 for(const m of L.near){const own=nearOwn(m);m.count=own.length;m.visible=own.length>0;own.forEach((i,j)=>{const r=L.all[i],v=/snow/.test(m.name)?.90+.14*(r.tone-.8):.62+.42*r.tone;m.setMatrixAt(j,r.m||=rowMatrix(r));m.setColorAt(j,/needles/.test(m.name)?spruceTint(r.yaw,v):new C(v,v,v));m.geometry.attributes.shed?.setXY(j,r.wild,r.yaw)});m.instanceMatrix.needsUpdate=true;if(m.geometry.attributes.shed)m.geometry.attributes.shed.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 sunLight.shadow.needsUpdate=true
}
// ---- 静态太阳阴影图集（正交，4096×4096：下半村内、上半观景坡，仅在太阳角度变化时重画） ----
const lechShade={};
function bakeVillageShade(){
 const dir=sunLight.position.clone().sub(sunLight.target.position).normalize(),S=lechShade;
 if(!S.rt){
  const w=touch?2048:4096;S.w=w;S.rt=new T.WebGLRenderTarget(w,w,{format:renderer.capabilities.isWebGL2?T.RedFormat:T.RGBAFormat,depthTexture:new T.DepthTexture(w,w,T.UnsignedIntType)});S.rt.depthTexture.minFilter=S.rt.depthTexture.magFilter=T.NearestFilter;
  S.scene=new T.Scene();S.cam=new T.OrthographicCamera(-1,1,1,-1,1,420);const mat=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
  for(const root of [villageHouses,wayside])root.traverse(o=>{if(!o.isMesh||!o.castShadow||o.isInstancedMesh||/glass|light/i.test(o.name))return;const m=new T.Mesh(o.geometry,mat);o.updateWorldMatrix(true,false);m.matrixAutoUpdate=false;m.matrix.copy(o.matrixWorld);m.frustumCulled=false;S.scene.add(m)});
  S.scene.add(lechTrees.cast);u.lechDepth.value=S.rt.depthTexture;
  S.hill=new T.Scene();S.cam2=S.cam.clone();S.hill.add(lechTrees.cast2);                          // 观景台周围的实体树一并投影
  wood.traverse(o=>{if(!o.isMesh||!o.visible||!/^(Lech (spruce|pine)\w* (needles|branches|trunk)|Alpine approach [89]|Spruce • \w+|Frosted birches.*)$/.test(o.name))return;
   const k=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,map:o.material.alphaTest?o.material.map:null,alphaTest:o.material.alphaTest||0}),m=o.isInstancedMesh?new T.InstancedMesh(o.geometry,k,o.count):new T.Mesh(o.geometry,k);
   if(o.isInstancedMesh)m.instanceMatrix=o.instanceMatrix.clone();m.frustumCulled=false;S.hill.add(m)});
  renderer.domElement.addEventListener('webglcontextrestored',()=>{S.dir=null;sunLight.shadow.needsUpdate=true})        // 显存丢失恢复后重画
 }
 if(S.dir&&S.dir.distanceToSquared(dir)<1e-5)return;S.dir=dir.clone();
 const mid=new V(0,-2,-138);S.cam.position.copy(mid).addScaledVector(dir,210);S.cam.up.set(0,1,0);S.cam.lookAt(mid);S.cam.updateMatrixWorld();
 const inv=S.cam.matrixWorldInverse.clone().copy(S.cam.matrixWorld).invert(),lo=new V(1e9,1e9),hi=new V(-1e9,-1e9);
 for(const x of [-74,74])for(const z of [-214,-58])for(const y of [-19,30]){if(y>0&&(abs(x)>40))continue;const q=new V(x,y,z).applyMatrix4(inv);lo.min(q);hi.max(q)}
 Object.assign(S.cam,{left:lo.x,right:hi.x,bottom:lo.y,top:hi.y});S.cam.updateProjectionMatrix();
 const mid2=new V(0,4,42);S.cam2.position.copy(mid2).addScaledVector(dir,210);S.cam2.up.set(0,1,0);S.cam2.lookAt(mid2);S.cam2.updateMatrixWorld();
 const inv2=S.cam2.matrixWorld.clone().invert(),lo2=new V(1e9,1e9),hi2=new V(-1e9,-1e9);
 for(const x of [-128,128])for(const z of [-74,150])for(const y of [-26,abs(z)>100?0:34]){const q=new V(x,y,z).applyMatrix4(inv2);lo2.min(q);hi2.max(q)}
 Object.assign(S.cam2,{left:lo2.x,right:hi2.x,bottom:lo2.y,top:hi2.y,near:1,far:420});S.cam2.updateProjectionMatrix();
 lechTrees.cast.material.uniforms.toSun.value.copy(dir);
 const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,en=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;u.lechOn.value=0;const keep=u.lechDepth.value;u.lechDepth.value=null;
 const ac=renderer.autoClear;renderer.autoClear=false;S.rt.scissorTest=false;S.rt.viewport.set(0,0,S.w,S.w);renderer.setRenderTarget(S.rt);renderer.clear();
 S.rt.viewport.set(0,0,S.w,S.w/2);renderer.setRenderTarget(S.rt);renderer.render(S.scene,S.cam);S.rt.viewport.set(0,S.w/2,S.w,S.w/2);renderer.setRenderTarget(S.rt);renderer.render(S.hill,S.cam2);renderer.autoClear=ac;renderer.setRenderTarget(old);renderer.shadowMap.enabled=en;
 u.lechDepth.value=keep;u.lechOn.value=1;u.lechSun.value.multiplyMatrices(S.cam.projectionMatrix,S.cam.matrixWorldInverse);u.lechSun2.value.multiplyMatrices(S.cam2.projectionMatrix,S.cam2.matrixWorldInverse)
}
function updateWinter(){
 updateValley();updateHill();lifeGear();if(!lechTrees.cards)return;bakeVillageShade();updateSpruces();
 const q=lechTrees.mat.uniforms,k=(v,c,i)=>v.set(c.r,c.g,c.b).multiplyScalar(i);
 k(q.sunC.value,sunLight.color,sunLight.intensity);k(q.skyC.value,hemisphere.color,hemisphere.intensity);k(q.lowC.value,hemisphere.groundColor,hemisphere.intensity);
 q.toSun.value.copy(sunLight.position).sub(sunLight.target.position).normalize()
}
// 村内全部墙面、木作与雪换用统一光照；玻璃与灯不动
// 实测街区。光照数据来自实际几何半球积分。只衰减间接光，直射由实时阴影决定。
function bindDaylight(){
 const town=villageHouses.getObjectByName('Lech • 实拍街区');
 if(!town||!window.LECH.meta.skySamples)return;
 for(const mesh of town.children){
  const mat=mesh.material,k=mesh.name.slice(5);
  if(!mat.isMeshStandardMaterial||k==='雪'||k==='雪脚'||mat.userData.skyLit)continue;
  mat.userData.skyLit=true;
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const slate=k==='顶'||k==='木瓦',stone=k==='塔'||k==='邻石'||k==='石料',
    timber=['旧木','暖木','瓦墙','邻横','邻竖'].includes(k),metal=k==='铜';
  if(slate){mat.roughness=.72;mat.metalness=.09}
  if(timber)mat.roughness=.85;
  mat.customProgramCacheKey=()=>key+'|alpine-sky-v3|'+k;
  mat.onBeforeCompile=(sh,r)=>{
    prior.call(mat,sh,r);
    const replace=(s,a,b)=>{if(!s.includes(a))throw Error('日照材质锚点丢失 '+k+' '+a);return s.replace(a,b)};
    sh.vertexShader='attribute float skyFraction; varying float skyOpen;\n'+replace(sh.vertexShader,'#include <project_vertex>','#include <project_vertex>\nskyOpen = skyFraction;');
    sh.fragmentShader='varying float skyOpen;\n'+sh.fragmentShader;
    if(mat.map){
      // 同一张照片的粗细两档：恢复细石缝和板材色阶，不让邻接贴图漫进来。
      sh.fragmentShader=replace(sh.fragmentShader,'#include <map_fragment>',`#include <map_fragment>
       {
        float keyY=dot(diffuseColor.rgb,vec3(.24,.67,.09));
        vec3 coarse=texture2D(map,vMapUv,1.65).rgb*diffuse;
        #ifdef USE_COLOR
         coarse*=vColor.rgb;
        #endif
        float high=clamp((keyY+.035)/(dot(coarse,vec3(.24,.67,.09))+.035),.58,1.6);
        diffuseColor.rgb*=mix(1.,high,${stone?'.52':timber?'.31':'.23'}*(1.-smoothstep(22.,80.,length(vViewPosition))));
        ${timber?`float grey=dot(diffuseColor.rgb,vec3(.31,.60,.09));
         diffuseColor.rgb=mix(diffuseColor.rgb,grey*vec3(1.05,1.,.95),${k==='瓦墙'?'.22':'.13'});
         diffuseColor.rgb*=vec3(.91,.94,.96);`:''}
       }`);
    }
    sh.fragmentShader=replace(sh.fragmentShader,'#include <aomap_fragment>',`#include <aomap_fragment>
      {
        float sheltered=1.-skyOpen;
        float snowBounce=clamp(1.-.08*abs(lechP.y-lechGround(lechP.xz)),0.,1.);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec3 sunAz=normalize(vec3(lechL.x,0.,lechL.z));
        float aroundSun=dot(wn,sunAz);
        float day=sunny*(1.-night)*(1.-haze);
        // 天空亮度朝向太阳一侧渐增。积雪在靠地位置向上返冷光，深处有少量暖色二次反射。
        float vault=.76+.32*aroundSun+.055*wn.y;
        vec3 fill=mix(vec3(.99),vec3(.955,.982,1.015)*vault,day);
        fill+=vec3(.076,.081,.089)*snowBounce*max(.12,.8-wn.y)*day;
        vec3 cavity=mix(vec3(1.),vec3(.235,.207,.183),sheltered);
        reflectedLight.indirectDiffuse*=fill*cavity;
        reflectedLight.indirectSpecular*=mix(.3,1.,skyOpen);
        reflectedLight.directDiffuse*=1.0+.22*day;
        ${metal?`reflectedLight.indirectSpecular+=vec3(.092,.104,.116)*(.31+.69*wn.y*wn.y)*skyOpen*(1.-.84*night)*(.7+.3*max(0.,aroundSun));`:''}
      }`);
   };
   mat.needsUpdate=true;
 }
}

function winterize(){
 lechTopMap();const seen=new Set();
 for(const root of [villageHouses,wayside])root.traverse(o=>{
  const m=o.material;if(!o.isMesh||!m||seen.has(m)||m===terrain.material||!m.isMeshStandardMaterial||o.name==='Window light'||m.transparent||m.emissiveMap)return;seen.add(m);
  if(o.name==='Wind-packed snow'||o.name==='Lech 雪')lechSnowMaterial(m);
  else if(root===villageHouses&&!o.isInstancedMesh)lechWallMaterial(m,o.name==='Lech 围墙泥'||o.name==='Lech 灰泥'?1:0,o.name.startsWith('Lech ')&&o.name!=='Lech 围墙泥'&&o.name!=='Lech 墙帽'&&lechGrain[o.name.slice(5)]?1:0)
 });
}
// ===== 云杉：枝条、针叶片和枝上积雪按生长规则生成，三种冠形；树皮与针叶贴图沿用场景里的 CC0 雪云杉（补建，不是实拍树） =====
// 原来全场只有一棵高模加两层圆片状的雪：冠形近乎左右对称，雪像撒上去的碎纸。这里枝分轮长、长短疏密各侧不同，雪顺着枝条和小枝成条地压在上面，枝间露出深色的针叶
const spruceTall=10.127,spruceKinds=[
 {seed:4127,reach:1.86,low:.52,slim:.80,side:.13,face:.7,gap:.05,load:.50},                       // 空旷处：枝到地面，冠幅宽
 {seed:9203,reach:1.74,low:.38,slim:.92,side:.10,face:3.9,gap:.10,load:.50},                      // 细高：枝短而垂
 {seed:6611,reach:1.62,low:1.25,slim:.70,side:.30,face:2.2,gap:.17,load:.44}                      // 林缘：一侧厚一侧稀，下部有枯枝，中段缺几枝
];
function growSpruce(kind,trunk,fine=1){                                                             // fine：积雪网格的疏密，观景台上贴脸看的那几棵用更细的
 const K=spruceKinds[kind],R=lifeRng(K.seed),H=spruceTall,U=Math.sin,ex=Math.exp,card={P:[],N:[],T:[],C:[],I:[]},wood3={P:[],N:[],T:[],C:[],I:[]},ice={P:[],C:[],R:[],I:[]},cut=.2;                                        // R：离雪边多远（1 为雪边），着色器据此把边缘逐像素碎开；网格比雪边多铺一圈
 // 树干中心线取自树干网格的一圈圈顶点，枝条从真实的树干表面长出来
 const ring=[];{const p=trunk.attributes.position;for(let i=0;i<13*18&&i+12<p.count;i+=13){let x=0,y=0,z=0;for(let j=0;j<12;j++){x+=p.getX(i+j)/12;y+=p.getY(i+j)/12;z+=p.getZ(i+j)/12}if(!ring.length||y>ring.at(-1)[1]+.05)ring.push([x,y,z])}}
 const core=y=>{let i=0;while(i<ring.length-2&&ring[i+1][1]<y)i++;const a=ring[i],b=ring[i+1],t=clamp((y-a[1])/(b[1]-a[1]),0,1);return [mix(a[0],b[0],t),mix(a[2],b[2],t)]};
 const f1=6.28*R(),f2=6.28*R(),wide=(t,az)=>K.reach*pow(1-t,K.slim)*mix(.86,1,sm(0,.10,t))*mix(1,.58,sm(.70,.97,t))*(1+.12*U(t*25+f1)+.08*U(t*43+f2))*(1+K.side*cos(az-K.face-1.6*t))+.07;
 const hole=[.36+.2*R(),K.face+PI+.6*(R()-.5)];                                                      // 林缘那棵：背面中段缺一片
 const quad=(o,l,w,cell,bend,shade,flip)=>{                                                          // 一片小枝：从 o 沿 l 伸出、宽 w，中间拱起、末端垂下；cell 为贴图九宫格
  const n=new V().crossVectors(l,w).normalize();if(n.y<0||abs(n.y)<.12&&n.x*o.x+n.z*o.z<0)n.negate();const L=l.length(),k=card.P.length/3,[cu,cv]=cell,up=(flip?n.clone().multiplyScalar(.5).add(new V(.6*o.x/2.4,.10,.6*o.z/2.4)):n.clone().multiplyScalar(.45).add(new V(.35*o.x/2.4,.62,.35*o.z/2.4))).normalize(),m=R()<.5;
  for(const [s,b] of [[0,0],[.52,bend],[1,-bend*.7]])for(const e of [-.5,.5]){const p=o.clone().addScaledVector(l,s).addScaledVector(w,e).addScaledVector(n,b*L);card.P.push(p.x,p.y,p.z);card.N.push(up.x,up.y,up.z);const c=shade*mix(.62,1.12,s);card.C.push(c,c,c);card.T.push((cu+mix(.004,.996,(e+.5)*(m?1:-1)+(m?0:1)))/3,(cv+(flip?mix(.004,.996,s):mix(.996,.004,s)))/3)}
  const a=[0,1,3,0,3,2,2,3,5,2,5,4].map(i=>k+i),A=new V(),B=new V(),v=i=>new V(card.P[3*i],card.P[3*i+1],card.P[3*i+2]);A.subVectors(v(a[1]),v(a[0]));B.subVectors(v(a[2]),v(a[0]));const ok=A.cross(B).dot(n)>0;for(let i=0;i<12;i+=3)card.I.push(a[i],a[ok?i+1:i+2],a[ok?i+2:i+1])
 };
 const SPRAY=[[0,1],[0,2],[1,2],[2,2],[0,2],[1,2]],HANG=[[0,0],[2,1]],Y=new V(0,1,0);
 const stick=(at,r0,r1,n,shade)=>{const k=wood3.P.length/3;for(let i=0;i<=n;i++){const s=i/n,p=at(s),q=at(min(1,s+.05)),b=at(max(0,s-.05)),t=q.sub(b).normalize(),x=new V().crossVectors(t,Y).normalize(),y=new V().crossVectors(x,t),r=mix(r0,r1,s);for(let j=0;j<4;j++){const a=j*2*PI/3,N=x.clone().multiplyScalar(cos(a)).addScaledVector(y,U(a));wood3.P.push(p.x+r*N.x,p.y+r*N.y,p.z+r*N.z);wood3.N.push(N.x,N.y,N.z);wood3.T.push(j/3,s*2);wood3.C.push(shade,shade,shade)}if(i)for(let j=0;j<3;j++){const d=k+(i-1)*4+j;wood3.I.push(d,d+4,d+1,d+1,d+4,d+5)}}};
 // 雪：在枝条的平面坐标（沿枝 d、横向 u）里，顺着主枝和每根小枝各铺一条，合起来再按轮廓切边；厚度中间鼓、边上收
 const drape=(L,at,side,drop,runs,thick,lit)=>{
  thick*=1.3;const st=clamp(L/11,.078,.150)*.86*fine,su=clamp(L/17,.066,.100)*.82*fine,W=max(...runs.map(r=>max(abs(r[1]),abs(r[3]))+r[4]))+su,nd=Math.ceil((L*1.04)/st),nu=2*Math.ceil(W/su),ph=6.28*R(),C=new Float32Array((nd+1)*(nu+1));
  for(let i=0;i<=nd;i++)for(let j=0;j<=nu;j++){const d=i*st,u0=(j-nu/2)*su;let c=0;for(const [a,b,e,f,r,q] of runs){const x=e-a,y=f-b,t=clamp(((d-a)*x+(u0-b)*y)/(x*x+y*y+1e-6),0,1),v=r*(.76+.34*U(d*8.3+ph)*U(d*3.1-ph)+.17*U(d*19+2*ph+u0*6)),g=((d-a-t*x)**2+(u0-b-t*y)**2)/(v*v*mix(1,.55,t));if(g<5)c+=q*ex(-g)}C[i*(nu+1)+j]=min(1.5,c)-.40+.13*U(d*23+ph+2*U(u0*17))+.09*U(u0*37+d*11+ph*2)+.07*U(d*47+ph*3)*U(u0*53-ph)}
  const key=new Map(),k0=ice.P.length/3,put=(i,j,c)=>{const d=i*st,u0=(j-nu/2)*su,s=d/L,p=at(min(1,s)),h=c>0?thick*Math.sqrt(min(1,c*1.5)):c*.12;ice.R.push(1+c);if(s>1)p.addScaledVector(at(1).sub(at(.94)),(s-1)/.06);ice.P.push(p.x+side.x*u0,p.y-drop*abs(u0)+.012+h,p.z+side.z*u0);const v=lit*mix(.80,1,sat(c*2.2));ice.C.push(v);return ice.P.length/3-1};
  const V0=(i,j)=>{const k=i*(nu+1)+j;let v=key.get(k);if(v===undefined)key.set(k,v=put(i,j,C[k]));return v},E=(i,j,a,b)=>{const p=i*(nu+1)+j,q=a*(nu+1)+b,k=-(min(p,q)*4+(a!==i?1:2));let v=key.get(k);if(v===undefined){const t=(C[p]+cut)/(C[p]-C[q]);key.set(k,v=put(mix(i,a,t),mix(j,b,t),-cut))}return v};
  for(let i=0;i<nd;i++)for(let j=0;j<nu;j++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],c=q.map(([a,b])=>C[a*(nu+1)+b]>-cut);if(!c.includes(true))continue;const poly=[];for(let e=0;e<4;e++){const n=(e+1)%4;if(c[e])poly.push(V0(...q[e]));if(c[e]!==c[n])poly.push(E(...q[e],...q[n]))}for(let e=2;e<poly.length;e++)ice.I.push(poly[0],poly[e-1],poly[e])}
 };
 const bough=(y0,az,L,t,small)=>{
  const [cx,cz]=core(y0),dx=cos(az),dz=U(az),side=new V(-dz,0,dx),load=clamp(K.load+.95*(R()-.5)+.12*cos(az+.6)+.10*t,0,1);
  const a=mix(.03,.96,pow(t,1.3))+(R()-.5)*.18,c=mix(.44,.12,t);let b=mix(.72,.40,t)+.20*load*(1-t)+(R()-.5)*.14;b=min(b,a+c+(y0-.14)/L);const sw=(R()-.5)*.34*L;
  const at=s=>new V(cx+dx*L*s+side.x*sw*s*s,y0+L*(a*s-b*s*s+c*s*s*s),cz+dz*L*s+side.z*sw*s*s),edge=mix(.42,1,sat(L/(.75*wide(t,az)))),tone=mix(.62,1,edge),drop=.10+.22*R()*(1-.5*t);
  if(L>.42)stick(at,mix(.012,.030,sat(L/2.2))*(1-.3*t),.004,small?2:4,.9);
  const runs=[],put=(s,sg,l,phi)=>{
   const p=at(s),T1=at(min(1,s+.04)).sub(at(s-.04)).normalize(),flat=new V(T1.x,0,T1.z).normalize(),d=flat.clone().multiplyScalar(cos(phi)).addScaledVector(side,sg*U(phi));d.y=T1.y*cos(phi)-drop*U(phi)+(R()-.5)*.10;d.normalize();
   const roll=(R()-.5)*.7,w=new V().crossVectors(d,Y).normalize();w.applyAxisAngle(d,roll);const sh=tone*(.80+.42*R())*mix(.72,1.05,s);
   quad(p.clone().addScaledVector(d,-.05*l),d.clone().multiplyScalar(l),w.clone().multiplyScalar(l*(.74+.3*R())),l<.33?[1,0]:SPRAY[floor(R()*6)],.05+.06*R(),sh);
   if(l>.42&&R()<.62){const w2=w.clone().applyAxisAngle(d,(R()<.5?-1:1)*(.8+.5*R()));quad(p.clone().addScaledVector(d,.02).addScaledVector(Y,-.03),d.clone().multiplyScalar(l*.86),w2.multiplyScalar(l*.62),SPRAY[floor(R()*6)],.03,sh*.72)}
   if(t<.74&&l>.30&&R()<.66){const h=mix(.50,.26,t)*(.7+.6*R()),o=p.clone().addScaledVector(d,l*(.35+.25*R()));quad(o.addScaledVector(Y,.02),new V((R()-.5)*.12+dx*.05,-h,(R()-.5)*.12+dz*.05),d.clone().setY(d.y*.6).normalize().multiplyScalar(min(.62,l*.95)),HANG[floor(R()*2)],.04,sh*.66,true)}
   const q=load<.13?0:clamp(load*1.5+.75*(R()-.5),0,1.05);if(q>.42)runs.push([s*L,0,s*L+l*.88*cos(phi),sg*l*.88*U(phi),mix(.052,.092,sat(l/.8))*(.85+.35*R()),q])
  };
  let sg=R()<.5?1:-1;const gapL=clamp(L*.105,.105,.20);for(let s=.13+.05*R();s<.95;s+=gapL*.5/L*(.8+.4*R())){sg=-sg;const l=min(.88,(L*.47*pow(1-s,.72)*sm(-.12,.26,s)+min(.20,.26*L+.04))*(.78+.44*R()));put(s,sg,l,mix(1.05,.58,s)+(R()-.5)*.25)}
  {const T1=at(1).sub(at(.9)).normalize(),l=min(.50,.11+.22*L),w=new V().crossVectors(T1,Y).normalize();for(const e of [-.35,.35])quad(at(1).addScaledVector(T1,-.45*l),T1.clone().addScaledVector(Y,.10).normalize().multiplyScalar(l),w.clone().applyAxisAngle(T1,e).multiplyScalar(l*.72),e<0?[1,0]:[2,2],.02,tone*1.05)}
  if(load>.13){const s0=.10+.22*R()*(1-load),s1=load>.4?.99:.55+.4*R();for(let i=0;i<3;i++){const p=mix(s0,s1,i/3),q=mix(s0,s1,(i+1)/3);if(R()<.10+.25*(1-load))continue;runs.push([p*L,0,q*L,0,mix(.075,.125,sat(L/2))*(1-.35*p),.75+.45*R()])}
   if(runs.length)drape(L,at,side,drop,runs,mix(.045,.105,load)*mix(.62,1,sat(L/1.7)),mix(.66,1,edge)*mix(.92,1.06,t))}
 };
 for(let y=K.low;y<H-.92;){
  const t=y/H,n=(t>.88?3:t>.7?4:5)+(R()<.45?1:0),base=6.28*R(),dy=mix(.46,.21,t)*(.80+.42*R());
  for(let i=0;i<n;i++){const az=base+i*2*PI/n+(R()-.5)*.8,far=abs(((az-hole[1])%(2*PI)+3*PI)%(2*PI)-PI);if(R()<K.gap*(1-.6*t)||kind===2&&far<.75&&abs(t-hole[0])<.075)continue;bough(max(K.low*.8,y+(R()-.5)*.36*(1-t)),az,wide(t,az)*(.68+.42*R()),t)}
  if(t<.93)for(let i=0,m=2+floor(R()*2.4);i<m;i++){const az=6.28*R();bough(y+dy*(.25+.5*R()),az,wide(t,az)*(.34+.34*R()),t,true)}
  y+=dy
 }
 if(kind===2)for(let i=0;i<13;i++){const y=.45+1.3*R(),az=6.28*R(),[cx,cz]=core(y),L=.5+.8*R(),a=-.10-.25*R(),at=s=>new V(cx+cos(az)*L*s,y+L*(a*s-.12*s*s),cz+U(az)*L*s);stick(at,.016,.004,3,.8);const l=at(1).sub(at(.25));quad(at(.25),l,new V().crossVectors(l,Y).normalize().multiplyScalar(l.length()*.8),[1,1],.02,.55)}
 {const [cx,cz]=core(9.6);for(let i=0;i<3;i++){const a=i*PI/3+.3;quad(new V(cx,8.86,cz),new V(.03,1.24,.02),new V(cos(a)*.44,0,U(a)*.44),[2,0],0,1.0)}for(let i=0;i<4;i++){const a=i*1.7+.4,y=9.20+.11*i,l=.24-.04*i;drape(l,s=>new V(cx+cos(a)*l*s,y+.12*s-.03*s*s,cz+U(a)*l*s),new V(-U(a),0,cos(a)),.1,[[.02,0,l*.9,0,.042,1]],.028,1)}}
 const geo=(b,uv)=>{const g=new T.BufferGeometry(),n=b.P.length/3;g.setAttribute('position',new T.BufferAttribute(new Float32Array(b.P),3));if(b.N)g.setAttribute('normal',new T.BufferAttribute(new Float32Array(b.N),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(b.C.length===n?b.C.flatMap(v=>[v,v,v]):b.C),3));if(b.R)g.setAttribute('rim',new T.BufferAttribute(new Float32Array(b.R),1));if(uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(new T.BufferAttribute(n>65535?new Uint32Array(b.I):new Uint16Array(b.I),1));if(!b.N)g.computeVertexNormals();g.computeBoundingSphere();return g};
 const w=[];for(let i=0;i<ice.P.length;i+=3)w.push(.76*ice.P[i]+.63*ice.P[i+1],.86*ice.P[i+2]-.44*ice.P[i+1]);const snow=geo(ice,w),q=snow.attributes.normal;let down=0;for(let i=0;i<q.count;i++)if(q.getY(i)<0)down++;if(down>q.count/2){const I=snow.index.array;for(let i=0;i<I.length;i+=3){const v=I[i+1];I[i+1]=I[i+2];I[i+2]=v}snow.computeVertexNormals()}
 return {needles:geo(card,card.T),branches:geo(wood3,wood3.T),snow}
}

async function buildWalkVillage(group){
 const {sin,cos,abs,max,min,sqrt,PI}=Math;
 const village=group,lots=group.userData.lots=[],plots=[];group.userData.shells=plots;
 const towerZ=-166,towerX=roadX(towerZ)+1.8;
 function register(x,z,w,d,a=0){
   const c=abs(cos(a)),s=abs(sin(a));
   lots.push({x,z,w:w*c+d*s,d:d*c+w*s});
 }
 register(towerX,towerZ,6.55,7.4);
 register(towerX,towerZ-11,10.9,16.7);
 const names=['Haus Lärche','Gasthof zur Post','Alpenrose','Zum Steinbock','Pension Adler','Haus Arlberg','Sonnenhof','Bäckerei','Dorfstube','Haus Erika','Am Kirchplatz','Bergblick'];
 // Width is across the gable. Buildings alternate doors and eaves with breaks for gardens.
 function cottage(x,z,w,d,a,levels,style,id){
   const small=id>=20;
   const h=roadHeight(x+(d/2+.48)*sin(a),z+(d/2+.48)*cos(a));
   const y=(small?roadHeight(x,z):h+.024);
   const porch=small?.3:1.24;
   register(x+sin(a)*porch*.36,z+cos(a)*porch*.36,w+.52,d+porch+.64,a);
   plots.push({x,z,y,w,d,a,levels,style,small,id});
 }
 [
   // z, side, gable width, ridge length, setback, floors, cladding, rotation
   [-79,-1,8.4,8.2,6.1,1,0,.05],
   [-85, 1,9.6,8.5,6.8,2,1,-.065],
   [-92,-1,10.6,9.2,5.94,2,2,-.049],
   [-98.5,1,8.8,10.4,5.85,1,0,.075],
   [-106,-1,9.4,9,6.87,2,0,.06],
   [-112.4,1,11.7,10,6.2,2,2,-.056],
   [-119.6,-1,10.2,9.3,5.95,2,1,-.08],
   [-127,1,9.5,9.4,6.92,2,0,.052],
   [-132.4,-1,8.1,9.5,6.68,1,2,.032],
   [-144,1,10.2,11.5,10.38,2,1,-.158],
   [-148,-1,11.7,9.4,9.8,2,0,-.145],
   [-160,1,8.6,8.7,11.1,1,0,.183],
   [-164,-1,8.8,10,10.62,2,2,.078]
 ].forEach(([z,s,w,d,set,levels,style,yaw],id)=>{
   const a=-s*PI/2+yaw;
   let offset=-Infinity;
   for(let dz=-w/2-1;dz<=w/2+1;dz++)offset=max(offset,s*roadX(z+dz));
   cottage(s*(offset+d/2+set),z,w,d,a,levels,style,id)
 });
 // Subsequent rows are smaller in polygon count, not in metre scale.
 let layoutSeed=0x81ad;
 const scatter=()=>((layoutSeed=(Math.imul(layoutSeed,1664525)+1013904223)>>>0)/4294967296);
 for(let s of [-1,1])for(let row=0;row<3;row++){
   for(let z=-76-8*scatter()+row*3;z>-196;z-=13+scatter()*6){
     const x=roadX(z)+s*(24.5+row*14+4*scatter());
     if(abs(x)>57 || lots.some(q=>abs(q.x-x)<q.w/2+6.88&&abs(q.z-z)<q.d/2+7.4))continue;
     const a=PI*.5*Math.floor(scatter()*4)+.34*(scatter()-.5);
     cottage(x,z,7+2.7*scatter(),7+2.6*scatter(),a,scatter()<.53?1:2,Math.floor(scatter()*3),20+plots.length);
   }
 }
 for(let s of [-1,1])for(let dz of [-178,-192]){
   cottage(towerX+13.8*s,dz,8.1,9,PI*.3*(-s),dz===-192?2:1,1,20+plots.length);
 }
 group.userData.treeLots=lots.map(o=>({...o}));group.userData.gone=clearForLech(plots,lots);
 const outlets=[],shades=new Map();
 let X,Y,Z,ca,sa,seed;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
 const at=(x,y,z)=>[X+x*ca+z*sa,Y+y,Z+z*ca-x*sa];
 function col(hex){
   if(typeof hex!=='number')return hex;
   if(!shades.has(hex))shades.set(hex,new T.Color(hex).toArray());
   return shades.get(hex)
 }
 function dim(hex,f){const v=col(hex);return [v[0]*f,v[1]*f,v[2]*f]}
 function batch(name,mat,cast=true){return {name,mat,cast,p:[],c:[],uv:[],i:[]}}
 // Surface relief is modelled; the repeating textures carry only fine grain.
 function grain(boards){
   let n=512,pix=new Uint8Array(n*n*4),state=4169;
   function rnd(){state=(Math.imul(1103515245,state)+12345)>>>0;return state/4294967296}
   const field=new Float32Array(n*n);
   for(let i=0;i<n*n;i++)field[i]=rnd()-.5;
   function noise(x,y){
     const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
     const r=(x,y)=>field[(x&511)+((y&511)<<9)];
     return ((1-u)*r(a,b)+u*r(a+1,b))*(1-v)+((1-u)*r(a,b+1)+u*r(a+1,b+1))*v
   }
   for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
     const h=boards?y+4.5*sin(x*PI/256+1.3*sin(y*PI/128))+1.5*sin((x+y)*PI/64):y;
     const f=boards?211+46*noise(x/32,h*.5)+34*noise(x/8,h)+25*noise(x/128,h/4)+24*field[i/4]:
       244+11*noise(x/8,y/8)+8*noise(x/2,y/2)+9*field[i/4];
     pix[i]=pix[i+1]=pix[i+2]=min(255,f);pix[i+3]=255;
   }
   const tex=new T.DataTexture(pix,n,n,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
 }
 const wood=batch('Hand-hewn larch',alpineSurface('wood',.71,.76));
 const snow=batch('Wind-packed snow',alpineSurface('cap',.37,.89));
 snow.mat.color.setRGB(1.05,1.082,1.15);
 snow.mat.normalScale.set(.147,.147);
 snow.mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=.895+.19*texture2D(map,vMapUv).rgb;')};
 snow.mat.customProgramCacheKey=()=>'powder-rim-03';
 // A single atlas holds painted names, louvres, plaster details and clock dials.
 const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=1024;
 const pens=atlas.getContext('2d');
 const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const paint=batch('House signs and clocks',new T.MeshLambertMaterial({map:tex,vertexColors:true}),false);
 function panel(x,y,z,w,h,ax,ay,aw,ah){
   const i=paint.p.length/3,white=0xffffff;
   for(let [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
     vertex(paint,[x+(a-.5)*w,y+(b-.5)*h,z],white);
     paint.uv.push((ax+a*aw)/2048,1-(ay+(1-b)*ah)/1024)
   }
   paint.i.push(i,i+1,i+2,i,i+2,i+3);
 }
 for(let i=0;i<plots.length&&i<13;i++){
   pens.save();pens.translate(512*(i%3),128*Math.floor(i/3));
   pens.fillStyle=i%2?'#422c21':'#dbceaa';pens.fillRect(0,0,512,128);
   pens.strokeStyle=pens.fillStyle=i%2?'#f3dbac':'#422718';
   pens.lineWidth=3;pens.strokeRect(11,11,490,106);
   pens.font='bold 53px Georgia,serif';pens.textAlign='center';pens.textBaseline='middle';

   pens.fillText(names[i]||'Haus Rosa',256,64,430);
   const fade=pens.createLinearGradient(0,0,0,128);
   fade.addColorStop(0,'rgba(30,20,11,.41)');fade.addColorStop(.21,'rgba(30,20,11,.04)');
   fade.addColorStop(.78,'rgba(30,20,11,.08)');fade.addColorStop(1,'rgba(30,20,11,.34)');
   pens.save();pens.fillStyle=fade;pens.fillRect(0,0,512,128);
   let mark=2123+i;
   const dry=()=>((mark=Math.imul(16807,mark)>>>0)/4294967296);
   pens.fillStyle='#412618';
   for(let k=0;k<290;k++){
     pens.globalAlpha=.012+.113*dry();pens.fillRect(510*dry(),127*dry(),.7+dry()*57,.33+dry());
   }
   pens.restore();
   for(let sx of [25,487]){pens.beginPath();pens.arc(sx,64,4,0,Math.PI*2);pens.fill()}
   pens.restore();
 }
 // Cold plaster and mottled stone undercroft.
 const plaster=batch('Limewash and granite',alpineSurface('stucco',.35,.91));
 // Repeated scans at metre scale, modulated by larger weather marks and the
 // eave, window and foundation recesses of each house.
 let wall=[];
 // 墙面遮蔽图：每栋四面墙连成一条，5.5 cm 一格
 const SQ=.055,SW=4096,shadeRow={x:0,y:0,h:0},wallShade={value:null};
 function shadeLot(o,w,d,ridge){
   const wide=Math.ceil((4*(w+d)+1.6)/SQ)+2,high=Math.ceil((ridge+.5)/SQ)+2,r=shadeRow;if(r.x+wide>SW){r.x=0;r.y+=r.h;r.h=0}
   const lot=[r.x,r.y];o.lot=[r.x,r.y,wide,high,w,d];r.x+=wide;r.h=max(r.h,high);return lot
 }
 function shadeBake(plots){
   const H=shadeRow.y+shadeRow.h,px=new Uint8Array(SW*H).fill(255);
   for(const o of plots){const [X0,Y0,wide,high,w,d]=o.lot,W0=2*w+.4,D0=2*d+.4;
     for(let f=0;f<4;f++){const side=f%2,U=side?d:w,P=side?w:d,sg=f<2?1:-1,s0=[0,W0,W0+D0,2*W0+D0][f],n=floor((2*U+.4)/SQ),x0=X0+Math.round(s0/SQ),A=new Float32Array(n*high).fill(1),box=[];
       for(const [x,y,z,bw,bh,bd] of o.near){const c=side?z:x,l=side?bd:bw,q=(side?x:z)*sg,t=side?bw:bd,zo=q+t/2-P,zi=q-t/2-P,a=max(c-l/2,-U-.2),b=min(c+l/2,U+.2);if(zo<.12||zi>(l<.12?.12:.07)||b-a<.012||l*bh<.012||y>high*SQ||y+bh<-.4)continue;box.push([a,b,y,y+bh,zo])}
       box.sort((a,b)=>(b[1]-b[0])*(b[3]-b[2])-(a[1]-a[0])*(a[3]-a[2]));const keep=[];for(const b of box)if(!keep.some(k=>k[0]<b[0]+.012&&k[1]>b[1]-.012&&k[2]<b[2]+.012&&k[3]>b[3]-.012&&k[4]>b[4]-.03))keep.push(b);      // 躲在大件里面的小件不另算
       for(const [a,b,y0,y1,p] of keep){const R=min(2.2,3*p),i0=max(0,floor((a+U+.2-R)/SQ)),i1=min(n-1,Math.ceil((b+U+.2+R)/SQ)),j0=max(0,floor((y0+.4-R)/SQ)),j1=min(high-1,Math.ceil((y1+.4+R)/SQ));
         for(let j=j0;j<=j1;j++){const y=j*SQ-.4,ey=y<y0?y-y0:y>y1?y-y1:0;for(let i=i0;i<=i1;i++){const u=i*SQ-U-.2,ex=u<a?a-u:u>b?u-b:0,e=sqrt(ex*ex+ey*ey);if(e>R)continue;
           const c=e>0?ey/e:0,l=abs(ey)>ex?b-a:y1-y0,o=(1-e/sqrt(e*e+p*p))*Math.atan(l/(2*max(e,.02)))*.6366*(1+.25*max(0,-c)-.5*max(0,c))*(1-e/R);A[j*n+i]*=1-min(.80,.76*o)}}}
       for(let j=0;j<high;j++)for(let i=0;i<n;i++)px[(Y0+j)*SW+x0+i]=255*A[j*n+i]}
     o.near=null}
   const t=new T.DataTexture(px,SW,H,T.RedFormat);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;wallShade.value=t
 }
 for(const layer of [wood,plaster]){
   layer.local=[];layer.size=[];layer.spot=[];
   const board=layer===wood;
   layer.mat.customProgramCacheKey=()=>board?'chalet-board-10':'chalet-plaster-10';
   layer.mat.onBeforeCompile=shader=>{
     shader.uniforms.foundation={value:chaletMaps.stone};
     shader.uniforms.houseOak={value:chaletMaps.oak};shader.uniforms.wallShade=wallShade;
     const vary='varying vec4 localWall, wallMetric;varying vec2 wallSpot;\nvec4 grain(sampler2D t,vec2 p,vec2 a,vec2 b,bool close){if(close)return textureGrad(t,p,a,b);return textureLod(t,p,.25*log2(dot(a,a)*dot(b,b)+1e-20)+10.);}\n';
     shader.vertexShader='attribute vec4 withinWall,wallMeasure;attribute vec2 wallLot;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlocalWall=withinWall;wallMetric=wallMeasure;wallSpot=wallLot;');
     const relief=board?`
       // 贴图里一共 13 块板：认出自己是第几块，各取一段木纹
       vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);bool close=dot(vViewPosition,vViewPosition)<576.;
       float plank=floor((.96-vMapUv.y)*13.),r1=fract(sin(plank*12.9898+4.1)*43758.5453),run=vMapUv.x*.76+r1*9.,part=floor(run),sf=fract(run);
       vec3 rnd=fract(sin(vec3(plank*7.13+part*3.71,plank*3.17+part*11.3,plank*5.39+part*1.93)+vec3(1.7,4.3,2.9))*43758.5453);
       vec2 own=vec2(vMapUv.x+rnd.x,vMapUv.y+floor(rnd.y*13.)/13.);
       float paint=smoothstep(.0,.05,max(vColor.g,vColor.b)-vColor.r)*.72;                               // 上过漆的（百叶、门）木纹淡得多
       vec3 boards=grain(map,own,gx,gy,close).rgb;if(paint>0.)boards=mix(boards,textureLod(map,own,6.).rgb,paint);
       vec3 detail=grain(houseOak,vec2(own.y*1.73+rnd.z*3.,own.x*.94),vec2(gx.y*1.73,gx.x*.94),vec2(gy.y*1.73,gy.x*.94),close).rgb;detail=mix(detail,vec3(.115,.045,.015),paint);
       vec3 faded=texture2D(map,vMapUv*vec2(.38,.33)+.164).rgb;
       vec3 warm=grain(map,own*vec2(1.64,1.37)+.24,gx*vec2(1.64,1.37),gy*vec2(1.64,1.37),close).rgb;
       float L=dot(boards,vec3(2.83,7.02,1.36));
       float streak=clamp((detail.r-.05)*4.82,.65-1.,.44);
       vec3 roughWood=clamp(.39*boards*vec3(8.3,13.,22.1)+.61*L,.11,2.62);
       float bleach=.71+.22*clamp(faded.r*7.,.07,2.65)+.073*clamp(warm.r*8.,.09,1.7);
       diffuseColor.rgb*=roughWood*bleach*(1.+streak)*vec3(1.11,1.25,1.58);
       float flush=1.-smoothstep(.106,.14,max(abs(localWall.x)-wallMetric.x,abs(localWall.z)-wallMetric.y)),butt=min(sf,1.-sf)*4.63,wide=max(length(vec2(gx.x,gy.x))*3.52,1e-5);                    // 对接缝宽约 5 毫米，远处淡掉
       diffuseColor.rgb*=(.84+.31*rnd.z)*(1.-.62*flush*clamp((.0045-butt)/wide+.5,0.,1.)*min(1.,.009/wide));
       diffuseColor.rgb*=mix(1.,.80,1.-paint)+3.3*(1.-paint)*grain(houseOak,vec2(own.y*9.1+rnd.x,own.x*2.3),vec2(gx.y*9.1,gx.x*2.3),vec2(gy.y*9.1,gy.x*2.3),close).r;       // 贴近看还有一层细木纹
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.27,.58,.15))),.182+.20*rnd.x*rnd.y);
     `:`
       // 两份错开的取样按缓变噪声交替，看不出 2.6 m 一格的重复
       vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);bool close=dot(vViewPosition,vViewPosition)<576.;float vary8=8.*(.62*limeNoise(vMapUv*1.15)+.38*limeNoise(vMapUv*2.9+7.)),vi=floor(vary8),vf=fract(vary8);
       vec3 limeA=grain(map,vMapUv+sin(vec2(3.,7.)*vi),gx,gy,close).rgb,limeB=grain(map,vMapUv+sin(vec2(3.,7.)*(vi+1.)),gx,gy,close).rgb;
       vec3 lime=mix(limeA,limeB,smoothstep(.2,.8,vf-.6*dot(limeA-limeB,vec3(1.))));
       vec3 pit=texture2D(map,vMapUv*2.13-.389).rgb;
       vec3 surf=clamp((lime*vec3(3.48,4.37,5.85)-1.)*.289+1.,.31,1.46);
       vec3 plinth=texture2D(foundation,vMapUv*.95).rgb;
       float stone=(1.-smoothstep(.42,.462,localWall.y))*step(.01,wallMetric.x);
       float grime=(1.-smoothstep(.16,1.19,localWall.y+1.48*(lime.b-.18)));
       float soak=smoothstep(.25,.47,texture2D(map,vMapUv*vec2(4.5,.22)+.383).r);
       surf*=.939+.19*pit.r-.159*grime-.085*soak;
       diffuseColor.rgb*=mix(surf*vec3(.941,.959,.991),clamp(plinth*vec3(10.1,14.6,20.4),.11,1.71),stone);
     `;
     shader.fragmentShader=vary+(board?'':'float limeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float limeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(limeHash(i),limeHash(i+vec2(1.,0.)),f.x),mix(limeHash(i+vec2(0.,1.)),limeHash(i+vec2(1.,1.)),f.x),f.y);}\n')+'uniform sampler2D foundation,houseOak,wallShade;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       ${relief}

       vec3 wallP=localWall.xyz;
       float Yh=wallP.y;
       float underside=abs(localWall.w-Yh);
       vec2 wnd=abs(wallP.xz)-wallMetric.xy;
       bool gable=wnd.y>wnd.x;
       float reach=max(wnd.x,wnd.y);
       float uWall=gable?abs(wallP.x):abs(wallP.z);
       bool front=gable&&wallP.z>0.;
       float byWall=1.-smoothstep(.092,.246,reach);
       float self=1.;
       if(wallMetric.x>.01){
         float a=gable?wallP.x+wallMetric.x+.2:wallP.z+wallMetric.y+.2,W0=2.*wallMetric.x+.4,D0=2.*wallMetric.y+.4;a+=gable?(front?0.:W0+D0):(wallP.x>0.?W0:2.*W0+D0);
         self*=mix(1.,texture2D(wallShade,(wallSpot+vec2(a,Yh+.4)/${SQ}+.5)/vec2(textureSize(wallShade,0))).r,1.-smoothstep(.106,.140,reach));
       }else{
         float gate=abs(abs(wallP.z)-2.63);
         self*=1.-.43*(1.-smoothstep(.0,.35,gate))*(1.-smoothstep(1.63,2.02,abs(wallP.x)))*(1.-smoothstep(3.4,5.21,Yh));
         
       }
       self*=1.-.68*(1.-smoothstep(.02,1.35,underside))*(1.-smoothstep(.1,.9,reach));
       self*=.47+.53*smoothstep(.05,.96,Yh);
       diffuseColor.rgb*=vec3(self*.98,self,self*.95+.05);
       float roughH;
       ${board?`
         float weather=smoothstep(.34,.69,bleach*.5+.24*L-.06*paint);
         vec3 woodL=vec3(dot(diffuseColor.rgb,vec3(.28,.57,.15)));
         diffuseColor.rgb=mix(diffuseColor.rgb,woodL,.089+.12*weather+.12*paint);
         diffuseColor.rgb*=vec3(.92,.984,1.008)*(.931+.103*weather);
         roughH=.0009*clamp(.62*L+1.5*detail.r,.1,1.6);
       `:`
         roughH=.00086*clamp(1.5*lime.r+.62*pit.r,.1,.9);
       `}
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 ddX=-dFdx(vViewPosition),ddY=-dFdy(vViewPosition);
       vec3 rx=cross(ddY,normal),ry=cross(normal,ddX);
       float determinantW=dot(ddX,rx);
       vec3 perturbW=(rx*dFdx(roughH)+ry*dFdy(roughH))*sign(determinantW)/max(1e-9,abs(determinantW));
       normal=normalize(normal-perturbW*min(1.,.32/max(.0001,length(perturbW)))*(1.-smoothstep(3.,12.,length(vViewPosition))));
     `)
   }
 }
 const iron=batch('Flues and fittings',new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.22}));
 // Seeded curtains, a darker reveal and the reflection of a cold horizon.
 function glazing(){
   const n=128,d=new Uint8Array(2*n*n*4);
   for(let y=0,j=0;y<n;y++)for(let x=0;x<2*n;x++,j+=4){
     const a=((x%n)+.5)/n,b=(y+.5)/n,t=a-.5,h=b-.5;
     const lit=x>=n,curtain=sin(96*a+sin(32*a)-.52*b)*.07;
     const fog=exp4(abs(t)*2)*.45+exp4(abs(h)*2)*.34;
     const skyline=.45+.11*sin(9*a)+.036*sin(a*63)+.047*sin(a*107)+.039*sin(a*48);
     let L=lit?.65+.36*Math.exp(-9*((t-.12)**2+(.11-h)**2))+curtain-.61*fog:
       .63+.74*h+.18*(b>skyline?1:0)+.044*sin(a*64)-.46*fog;
     d[j]=255*min(1,max(.12,L));d[j+1]=255*min(1,max(.11,L*(lit?.89+.18*b:1.09)));
     d[j+2]=255*min(1,max(.08,L*(lit?.78+.19*b:1.18)));d[j+3]=255
   }
   function exp4(x){return x*x*x*x}
   const tex=new T.DataTexture(d,n*2,n,T.RGBAFormat);
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
 }
 const glass=batch('Window light',new T.MeshBasicMaterial({vertexColors:true,map:glazing(),toneMapped:false}),false);
  function windowShader(shader){
  shader.uniforms.nearValley={value:chaletMaps.cube0};
  shader.uniforms.midTown={value:chaletMaps.cube1};
  shader.uniforms.skyVeil=u.haze;
  shader.vertexShader='varying vec3 paneP, paneN; attribute vec3 placeMark; varying vec3 paneId;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   paneP=(modelMatrix*vec4(position,1.)).xyz;
   paneN=normalize(mat3(modelMatrix)*normal);paneId=placeMark;
  `);
  shader.fragmentShader=`varying vec3 paneP,paneN,paneId;
   uniform samplerCube nearValley,midTown;
   uniform float skyVeil;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 N=normalize(paneN),eye=normalize(cameraPosition-paneP);
   vec2 screen=vec2(fract(vMapUv.x*2.),vMapUv.y);
   float off=paneId.x, id=paneId.y, lamp=paneId.z;
   float lit=step(.5,vMapUv.x);
   vec3 tangent=normalize(cross(vec3(0.,1.,0.),N)+vec3(.0,0.,.000001));
   float fres=abs(dot(N,eye));
   vec2 through=vec2(dot(tangent,eye),eye.y)/max(.38,fres);
   vec3 dir=reflect(-eye,N);
   dir+=.005*sin(paneP*6.2)+.0018*cos(paneP.yzx*27.2+id*20.);
   vec3 rose=textureCube(nearValley,dir,.42).rgb;
   vec3 pear=textureCube(midTown,dir,.42).rgb;
   vec3 reflection=mix(rose,pear,smoothstep(109.,129.,-paneP.z));
   reflection=mix(reflection,vec3(.28,.36,.52),skyVeil*.36);
   float horizon=smoothstep(-.08,.2,dir.y);
   vec2 q=screen-.085*through;
   float folds=sin(q.x*(78.+15.*id)+2.*sin(20.*q.x)+sin(5.*q.y));
   float drape=1.-smoothstep(.00,.047,min(q.x,1.-q.x)-(.043+.31*off+.023*folds-.065*q.y));
   float blind=smoothstep(.75,.78,q.y+id*.36)*step(.67,off);
   vec2 room=screen-.42*through;
   float glow=exp(-6.6*length(room-vec2(.36+.45*id,.63)));
   float beam=.37+.63*smoothstep(.02,.132,abs(room.x-.65));
   float sill=1.-.69*smoothstep(.21,.265,.33-room.y);
   vec3 tint=mix(vec3(.045,.047,.045),vec3(.45,.205,.074),lit);
   vec3 interior=tint*(.22+.22*room.y+.31*beam)*sill*.34+glow*vec3(1.1,.51,.19)*lit;
   vec3 linen=mix(vec3(.07,.083,.109),vec3(.53,.264,.096),lit)*(.64+.19*folds+.08*sin(113.*q.x));
   interior=mix(interior,linen*(.9-.57*blind),max(drape,blind));
   vec2 d=min(screen,1.-screen);
   float bevel=smoothstep(.018,.113,min(d.x,d.y));
   vec3 polish=mix(vec3(.79,.91,1.),vec3(.98,.92,.83),id);

   float strength=.255+.52*pow(1.-fres,4.)+.08*horizon;
   float caulk=min(d.x,d.y);
   float dust=(.15+.19*cos(32.*screen.x+id*17.))*(1.-smoothstep(.02,.18,caulk));
   float streak=sin((screen.x+id)*73.+.4*sin(screen.y*5.))*sin(screen.x*116.+id);
   interior*=mix(.67,.86,id)*mix(1.,.56,lit)*(1.-strength*.59);
   reflection*=.965+.032*streak+.055*off;
   reflection=mix(reflection,vec3(.13,.16,.19),max(dust*.45,0.));
   vec3 surface=interior*max(.26,.76*off+.63)+polish*reflection*strength;
   surface+=vec3(.007,.01,.014)*(1.-bevel);

   float litGlass=.48+.74*exp(-13.*dot(screen-.5,screen-.5));
   diffuseColor.rgb=mix(surface*(.46+.54*bevel),diffuseColor.rgb*litGlass,lamp);
  `)
 }
 glass.mat.customProgramCacheKey=()=>'alpine-glass-6';
 glass.mat.onBeforeCompile=windowShader;
 function putPaneId(geo,g){
   const a=[];
   for(let i=0;i<g.p.length;i+=12){
    const x=g.p[i],y=g.p[i+1],z=g.p[i+2];
    const id0=sin(5.7*x+3.1*y+12.4*z)*855.6,id1=cos(9.4*x+7.1*z)*5213.1;
    const lamp=hypot(x-g.p[i+3],z-g.p[i+5])<.38;
    for(let k=0;k<4;k++)a.push(id0-Math.floor(id0),id1-Math.floor(id1),lamp?1:0);
   }
   geo.setAttribute('placeMark',new T.Float32BufferAttribute(a,3));
 }

 const frost=batch('Icicles',new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.03}),false);
 function vertex(g,p,c,axis=0){
   const [x,y,z]=p,i=g.p.length/3;
   if(g.local){
     g.local.push(x,y,z,wall[4]-wall[5]*Math.abs(x));
     g.size.push(wall[0],wall[1],wall[2],wall[3]);g.spot.push(wall[6]||0,wall[7]||0);
   }
   g.p.push(...at(x,y,z));g.c.push(...col(c));
   if(g===plaster)g.uv.push((axis===1?z:x)*.385+X,y*.39+Z);
   else if(g===snow)g.uv.push((x+X)*.27,(z+Z+y*.44)*.27);
   else if(g===wood)g.uv.push((axis===2?y:axis?z:x)*.284+X,(axis===2?x+.7*z:y)*.352+Z);
   return i
 }
 function face(g,c,a,b,d,e,axis=0){
   const i=vertex(g,a,c,axis);vertex(g,b,c,axis);vertex(g,d,c,axis);
   g.i.push(i,i+1,i+2);
   if(e){vertex(g,e,c,axis);g.i.push(i,i+2,i+3)}
 }
 // Solid dimensions, centred on x,z, y from bottom to top.
 // 伸出外壳的构件登记下来：人够得着的（台阶、柱、花箱、灯、落水管脚），以及大屋正面头顶的大件（阳台、门廊顶、招牌）
 let solid=null,near=null,logs=0;
 function jut(x,y,z,w,h,d,pipe=false){
   if(!solid||max(abs(x)+w/2-wall[0],abs(z)+d/2-wall[1])<.35)return;
   const [u,,v]=at(x,0,z),up=max(0,roadHeight(u,v)-Y);      // 坡上雪堆得比屋基高，人也站得高
   const low=y+h>.04&&y<1.8+up&&(h>=.05||y>.3)&&(max(w,d)>.08||h>.5),high=!pipe&&!solid.small&&y<4.1+up&&max(w,d)>=.6;
   if(low||high)solid.push([x,y,z,w,h,d])
 }
 function block(g,c,x,y,z,w,h,d,open=false){
   if(solid&&g!==snow)jut(x,y,z,w,h,d);if(near&&g!==glass)near.push([x,y,z,w,h,d]);
   const l=x-w*.5,r=x+w*.5,b=z-d*.5,f=z+d*.5,t=y+h;
   const a=[l,y,b],j=[r,y,b],k=[r,y,f],m=[l,y,f],A=[l,t,b],J=[r,t,b],K=[r,t,f],M=[l,t,f];
   // 竖着的木构件（窗棂、窗套、门框、门扇、百叶、栏杆、柱子）木纹顺着构件走。原来一律横贴，近看像一截截木块摞起来
   const up=g===wood&&h>1.35*max(w,d)&&max(w,d)<1.3,p=up?2:0,q=up?2:1;
   face(g,c,m,k,K,M,p);face(g,c,j,a,A,J,p);
   face(g,c,k,j,J,K,q);face(g,c,a,m,M,A,q);
   face(g,c,A,M,K,J);if(!open)face(g,dim(c,.62),a,j,k,m);
 }
 // Round cut logs interlock at all four corners. The inner halves are hidden.
 function log(x,y,z,r,len,axis,c,ends){
   const seg=5,base=wood.p.length/3,own=++logs;
   for(let i=0;i<=seg;i++){
     const a=PI*(i/seg-.5),s=r*sin(a),t=r*cos(a)*.87;
     const tone=dim(c,.46+.58*cos(a)+.098*sin(a));
     for(let j of [-1,1]){
       const run=j*len;
       vertex(wood,[x+axis[0]*run+axis[1]*t,y+s,z-axis[1]*run+axis[0]*t],tone,axis[1]?1:0);wood.uv[wood.uv.length-1]=.96+own%97-(own*7%13+.08+.84*i/seg)/13
     }
     if(i){let p=base+(i-1)*2;wood.i.push(p,p+1,p+3,p,p+3,p+2)}
   }
   if(ends)for(let j=0;j<2;j++){
     const cut=dim(c,1.56);
     const center=vertex(wood,[x+axis[0]*(j?len:-len),y,z-axis[1]*(j?len:-len)],cut);
     for(let i=0;i<seg;i++){
       let p=base+2*i+j;
       if(j)wood.i.push(center,p+2,p);else wood.i.push(center,p,p+2)
     }
   }
 }
 function house(o){
   const small=!!o.small,w=o.w/2,d=o.d/2;
   X=o.x;Y=o.y||0;Z=o.z;ca=cos(o.a||0);sa=sin(o.a||0);solid=o.solid=[];solid.small=small;near=o.near=[];
   seed=(Math.imul(3234929,Math.round((X+757.18)*73))^Math.imul(661231,Math.round((Z-223)*57))^Math.imul(o.id|0,1939147))>>>0;
   const eave=2.72+.27*random()+2.68*(o.levels-1);
   const rise=small?2.06+.87*random():min(3.12,max(2.28,w*(.45+.38*random())));
   const ridge=eave+rise,span=w+.59+.31*random(),length=d+.61+.26*random();
   const slope=rise/span,roof=x=>ridge-slope*abs(x);
   const lift=max(...[-.8,0,.8].flatMap(k=>[d+.5,d+1.1,d+1.6].map(z=>{const [u,,v]=at(k*w,0,z);return roadHeight(u,v)-Y}))),deck=small&&o.levels>1&&lift<.42;
   wall=[w,d,o.levels-1+(small&&o.id%3===1?.25:0),+(o.levels>1&&(!small||deck)),ridge,slope,...shadeLot(o,w,d,ridge)];
   const timber=pick([0x714436,0x744f39,0x633f2e,0x714a34,0x603e35,0x634938,0x896547,0x503831]);
   const beam=dim(timber,.68),fascia=pick([0x58352b,0x624537,0x492f26,0x885442,0x423234]);
   const trim=pick([0x90705b,0x80614b,0x51606b,0xa08b70,0x68544a,0xa39479,0x754035]);
   const depth=small?.15+.18*random():.19+.22*random();
   Object.assign(o,{ridge,span,length,rise,depth});
   const cap=dim(0xe3e8f3,.906+.105*random());
   // Core, stacked wall logs and vertically clad gables.
   const top=roof(w)-.06;
   // Wind-drifted snow banks fade into the surrounding ground. Consecutive
   // walls share corner heights; the open doorway retains a narrow tread.
   const phase=13.3*sin(X*71.23+Z*19.4),steps=small?10:26;
   const stretch=small?.68:.866+.11*cos(4*X);
   const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
   for(let faceID=0;faceID<4;faceID++){
     const angle=faceID*PI/2,bx=Math.cos(angle),bz=Math.sin(angle);
     for(let j=0;j<4;j++){
       const band=[.018,.19,.68,1.32][j]*stretch;
       for(let i=0;i<=steps;i++){
         const s=i/steps*2-1;
         const hface=faceID%2?d:w,reach=faceID%2?w:d;
         const px=bx*s*hface+bz*reach,pz=bz*-s*hface+bx*reach;
         const openness=faceID===0?.22+.78*smooth((abs(px)-.4)/1.24):1;
         const rim=.28+.075*sin(px*1.22+pz*1.09+phase)+.09*cos(px*2.45-.65*pz+phase)+.058*sin(pz*2.76+phase);
         const width=band*(.85+.19*sin(px*1.13+pz*.71+phase)+.13*cos(pz*3+px*2));
         const x=bx*s*(hface+width)+bz*(reach+width),z=-bz*s*(hface+width)+bx*(reach+width);
         const [wx,,wz]=at(x,0,z);
         const slopeY=roadHeight(wx,wz)-Y;
         const y=slopeY+(j===3?-.19:openness*stretch*rim*[.79,.95,.35,0][j]-.009*j+.024*sin(11*px+14*pz+13*j+phase));
         const tone=[.245,.64,.83,.961][j];
       }
     }
   }
   const lime=pick([0xebe1cd,0xd9c4a6,0xe3dccd,0xe9e1d6,0xe0c7a3]);
   const basement=pick([0x8a8074,0x60524e,0x7a7268,0x7a716d]);
   const skirt=o.style===0?.36:o.style===1?2.74:top-.04;
   block(plaster,basement,0,-2.8,0,2*w+.14,3.25,2*d+.14,true);
   block(plaster,lime,0,.39,0,2*w+.09,skirt-.38+.12,2*d+.09,true);
   if(skirt<top-.12)block(wood,beam,0,skirt,0,w*2,top-skirt,d*2,true);
   for(const s of [-1,1]){
     if(!small){
       // Dressed stone skirt with hand-sized stagger.
       for(let row=0;row<3;row++){
         for(let k=-w;k<w-.08;){
           let L=min(w-k,.34+random()*.53);
           block(plaster,dim(basement,.71+.57*random()),(k+L*.5)*s,.164*row-.06,s*(d+.079),L-.011,.153,.041+.019*random());
           k+=L;
         }
       }
     }
     const n=small?0:Math.ceil((top-skirt)/.217),pitch=(top-skirt)/max(1,n);
     for(let j=0;j<n&&pitch>.06;j++){
       const h=skirt+(j+.5)*pitch;
       log(0,h,d*s,pitch*.536,w+.171+.065*random(),[s,0],dim(timber,(.84+.35*random())*(.64+.37*sin(PI*(j+.37)/n))),true);
       log(w*s,h-.057,0,pitch*.56,d+.187+.063*random(),[0,s],dim(timber,(.82+.36*random())*(.66+.34*sin(PI*(j+.53)/n))),true);
     }
     if(skirt<top-.12)for(let j of [-1,1]){
       small?block(wood,beam,(w+.058)*j,skirt,s*(d+.063),.203,top-skirt+.09,.21,true):block(wood,beam,(w+.081)*j,skirt,s*(d+.086),.157,top-skirt+.09,.164,true)
     }
     const nBoards=small?16:32;
     for(let j=0;j<nBoards;j++){
       const l=-w+2*w*j/nBoards,r=l+2*w/nBoards;

       const raw=.63+.38*random(),count=small?2:1;
       for(let i=0;i<count;i++){
         const u=l+(r-l)*i/count,v=l+(r-l)*(i+1)/count,lo=top-.005;
         const zz=d+.014+.005*sin(u*12.31+phase),fade=.78+.19*cos(i*1.6+u*1.87+phase);
         // 接缝背后就是深色舌榫，避免仰看时透天。
         const post=(t,h)=>[s*t,h,s*zz];
         face(wood,dim(timber,raw*fade),post(u+.007,lo),post(v,lo),post(v,roof(v)),post(u+.007,roof(u+.007)),2);
         face(wood,dim(beam,.38),[s*u,lo,s*d],post(u+.007,lo),post(u+.007,roof(u+.007)),[s*u,roof(u),s*d],2);
         const last=d+.014+.005*sin((u-(v-u))*12.31+phase);
         if(j||i)face(wood,dim(beam,.73),[s*u,lo,s*last],[s*u,lo,s*d],[s*u,roof(u),s*d],[s*u,roof(u),s*last],2);
       }
     }
     block(wood,beam,0,top-.13,s*d,w*2+.36,.18,.22);
     // Exposed purlins carry the roof beyond the end wall.
     for(const x of (small?[0]:[-.82,-.41,0,.41,.82])){
       const xx=x*w;
       block(wood,dim(fascia,.71+.31*random()),xx,roof(xx)-.24,s*(d+.25),.185,.198,.63);
     }

     function tenon(cx,cy,from,to,half,thick,cut,c){
       const shape=[[from,cy-thick],[to-cut,cy-thick],[to,cy-thick+cut],[to,cy],[from,cy]];
       const pt=(k,i)=>[cx+half*k,shape[i][1],s*shape[i][0]];
       for(let k=0;k<4;k++){
         const a=pt(-s,k),b=pt(-s,k+1),q=pt(s,k+1),z=pt(s,k);
         face(wood,dim(c,[.57,1.04,1.26,.65][k]),z,q,b,a,0);
       }
       for(const side of [-s,s]){
         const f=(u,v,t)=>face(wood,c,pt(side,u),pt(side,v),pt(side,t),null,1);
         for(let k=0;k<3;k++)if(side===s)f(4,k+1,k);else f(4,k,k+1);
       }
     }
     const cutBack=length-.026;
     for(const a of [-1,1]){
       // 大小房子的托檩间距不同，檐下木撑避开阁楼小窗。
       const tx=w*a*(small?.59:.41),yy=roof(tx);
       tenon(tx,yy,d-.018,cutBack,.105,.255,.072,fascia);
       if(o.id%3!==1&&yy-top>.87)brace([tx,yy-.80,s*d],[tx,yy-.196,s*(cutBack-.135)],dim(timber,.85),.114,.114);
       if(!small)tenon(.82*a*w,roof(.82*w),d+.46,cutBack,.107,.248,.066,fascia);
       // 封檐板下另有一层跟坡的椽子。两条檐线的间隙能看出木料真实的厚度。
       brace([0,ridge-.115,s*(length-.103)],[a*span,eave-.115,s*(length-.103)],dim(beam,.96),.156,.177);
     }
     tenon(0,ridge-.012,d+.36,cutBack,.128,.305,.089,dim(timber,.91));
     const outer=s*span;
     face(wood,beam,[0,ridge,-length],[outer,eave,-length],[outer,eave,length],[0,ridge,length]);
     face(wood,beam,[0,ridge,length],[outer,eave,length],[outer,eave,-length],[0,ridge,-length]);
     block(wood,fascia,outer-s*.058,eave-.13,0,.134,.184,length*2);
     for(let j of [-1,1]){
       let a=[0,ridge-.147,j*length],b=[outer,eave-.147,j*length],c=[outer,eave+.047,j*length],f=[0,ridge+.047,j*length];
       if(j*s>0)face(wood,fascia,a,b,c,f);else face(wood,fascia,f,c,b,a)
     }
   }
   // Snow forms an uninterrupted rounded ridge, drifts and turned eaves.
   const n=small?8:15,m=small?12:24;
   const sect=2*n+5,rows=m+5,start=snow.p.length/3;
   const wave=random()*9.1,lee=random()-.5;
   const blown=sin(phase+wave);
   const bankRidge=length*.54*blown;
   function bank(x,z){
     return depth+.084*Math.exp(-((z-bankRidge)**2)/2.6)*(.7+.3*x/span)+.051*sin(wave+z*.84+x*.21)+.034*cos(wave+z*.38-x*1.73)+.021*sin(z*2.79+x*.62+wave)+.094*lee*x/span+.096*Math.exp(-((x+.32*lee)**2)/.52);
   }
   for(let j=-2;j<=m+2;j++){
     const l=max(0,abs(j-m*.5)-m*.5);
     for(let i=-n-2;i<=n+2;i++){
       const k=max(0,abs(i)-n),f=max(k,l);
       let x=span*min(n,abs(i))/n*Math.sign(i),z=(max(0,min(j,m))*2/m-1)*length;
       if(k)x+=Math.sign(i)*(.092+.046*sin(z*4.2+wave)+.052*random()-(k===2?.057:0));
       if(l)z+=Math.sign(z)*(.089+.046*cos(x*4.11+wave)+.061*random()-(l===2?.061:0));
       let a=bank(x,z),y=roof(x)+a+.028*(random()-.5);
       if(!i)y-=.042;
       if(abs(i)===n-1)y-=.025+.023*sin(wave+z*1.7);

       const lip=l?x:z,wind=wave+phase+(l?Math.sign(z):Math.sign(x))*2.1;
       const curl=.5+.26*sin(lip*2.76+wind)+.15*sin(lip*4.92+wind*1.86)+.09*cos(lip*8.14+1.3*wind);
       if(!f){
         // 迎风的边角雪层比坡面薄。端点不高于最后一排屋瓦上的积雪。
         const foot=abs(i)===n?1:0,tip=foot&&(j===0||j===m);
         y=roof(x)+max(.08,(y-roof(x))*(tip?.73:foot?.88:1));
       }
       if(f===1){
         // 檐口拐角沿四分之一圆收边，用同一处檐口的积雪作上界，不累加两向的悬挑。
         const sx=Math.sign(x),sz=Math.sign(z),end=k&&l;
         const u=k?sx*span:x,v=l?sz*length:z,dh=max(.09,bank(u,v));
         const over=(.078+.071*curl)*(end?.62:1);
         x=u+sx*over*k;z=v+sz*over*l;
         y=roof(u)+max(.018,dh*(end?.18:k?.42:abs(i)===n?.47:.68)-.027*curl);
       }
       if(f===2){
         // 最里一圈扣回到屋面封檐板背面。外侧轮廓仍随风雪变化，仰看不透天。
         x=Math.sign(x)*min(span-.036,abs(x));z=Math.sign(z)*min(length-.034,abs(z));
         y=roof(x)-.037-.021*random()-.035*curl*curl;
       }
       const tone=(f===2?.54:f===1?.86:1)*(.969+.048*random());
       let t=vertex(snow,[x,y,z],dim(cap,tone));
       if(j> -2&&i> -n-2)snow.i.push(t-sect-1,t-1,t,t-sect-1,t,t-sect)
     }
   }
   // Each side has its own window rhythm. A little amber light filters
   // through a few panes, interrupted by the timber mullions.
      // Keep a consistent carpentry style per property, including rear walls.
   const metal=[0x564f45,0x433e39,0x605e56,0x595449,0x604337][o.id%5];
   const strap=0x312e2a;
   const sash=[0xa59070,0xd7ccaf,0x875932,0x694432,0xb89c72,0xbfac91][o.id%6];
   const shutter=[0x415148,0x496656,0x643a27,0x607982,0x534134,0x34534a,0x7a4935][o.id%7];
   const projecting=[1,5,9,10].includes(o.id);
   // Cylindrical weathered downpipes, handrails and small fittings. A tube
   // is swept along a local segment so that knee bends meet the flue collars.
   function shaft(g,c,p,q,r,sides=6){
     if(abs(p[1]-q[1])<.5||hypot(p[0]-q[0],p[2]-q[2])<.5)jut((p[0]+q[0])/2,min(p[1],q[1])-r,(p[2]+q[2])/2,abs(p[0]-q[0])+2*r,abs(p[1]-q[1])+2*r,abs(p[2]-q[2])+2*r,true);
     if(near&&abs(p[0]-q[0])+abs(p[2]-q[2])<.2)near.push([(p[0]+q[0])/2,min(p[1],q[1]),(p[2]+q[2])/2,2*r,abs(p[1]-q[1]),2*r]);
     const A=new T.Vector3(...p),B=new T.Vector3(...q);
     const dir=B.clone().sub(A).normalize();
     const u=new T.Vector3(0,abs(dir.y)>.89?0:1,abs(dir.y)>.89?1:0).cross(dir).normalize().multiplyScalar(r);
     const v=dir.clone().cross(u);
     const first=g.p.length/3;
     for(let k=0;k<sides;k++){
       const t=2*PI*k/sides;
       const x=u.x*cos(t)+v.x*sin(t),y=u.y*cos(t)+v.y*sin(t),z=u.z*cos(t)+v.z*sin(t);
       const hue=dim(c,.88+.12*(y/r));
       vertex(g,[A.x+x,A.y+y,A.z+z],hue);
       vertex(g,[B.x+x,B.y+y,B.z+z],hue);
       const a=first+2*k,b=first+2*((k+1)%sides);
       g.i.push(a,b,b+1,a,b+1,a+1)
     }
     for(let k=1;k<sides-1;k++){
       const a=first+2*k;
       g.i.push(first,a+2,a,first+1,a+1,a+3)
     }
   }
   // A local timber brace, square in section. Rotate the two end rings to
   // match the beam slope; the resulting joint casts an actual shadow.
   function brace(a,b,c,r,h=r){
     const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
     const u=new T.Vector3(0,0,1);
     if(abs(v.z)>.25)u.set(1,0,0);
     const n=v.clone().cross(u).normalize().multiplyScalar(h*.5);
     u.multiplyScalar(r*.5);
     const pad=(p,s,t)=>[p[0]+s*u.x+t*n.x,p[1]+s*u.y+t*n.y,p[2]+s*u.z+t*n.z];
     for(const s of [-1,1]){
       face(wood,c,pad(a,s,-s),pad(a,s,s),pad(b,s,s),pad(b,s,-s));
       face(wood,dim(c,.8),pad(a,s,s),pad(a,-s,s),pad(b,-s,s),pad(b,s,s))
     }
   }
   function paneQuad(points,tint,lit){
     const i=glass.p.length/3;
     for(const [k,[a,b]] of [[0,[0,0]],[1,[1,0]],[2,[1,1]],[3,[0,1]]]){
       vertex(glass,points[k],tint);glass.uv.push((lit?.5:0)+.012+.476*a,.018+.964*b);
     }
     glass.i.push(i,i+1,i+2,i,i+2,i+3)
   }
   const hearth=random()<.56;

   // 同一栋里的窗子也不全一样：百叶有开有合。按门牌和窗位取定数，不动原来的随机序列，屋形和烟囱保持原样
   const chance=(u,y,k)=>{const v=sin(o.id*12.9898+u*78.233+y*37.719+k*19.19)*43758.5453;return v-Math.floor(v)};
   // 栏杆、窗台、雨棚上的雪：中间厚两头薄，厚薄不匀，有的地方快掉光了
   function loaf(axis,a,b,y,z,half,h,k,n=Math.max(3,Math.ceil((b-a)/.13)),seg=6){
     const base=snow.p.length/3;
     for(let i=0;i<=n;i++){
       const t=a+(b-a)*i/n,e=min(1,min(i,n-i)/1.6),q=max(.12,.62+.30*sin(t*2.3+phase+k)+.22*sin(t*5.7+2*phase+3*k)),wd=half*(.80+.20*min(1,1.4*q))*(.86+.14*e);
       for(let j=0;j<=seg;j++){
         const f=PI*j/seg,v=z+(axis?-1:1)*wd*cos(f)*(1+.05*sin(t*9+j)),up=y-(j%seg?0:.012)+h*Math.sqrt(e)*q*max(0,sin(f))**.75;
         vertex(snow,axis?[v,up,t]:[t,up,v],dim(cap,.84+.16*sin(f)));
         if(i&&j){const p=base+i*(seg+1)+j,m=p-seg-1;snow.i.push(m-1,p-1,p,m-1,p,m)}
       }
     }
   }
   function windowAt(s,side,u,y,width,height,lit){
     const offset=side?w:d;
     function part(g,c,v,h,b,H,t,z){
       const xx=(u+v)*s,zz=(offset+z)*s;
       if(side)block(g,c,zz,h,xx,t,H,b);else block(g,c,xx,h,zz,b,H,t);
     }
     // A dark rebate, inset glass, two stepped casings, then a cap flashing.
     const front=s>0&&!side,full=!small&&(!side||y<3||o.levels===1);
     const depth=full?.241:.212;
     part(wood,dim(beam,.51),0,y-.084,width+.189,height+.189,.126,.084);
     const frame=(v,h,b,H,c)=>part(wood,c,v,h,b,H,depth-.12,(depth+.12)/2);
     for(const e of [-1,1]){
       frame(e*(width*.5+.038),y-.068,.082,height+.132,trim);
       if(full)part(wood,sash,e*(width*.5-.011),y,.041,height,.053,.182);
     }
     frame(0,y-.068,width+.174,.077,beam);
     frame(0,y+height-.012,width+.218,.099,trim);
     if(full){
       part(wood,dim(sash,.82),0,y+height-.032,width+.041,.027,.041,.181);
       part(iron,metal,0,y+height+.078,width+.251,.019,.153,.206);
     }

     if(full||(!side&&y<4)){
       for(const e of [-1,1]){
         part(wood,dim(trim,.55),e*(width*.5+.019),y-.038,.024,height+.06,.018,depth+.007);
         part(wood,dim(trim,1.22),e*(width*.5+.039),y-.039,.016,height+.054,.019,depth+.013);
       }
       part(wood,dim(trim,.74),0,y+height+.033,width+.216,.018,.022,depth+.01);
     }
     const tint=lit?pick([0xf2bd77,0xe99851,0xffce89,0xd68c4b,0xf8b15f]):pick([0x384355,0x253040,0x242330,0x39414c]);
     const pane=(a,b)=>{
       const x=s*(u+a*width),z=s*(offset+.156);
       return side?[z,y+b*height,x]:[x,y+b*height,z]
     };
     const m=glass.p.length/3,offsetU=lit?.5:0;
     const hue=lit?dim(tint,.41+.49*random()):dim(tint,1.02+random()*.71);
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,pane(a,b),hue);
       glass.uv.push(offsetU+.25+.48*a,.018+.964*b)
     }
     if(side)glass.i.push(m,m+2,m+1,m,m+3,m+2);
     else glass.i.push(m,m+1,m+2,m,m+2,m+3);
     const tall=height>1.68,shop=width>1.6;
     const split=shop?.748:tall?.53:[.50,.61,.68,.74][o.id%4];
     if(shop){
       for(const v of [-1,1])part(wood,sash,v*width*.168,y,.047,height,.067,.194);
     }else if(width>.71){
       part(wood,sash,0,y,.05,height,.07,.19);
       if(full)part(wood,dim(sash,.73),.014,y,.014,height,.015,.227);
     }
     part(wood,sash,0,y+height*split,width,.038,.058,.193);
     if(full&&!shop&&(o.id%3===0||tall))part(wood,dim(sash,.86),0,y+height*.31,width,.024,.042,.186);
     part(wood,dim(beam,.68),0,y-.098,width+.266,.068,.206,.242);
     if(chance(u*s+(side?31:0),y,6)>.14)loaf(side?1:0,u*s-width*.5-.11,u*s+width*.5+.11,y-.032,(offset+.262)*s,.086,.034+.080*chance(u*s+(side?31:0),y,7),u*s+y,5,3);
     if(full){
       for(const v of [-1,1])part(wood,beam,v*(width*.5-.075),y-.175,.065,.087,.161,.203);
     }
     const panels=!shop&&height>.95&&y<5.1&&(front?abs(u)>1&&(!small||o.id%3!==0):(side||abs(u)>1)&&(small?o.id%4===1||o.id%4===2:o.id%3!==2));
     // 实木百叶与斜片百叶两种，合页、插销照旧；合上的百叶压在窗套外面
     if(panels){
       const louvers=!small&&o.id%3!==2,q=chance(u*s+(side?31:0),y,1),shut=q<(y<2?.10:.22)?2:q<(y<2?.24:.40)?1:0,one=chance(u*s,y,2)<.5?-1:1,z3=(v,h,z)=>side?[(offset+z)*s,h,(u+v)*s]:[(u+v)*s,h,(offset+z)*s];
       for(const e of [-1,1]){
         const closed=shut===2||shut===1&&e===one,lw=closed?width*.5-.012:small?.40:.485,v=closed?e*width*.25:e*(width*.5+(small?.328:.371)),z=closed?.262:.151,b=closed?y+.026:y-.04,gh=closed?height-.01:height+.079,worn=.90+.2*chance(u*s,y,3+e);
         part(wood,dim(shutter,.62*worn),v,b,lw,gh,closed?.03:.068,z);
         if(louvers){
           for(const k of [-1,1])part(wood,dim(shutter,worn),v+k*(lw*.5-.0235),b,.059,gh,.059,z+.047);
           for(const k of [0,.48,.94])part(wood,dim(shutter,.91*worn),v,b+.004+k*gh,lw-.094,k===.48?.0914*gh+.0134:.07,.062,z+.045);      // 中间横档一直顶到上面那片，不露缝
           const hw=lw*.5-.0525;
           for(let j=0;j<14;j++){
             const t=b+.067+j*(gh-.099)/14;
             if(j===7)continue;
             const hue=dim(shutter,worn*(.83+.24*sin(j*2+phase))),a=z3(v-hw,t,z+.073),d1=z3(v+hw,t,z+.073),d2=z3(v+hw,t+.078,z+.035),d3=z3(v-hw,t+.078,z+.035);

             const base=wood.p.length/3;
             if(side)face(wood,hue,d1,a,d3,d2);else face(wood,hue,a,d1,d2,d3);
             for(let n=6;n<12;n++)wood.c[3*base+n]*=.33;
             const b0=z3(v-hw,t-.01,z+.065),b1=z3(v+hw,t-.01,z+.065);
             if(side)face(wood,dim(hue,.36),b1,b0,a,d1);else face(wood,dim(hue,.36),b0,b1,d1,a);
           }
         }else for(let j=0;j<4;j++)part(wood,dim(shutter,worn*(.92+.19*cos(j*7.2+phase))),v+(j-1.5)*lw*.2454,b+.013,lw*.233,gh-.014,.028,z+.043);
         for(const h of [b+.162,b+gh-.137]){
           part(iron,strap,v+(closed?1:-1)*e*lw*.10,h,lw*.80,.038,.021,z+.087);

           if(!small){
             const edge=(closed?1:-1)*e,hinge=v+edge*(lw*.5+.022);
             part(iron,metal,hinge,h-.032,.032,.104,.037,z+.09);
             for(const k of [-.176,.295]){
               const u0=v+edge*k*lw,c0=z3(u0,h+.019,z+.104);
               for(let j=0;j<6;j++){
                 const q=i=>z3(u0+.011*cos(i*PI/3),h+.019+.011*sin(i*PI/3),z+.097);
                 face(iron,dim(metal,1.24),c0,q(j),q(j+(side?-1:1)));
               }
             }
           }
         }
       }
     }
     // Small boxes, snow melt and the ends of dormant alpine perennials.
     if(front&&y<1.5&&!small&&!shop&&[1,2,10,12].includes(o.id)){
       const h=y-.295;
       block(wood,dim(timber,1.16),u,h,d+.319,width+.09,.18,.253);
       block(wood,dim(timber,.72),u,h+.14,d+.44,width+.136,.051,.044);
       loaf(0,u-width*.5-.03,u+width*.5+.03,h+.18,d+.345,.118,.10,9,7,5);
       for(const v of [-1,1]){
         block(iron,strap,u+v*width*.34,h-.018,d+.455,.048,.171,.034);
         block(iron,strap,u+v*width*.34,h-.019,d+.303,.048,.032,.34)
       }
       for(let j=0;j<17;j++){
         const x=u+.449*width*sin(j*15+u);
         const yy=h+.218,z=d+.411+.028*sin(j);
         const t=[x+.074*sin(j*9),yy+.12+.076*cos(8.9*j),z+.083*abs(cos(11*j))];
         face(wood,0x776047,[x-.009,yy,z],[x+.009,yy,z],t)
       }
     }
   }
   for(const s of [-1,1]){
     const width=small?.89:1.07+.089*cos(phase),high=1.194+.112*sin(.617*phase);
     for(let floor=0;floor<o.levels;floor++){
       const bottom=.89+floor*2.68;
       const bays=small&&o.id%3===1?[-1,1]:[-1,0,1];
       for(let k of bays)windowAt(s,true,k*d*.616,bottom,small?.91:1.04,high,random()<(hearth?.23:.075));
       for(let j of [-1,1]){
         const ux=w*.564*j;
         const storefront=s>0&&floor===0&&[5,7,8].includes(o.id);
         windowAt(s,false,ux,storefront?.73:bottom,storefront?1.79:width,storefront?1.35:high,storefront||random()<(hearth?.44:.16));
       }
       if(floor)windowAt(s,false,0,s===1?2.9:3.56,.87,s===1?1.99:high,random()<(hearth?.48:.093));
     }
     if(!small||o.id%3!==1){
       const atticH=min(.913,roof(.571)-top-.522);
       if(atticH>.41)windowAt(s,false,0,top+.259,.79,atticH,random()<.22)
     }
   }

   function railBoard(x,z,b,t,r,c,template){
     const profile=template?
       [[0,.68],[.14,.88],[.19,1],[.25,.67],[.46,.54],[.52,.88],[.57,.54],[.73,.68],[.78,1],[.85,.94],[1,.68]]:
       [[0,.68],[.14,.69],[.19,1],[.25,1],[.31,.69],[.48,.54],[.69,.69],[.75,1],[.81,1],[.86,.69],[1,.68]];
     const i0=wood.p.length/3;
     for(let i=0;i<profile.length;i++){
       const [k,w]=profile[i],h=b+k*(t-b),r0=r*w;
       for(const [a,q,l] of [[-1,-1,.55],[1,-1,.66],[1,1,.76],[-1,1,.80]]){
         vertex(wood,[x+a*r0,h,z+q*.026],dim(c,l*(.89+.13*sin(PI*k))),2);
       }
       if(i)for(let j=0;j<4;j++){
         const a=i0+4*(i-1)+j,u=i0+4*(i-1)+(j+1)%4;
         wood.i.push(a,a+4,u+4,a,u+4,u);
       }
     }
   }
   if(!small){
     if(o.levels>1){
       const p=w*([.86,.93,.77,.934,.54,.67,.875,.49,.83,.92,.63,.67,.927][o.id]),z=d+1.22;
       block(wood,beam,0,2.58,d+.6,p*2+.08,.184,1.31);
       block(snow,cap,0,2.768,d+.60,p*2-.05,.055,1.20);loaf(0,-p-.02,p+.02,2.766,d+1.225,.062,.12,6);
       for(let h of [2.94,3.675])block(wood,timber,0,h,z,p*2,.11,.105);
       loaf(0,-p-.07,p+.07,3.782,z,.080,.105,2);
       for(let side of [-1,1]){
         block(wood,beam,p*side,2.53,z,.145,1.353,.145);
         block(wood,timber,p*side,3.675,d+.61,.098,.11,1.22);
         loaf(1,d+.10,d+1.21,3.782,p*side,.078,.09,side);
         for(let j=1;j<6;j++)block(wood,fascia,p*side,2.78,d+1.22*j/6,.078,.9,.095);
         // A return bracket connects the sill beam to the wall.
         const u=side*(p-.176);
         const trimClear=abs(abs(u)-w*.564)>1.23;
         const root=trimClear?1.806:2.274;
         if(trimClear||![5,7].includes(o.id)){
           block(wood,dim(beam,.78),u,root-.074,d+.098,.178,2.68-root,.204);
           brace([u,root,d+.137],[u,2.589,d+(trimClear?1.12:.755)],beam,.143,.123);
         }
         block(wood,dim(fascia,1.31),side*p,3.86,z,.189,.05,.189);
         block(snow,cap,side*p,3.905,z,.184,.061,.179)
       }
       for(let j=0;j<=6;j++)if(j!==3)block(wood,fascia,p*(j/3-1),2.39,d+.68,.148,.195,1.535);
       const sections=Math.max(3,Math.round(p*2/1.37)),step=2*p/sections;
       const pattern=[0,2,0,0,1,0,2,1,0,1,0,2,0][o.id];
       for(let j=0;j<sections;j++){
         const x0=-p+j*step,x1=x0+step;
         if(j){
           block(wood,fascia,x0,2.845,z,.112,.921,.124);
           for(const h of [3.04,3.576])block(iron,metal,x0-.018,h,z+.061,.036,.036,.013)
         }
         if(pattern===1){
           brace([x0+.064,3.042,z+.036],[x1-.064,3.684,z+.036],timber,.07,.088);
           brace([x1-.064,3.042,z-.035],[x0+.064,3.684,z-.035],timber,.07,.088)
         }else{
           const count=Math.ceil(step/(pattern===2?.209:.164));
           for(let k=1;k<count;k++){
             const x=x0+step*k/count,c=dim(pattern===2?shutter:timber,.76+.37*cos(1.25*k+j+phase));
             if(pattern===2){
               block(wood,c,x,2.87,z+.023,.069,.849,.077);
               for(let h of [3.045,3.482])block(wood,c,x,h,z+.023,.101,.152,.1);
               block(wood,dim(c,1.47),x,3.291,z+.023,.126,.057,.105)
             }else{
               // 这些在原外壳内。若地势高到触发旧碰撞，继续按原边界登记。
               jut(x,2.849,z+.033,.096,.902,.052);
               for(let h of [3.014,3.471])jut(x,h,z+.036,.136,.146,.059);
               railBoard(x,z+.033,2.975,3.717,.068,c,o.id%2)
             }
           }
         }
       }
       if(o.id%3===1){
         for(let k=-1;k<2;k++){
           const u=k*.297;
           block(wood,timber,u,3.147,z+.138,.293,.204,.249);
           if(!k)loaf(0,-.44,.44,3.349,z+.147,.115,.11,2)
         }
         for(let k of [-.322,.322])block(iron,strap,k,3.09,z+.257,.036,.28,.034)
       }
     }

     // A bell-pull, a small wall lantern and wrought fittings set a human scale.
     const lx=.949*(o.id%2?-1:1);
     block(iron,0x3c352f,lx,1.56,d+.147,.132,.337,.093);
     block(iron,0x46372c,lx,1.89,d+.298,.047,.055,.347);
     block(iron,0x413833,lx,1.816,d+.407,.232,.074,.219);
     block(iron,0x413833,lx,1.496,d+.407,.214,.057,.192);
     for(const dir of [-1,1])block(iron,0x413833,lx+dir*.083,1.546,d+.481,.02,.277,.022);

     const edge=(e,y,side)=>[lx+e*.086,y,d+.407+side*.077];
     for(const e of [-1,1]){
       const i=glass.p.length/3;
       for(const [q,t] of [[1,0],[-1,0],[-1,1],[1,1]]){
         vertex(glass,edge(e,1.53+.291*t,e*q),0xdda363);glass.uv.push(.75+.122*q,.28+.445*t);
       }
       glass.i.push(i,i+1,i+2,i,i+2,i+3);
       const post=(x,y)=>[lx+e*x,y,d+.331];
       face(iron,0x483a30,post(.095,1.55),post(.073,1.55),post(.073,1.83),post(.095,1.83));
     }
     for(let k=0;k<4;k++){
       const point=(i,y,r)=>[lx+[-1,1,1,-1][i%4]*r,y,d+.407+[1,1,-1,-1][i%4]*r];
       face(iron,0x514537,point(k,1.889,.119),point(k+1,1.889,.119),point(k+1,1.973,.032),point(k,1.973,.032));
       face(iron,0x47392f,point(k,1.492,.062),point(k+1,1.492,.062),point(k+1,1.513,.108),point(k,1.513,.108));
     }
     const glow=glass.p.length/3;
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,[lx+.178*a,1.534+.3*b,d+.48],0xffcc88);
       glass.uv.push(.75+.254*a,.285+.433*b);
     }
     glass.i.push(glow,glow+1,glow+2,glow,glow+2,glow+3);
     if(o.id%4!==0&&!projecting){
     const level=o.levels===1?top+.034:2.355;
     block(wood,beam,0,level-.23,d+.34,2.13,.525,.095);
     panel(0,level+.03,d+.391,2.061,.47,512*(o.id%3)+3,128*Math.floor(o.id/3)+3,506,122);
     }
   }
   if(small&&o.levels>1){
     const kind=o.id%3;
     if(deck){
       const p=w*[.80,.92,.64,.74][o.id%4],z=d+1.03;solid.small=false;                       // 这几件按大屋的规矩登记碰撞
       block(wood,beam,0,2.62,d+.53,p*2+.06,.15,1.08);
       block(wood,dim(timber,.88),0,2.77,d+.54,p*2+.12,.034,1.13);
       block(snow,cap,0,2.80,d+.56,p*2-.16,.075,.88);
       for(const k of [-.86,-.29,.29,.86])block(wood,dim(beam,.80),p*k,2.43,d+.47,.125,.195,1.02);
       for(const h of [2.95,3.55])block(wood,timber,0,h,z,p*2,.09,.086);
       loaf(0,-p-.05,p+.05,3.642,z,.068,.085,1);
       for(const e of [-1,1]){
         block(wood,beam,p*e,2.70,z,.112,.99,.112);
         for(const h of [2.95,3.55])block(wood,timber,p*e,h,d+.54,.082,.088,.98);
         loaf(1,d+.06,d+1.01,3.640,p*e,.064,.072,e);
         for(let j=1;j<5;j++)block(wood,fascia,p*e,2.82,d+.10+.19*j,.034,.74,.092);
       }
       solid.small=true;
       const n=Math.max(2,Math.round(p*2/1.25)),step=2*p/n;
       for(let j=0;j<n;j++){
         const x0=-p+j*step;if(j)block(wood,fascia,x0,2.82,z,.092,.76,.10);
         if(kind===1){brace([x0+.05,2.99,z+.03],[x0+step-.05,3.55,z+.03],timber,.05,.075);brace([x0+step-.05,2.99,z-.03],[x0+.05,3.55,z-.03],timber,.05,.075)}
         else{
           const m=Math.ceil(step/(kind?.20:.145));
           for(let k=1;k<m;k++){
             const c=dim(kind?shutter:timber,.80+.34*chance(j*m+k,1,11)),x=x0+step*k/m;
             if(kind)block(wood,c,x,2.83,z+.026,.062,.80,.032);
             else{jut(x,2.83,z+.026,.098,.80,.032);railBoard(x,z+.026,2.997,3.588,.056,c,1)}
           }
         }
       }
     }else{
       for(const h of [2.98,3.76])block(iron,metal,0,h,d+.225,1.30,.032,.032);
       for(let k=-6;k<=6;k++)block(iron,metal,k*.104,3.0,d+.225,.017,.77,.017);
       loaf(0,-.65,.65,3.79,d+.225,.026,.045,3);
     }
   }
   // 平房的门上加一块小雨棚
   if(small&&o.levels===1&&o.id%3!==1&&lift<.22){
     solid.small=false;block(wood,fascia,0,2.37,d+.50,1.92,.075,1.0);solid.small=true;
     loaf(0,-.99,.99,2.443,d+.50,.53,.17+.12*chance(1,1,12),5);
     for(const e of [-1,1])brace([e*.80,1.86,d+.07],[e*.80,2.37,d+.78],beam,.07,.08);
   }
   // 门上的冷杉圈：圣诞前后村里挂到一月
   if([2,4,6,10].includes(o.id)||small&&o.id%5===2){
     const cy=small?1.52:1.585,cz=d+(small?.298:.322),ring=.170,red=0xa02a24,greens=[0x2f4f37,0x3f6244,0x274232,0x4c6843];
     for(let j=0;j<20;j++){const p=(r,k)=>[r*cos(PI*k/10),cy+r*sin(PI*k/10),cz-.006];face(wood,dim(greens[2],.42),p(ring-.040,j),p(ring+.040,j),p(ring+.040,j+1),p(ring-.040,j+1))}
     for(let j=0;j<210;j++){
       const lay=j%3-1,a=2*PI*(j+chance(j,1,21))/210,r=ring+.027*lay+.018*(chance(j,2,21)-.5),x=r*cos(a),y=cy+r*sin(a),t=a+PI/2+lay*-.75+1.1*(chance(j,3,21)-.5),l=.036+.034*chance(j,4,21),q=chance(j,5,21),c=dim(greens[j%4],.55+.70*q),b=.0085,z1=cz+(lay?.004:.018);
       const nx=-sin(t)*b,ny=cos(t)*b,tip=[x+l*cos(t),y+l*sin(t),z1+.010+.016*q],mid=[x+.35*l*cos(t),y+.35*l*sin(t),z1+.016+.012*q];
       face(wood,dim(c,.72),[x+nx,y+ny,z1],[x-nx,y-ny,z1],mid);face(wood,c,[x-nx,y-ny,z1],tip,mid);face(wood,dim(c,.86),tip,[x+nx,y+ny,z1],mid);
     }
     const by=cy-ring;block(wood,red,0,by-.02,cz+.040,.036,.040,.026);
     for(const e of [-1,1]){brace([0,by,cz+.038],[e*.082,by+.026,cz+.042],red,.018,.050);brace([0,by,cz+.038],[e*.048,by-.125,cz+.036],dim(red,.86),.010,.036)}
     for(let j=0;j<9;j++){const a=2*PI*(j+.5*chance(j,6,21))/9,r=ring+.022*(j%2?1:-1);if(sin(a)<-.86)continue;block(wood,0xb5382c,r*cos(a)-.008,cy+r*sin(a)-.008,cz+.036,.017,.017,.017)}
   }
   // Short stores of split wood lean against a few warmer stone foundations.
   if([0,3,4,6,9,11].includes(o.id)){
     const dir=o.id%2===1?1:-1,cx=w*.565*dir,z=d+.57,[R,N]={0:[3,9],3:[4,8],4:[4,12],6:[2,13]}[o.id]||[4,11];solid.push([cx,-.2,d+.53,.161*N-.11,.316+.141*R,.55]);      // 柴垛
     for(let row=0;row<R;row++)for(let j=0;j<N-row;j++){
       const x=cx+.161*(j-(N-1)/2+row*.5),y=.22+row*.141;
       const radius=.078+.012*cos(j+row*6.2);
       const front=z+.152+.054*sin(j*.264+row),timber=dim(0xca985d,.58+.37*sin(7.1*j+row));
       const angle=(k)=>PI*k/3+.29*j+row,point=(k,q)=>[x+cos(angle(k))*radius,y+sin(angle(k))*radius,q];
       for(let k=0;k<6;k++){
         face(wood,timber,[x,y,front],point(k,front),point(k+1,front));
         face(wood,0x60473a,point(k,front),point(k,z-.29),point(k+1,z-.29),point(k+1,front));
       }
     }
     for(let j=0;j<=6;j++){
       const phi=.5*PI*j/6,vx=(.052+.0805*(N-R+1))*cos(phi)**.56,vz=.309*cos(phi)**.56;
       for(let i=0;i<=24;i++){
         const a=PI*i/12,bend=1+.02*sin(3*a+o.id)+.023*sin(8*a+Z);
         const xx=cx+vx*Math.sign(cos(a))*abs(cos(a))**.48*bend;
         const zz=z-.052+vz*Math.sign(sin(a))*abs(sin(a))**.52*bend;
         const k=vertex(snow,[xx,.10+.141*R+sin(phi)*.148+.017*sin(xx*8)*cos(zz*5),zz],dim(cap,.61+.38*sin(phi)));
         if(i&&j)snow.i.push(k-26,k-1,k,k-26,k,k-25);
       }
     }
   }
   // Sloping shop awnings, with a powder ridge and alternating cloth panels.
   if([5,7,8].includes(o.id))for(let s of [-1,1]){
     const x=s*w*.564,z=d+.3,y=2.37;solid.push([x,y-.365,d+.63,2.22,.40,.70]);      // 遮阳篷
     for(let j=0;j<13;j++){
       const a=x+(j-6.5)*.171,b=a+.171;
       const cloth=j%2?0xe0ceac:(o.id===7?0x9a4734:0x37504b);
       face(wood,cloth,[a,y,z],[a,y-.21,z+.64],[b,y-.21,z+.64],[b,y,z]);
       face(wood,cloth,[b,y,z],[b,y-.21,z+.64],[a,y-.21,z+.64],[a,y,z]);
       block(wood,cloth,(a+b)/2,y-.365,z+.65,.171,.166,.042);
       face(snow,cap,[a,y+.054,z],[a,y-.196,z+.64],[b,y-.196,z+.64],[b,y+.054,z]);
     }
     for(let side of [-1,1])block(iron,0x45352a,x+side*1.08,y-.241,z+.188,.048,.057,.876)
   }
   // Panelled front doors with a deep surround, a glazed light, brass fittings,
   // a granite step and a boot-worn gap in the snow.
   const frontFinish=[0x644939,0x493e32,0x434c42,0x57463b,0x3c443e,0x805d46,0x45473b][o.id%7];
   block(wood,beam,0,-.12,d+.105,1.302,2.38,.183);
   block(wood,frontFinish,0,.01,d+.212,1.057,2.13,.056);
   for(const s of [-1,1]){
     block(wood,dim(trim,1.11),s*.596,.026,d+.24,.137,2.187,.166);
     block(wood,dim(beam,.62),s*.538,.035,d+.243,.031,2.103,.091);
     if(!small)block(wood,dim(trim,1.38),s*.65,.069,d+.327,.024,2.096,.026)
   }
   block(wood,trim,0,2.122,d+.243,1.385,.099,.184);
   block(wood,dim(beam,.82),0,2.217,d+.251,1.49,.046,.247);
   if(!small){
     const c=dim(frontFinish,1.3);
     for(const s of [-1,1]){
       block(wood,c,s*.222,.37,d+.258,.385,.626,.044);
       block(wood,dim(frontFinish,.84),s*.222,.407,d+.284,.325,.548,.021)
     }
     block(wood,c,0,1.001,d+.251,1.011,.093,.063);
     block(wood,dim(beam,.84),0,1.193,d+.248,.881,.779,.056);
     paneQuad([[-.372,1.256,d+.281],[.372,1.256,d+.281],[.372,1.911,d+.281],[-.372,1.911,d+.281]],hearth?0xd19854:0x384451,hearth);
     for(const s of [-1,1]){
       block(wood,c,s*.126,1.25,d+.296,.029,.69,.048);
       block(wood,c,s*.39,1.236,d+.296,.039,.71,.056)
     }
     for(const h of [1.229,1.557,1.908])block(wood,c,0,h,d+.296,.812,.035,.051);
     block(iron,0x5a4935,.438,.953,d+.292,.061,.249,.041);
     shaft(iron,0xa18452,[.431,1.098,d+.306],[.431,1.098,d+.408],.021);
     shaft(iron,0xb5965c,[.449,1.098,d+.386],[.289,1.098,d+.386],.023);
     block(iron,0x392b20,.439,.99,d+.318,.018,.041,.012);
     for(let h of [.371,1.067,1.942])block(iron,0x443931,-.504,h,d+.271,.052,.138,.048)
   }else{
     for(const h of [.32,.918,1.881])block(wood,dim(frontFinish,.68),0,h,d+.255,1.038,.116,.051);
     block(iron,0x977648,.38,1.046,d+.284,.167,.046,.107)
   }
   block(plaster,dim(basement,.92),0,-.307,d+.457,1.588,.462,.757);
   block(plaster,dim(basement,1.34),0,.147,d+.472,1.671,.059,.804);
   for(const e of [-1,1]){
     loaf(1,d+.21,d+.90,.204,e*.60,.285,.060+.045*chance(e,1,31),3*e,5,6)
   }
   if(!small){
     // Enamel street numbers share the unused lower margin of the sign atlas.
     const doorNumber=19+o.id;
     const nx=192*(o.id%7),ny=672+Math.floor(o.id/7)*144;
     pens.save();pens.translate(nx,ny);pens.fillStyle='#1f3645';pens.fillRect(0,0,192,144);
     pens.fillStyle=pens.strokeStyle='#ebeee5';pens.lineWidth=4;
     pens.beginPath();pens.roundRect(10,10,172,124,11);pens.stroke();
     pens.font='bold 86px Georgia,serif';pens.textAlign='center';pens.textBaseline='middle';
     pens.fillText(doorNumber,96,76);
     for(const cx of [20,172]){pens.beginPath();pens.arc(cx,72,4,0,PI*2);pens.fill()}
     pens.restore();
     const plaqueX=.869*(o.id%2?1:-1);
     block(iron,0x202827,plaqueX,1.46,d+.153,.221,.177,.108);
     panel(plaqueX,1.55,d+.208,.219,.17,nx+2,ny+2,188,140);
     block(iron,0x48342f,plaqueX,1.152,d+.143,.093,.178,.137);
     shaft(iron,0x92724b,[plaqueX,1.24,d+.198],[plaqueX,1.24,d+.234],.03,8);
     block(wood,dim(beam,.67),0,.207,d+.501,.736,.021,.344);
     for(let j=-5;j<=5;j++)block(wood,dim(trim,.86),j*.063,.227,d+.501,.042,.011,.309)
   }
   if(!small&&o.levels===1){
     const porch=.96+.74*abs(sin(phase));
     for(let s of [-1,1])block(wood,fascia,s*(porch-.11),-.31,d+.995,.133,2.60,.137);
     block(wood,beam,0,2.26,d+.58,porch*2+.08,.16,1.22);
     loaf(0,-porch-.09,porch+.09,2.414,d+.60,.645,depth*.95,4);
   }
   if(!small){
     for(const s of [-1,1]){
       for(let j=0;j<6;j++){
         const z=(random()-.5)*length*1.9;
         for(let k=0;k<3;k++){
           const x=s*(span+.025),zz=z+.075*k,r=.014+.021*random(),h=eave+.014;
           const t=[x,h-.067-.34*random(),zz+.021];
           const a=[x-r,h,zz-r],b=[x+r,h,zz-r],c=[x,h,zz+r];
           face(frost,0xc7d6e9,a,b,t);face(frost,0xabbad3,b,c,t);face(frost,0xe4edf4,c,a,t);
         }
       }
     }
   }
   // Gutters follow the two pitches. An offset at the top brings the pipe
   // behind the overhanging roof and a shoe discharges beyond the snow bank.
   for(const s of [-1,1]){
     const x=s*(span+.074),cx=s*(w+.196),y=eave-.113;
     const z=(d-.211)*(s*(o.id%2===0?-1:1));
     shaft(iron,metal,[x,y,-length-.025],[x,y,length+.025],.081,small?6:9);
     if(!small)for(let a=-length+.234;a<length;a+=.823){
       shaft(iron,strap,[x,y,a],[x,y,a+.031],.086,8);
       block(iron,strap,x-.057*s,y-.052,a,.125,.094,.022)
     }
     const nodes=[[x,y,z],[x,y-.175,z],[cx,y-.581,z],[cx,.389,z],[cx+s*.216,.25,z]];
     for(let j=1;j<nodes.length;j++)shaft(iron,metal,nodes[j-1],nodes[j],.054,small?6:8);
     if(!small){
       for(let a=.521;a<y-.427;a+=1.338){
         shaft(iron,strap,[cx,a,z],[cx,a+.059,z],.062,8);
         block(iron,metal,s*(w+.113),a+.006,z,.186,.033,.048)
       }
       shaft(iron,dim(metal,.62),[x,y-.136,z],[x,y-.093,z],.075,8);
       shaft(iron,dim(metal,.86),[cx,y-.697,z],[cx,y-.634,z],.063,8)
     }
     // Small roof flashings, a zinc rake and exposed snow stops.
     for(let j of [-1,1])shaft(iron,metal,[0,ridge-.071,j*(length+.012)],[s*span,eave-.065,j*(length+.012)],.023,5);
     if((o.id+s)%4!==0){
       const ax=s*(span-.734),ay=roof(ax)+depth+.083;solid.push([ax,ay-.021,0,.042,.156,2*(length-.696)]);      // 挡雪杆
       const ends=[-length+.696,length-.696];
       for(let hh of [0,.114])shaft(iron,metal,[ax,ay+hh,ends[0]],[ax,ay+hh,ends[1]],.021,5);
       for(let t=ends[0]+.087;t<ends[1];t+=1.037)block(iron,metal,ax,ay-depth-.04,t,.038,depth+.207,.058)
     }
   }
   if(!small&&projecting){
     // Match the painted name on the two faces of the projecting guild sign.
     // The wrought bracket clears the balcony and the snow below.
     const a=(w-.379)*(o.id===9||o.id===1?1:-1),h=2.057,z=d+.997;
     const half=.69;
     block(wood,dim(beam,.71),a,h-.183,z,.094,.366,2*half+.044);
     block(snow,cap,a,h+.186,z,.133,.066,2*half+.062);
     shaft(iron,strap,[a,h+.519,d+.083],[a,h+.519,z+half+.147],.028);
     for(let k of [-1,1]){
       const i=paint.p.length/3;
       for(let [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
         vertex(paint,[a+k*.049,h+(v-.5)*.33,z+k*(1-2*u)*half],0xf3ead6);
         paint.uv.push((512*(o.id%3)+3+506*u)/2048,1-(128*Math.floor(o.id/3)+3+122*(1-v))/1024)
       }
       paint.i.push(i,i+1,i+2,i,i+2,i+3);
       const t=z+half*.719*k;
       shaft(iron,strap,[a,h+.164,t],[a,h+.532,t],.019,5)
     }
     block(iron,strap,a,h+.351,d+.127,.092,.427,.046);
     shaft(iron,metal,[a,h+.23,d+.147],[a,h+.503,z-.023],.018)
   }
   // A pair of bent-tip skis outside the inn and two rental lodges.
   if([1,6,9].includes(o.id)){
     const dir=o.id===1?-1:1;
     const tone=o.id===9?0x823626:0x75512b;
     for(let k of [-1,1]){
       const ax=dir*(1.245+k*.092),bx=ax+dir*(.255+.091*k),topY=1.937+k*.064;
       const tilt=(y)=>ax+(bx-ax)*(y-.097)/(topY-.097);
       const zpos=(y)=>d+.674-.421*(y-.097)/(topY-.097);
       const P=(y)=>[tilt(y),y,zpos(y)];for(let j=0;j<4;j++){const y=.06+j*.49;solid.push([tilt(y+.24),y-(j?0:.1),zpos(y+.24)-.01,.12,j?.49:.59,.13])}      // 斜靠的滑雪板
       // Canted boards with a laminated edge and rolled shovel tips.
       const profile=[[.074,.059,0],[.67,.048,0],[1.318,.051,0],[topY-.143,.066,.009],[topY-.047,.063,.047],[topY,.036,.077]];
       for(let j=1;j<profile.length;j++){
         const row=(i,s,a=0)=>{
           const [y,half,q]=profile[i];return [tilt(y)+s*half,y,zpos(y)+q+a]
         };
         face(wood,tone,row(j-1,-1),row(j-1,1),row(j,1),row(j,-1),2);
         face(wood,beam,row(j-1,1,-.022),row(j-1,-1,-.022),row(j,-1,-.022),row(j,1,-.022),2);
         for(const e of [-1,1]){
           const a=row(j-1,e),b=row(j,e),c=row(j,e,-.022),f=row(j-1,e,-.022);
           if(e===1)face(iron,metal,f,c,b,a);else face(iron,metal,a,b,c,f)
         }
       }
       for(let y of [.624,.976]){
         const [x,,z]=P(y);
         block(iron,strap,x,y,z+.036,.08,.116,.082);
         block(iron,0x938576,x,y+.061,z+.083,.071,.054,.043)
       }
       const sx=dir*(1.018+.084*k);
       shaft(iron,0x94887c,[sx,.131,d+.567],[sx+.063*k,1.327,d+.35],.011,5);
       shaft(iron,strap,[sx+.063*k,1.237,d+.35],[sx+.069*k,1.387,d+.334],.024,5)
     }
   }

   // Masonry stack, galvanized rim, soot-dark aperture. Footing reaches
   // through the snow and the timber sheathing on the sloping roof.
   if(!small||random()<.72){
     const x=(.19+random()*.34)*span*(random()<.5?-1:1),z=(random()-.5)*d*1.48;
     const floorY=roof(x)-.27,topY=roof(x)+depth+.86+.65*random(),r=.32+.16*random();
     const brick=pick([0x6e5346,0x514948,0x786056,0x674639]);
     // Occluded skylight and soot where the warm collar meets the snow.
     const [cx,,cz]=at(x,0,z);
     for(let i=start*3;i<(start+rows*sect)*3;i+=3){
       const dx=snow.p[i]-cx,dz=snow.p[i+2]-cz;
       const a=.47*Math.exp(-3.85*(dx*dx+dz*dz));
       snow.c[i]*=1.-a;snow.c[i+1]*=1.-a*.96;snow.c[i+2]*=1.-a*.78;
     }
     if(random()<.41){
       // Thin steel stove pipe with collars and a flared rain cap.
       const pipe=pick([0x64615c,0x737473,0x43444a,0x806d60]),q=r*.29;solid.push([x,floorY,z,2*q,topY+.216-floorY,2*q],[x,topY+.036,z,3.88*q,.18,3.88*q]);      // 铁皮烟囱与伞帽
       const ring=(radius,atY)=>[radius,atY];
       const profile=[ring(q,floorY),ring(q,topY-.27),ring(q*1.28,topY-.26),ring(q*1.21,topY-.21),
         ring(q,topY-.206),ring(q,topY+.036),ring(q*1.94,topY+.056),ring(q*.29,topY+.216)];
       const steps=9;
       for(let j=0;j<profile.length;j++){
         const [rad,h]=profile[j];
         for(let m=0;m<=steps;m++){
           const t=m*2*PI/steps;
           const k=vertex(iron,[x+rad*cos(t),h,z-rad*sin(t)],dim(pipe,j>=6?1.31:j===5?.33:1));
           if(m&&j)iron.i.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
         }
       }
     }else{
     block(plaster,dim(brick,1.38),x,floorY,z,r,topY-floorY,r,true);solid.push([x,floorY,z,r,topY-floorY,r],[x,topY-.09,z,r+.115,.18,r+.115],[x,topY+.08,z,r*.72,.13,r*.72]);      // 砖烟囱

     // 搭接收口、烟道外侧的滴水线，均在原帽体占地内。
     for(let e=0;e<4;e++){
       const panel=(a,h,dr)=>{const l=a*(r+dr),t=(r+dr)*.5;
         return e===0?[x+l,h,z+t]:e===1?[x+t,h,z-l]:e===2?[x-l,h,z-t]:[x-t,h,z+l]};
       for(const [h,wide,shade] of [[topY-.156,.044,.93],[topY-.126,.073,.72]]){
         face(iron,dim(brick,shade),panel(-.5,h,wide),panel(.5,h,wide),panel(.5,h+.038,wide),panel(-.5,h+.038,wide));
       }
       const soot=(a,h)=>panel(a,h,.003);
       for(let j=0;j<3;j++){
         const hy=topY-.20-.125*j;
         face(iron,dim(brick,.64),soot(-.50,hy),soot(.50,hy),soot(.50,hy+.009),soot(-.50,hy+.009));
       }
     }
     block(iron,0x514841,x,topY-.09,z,r+.115,.105,r+.115);
     block(snow,cap,x,topY+.014,z,r+.13,.076,r+.13);
     block(iron,0x343235,x,topY+.08,z,r*.72,.13,r*.72);
      }
     const p=at(x,topY+.223,z);outlets.push({x:p[0],y:p[1],z:p[2],id:o.id});
   }
 }
 function parish(){
   // The original tower photograph is in the album as extra2 (960 x 1280).
   // Use it at its measured scale. The obscured portal is an interpretation.
   wall=[0,0,0,0,15.12,0];
   X=towerX;Z=towerZ;ca=1;sa=0;Y=roadHeight(X,Z+3.29)+.04;
   const plate=new T.Texture(lechStonePlate);
   plate.colorSpace=T.SRGBColorSpace;plate.needsUpdate=true;
   const limestone=0xc2af94,trim=0xe1d3b9,basalt=0x6b6054,oak=0x69452c,shadow=0x302722;
   const darkMetal=0x373632,decoration=0xb08a50,ice=0xe9edf5;
   const pi=PI, tau=2*PI,side=2.72;
   const orient=i=>{ca=cos(i*PI/2);sa=sin(i*PI/2)};
   let seed0=227395;
   function jitter(){seed0=(Math.imul(seed0,22695477)+1)>>>0;return seed0/4294967296}
   const stoneShader=new T.MeshStandardMaterial({
     map:chaletMaps.stone,normalMap:chaletMaps.stoneN,roughness:.98,metalness:0,vertexColors:true
   });
   stoneShader.normalScale.set(.55,.55);
   stoneShader.customProgramCacheKey=()=>'parish-stone-03';
   stoneShader.onBeforeCompile=s=>{
     s.uniforms.stonework={value:plate};
     s.vertexShader='varying vec3 facadePos;attribute vec3 facadeLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n facadePos=facadeLocal;');
     s.fragmentShader='varying vec3 facadePos;uniform sampler2D stonework;\n'+s.fragmentShader.replace('#include <map_fragment>',`
       // Rectify the edges of the rubble-stone facade, keeping the optical
       // colour variation. Replace details outside the exposed face with
       // unobstructed samples. The windows and dial are geometry.
       float x=facadePos.x,y=facadePos.y,f=facadePos.z;
       float u=(x+2.72)/5.44,v=(15.04-y)/13.58;
       vec2 p=mix(mix(vec2(441.,466.),vec2(560.,462.),u),
                  mix(vec2(432.,792.),vec2(550.,789.),u),v);
       vec2 patchUV=vec2(440.,641.)+vec2(108.,121.)*(.5+.5*cos(vec2(1.6*x+1.1*f,.94*y+.4*x+f)));
       float door=smoothstep(1.7,2.26,abs(x)) + smoothstep(3.8,4.65,y);
       float expose=smoothstep(2.6,3.78,y)*smoothstep(.15,.98,door);
       float rear=f>1.5&&f<2.5?0.:1.;
       float windowMask=1.-smoothstep(.64,.91,abs(x));
       float belfry=windowMask*smoothstep(9.74,10.43,y)*(1.-smoothstep(13.74,14.2,y));
       float clockMask=1.-smoothstep(.62,.88,length(vec2(x,y-8.78)));
       float dial=rear*clockMask;
       vec3 wall1=texture2D(stonework,vec2(p.x,1280.-p.y)/vec2(960.,1280.)).rgb;
       vec3 wall2=texture2D(stonework,vec2(patchUV.x,1280.-patchUV.y)/vec2(960.,1280.)).rgb;
       vec3 pebbles=mix(wall2,wall1,expose*(1.-max(belfry,clockMask)));
       vec3 relief=texture2D(map,vMapUv).rgb;
       float brightness=dot(relief,vec3(.28,.58,.14));
       vec3 deposits=texture2D(map,vMapUv*1.86+.43).rgb;
       vec3 lime=clamp(mix(vec3(.382,.327,.258),pebbles,.69),vec3(.106),vec3(.72));
       lime*=clamp(.392+5.95*brightness+1.59*deposits.g,.34,1.63);
       lime*=mix(vec3(1.23,1.29,1.42),vec3(1.04,1.045,1.073),smoothstep(2.75,4.,y));
       float ao=.46+.54*smoothstep(.12,1.05,y);
       ao*=.34+.66*smoothstep(0.,.49,15.06-y);
       ao*=1.-.48*windowMask*(1.-smoothstep(0.,.46,abs(y-10.4)));
       ao*=1.-.49*max(0.,dial);
       if(f<.1){
         float r=length(vec2(x,max(0.,y-2.45)));
         ao*=.41+.59*smoothstep(1.61,2.13,r);
       }else{
         ao*=.59+.41*smoothstep(0.,.43,abs(y-1.15));
       }
       ao*=1.-.21*smoothstep(2.07,2.8,abs(x));
       float lantern=(1.-smoothstep(.0,.93,length(vec2(abs(x)-2.11,y-2.51))))*(1.-step(.1,f));
       diffuseColor.rgb*=lime*vec3(ao,ao,mix(ao,1.,.052));
       diffuseColor.rgb+=pow(lantern,2.)*vec3(.42,.17,.025);
     `);
   };
   const massif=batch('Lech • exposed fieldstone',stoneShader),uvWall=[];
   const towerLight=batch('Lech • portal glass',new T.MeshBasicMaterial({vertexColors:true}),false);
   const copper=batch('Lech • standing seam copper',new T.MeshStandardMaterial({
     vertexColors:true,roughness:.61,metalness:.30,side:T.DoubleSide
   }));
   function submit(g){
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
     geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));
     if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
     if(g===massif)geo.setAttribute('facadeLocal',new T.Float32BufferAttribute(uvWall,3));
     geo.setIndex(g.i);geo.computeVertexNormals();geo.computeBoundingSphere();
     const obj=new T.Mesh(geo,g.mat);
     obj.name=g.name;obj.castShadow=g.cast;obj.receiveShadow=true;village.add(obj);
   }
   function disk(g,c,x,y,z,r,n=40){
    for(let k=0;k<n;k++){
      const a=tau*k/n,b=tau*(k+1)/n;
      face(g,c,[x,y,z],[x+r*cos(a),y+r*sin(a),z],[x+r*cos(b),y+r*sin(b),z]);
    }
   }
   // Annular arch or circular relief with front, inner bevel and reveals.
   function surround(g,c,x,h,depth,r,R,z,n,full=false,scatter=.02){
     const step=(full?tau:PI)/n;
     for(let i=0;i<n;i++){
       const a=i*step,b=a+step;
       const point=(rad,t,d)=>[x+rad*cos(t),h+rad*sin(t),d];
       const k=dim(c,1+scatter*(2*jitter()-1));
       const il=point(r,a,z),ir=point(r,b,z),ol=point(R,a,z),or=point(R,b,z);
       const ie=point(r,a,depth),if2=point(r,b,depth),oe=point(R,a,depth),of=point(R,b,depth);
       face(g,k,il,ol,or,ir);
       face(g,dim(k,.48),il,ir,if2,ie);face(g,dim(k,.76),ol,oe,of,or);
     }
   }
   function archFill(g,c,x,l,z,r,base){
      block(g,c,x,base,z-.015,r*2,l-base,.03);
      for(let j=0;j<26;j++){
       const a=j*PI/26,b=(j+1)*PI/26;
       face(g,c,[x,l,z],[x+r*cos(a),l+r*sin(a),z],[x+r*cos(b),l+r*sin(b),z]);
      }
   }
   function beam(g,c,x1,y1,x2,y2,z,r){
     const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),u=-dy/l*r,v=dx/l*r;
     face(g,c,[x1-u,y1-v,z],[x2-u,y2-v,z],[x2+u,y2+v,z],[x1+u,y1+v,z]);
   }
   // Lay out each stone wall as actual reveals. True holes remain around the 
   // bell louvres and entrance rather than shallow painted black cutouts.
   for(let i=0;i<4;i++){
    orient(i);
    const edge=(p0,p1,p2,p3)=>{
      const j=massif.p.length/3;
      for(const [x,y] of [p0,p1,p2,p3]){
       const c= i===2&&y<10 ? .58:1;
       vertex(massif,[x,y,side],[c,c,c]);
       massif.uv.push(x*.36+.18*i,y*.399+i*.2);uvWall.push(x,y,i);
      }
      massif.i.push(j,j+1,j+2,j,j+2,j+3);
    };
    const row=(l,r,b,t)=>edge([l,b],[r,b],[r,t],[l,t]);
    const opening=(x,h,r,top)=>{
      for(let k=0;k<16;k++){
        const a=pi*(1-k/16),b=pi*(1-(k+1)/16);
        const l=x+r*cos(a),u=x+r*cos(b);
        edge([l,h+r*sin(a)],[u,h+r*sin(b)],[u,top],[l,top])
      }
    };
    if(i===0){
      for(const s of [-1,1])row(s<0?-side:1.185,s<0?-1.185:side,-1.1,4.2);
      opening(0,2.45,1.185,4.2)
    }else row(-side,side,-1.1,4.2);
    row(-side,side,4.2,10.55);
    for(let x of [-.317,.317])opening(x,12.984,.237,13.78);
    for(const [l,r] of [[-side,-.554],[-.08,.08],[.554,side]])row(l,r,10.55,13.78);
    row(-side,side,13.78,15.04);
    for(const s of [-1,1]){
      const x=s*.317,z=side+.033;
      archFill(wood,0x15191a,x,12.984,2.379,.255,10.485);
      surround(plaster,limestone,x,12.984,2.336,.236,.314,z,17,false,.18);
      for(const t of [-1,1]){
        block(plaster,dim(limestone,.87),x+t*.276,10.51,2.543,.079,2.475,.423);
        block(plaster,trim,x+t*.27,12.85,2.728,.119,.104,.096);
      }
      for(let j=0;j<20;j++){
       const h=10.545+.121*j;
       block(wood,dim(0x403732,.69+.50*jitter()),x,h,2.475,.49,.085,.077);
       face(wood,0x675544,[x-.23,h+.056,2.525],[x+.23,h+.056,2.525],[x+.23,h+.108,2.435],[x-.23,h+.108,2.435])
      }
    }
    surround(plaster,0xb7a991,0,13.017,side-.012,.612,.674,side+.068,17,false,.16);
    block(iron,darkMetal,0,10.38,2.81,1.66,.14,.58);
    block(plaster,limestone,0,10.24,2.796,1.31,.14,.315);
    block(snow,0xe9edf5,0,10.524,2.79,1.55,.087,.585);
    for(const s of [-1,1]){
      block(plaster,basalt,.431*s,10.135,2.825,.117,.269,.265);
      block(snow,ice,.31*s,10.59,2.891,.443,.042,.319);
    }
    // Irregular corner bonding, each stone bed has a narrow shadow line.
    for(const s of [-1,1]){
      let h=-.51;
      while(h<14.58){
        const dh=.24+.28*jitter(),w=.235+.294*jitter();
        block(plaster,dim(jitter()>.63?0xa59a8b:0xc2b39e,.76+.22*jitter()),s*(side-w/2),h,side-.009,w,dh-.011,.058);
        h+=dh;
      }
    }
    for(const s of [-1,1]){
      const w=i?side:side-1.51;
      for(let k=0;k<4;k++){
        const n=i?5:2;
        for(let n0=0;n0<n;n0++){
          const wid=w/n;
          block(plaster,dim(0x746d63,.74+.4*jitter()),s*(side-(n0+.5)*wid),-.425+k*.36,2.70,wid-.01,.348,.168)
        }
      }
      block(plaster,0x9e998d,s*(side-.5*w),1.014,2.715,w,.098,.208);
    }
    // The worn light dial and black iron hands follow the reference at 3:52.
    if(i!==2){
      const h=8.78;
      disk(plaster,0xece4d3,0,h,2.749,.787,60);
      surround(iron,darkMetal,0,h,2.704,.759,.8,2.779,62,true,.10);
      surround(iron,0x564e3f,0,h,2.748,.502,.516,2.754,62,true,.07);
      pens.save();
      if(i===0){
        pens.translate(1792,256);
        pens.fillStyle='#efe9db';pens.fillRect(-256,-256,512,512);
        pens.fillStyle='#31312f';pens.textAlign='center';pens.textBaseline='middle';pens.font='bold 64px Georgia,serif';
        for(const number of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']){
          pens.fillText(number,0,-192);pens.rotate(PI/6)
        }
        for(let j=0;j<60;j++){pens.fillRect(-1.4,-236,2.8,j%5===0?12:5);pens.rotate(PI/30)}
        for(let j=0;j<3800;j++){
          pens.fillStyle=jitter()>.48?'#69523527':'#fff9f388';
          pens.fillRect(jitter()*511-255,jitter()*510-255,jitter()*5,jitter()*4)
        }
      }
      pens.restore();
      for(let j=0;j<48;j++){
        const k=paint.p.length/3;
        for(let a of [null,j*tau/48,(j+1)*tau/48]){
          const dx=a===null?0:.749*cos(a),dy=a===null?0:.749*sin(a);
          vertex(paint,[dx,h+dy,2.752],0xffffff);paint.uv.push((1792+dx*303)/2048,1-(256-dy*303)/1024)
        }
        paint.i.push(k,k+1,k+2);
      }
      for(const [a,len,z] of [[-.91,.67,2.807],[2.026,.465,2.796]]){
        const ux=sin(a),uy=cos(a);
        beam(iron,0x221e1a,-.108*ux,h-.108*uy,len*ux,h+len*uy,z,.019);
        disk(iron,0x252621,len*.69*ux,h+len*.69*uy,z+.003,.047,10);
      }
      disk(iron,decoration,0,h,2.833,.056,18);
    }
    if(i!==0&&i!==2){
     // Narrow lancets on the flanks and the exterior lightning cable.
     for(let b of [2.56,5.54]){
       archFill(iron,0x242324,0,b+1.15,side+.016,.126,b);
       surround(plaster,limestone,0,b+1.15,side-.07,.124,.195,side+.083,14);
       for(const s of [-1,1])block(plaster,0xa69581,s*.16,b,side+.015,.068,1.16,.125);
       block(plaster,limestone,0,b-.135,side+.04,.535,.152,.307);
       block(snow,ice,0,b+.013,side+.087,.476,.052,.294)
     }
     block(iron,darkMetal,1.902,.2,side+.047,.021,14.68,.023);
     for(let k=0;k<10;k++)block(iron,basalt,1.902,.8+1.455*k,side+.042,.121,.022,.089)
    }
   }
   orient(0);
   // Arched portal, carved limestone voussoirs, recessed oak fanned head,
   // double doors with wrought strap hinges, bevels and lamps.
   archFill(wood,0x2a221e,0,2.45,2.377,1.214,.06);
   surround(plaster,0x908679,0,2.45,2.31,1.176,1.31,2.821,31);
   for(let s of [-1,1]){
     block(plaster,0x716458,s*1.239,.115,2.564,.132,2.338,.515);
     block(plaster,0xa6947f,s*1.347,.11,2.788,.105,2.34,.177);
     for(let r=0;r<7;r++){
        block(plaster,dim(limestone,.68+.28*jitter()),s*1.521,.106+.326*r,2.77,.353,.318,.341+.021*jitter());
     }
     for(let [y,w,h,d] of [[.097,.516,.339,.416],[.436,.563,.052,.433],[.489,.441,.061,.398],[2.253,.48,.064,.407],[2.32,.525,.122,.432],[2.45,.564,.058,.504]]){
       block(plaster,0xc2b499,s*1.483,y,2.746,w,h,d)
     }
   }
   surround(plaster,0xb3a693,0,2.45,2.711,1.297,1.48,2.887,38,false,.06);
   for(let j=0;j<21;j++){
    const a=(j+.042)*pi/21,b=(j+.968)*pi/21;
    const inner=j===10?1.264:1.366,outer=j===10?1.832:1.701;
    const d=2.92+.031*jitter()+(j===10?.093:0);
    const p=(u,v,k=d)=>[cos(v)*u,2.45+sin(v)*u,k],c=dim(limestone,.74+.205*jitter());
    face(plaster,c,p(inner,a),p(outer,a),p(outer,b),p(inner,b));
    face(plaster,dim(c,.62),p(inner,a),p(inner,b),p(inner,b,2.741),p(inner,a,2.741));
    face(plaster,c,p(outer,a),p(outer,a,2.71),p(outer,b,2.71),p(outer,b));
    face(plaster,dim(c,.7),p(outer,a),p(inner,a),p(inner,a,2.724),p(outer,a,2.724));
    face(plaster,dim(c,.7),p(inner,b),p(outer,b),p(outer,b,2.724),p(inner,b,2.724));
   }
   surround(plaster,0xd8c8ae,0,2.45,2.7,1.705,1.764,2.895,50);
   surround(wood,oak,0,2.45,2.377,1.031,1.151,2.443,40);
   surround(iron,0x524b42,0,2.45,2.392,.352,.382,2.409,20);
   for(let j=0;j<=16;j++){
     const a=j*pi/16;
     beam(wood,0x705038,.37*cos(a),2.45+.37*sin(a),1.06*cos(a),2.45+1.06*sin(a),2.412,.019);
   }
   block(wood,0x5c3a28,0,2.342,2.417,2.365,.127,.098);
   block(wood,0x926340,0,2.462,2.432,2.373,.032,.122);
   for(const s of [-1,1]){
     const mid=.57*s;
     for(let i=0;i<9;i++){
       block(wood,dim(oak,.67+.44*jitter()),mid+(i-4)*.1246,.078,2.392,.12,2.27,.04)
     }
     for(let u of [-.506,.506])block(wood,0x553423,mid+u,.1,2.402,.103,2.28,.112);
     for(let h of [.28,1.022,2.237])block(wood,0x68432c,mid,h,2.424,1.1,.137,.088);
     for(let [h,hh] of [[.432,.571],[1.161,1.069]]){
       for(let w of [-.422,.422]){
         block(wood,0x956141,mid+w,h,2.427,.046,hh,.055)
       }
       for(let j of [h,h+hh-.043])block(wood,0x794e33,mid,j,2.425,.851,.046,.06);
       const y=h+hh*.5;
       for(let k of [-1,1])for(let u of [-1,1]){
         beam(wood,0x9d714d,mid+u*.343,y,mid,y+k*(hh*.5-.097),2.417,.022)
       }
       disk(iron,0x514130,mid,y,2.43,.046,12)
     }
     for(let h of [.354,2.294]){
       block(iron,0x262320,s*.827,h-.031,2.483,.669,.077,.032);
       for(let j=0;j<5;j++)disk(iron,0x7b6551,s*(.531+.14*j),h,2.505,.016,8)
     }
     block(iron,0x4d3722,.134*s,1.137,2.5,.116,.28,.047);
     surround(iron,decoration,.136*s,1.254,2.551,.057,.078,2.593,18,true);
     // Glass and wrought lantern frame.
     const x=s*2.102,y=2.383;
     block(iron,0x302d29,x,y,2.811,.156,.438,.18);
     block(iron,darkMetal,x,y+.296,3.005,.054,.062,.434);
     block(towerLight,0xffcf86,x,y-.03,3.169,.184,.311,.184);
     for(let a of [-1,1])for(let b of [-1,1])block(iron,darkMetal,x+a*.099,y-.06,3.169+b*.099,.021,.367,.021);
     block(iron,darkMetal,x,y-.086,3.169,.26,.062,.258);
     block(iron,darkMetal,x,y+.284,3.169,.348,.073,.343);
     block(snow,ice,x,y+.354,3.17,.297,.068,.306)
   }
   // Weathered plaque, gilded celestial cross and low basalt steps.
   surround(plaster,0x9f9383,0,5.741,2.716,.571,.724,2.799,35,true,.19);
   disk(iron,0x302c2b,0,5.741,2.749,.577,33);
   for(let i=0;i<12;i++){
    const a=i*tau/12;
    beam(iron,0x816943,0,5.741,.563*cos(a),5.741+.563*sin(a),2.766,.012);
   }
   surround(iron,0xa3864b,0,5.741,2.753,.23,.265,2.797,31,true);
   block(iron,0xd1ac5e,0,5.331,2.811,.053,.819,.048);
   block(iron,0xd4b574,0,5.812,2.811,.572,.051,.051);
   for(let [y,z,w,d] of [[-.62,2.979,3.893,1.411],[.063,2.84,3.412,1.061]]){
     block(plaster,0x837a6c,0,y,z,w,y<0?.682:.131,d);
     for(let s of [-1,1])block(snow,ice,s*(w*.5-.278),y<0?.066:.198,z+.054,.55,.081,d-.071)
   }

   // Double onion cupola. Panels have a subtle octagonal profile with
   // rolled seams. The snow rides the curved top and breaks on the lee.
   block(wood,shadow,0,14.96,0,5.731,.178,5.731);
   block(iron,0x3a3631,0,15.121,0,5.962,.096,5.962);
   for(let i=0;i<4;i++){
     orient(i);
     for(let j=-11;j<=11;j++){
       block(wood,dim(oak,.77+.41*jitter()),j*.234,14.829,2.769,.111,.163,.217)
     }
     const corner=(u,t)=>[u*(3.018-t*.962),15.213+t*.461+.137*sin(t*pi)+.047*sin(13*u+2*t),3.018-t*.962];
     for(let k=0;k<39;k++){
       const a=k/19.5-1,b=(k+1)/19.5-1;
       for(let m=0;m<6;m++)face(snow,ice,corner(a,m/6),corner(b,m/6),corner(b,(m+1)/6),corner(a,(m+1)/6));
       face(snow,ice,[a*3.018,15.135,3.019],[b*3.018,15.135,3.019],corner(b,0),corner(a,0));
       if(jitter()<.15)block(frost,0xb9c4ce,a*2.995,14.96-jitter()*.18,2.977,.023,.286,.042)
     }
   }
   orient(0);
   block(snow,ice,0,15.457,0,4.144,.219,4.144);
   function turnMetal(rows,n,material,base,rib=0){
     for(let j=0;j<n;j++){
       const a=tau*j/n,b=tau*(j+1)/n,patina=.72+.38*jitter();
       const at=(m,t)=>{const [h,r]=rows[m],v=r*(1+rib*cos(8*t));return [sin(t)*v,h,cos(t)*v]};
       for(let k=1;k<rows.length;k++){
         const tone=dim(base,patina*(.93+.12*jitter()));
         face(material,tone,at(k-1,a),at(k-1,b),at(k,b),at(k,a))
       }
     }
   }
   function onion(base,sc){
     const profile=[[.00,1.61],[.25,1.962],[.52,2.23],[.88,2.433],[1.22,2.514],[1.61,2.527],[1.92,2.488],[2.21,2.39],[2.53,2.217],[2.77,2.019],[3.02,1.791],[3.39,1.526],[3.64,1.296],[3.88,1.056],[4.11,.891],[4.22,.658]];
     const site=(a,u,d=0)=>{
       const n=Math.min(14,Math.floor(u)),f=u-n;
       const v=profile[n],w=profile[n+1];
       const y=v[0]*(1-f)+w[0]*f,r=v[1]*(1-f)+w[1]*f;
       const rad=sc*(r*(1+.019*cos(8*a))+.027*max(0,cos(32*a))**3+d);
       return [sin(a)*rad,base+sc*y+d*.75,cos(a)*rad]
     };
     const M=128;
     const edge=a=>7.74+1.12*cos(a*3+.73)+.82*sin(a*5)+.19*sin(a*28)+.24*cos(12*a)+.24*jitter();
     const bank=Array.from({length:M},(_,i)=>edge(tau*i/M));
     for(let j=0;j<M;j++){
       const a=tau*j/M,b=tau*(j+1)/M,tint=.80+.44*jitter();
       const sheet=j%4?0x41423c:0x252928;
       for(let k=0;k<15;k++){
         const tone=dim(k<3?0x443227:sheet,(.78+.22*k/15)*tint*(.75+.28*jitter()));
         face(copper,tone,site(a,k),site(b,k),site(b,k+1),site(a,k+1));
         if(j%4===0){
           const point=(t,r)=>site(t,r,.035);
           face(copper,0x6a6857,point(a-.006,k),point(a+.006,k),point(a+.006,k+1),point(a-.006,k+1))
         }
       }
       const p=(i,k,d)=>{
         const u=bank[i%M],angle=tau*i/M;
         return site(angle,u+(15-u)*k/9,d)
       };
       for(let k=0;k<9;k++){
         const d=.062+.073*min(1,k/3);
         face(snow,ice,p(j,k,d),p(j+1,k,d),p(j+1,k+1,min(.135,d+.024)),p(j,k+1,min(.135,d+.024)));
       }
       face(snow,0xcfd9de,p(j,0,-.01),p(j+1,0,-.01),p(j+1,0,.062),p(j,0,.062));
     }
   }
   onion(15.362,.992);
   turnMetal([[19.03,1.267],[19.232,1.318],[20.1,1.206],[20.201,1.355],[20.314,1.331]],24,copper,0x51483f,.013);
   turnMetal([[20.311,1.39],[20.39,1.372],[20.483,1.06],[20.486,.31]],32,snow,ice);
   onion(20.422,.518);
   turnMetal([[22.429,.418],[22.682,.257],[23.229,.172],[23.915,.081],[24.16,.063]],32,copper,0x363631);
   turnMetal(Array.from({length:17},(_,i)=>[24.121-.211*cos(i*pi/16),.212*sin(i*pi/16)]),24,iron,0xb18544);
   block(iron,darkMetal,0,24.28,0,.067,1.614,.067);
   block(iron,darkMetal,0,25.401,0,1.059,.061,.073);
   for(let i=0;i<4;i++){
     orient(i);
     for(let s of [-1,1]){
       beam(iron,decoration,0,25.43,s*.277,25.733,.045,.016);
       beam(iron,decoration,0,25.43,s*.277,25.127,.045,.016);
     }
     disk(iron,decoration,0,25.433,.053,.103,14)
   }
   orient(0);
   // Nave. Lime render, gable returns, scrolled tall casements and deep eaves.
   Z=towerZ-10.99;
   block(plaster,0xd2b998,0,-2.35,0,9.75,10.6,16.82);
   for(let s of [-1,1]){
     for(const g of [-1,1]){
       const a=[0,8.22,g*8.41],b=[4.874*s,8.22,g*8.41],c=[0,12.475,g*8.41];
       if(s===g)face(plaster,0xd9c5a5,a,b,c);else face(plaster,0xd9c5a5,b,a,c);
       const edge=8.98*g,fx=5.412*s;
       const soffit=[[0,12.278,edge],[fx,7.683,edge],[fx,7.683,8.175*g],[0,12.278,8.175*g]];
       face(wood,shadow,...soffit);face(wood,shadow,...soffit.reverse());
       const returnWall=[[fx,7.683,8.175*g],[fx,7.683,edge],[fx,8.13,edge],[fx,8.13,8.175*g]];
       face(wood,shadow,...returnWall);face(wood,shadow,...returnWall.reverse());
       for(let i=0;i<21;i++){
         const b=i/21,e=(i+1)/21;
         const mesh=[[5.46*s*b,12.486-4.51*b,g*9.019],[5.46*s*e,12.486-4.51*e,g*9.019],peak(e,g),peak(b,g)];
         face(snow,ice,...(s===g?mesh:mesh.reverse()))
       }
       const roofLine=[[0,12.255,edge],[fx,7.665,edge],[fx,8.053,edge],[0,12.53,edge]];
       if(g*s===1)face(wood,shadow,...roofLine);else face(wood,shadow,...roofLine.reverse())
     }
     function peak(a,b){
       return [a*5.467*s,12.72-4.57*a+.053*sin(b*4.61+2*a)+.025*sin(a*15+b*26)+.034*cos(11*a-17*b),b*9.02]
     }
     const liner=[[0,12.338,-8.94],[5.422*s,7.764,-8.94],[5.422*s,7.764,8.94],[0,12.338,8.94]];
     face(wood,shadow,...liner);face(wood,shadow,...liner.reverse());
     for(let j=0;j<21;j++)for(let i=0;i<46;i++){
       const a=j/21,b=(j+1)/21,u=i/23-1,v=(i+1)/23-1;
       const points=[peak(a,u),peak(a,v),peak(b,v),peak(b,u)];
       face(snow,ice,...(s>0?points:points.reverse()));
       if(j===20){
         const edge=[peak(b,u),peak(b,v),[s*5.47,7.949,9.02*v],[s*5.47,7.949,9.02*u]];
         face(snow,ice,...(s>0?edge:edge.reverse()))
       }
     }
     block(wood,shadow,5.348*s,7.742,0,.226,.344,17.957);
     block(iron,0x373b3b,5.486*s,7.73,0,.139,.132,18.026);
     ca=0;sa=s;
     block(plaster,basalt,0,-1,4.921,16.81,1.56,.238);
     block(plaster,trim,0,.553,4.918,16.81,.14,.275);
     block(plaster,trim,0,7.454,4.93,16.81,.228,.264);
     for(let u of [-1,1]){
       block(plaster,trim,u*8.181,.688,4.936,.373,6.878,.191);
       block(iron,0x655345,u*7.819,.103,5.074,.126,7.665,.136);
     }
     for(let k=-12;k<=12;k++){
       block(wood,oak,k*.684,7.536,5.096,.123,.267,.485)
     }
     for(let j=-2;j<=2;j++){
       const x=j*2.989;
       archFill(plaster,trim,x,5.931,4.968,.868,1.761);
       archFill(iron,0x313536,x,5.932,4.981,.652,1.958);
       surround(plaster,trim,x,5.93,4.943,.666,.862,5.091,24);
       block(plaster,trim,x,1.731,4.996,1.955,.134,.422);
       block(snow,ice,x,1.862,5.035,1.897,.087,.399);
       for(let u of [-1,1]){
         block(plaster,trim,x+.77*u,1.845,5.009,.189,4.1,.182);
         block(iron,0x7d705e,x+.236*u,1.925,5.012,.032,4.476,.083);
         surround(plaster,trim,x+.51*u,6.697,4.913,.197,.234,5.015,18,true)
       }
       for(let i=0;i<8;i++)block(iron,0x766555,x,2.471+i*.493,5.023,1.352,.036,.055);
       disk(plaster,trim,x,6.991,4.983,.129,18)
     }
     orient(0);
   }
   // The west end is visible when circling the church or walking behind it.
   // Add surrounded lancets, a rose and bonded piers to both returns.
   for(const g of [0,2]){
     orient(g);
     const rear=g===2;
     for(const s of [-1,1]){
       const x=(rear?3.13:3.777)*s,r=rear?.606:.421;
       const length=rear?4.875:2.106;
       block(plaster,basalt,s*(4.875-.5*length),-.81,8.441,length,1.318,.194);
       block(plaster,trim,s*(4.875-.5*length),.524,8.461,length,.163,.231);
       block(plaster,trim,4.693*s,.63,8.432,.314,7.569,.164);
       block(plaster,trim,s*(4.875-.5*length),7.448,8.468,length,.238,.215);
       archFill(plaster,trim,x,5.849,8.481,r+.185,1.862);
       archFill(iron,0x37414a,x,5.849,8.496,r,2.012);
       surround(plaster,trim,x,5.849,8.448,r,r+.158,8.59,19);
       block(plaster,limestone,x,1.786,8.53,r*2+.61,.128,.404);
       block(snow,ice,x,1.909,8.558,r*2+.569,.084,.372);
       for(let u of [-1,1]){
         block(plaster,trim,x+(r+.076)*u,1.91,8.522,.156,3.958,.143);
         block(iron,0x957960,x+u*r*.333,1.959,8.536,.032,3.877+r*.91,.047)
       }
       for(let k=0;k<8;k++){
         const h=2.424+k*.475;
         block(iron,0x78634f,x,h,8.536,r*2,.038,.048)
       }
       surround(plaster,trim,x,6.692,8.45,.144,.188,8.54,20,true)
     }
     if(rear){
       surround(plaster,trim,0,9.26,8.39,.749,.94,8.596,32,true);
       disk(iron,0x2d3033,0,9.26,8.531,.756,34);
       surround(iron,decoration,0,9.26,8.534,.19,.226,8.541,24,true);
       for(let k=0;k<16;k++){
         const a=k*pi/8;
         beam(iron,decoration,.209*cos(a),9.26+.209*sin(a),.75*cos(a),9.26+.75*sin(a),8.55,.013)
       }
       archFill(plaster,trim,0,2.355,8.555,1.05,.032);
       archFill(wood,shadow,0,2.355,8.587,.872,.082);
       surround(plaster,limestone,0,2.355,8.406,.848,1.048,8.662,24);
       for(let k=-5;k<=5;k++){
         block(wood,dim(oak,.67+.32*jitter()),k*.152,.108,8.612,.147,2.244,.045)
       }
       for(let s of [-1,1]){
         block(plaster,limestone,s*.955,.066,8.561,.226,2.326,.213);
         block(iron,darkMetal,.162*s,1.021,8.657,.06,.199,.07)
       }
       block(plaster,basalt,0,-.47,8.755,2.61,.595,.718);
       block(snow,ice,0,.116,8.766,2.567,.085,.667);
       block(iron,basalt,0,4.622,8.456,.118,1.729,.128);
       block(iron,basalt,0,5.763,8.436,1.076,.114,.137)
     }
   }
   orient(0);
   for(const g of [massif,towerLight,copper])submit(g)
 }

 for(const o of plots)house(o);solid=near=null;shadeBake(plots);
 await yieldScene();raiseLech(village,snow.mat);
 for(const g of [wood,snow,iron,glass,frost,plaster,paint]){
   if(!g.i.length){g.mat.map?.dispose();g.mat.dispose();continue}
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));
   if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
   if(g===glass)putPaneId(geo,g);
   if(g.local){
     geo.setAttribute('withinWall',new T.Float32BufferAttribute(g.local,4));
     geo.setAttribute('wallMeasure',new T.Float32BufferAttribute(g.size,4));geo.setAttribute('wallLot',new T.Float32BufferAttribute(g.spot,2));
   }
   geo.setIndex(g.i);geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,g.mat);mesh.name=g.name;
   mesh.castShadow=g.cast;mesh.receiveShadow=g!==glass;
   village.add(mesh);
   // 材质回调会保留批次对象。Three.js 已复制普通数组，可释放建模时的副本。
   g.p.length=g.c.length=g.uv.length=g.i.length=0;
   if(g.local)g.local.length=g.size.length=g.spot.length=0;
 }
 group.userData.chimneys=outlets;
 return outlets;
}

// Alpine road furniture in world metres. Static batches, no additional lights or downloads.
function buildWalkProps(group){
 const fences=group.userData.fences=[],props=group.userData.props=[],Y=new V(0,1,0),X=new V(1,0,0);
 let seed=192821;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const color=hex=>new T.Color(hex);
 const batch=()=>({p:[],uv:[],c:[],i:[]});
 const wood=batch(),iron=batch(),snow=batch(),light=batch();
 function vertex(b,p,u,v,c,t){
   b.p.push(p.x,p.y,p.z);b.uv.push(u,v);b.c.push(c.r*t,c.g*t,c.b*t);
   return b.p.length/3-1;
 }
 function offset(p,a,u,b=Y,v=0){return p.clone().addScaledVector(a,u).addScaledVector(b,v)}
 function seatPt(z,s,d){
   const x=roadX(z)+s*d;
   return new V(x,roadHeight(x,z),z)
 }
 const tangent=z=>new V(roadX(z+.4)-roadX(z-.4),0,.8).normalize();
 const plane=u=>new V(u.z,0,-u.x);
 const boards=[.074,.216,.351,.479,.624,.769,.911];
 // Rings normal to a timber or turned metal axis. Bevels take the bright edge off cut wood.
 function sweep(b,p,dir,right,rows,tone,n,shape){
   const side=new V().crossVectors(dir,right),base=b.p.length/3;
   const col=color(tone),seed0=rand()*57,strip=boards[Math.floor(rand()*boards.length)];
   for(let j=0;j<rows.length;j++){
     const [at,r,h=r,exposure=1]=rows[j];
     for(let i=0;i<n;i++){
       let a=2*Math.PI*i/n;
       let ca=Math.cos(a),sa=Math.sin(a);
       if(shape==='box'){
         const f=(i%4-1.5),corner=Math.floor(i/4),k=f<0?(f===-1.5?.72:.91):1;
         let l=f>0?(f===1.5?.72:.91):1;
         ca=[l,-k,-l,k][corner];sa=[k,l,-k,-l][corner];
       }
       const pos=offset(offset(p,dir,at),right,ca*r,side,sa*h);
       let scale=exposure;
       if(b===snow){
         const ripple=.0035*Math.sin(23*at+3*a+seed0)+.003*Math.sin(7*at+a+seed0*2);
         pos.y+=ripple;pos.x+=ripple*.56;
         scale*=.94+.056*rand()
       }else if(b===iron)scale*=.83+.26*rand();
       const index=vertex(b,pos,strip+.032*ca+.023*sa,at*.36+seed0,col,scale);
       if(j){
         const next=i===n-1?index+1-n:index+1;
         b.i.push(index-n,next-n,index,next-n,next,index)
       }
     }
   }
   const last=base+n*(rows.length-1);
   for(let i=1;i<n-1;i++)b.i.push(base,base+i+1,base+i,last,last+i,last+i+1)
 }
 function plank(a,b,w,d,right,brightness=1){
   const dir=b.clone().sub(a),length=dir.length();dir.normalize();
   const r=right.clone().addScaledVector(dir,-dir.dot(right)).normalize();
   const shade=.84+.24*rand();
   const rows=[[0,w*.45,d*.45,.65],[.009,w*.5,d*.5,.95],[length-.009,w*.5,d*.5,1],[length,w*.44,d*.44,.71]];
   for(let row of rows)row[3]*=shade*brightness;
   sweep(wood,a,dir,r,rows,0xd6b9a3,16,'box')
 }
 function cap(p,r,t){
   sweep(snow,p,Y,X,[[-.016,.9*r,.9*r,.57],[.012,1.13*r,1.08*r,.77],[t*.62,r,r,.93],[t*.91,.64*r,.66*r],[t,.26*r,.26*r]],0xf5f9ff,12)
 }
 function powder(a,b,w,h){
   const u=b.clone().sub(a),len=u.length(),n=Math.ceil(len*11);
   u.normalize();
   const rows=[],phase=rand()*22;
   for(let k=0;k<=n;k++){
     const t=k/n,amt=.84+.15*Math.sin(13*t+phase)+.108*Math.sin(29*t+phase*2);
     rows.push([t*len,w*(.94+.13*amt),h*amt*(k===0||k===n?.52:1)])
   }
   sweep(snow,a,u,plane(u).normalize(),rows,0xf8faff,10)
 }
 function bolt(p,dir,y,r=.017){
   sweep(iron,offset(p,Y,y),dir,Y,[[0,r*1.38],[.006,r*1.38],[.007,r],[.021,r],[.024,r*.79]],0x786f65,8)
 }
 function register(p,r){props.push({x:p.x,z:p.z,r})}
 function guard(z0,z1,s){
   fences.push({z0,z1,s});
   const steps=Math.ceil(Math.hypot(z1-z0,roadX(z1)-roadX(z0))/2.19);
   let last;
   for(let i=0;i<=steps;i++){
     const z=z0+(z1-z0)*i/steps,p=seatPt(z,s,roadWidth(z)+.61),ax=tangent(z),normal=plane(ax);
     const h=.73+.1*rand();
     plank(offset(p,Y,-.44),offset(p,Y,h),.135,.132,ax,.75);
     cap(offset(p,Y,h),.107,.062+.025*rand());
     register(p,.138);
     const out=normal.clone().multiplyScalar(-s);
     for(const y of [.255,.60]){
       bolt(offset(p,out,.066),out,y);
       if(last){
         let d=p.clone().sub(last),r=plane(d).normalize(),inset=r.clone().multiplyScalar(s*.103);
         d.normalize();
         const a=offset(last,d,-.11,Y,y).add(inset),b=offset(p,d,.11,Y,y).add(inset);
         plank(a,b,.072,.112,r);
         powder(offset(a,Y,.057),offset(b,Y,.057),.046,y<.4?.024:.049)
       }
     }
     if(last){
       const ticks=Math.ceil(last.distanceTo(p)/.61);
       for(let j=1;j<ticks;j++)register(last.clone().lerp(p,j/ticks),.101)
     }
     last=p
   }
 }
 for(const [top,bottom] of [[-12,-20],[-31,-39],[-52,-62]]){
   const mid=.5*(top+bottom);
   guard(top,bottom,roadX(mid)>(roadX(top)+roadX(bottom))*.5?1:-1)
 }
 // Stained larch fingerposts. Lettering shares a scanned plank with its board.
 function sign(z,s,text){
   const post=seatPt(z,s,roadWidth(z)+(z> -5?1.38:.61)),frame=tangent(z);
   frame.applyAxisAngle(Y,-.29*s);
   const across=plane(frame);
   register(post,.16);
   plank(offset(post,Y,-.3),offset(post,Y,2.18),.138,.138,across);
   cap(offset(post,Y,2.18),.115,.081);
   const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=224;
   const ctx=canvas.getContext('2d'),grain=closeAssets.detail.image;
   ctx.save();ctx.translate(1024,0);ctx.rotate(Math.PI/2);
   ctx.drawImage(grain,grain.width*.417,0,grain.width*.125,grain.height*.73,0,0,224,1024);ctx.restore();
   ctx.fillStyle='rgba(65,31,15,.31)';ctx.fillRect(0,0,1024,224);
   ctx.fillStyle='#f4e5bd';ctx.font='bold 145px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.shadowColor='#180a06';ctx.shadowBlur=3;ctx.shadowOffsetY=4;
   ctx.fillText(text,512,117,760);
   ctx.shadowBlur=0;ctx.shadowOffsetY=0;
   for(let i=0;i<1040;i++){
     ctx.fillStyle=rand()<.5?'rgba(31,9,3,.29)':'rgba(209,158,108,.09)';
     ctx.fillRect(rand()*1024,rand()*224,rand()*19,rand()*1.7)
   }
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
   const W=1.51,H=.327;
   const points=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]];
   if(s===-1)points.splice(2,0,[W/2+.2,0]);else points.push([-W/2-.2,0]);
   const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   const geo=new T.ExtrudeGeometry(outline,{depth:.061,bevelEnabled:true,bevelSegments:2,bevelThickness:.006,bevelSize:.006});
   const uv=geo.attributes.uv,pos=geo.attributes.position;
   // Back and bevels show timber, never a mirrored destination.
   for(let i=0;i<uv.count;i++){
     const front=geo.attributes.normal.getZ(i)>.95;
     uv.setXY(i,.5+pos.getX(i)/W,front?.5+pos.getY(i)/H:.093+.168*pos.getY(i)/H)
   }
   const item=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.93}));
   const base=offset(post,Y,1.84,frame,.073);
   item.name='Wegweiser • '+text;item.rotation.y=Math.atan2(frame.x,frame.z);
   item.position.copy(base);item.castShadow=item.receiveShadow=true;group.add(item);
   const a=offset(base,across,-W*.49,frame,.03),b=offset(base,across,W*.49,frame,.03);
   powder(offset(a,Y,H/2),offset(b,Y,H/2),.044,.047);
   for(let sign of [-1,1])bolt(offset(base,frame,.066,across,.56*sign),frame,0,.013)
 }
 sign(-2.6,1,'Lech');
 sign(-71,roadX(-80)>roadX(-71)?-1:1,'Dorfplatz');
 // Cast iron column, pressed lantern roof, warm opal panes and separately turned finial.
 function lamp(z,s,p=seatPt(z,s,3.55)){
   register(p,.211);
   const wrought=0x363c42;
   const stem=rows=>sweep(iron,p,Y,X,rows,wrought,12);
   stem([[-.25,.172],[.095,.17],[.104,.181],[.131,.18],[.159,.123],[.23,.109],[.64,.092],[.70,.112],[.74,.113],[.76,.082],[.83,.067],[.87,.05],[2.555,.042],[2.58,.07],[2.67,.053],[2.766,.137],[2.777,.166],[2.809,.166]]);
   const glassAxis=new V(.866,0,.5);
   sweep(light,p,Y,glassAxis,[[2.805,.153,.153,.83],[2.87,.16,.16,1.04],[3.164,.218,.218,.93],[3.227,.226,.226,.64]],0xffc783,6);
   for(let k=0;k<6;k++){
     const dir=new V(Math.cos(k*Math.PI/3-Math.PI/6),0,-Math.sin(k*Math.PI/3-Math.PI/6));
     const a=offset(p,dir,.153,Y,2.805),b=offset(p,dir,.229,Y,3.227);
     const d=b.clone().sub(a);
     const len=d.length();sweep(iron,a,d.normalize(),plane(dir),[[0,.013],[len,.014]],wrought,6)
   }
   sweep(iron,p,Y,glassAxis,[[3.196,.237],[3.242,.248],[3.255,.296],[3.284,.296],[3.295,.277],[3.419,.076],[3.451,.051]],wrought,6);
   sweep(snow,p,Y,glassAxis,[[3.287,.292],[3.33,.295],[3.358,.267],[3.488,.068]],0xf1f5ff,12);
   stem([[3.427,.037],[3.49,.037],[3.526,.047],[3.558,.033],[3.634,.004]]);
   for(const y of [.178,.784,2.596,2.805]){
     const r=y<.2?.119:y<1?.085:y<2.7?.071:.167;
     sweep(iron,p,Y,X,[[y,r],[y+.02,r]],0x816246,12)
   }
 }
 for(const [z,s] of [[-82,-1],[-95,1],[-111,-1],[-125,1],[-136,-1]])lamp(z,s);
 function bench(z,s){
   const p=seatPt(z,s,z< -140?6.17:3.47),a=tangent(z),normal=plane(a).multiplyScalar(-s);
   const at=(u,d,h)=>offset(offset(p,a,u,normal,d),Y,h);
   for(let k=-2;k<=2;k++)register(at(.432*k,0,0),.34);
   for(let j of [-1,1]){
     const i=j*.704;
     for(let t of [-1,1]){
       const root=at(i,t*.177,-.36);
       plank(root,at(i,t*.155,.41),.105,.107,a,.79)
     }
     plank(at(i,-.23,.27),at(i,-.34,.97),.088,.092,a);
     plank(at(i,-.284,.35),at(i,.242,.35),.093,.079,a);
     cap(at(i,-.34,.97),.072,.039)
   }
   for(let i of [-1,0,1]){
     const u=at(-1,i*.165,.424),v=at(1,i*.165,.424);
     plank(u,v,.156,.061,normal);
     powder(offset(u,Y,.055),offset(v,Y,.055),.093,.055)
   }
   for(let i of [0,1]){
     const u=at(-1,-.211-i*.03,.684+i*.175),v=at(1,-.211-i*.03,.684+i*.175);
     plank(u,v,.069,.155,normal);
     powder(offset(u,Y,.076),offset(v,Y,.076),.048,.036);
     for(let k of [-1,1])bolt(offset(u,a,1+k*.704,normal,.034),normal,0,.012)
   }
 }
 bench(-118,1);
 bench(-148,-1);
 for(const [x,z] of life.lamps||[])lamp(0,0,new V(x,heightAt(x,z),z));
 function draw(data,material,label){
   const geometry=new T.BufferGeometry();
   geometry.setIndex(data.i);
   for(const [name,key,size] of [['position','p',3],['uv','uv',2],['color','c',3]])
     geometry.setAttribute(name,new T.Float32BufferAttribute(data[key],size));
   geometry.computeVertexNormals();geometry.computeBoundingSphere();
   const item=new T.Mesh(geometry,material);item.name=label;
   item.castShadow=item.receiveShadow=data!==light;group.add(item)
 }
 const timber=new T.MeshStandardMaterial({map:closeAssets.detail,bumpMap:closeAssets.detail,bumpScale:.008,roughness:.925,vertexColors:true});
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.33,roughness:.65});
 const opal=new T.MeshBasicMaterial({vertexColors:true});
 opal.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 pane;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npane=position;');
   shader.fragmentShader='varying vec3 pane;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float grit=fract(sin(dot(floor(pane*320.),vec3(7.641,9.47,1.14)))*132.49);
     float flake=smoothstep(.8,1.,grit);
     float angle=pow(abs(dot(normalize(cross(dFdx(pane),dFdy(pane))),normalize(cameraPosition-pane))),4.);
     outgoingLight*=.82+.14*grit+.1*flake;
     outgoingLight+=vec3(.1,.19,.23)*angle;
     #include <opaque_fragment>
   `);
 };
 draw(wood,timber,'Larch • sloping rails and village bench');
 draw(iron,metal,'Iron • rivets, collars and lanterns');
 draw(light,opal,'Opal • warm lanterns');
 draw(snow,driftMaterial(false),'Powder • caps and shoulders');
}

let trackMat,trace,bits=[],sparks,flurry,floating,powder,fresh=0;
const field=22,res=renderMode?3072:touch?1536:2048,unit=res/field,trail=[];
const snowPrints=new Map();
// R is broad compression for the vertex pass, G describes tread
// contact, B is snow displaced beyond the imprint. All channels are bounded.
function snowStamp(side,variant){
 const key=(side>0?4:0)+variant;
 if(snowPrints.has(key))return snowPrints.get(key);
 const stamp=document.createElement('canvas');
 const w=stamp.width=74,h=stamp.height=116;
 const dx=.271,dz=.425,k=stamp.getContext('2d');
 const im=k.createImageData(w,h),D=im.data,season=variant*2.11;
 // Ellipse distance in metres keeps the ridge width independent of size.
 function ellipse(x,y,rx,ry){return (hypot(x/rx,y/ry)-1)*min(rx,ry)}
 function join(a,b,r){let q=max(0,r-abs(a-b));return min(a,b)-q*q/(4*r)}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let x=((i+.5)/w-.5)*dx*side,y=((j+.5)/h-.5)*dz;
   let disorder=snowTemp(x*68+season,y*61-.3),variation=snowTemp(x*26+.6,y*21+season);
   x+=.0021*variation;y+=.0028*disorder;
   let d,pressure,detail,rim;
   {
     // Winter boot with a narrower instep and a rounded heel.
     const fore=ellipse(x-.005,y+.064,.067,.094);
     const instep=ellipse(x+.009,y-.014,.043,.077);
     const heel=ellipse(x+.003,y-.091,.053,.060);
     d=join(join(fore,instep,.019),heel,.018)+.0035*disorder+.005*variation;

     // The ball and heel bear more weight. Shallow alternating chevrons
     // press into compacted snow and disappear under a dusting of powder.
     const inside=1-sm(-.011,.004,d);
     const tread=.5+.5*cos(2*PI*(y+.48*abs(x+.002)+.0023*disorder)/.044);
     const sole=sm(.002,.012,abs(x))*(1-sm(.042,.060,abs(x)));
     const arch=gauss((y-.020)/.025);
     const rib=sole*sm(.24,.76,tread)*(1-.74*arch);
     detail=inside*(.24+.67*max(rib,.70*arch)+.08*variation+.041*disorder);
     pressure=.899*(1-sm(-.032,.018,d))*(1-.23*arch+.046*variation+.032*disorder);
     // Loose, broken snow on the sides. Use deterministic chips of varying
     // diameter rather than a light ring around the perimeter of the boot.
     const chips=snowTemp(x*43+season+3.88,y*58-3.21);
     const clump=sm(-.09,.42,.73*chips+.48*variation+.34*disorder);
     const off=.012+.008*variation+.005*chips;
     rim=(.24+.54*clump)*gauss((d-off)/(.011+.014*clump));
     rim+=.44*sm(.16,.52,chips+.27*disorder)*gauss((d-.030)/.014);
   }
   const alpha=sm(.002,.11,max(pressure,detail,rim));
   const a=4*(i+j*w);
   D[a]=255*sat(pressure);D[a+1]=255*sat(detail);D[a+2]=255*sat(rim);D[a+3]=255*alpha;
 }
 k.putImageData(im,0,0);
 const item={stamp,dx,dz};snowPrints.set(key,item);return item;
}
function press(x,z,angle,leg,depth,record=true){
 if(!trace||abs(x-u.walkOrigin.value.x)>10.7||abs(z-u.walkOrigin.value.y)>10.7)return;
 if(record){trail.push([x,z,angle,leg,depth,now]);if(trail.length>720)trail.shift()}
 const side=leg>0?1:-1,variant=(floor(x*43.9+z*31.8)&3);
 const {stamp,dx,dz}=snowStamp(side,variant),k=trace;
 k.save();k.translate(((x-u.walkOrigin.value.x)/field+.5)*res,((z-u.walkOrigin.value.y)/field+.5)*res);k.rotate(-angle);
 const scale=unit*(1+.027*sin(6.74*x-31.14*z));
 k.globalAlpha=(.71+.29*sat(depth))*(record?1:footStrength);k.imageSmoothingEnabled=true;
 k.drawImage(stamp,-dx*scale*.5,-dz*scale*.5,dx*scale,dz*scale);
 k.restore();trackMat.needsUpdate=true;
}
function refreshSnow(dt){
 if(!fresh||!trail.length)return;
 if((refreshSnow.last||0)>now)refreshSnow.last=0;
 if(now-(refreshSnow.last||0)>.75){
  refreshSnow.last=now;for(const foot of trail)foot[6]=(foot[6]??1)*.957;trace.save();trace.fillStyle='rgba(0,0,0,.043)';trace.fillRect(0,0,res,res);
  trace.restore();trackMat.needsUpdate=true;
 }
}

// Seamless, prefiltered snow grain. Blurred white noise gives soft, continuous
// clumps rather than visible square lattice cells. RG stores local slopes.
function snowMicrotexture(){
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

async function addTerrain(){
 const cn=document.createElement('canvas');cn.width=cn.height=res;
 trace=cn.getContext('2d',{alpha:false});trace.fillStyle='#000';trace.fillRect(0,0,res,res);
 trackMat=new T.CanvasTexture(cn);trackMat.flipY=false;trackMat.generateMipmaps=false;
 trackMat.minFilter=T.LinearFilter;trackMat.magFilter=T.LinearFilter;
 param('walkOrigin',new T.Vector2(0,6));
 param('marks',trackMat);param('snowGrain',snowMicrotexture());param('snowing',0.);
 const mat=new T.MeshLambertMaterial({color:0xffffff});
 mat.onBeforeCompile=shade=>{
   Object.assign(shade.uniforms,u);
   shade.vertexShader=`uniform sampler2D marks;
    uniform vec2 walkOrigin;
    attribute vec3 lane; attribute float ground; varying vec3 laneData;varying float realGround,laidSnow;
    attribute vec2 snowShelter;
    varying vec2 shelter;
    varying vec2 spot;
    varying vec3 snowWorld;
    `+shade.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     shelter=snowShelter;
     spot=(position.xz-walkOrigin)/22.+.5; laneData=lane;realGround=min(1.,ground);laidSnow=step(2.5,ground)*min(1.,ground*2.-5.)-step(2.2,ground)*step(ground,2.5);
     vec3 m=vec3(0.);float off=max(abs(spot.x-.5),abs(spot.y-.5));if(off<.5)m=texture2D(marks,spot).rgb*(1.-smoothstep(.485,.5,off));      // 脚印图只覆盖身边 22 m
     if(ground<1.5)transformed.y+=-.043*m.r+.011*m.b;
     snowWorld=transformed;
   `);
   // Lambert supplies Three's light and shadow coordinates. Sample the real
   // filtered shadow map once, then mix the art-directed daylight colours.
   shade.fragmentShader=`
    uniform sampler2D marks,snowGrain,walkMap,townSun; varying vec3 laneData;
    uniform float night,sunny,haze,warm,rose,northern;
    varying vec2 shelter;
    uniform vec3 groundShade,snowTint;
    varying vec2 spot;
    varying vec3 snowWorld;
    varying float realGround,laidSnow;`+lechGL+valleyConst()+hillGL()+shade.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
    .replace('#include <lights_fragment_begin>','')
    .replace('#include <lights_fragment_end>','')
    .replace('#include <lights_fragment_maps>','')
    .replace('#include <opaque_fragment>',`
     vec2 P=snowWorld.xz;
     float dist=distance(snowWorld,cameraPosition);vec2 alongX=dFdx(P),alongY=dFdy(P);
     if(max(max(abs(P.x)-92.,-P.y-215.),P.y-68.)>58.&&realGround>.985&&dist>150.)outgoingLight=valleyAir(valleyFlat(slopeHas(P)?slopeFar(P,alongX,alongY):valleyMap(P),haze),dist);
     else{
     float nearSnow=1.-smoothstep(2.,10.,dist);float face=smoothstep(2.79,6.08,-P.y);
     vec3 N=inverseTransformDirection(normal,viewMatrix);
     vec3 L=normalize(vec3(-.55,.51,-.72));
     #if NUM_DIR_LIGHTS > 0
       L=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
     #endif
     float maskSnow=mix(1.,getShadowMask(),clamp(.38+.72*sunny-.345*haze-.193*night,.035,1.));
     float outside=max(max(abs(P.x)-92.,-P.y-215.),P.y-68.),hillNear=0.,groom=0.,relief=1.;bool onHill=outside>0.&&slopeHas(P);vec3 slopeC=vec3(0.);vec2 comb=vec2(0.);float combTint=0.;
     if(onHill){                                                                                          // 雪道的计算只在雪场范围内做；屏幕导数在分支外取好
       vec2 q=slopeUV(P),o=P-pisteAt.xy,t=pisteAt.zw,n=vec2(-t.y,t.x);float a=dot(o,t),lat=dot(o,n)-.5*pisteTo.x*a*a,fw=abs(dot(alongX,n)-pisteTo.x*a*dot(alongX,t))+abs(dot(alongY,n)-pisteTo.x*a*dot(alongY,t));
       vec4 mask=texture2D(slopeKeep,q);float bank=max(laidSnow,1.-smoothstep(.62,.88,mask.a));groom=mask.b*(1.-abs(laidSnow));slopeC=mix(slopeMix(P,q,mask.g,alongX,alongY),vec3(.725,.730,.708),bank);
       float Y=dot(slopeC,vec3(.25,.6,.15)),keep=mask.r*(1.-bank);hillNear=(1.-smoothstep(38.,150.,dist))*(1.-smoothstep(.25,.7,keep))*smoothstep(1.,10.,outside);
       if(hillNear>0.)relief=clamp(Y/max(dot(textureLod(slopeTex,q,4.5).rgb,vec3(.25,.6,.15)),.08),.74,1.2);relief=mix(relief,1.,bank);maskSnow*=mix(1.,smoothstep(.17,.42,Y),smoothstep(0.,8.,outside));
       if(pisteTo.w<=0.||dist>=130.)groom=0.;else{                                                       // 压雪道：细密齿痕、每趟 5.4 m 的接缝
        float wob=(texture2D(snowGrain,P*.043).b-.5)*1.5,driftWear=texture2D(snowGrain,P*.017+.31).b*.6+texture2D(snowGrain,P*.09+.7).b*.4;groom*=(1.-smoothstep(-.6,1.,lat-pisteTo.z+wob))*(1.-smoothstep(-.6,1.,-lat-pisteTo.y+wob))*(1.-smoothstep(70.,125.,abs(a)));
        float k=lat*6.2831853/.085,worn=smoothstep(-.16,.20,driftWear-.5),fine=groom*(1.-smoothstep(.20,.55,fw/.085))*mix(.30,1.,worn),pass=lat/5.4+.5,e=(fract(pass+.5)-.5)*5.4+.02*sin(a*.7)+.012*sin(a*2.3),seam=exp(-e*e/.0045)*groom*(1.-smoothstep(.03,.16,fw))*(.35+.65*worn);
        comb=n*(sin(k)*.27*fine+e*3.6*seam);combTint=-.08*fine*(.5+.5*cos(k))+.03*seam+(step(.5,fract(pass*.5+.25))-.5)*.022*groom;
       }}
     vec2 townXY=(P+vec2(96.,512.))/512.;vec2 townK=vec2(0.);
     if(onHill&&max(abs(townXY.x-.5),abs(townXY.y-.5))<.499)townK=textureGrad(townSun,townXY,alongX/512.,alongY/512.).rg*(1.-smoothstep(75.,150.,dist));
     float lechIn=lechCover(snowWorld),lechFar=1.;
     if(lechIn>0.){vec2 heave=(texture2D(snowGrain,P*.071+.13).xy-.5)*.75+(texture2D(snowGrain,P*.29+.41).xy-.5)*.35;lechFar=lechShadow(snowWorld+vec3(heave.x,0.,heave.y)*smoothstep(8.,18.,dist),N,.12);}      // 雪面有起伏，影子边缘跟着弯
     maskSnow=mix(maskSnow,mix(1.,lechFar,clamp(.38+.72*sunny-.345*haze-.193*night,.035,1.)),smoothstep(8.,18.,dist));
     vec3 m=texture2D(marks,spot).rgb*(1.-smoothstep(.485,.5,max(abs(spot.x-.5),abs(spot.y-.5))))*step(-.3,laidSnow);
     float track=m.r,pat=m.g,rim=m.b;
     // Wind combs the surface along one oblique axis. Separate, rotated
     // texture scales and trilinear mip filtering keep it stable in motion.
     mat2 R=mat2(.844,.536,-.536,.844);
     vec4 driftTex=texture2D(snowGrain,(R*P)*vec2(.21,.106)+.419);
     vec4 dustTex=texture2D(snowGrain,P*.79+.325);
     vec4 fineTex=texture2D(snowGrain,(R*P)*2.27);
     
     vec2 fineSlope=(driftTex.xy-.5)*.134+((dustTex.xy-.5)*.119+(fineTex.xy-.5)*.063)*nearSnow;
     float occlusion=0.;
     vec2 slope=vec2(0.);
     if(track+pat+rim>.001){
       vec2 stepUV=vec2(1./${res}.0,0.);
       vec3 left=texture2D(marks,spot-stepUV.xy).rgb,right=texture2D(marks,spot+stepUV.xy).rgb;
       vec3 back=texture2D(marks,spot-stepUV.yx).rgb,front=texture2D(marks,spot+stepUV.yx).rgb;
       vec3 relief=vec3(.98,.32,-.43)*(${res}.0/2800.);
       // Soft local occlusion by the up-sun wall of the footprint.
       vec2 ray=normalize(L.xz)*.00155;
       vec3 ridge=texture2D(marks,spot+ray).rgb;
       vec3 bank=texture2D(marks,spot+ray*2.47).rgb;
       occlusion=smoothstep(.11,.43,(track-ridge.r)*.86+.28*ridge.b)*.48+
                 smoothstep(.38,.75,track-bank.r+.24*bank.b)*.52;
       slope=vec2(dot(right-left,relief),dot(front-back,relief));
     }
     fineSlope*=1.-.55*groom;comb*=1.-smoothstep(.03,.30,track+pat);combTint*=1.-smoothstep(.03,.30,track+pat);slope+=comb;
     N=normalize(N+vec3(fineSlope.x+slope.x,0.,fineSlope.y+slope.y));
     float facing=dot(N,L);
     float sun=saturate(sunny),cloud=saturate(haze);

     // A horizon trace on the mesh keeps the lee of each drift cool. Small
     // ice grains broaden the terminator, especially under overcast skies.
     vec3 E=normalize(cameraPosition-snowWorld);
     float grazing=1.-saturate(dot(N,E));
     float horizon=mix(shelter.x,shelter.y,sun);
     float sunVis=maskSnow*(1.-horizon*(.73+.23*sun)*(1.-cloud)*(1.-.66*night));
     sunVis*=1.-occlusion*(.63+.16*sun)*(1.-.83*cloud)*(1.-.45*night);
     float facingLight=smoothstep(-.17,.61,facing);
     float front=facing-L.y;
     float direct=.62*facingLight+.38*saturate(.53+1.48*front);
     float shade=.11+.19*cloud+.045*night;
     float lit=.55+.188*sun-.094*night+(.76+.28*sun)*(direct-.55)+.16*front;
     lit=mix(lit,.58+.33*front,cloud*.87);
     lit=mix(shade,saturate(lit),sunVis);
     lit-=.192*track+.064*pat;
     vec3 snowC=mix(groundShade,snowTint,saturate(lit));
     float warmSky=warm+.69*rose;
     // Broad directional scattering from the low sun, fading to diffuse
     // skylight on the shaded side. No time-varying highlight noise.
     float scatter=smoothstep(-.16,.47,facing+.08*rim)*sunVis;
     float forward=pow(saturate(dot(-E,L)),3.);
     float shadeLight=(1.-scatter)*(1.-.85*cloud);
     snowC+=vec3(.093,.027,-.012)*warmSky*scatter*(.48+.63*forward);
     snowC+=vec3(-.031,-.013,.023)*shadeLight*(1.-.82*night);
     snowC+=vec3(.058,.038,.018)*grazing*scatter*(.33+forward)*(1.-night);
     snowC+=vec3(.003,.010,.025)*night*(.46+grazing);
     float northernSky=saturate(.37-.71*N.z+.44*grazing+.14*N.x);
     snowC+=vec3(-.011,.055,.030)*northern*northernSky*(1.-.62*track);

     float grain=(dustTex.b-.5)*.037+(fineTex.b-.5)*.066+(fineTex.a-.5)*.018;
     // The coarse facet picks a tiny, fixed group of grains. Mipmapping
     // and a footprint limit extinguish them before they become subpixel.
     float facet=smoothstep(.79,.966,dustTex.a)*smoothstep(.42,.69,dustTex.b);
     float facetLight=.13+.87*smoothstep(.14,.56,facing);
     float sparkle=facet*facetLight*(1.-smoothstep(1.85,4.95,dist))*sunVis*(.53+.47*sun)*(1.-cloud)*(1.-.79*night);
     float variation=(1.-.65*track+.72*rim)*nearSnow*grain+.018*(driftTex.b-.5);
     snowC*=1.+variation-.066*track-.119*pat+.019*rim;
     snowC+=vec3(.061,.085,.099)*sparkle;
     snowC+=vec3(.037,.018,.009)*rim*scatter*(1.-night);
     // Preserve skylight even in deep tracks. Both palette colours are sRGB.
// Blue compacted lane with displaced side ridges, old prints and wind drift.
     vec2 bankUV=(P+vec2(104.,250.))/vec2(250.,342.);
     vec3 wear=texture2D(walkMap,bankUV).rgb*step(-.3,laidSnow)*(1.-smoothstep(.483,.5,max(abs(bankUV.x-.5),abs(bankUV.y-.5))));
     float shoulder=dustTex.b*.044+fineTex.b*.046+.141*(driftTex.b-.5);
     float crossLane=abs(laneData.x)+shoulder;
     float paved=laneData.z*(1.-smoothstep(laneData.y-.4,laneData.y+.07,crossLane));
     float emptyPlaza=1.-smoothstep(132.,145.,-P.y);float groove=abs(laneData.x+.051*sin(.65*P.y)+.056*sin(.214*P.y)+.05*(dustTex.b-.5));
     float rail=1.-smoothstep(.075,.16,abs(groove-.68));
     float ridge=smoothstep(.16,.21,abs(groove-.68))*(1.-smoothstep(.21,.28,abs(groove-.68)));
     float granular=.54*driftTex.b+.33*dustTex.b+.13*fineTex.b;
     float packed=.44+.53*wear.r+.23*(1.-granular);
     vec3 pathIce=mix(vec3(.467,.568,.76),vec3(.91,.92,.97),saturate(lit*.82+granular*.21));
     float dirty=smoothstep(68.,91.,-P.y);
     vec3 ice=mix(pathIce,pathIce*vec3(.91,.865,.83),dirty*(.78*wear.r+.36*rail));
     snowC=mix(snowC,ice,paved*packed*(.37+emptyPlaza*.26));
     snowC*=1.-((.105*rail-.045*ridge)*emptyPlaza+.119*(.57-granular))*paved;
     snowC*=1.-.157*wear.r-.056*wear.r*dirty;
     snowC*=1.-vec3(.48,.451,.355)*wear.g;
     float distantShade=wear.b*(.48+.52*smoothstep(9.,20.,dist))*(1.-lechIn);
     snowC=mix(snowC,snowC*vec3(.70,.761,.901),distantShade*(1.-.77*cloud));
     snowC*=1.-paved*track*.232;
     snowC+=vec3(.076,.055,.042)*paved*rim;

     snowC=clamp(snowC,vec3(.018),vec3(1.));
     snowC=mix(snowC,vec3(dot(snowC,vec3(.30,.59,.11)))*vec3(.985,1.,1.03),.38*(1.-lechFar)*lechIn*smoothstep(25.,70.,dist)*(1.-night));      // 远看的影子蓝得轻一些，靠近航拍里的影色
     outgoingLight=pow((snowC+vec3(.055))/1.055,vec3(2.4));
     float beyond=max(max(abs(P.x)-92.,-P.y-215.),P.y-68.);
     float wave=sin(P.x*.23+1.7*sin(P.y*.11))*sin(P.y*.19+1.3*sin(P.x*.07)),photo=smoothstep(.15,.75,realGround+.12*wave)*smoothstep(0.,5.,beyond);   // 仅在地面等于真实地面处用航拍
     if(photo>0.){
       float close=1.-smoothstep(25.,110.,dist);
       vec3 real=onHill?slopeC:valleyMap(P);
       float deep=1.-smoothstep(.16,.48,dot(real,vec3(.25,.6,.15)));photo*=mix(smoothstep(8.,44.,beyond+16.*(driftTex.b-.5)+6.*wave),smoothstep(.72,.90,realGround+.08*wave),deep);   // 亮雪宽过渡；河面、道路的边缘已画在贴图里（123_边界清理.py），整段显示，不再半透明叠影
       real*=1.+close*((dustTex.b-.5)*.10+(fineTex.b-.5)*.10+(driftTex.b-.5)*.08);
       vec3 snowNear=outgoingLight;outgoingLight=mix(outgoingLight,valleyAir(valleyFlat(real,haze),dist),photo);
       if(hillNear>0.)outgoingLight=mix(outgoingLight,valleyAir(snowNear*(1.+combTint)*mix(1.,relief,.45),dist),hillNear);
     }
     if(townK.r+townK.g>.001){
       vec3 shade=max(vec3(.08),pow(groundShade,vec3(2.2)))*vec3(1.04,1.04,1.08);
       outgoingLight=mix(outgoingLight,min(outgoingLight,shade),townK.r*sunny*(1.-haze))*(1.-.64*townK.g);
     }}
     #include <opaque_fragment>
   `);
 };
 const geom=await roadSurface();
 terrain=new T.Mesh(geom,mat);terrain.name='Alpine snowfield';terrain.receiveShadow=true;scene.add(terrain);
}
function particles(){
 const blob=document.createElement('canvas');blob.width=blob.height=64;const k=blob.getContext('2d');let g=k.createRadialGradient(32,32,0,32,32,32);
 for(let [x,a] of [[0,.98],[.26,.73],[.58,.31],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
 k.fillStyle=g;k.fillRect(0,0,64,64);const stamp=new T.CanvasTexture(blob);
 function cloud(count,size,opacity){
  let d=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(count*3),3);d.setAttribute('position',p);
  let ob=new T.Points(d,new T.PointsMaterial({size,map:stamp,transparent:true,depthWrite:false,opacity,blending:T.NormalBlending}));ob.frustumCulled=false;scene.add(ob);return ob
 }
 flurry=cloud(2300,.031,.86);floating=cloud(700,.064,.64);powder=cloud(340,.022,.74);
 for(let ob of [flurry,floating]){const a=ob.geometry.attributes.position;for(let i=0;i<a.count;i++)a.setXYZ(i,rand(-12,12),rand(-3,11),rand(-9,12))}
}
function puff(x,y,z,force){
 const boost=force>10?1:.72;
 for(let i=0;i<force;i++){
   const a=rand(0,PI*2),r=rand(.012,.071),speed=rand(.13,.58)*boost;
   bits.push({t:0,x:x+r*cos(a),z:z+r*sin(a),y,vx:cos(a)*speed+.062,vz:sin(a)*speed,vy:rand(.24,1.35)*boost})
 }
}
function drift(dt){
 updateFlex(dt);
 u.snowing.value=damp(u.snowing.value,fresh?1:0,2,dt);
 for(let ob of [flurry,floating]){
  ob.position.set(player.x,film?heightAt(player.x,player.z):snowBody.feet,player.z);ob.visible=u.snowing.value>.02;if(!ob.visible)continue;
  let p=ob.geometry.attributes.position;ob.material.opacity=u.snowing.value*(ob===flurry?.84:.49);
  for(let i=0;i<p.count;i++){
   let x=p.getX(i)+dt*(.31+.56*sin(now*.95+i)),y=p.getY(i)-dt*((ob===flurry?.56:.97)+.24*sin(317*i)),z=p.getZ(i)+dt*.2*sin(i*.3+now);
   p.setXYZ(i,x>12?-12:x,y< -1?10:y,z);
  }p.needsUpdate=true;
 }
 const a=powder.geometry.attributes.position;bits=bits.filter(b=>b.t<.4).slice(-a.count);
 powder.geometry.setDrawRange(0,bits.length);
 for(let i=0;i<bits.length;i++){
  const b=bits[i];b.t+=dt;let tt=b.t;
  a.setXYZ(i,b.x+tt*b.vx,b.y+tt*b.vy-4.6*tt*tt,b.z+tt*b.vz)
 }
 if(bits.length)a.needsUpdate=true;drawSpray(dt);
}


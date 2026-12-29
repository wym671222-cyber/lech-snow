
// Draw in the 540 x 960 film space. The caller supplies the current, possibly
// fractional, selection. This also works on a clipped online HUD canvas.
const barX=i=>270+(i-(WINTER.ids.length-1)/2)*(466/WINTER.ids.length);
const paintLiquidBar=(()=>{
 const X=31,W=478,H=90,R=30,S=1.5,WW=717,HH=135;
 const colours=[[255,184,152],[203,229,255],[255,225,121],[255,177,221],[153,199,255],[102,247,199]];
 let cache;
 function prepare(){
   const canvas=(width,height)=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c;};
   const sw=810,sh=225;
   const view=canvas(sw,sh).getContext('2d',{willReadFrequently:true,alpha:false});
   const glass=canvas(WW,HH).getContext('2d',{alpha:false});
   const out=glass.createImageData(WW,HH);
   const field=new Int32Array(WW*HH*4);
   const light=new Float32Array(WW*HH*3);
   const pick=(x,y)=>4*(Math.min(sw-1,Math.max(0,Math.round(x)))+sw*Math.min(sh-1,Math.max(0,Math.round(y))));
   // Spherical edge normals on a rounded slab. The red and blue rays sample
   // slightly different parts of the scene at grazing incidence.
   for(let j=0;j<HH;j++)for(let i=0;i<WW;i++){
     const px=(i+.5)/S,py=(j+.5)/S,xx=px-W*.5,yy=py-H*.5;
     const ax=Math.abs(xx)-W*.5+R,ay=Math.abs(yy)-H*.5+R;
     let dx=Math.max(0,ax),dy=Math.max(0,ay),L=Math.hypot(dx,dy);
     let dist=Math.max(0,R-L-Math.min(0,Math.max(ax,ay)));
     if(L>0){dx/=L;dy/=L}else{dx=ax>ay?1:0;dy=1-dx}
     dx*=Math.sign(xx);dy*=Math.sign(yy);
     const rim=Math.max(0,1-dist/17),lip=Math.exp(-dist*.42);
     const bend=27*rim*rim*(1-.48*lip);
     const u=i+X*S-(dx*bend+.013*xx)*S,v=j+45-(dy*bend+.074*yy)*S;
     const dispersion=(1.45*rim*rim+.68*lip)*S;
     const a=(j*WW+i)*4;
     field[a]=pick(u-dx*dispersion,v-dy*dispersion);
     field[a+1]=pick(u,v)+1;field[a+2]=pick(u+dx*dispersion,v+dy*dispersion)+2;
     // Invert the outermost reflected strip. This creates the bright
     // waterline that rolls across the lower edge during a change of sky.
     field[a+3]=pick(i+X*S+dx*(14.-dist*.8),j+45+dy*(21.-dist*1.05));
     const b=(j*WW+i)*3;
     const glint=Math.pow(Math.max(0,-.55*dx-.837*dy),5)+.77*Math.pow(Math.max(0,.56*dx+.827*dy),7);
     light[b]=Math.min(.72,lip*.45+.16*rim);
     light[b+1]=.65-.092*(py/H)+rim*.16;
     light[b+2]=lip*(23+72*glint)+rim*rim*(8+10*glint)+Math.pow((py/H-.56)*1.73,4)*5;
   }
   return {view,glass,out,field,light,sw,sh};
 }
 function bendScene(src,y){
   if(!cache)cache=prepare();
   const {view,glass,out,field,light,sw,sh}=cache;
   if(!src||!src.width||!src.height)return null;
   const py=src.height/960;
   view.imageSmoothingQuality='low';
   view.drawImage(src,0,(y-30)*py,src.width,150*py,0,0,sw,sh);
   const input=view.getImageData(0,0,sw,sh).data;
   const dest=out.data;
   for(let i=0,b=0;i<dest.length;i+=4,b+=3){
     const mix=light[b],weight=1-mix,c=field[i+3];
     let r=input[field[i]]*weight+input[c]*mix,g=input[field[i+1]]*weight+input[c+1]*mix,bl=input[field[i+2]]*weight+input[c+2]*mix;
     const lum=.24*r+.65*g+.11*bl;
     const tint=light[b+1]*(1.005-.18*Math.min(1,lum/206));
     const glow=light[b+2];
     dest[i]=r*tint+6+glow;dest[i+1]=g*tint+11+glow;dest[i+2]=bl*tint+20+glow*1.08;dest[i+3]=255;
   }
   glass.putImageData(out,0,0);return glass.canvas;
 }
 return function paintLiquidBar(k,active,t,options={}){
   const base=options.y??80,src=options.source||document.getElementById('gl');
   const count=WINTER.ids.length,first=barX(0),length=barX(count-1)-first;
   const a=Math.min(count-1,Math.max(0,active)),lo=Math.floor(a),frac=a-lo;
   const col=colours[WINTER.ids[lo]].map((v,i)=>Math.round(v+(colours[WINTER.ids[Math.min(lo+1,count-1)]][i]-v)*frac));
   const rgba=(c,v)=>'rgba('+c.join(',')+','+v+')',tone=v=>rgba(col,v);
   const frost=bendScene(src,base);
   k.save();k.translate(0,base);k.lineCap=k.lineJoin='round';
   const grad=(x,y,x2,y2,stops)=>{
     const g=k.createLinearGradient(x,y,x2,y2);
     for(let [u,c] of stops)g.addColorStop(u,c);return g;
   };
   const rect=(x,y,w,h,r,f,s,l=1)=>{k.beginPath();k.roundRect(x,y,w,h,r);if(f){k.fillStyle=f;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}};
   const dot=(x,y,r,f,s,w=1)=>{k.beginPath();k.arc(x,y,r,0,Math.PI*2);if(f){k.fillStyle=f;k.fill()}if(s){k.lineWidth=w;k.strokeStyle=s;k.stroke()}};
   const segment=(x1,y1,x2,y2,color,width)=>{k.beginPath();k.moveTo(x1,y1);k.lineTo(x2,y2);k.strokeStyle=color;k.lineWidth=width;k.stroke()};
   const shadow=(blur,offset,color)=>{k.shadowBlur=blur*2;k.shadowOffsetY=offset*2;k.shadowColor=color;};
   const shine=grad(X,0,X+W,H,[[0,'#ffffffef'],[.115,'#ffffff6f'],[.29,'#d3efff24'],[.55,'#f2f9ff82'],[.72,'#fff2'],[.92,'#f6fcffc8'],[1,'#fff8']]);
   // A soft caustic shadow and a double rim distinguish the transparent
   // body of the control from the cold sky, without a fixed opaque panel.
   k.save();shadow(12,6,'#06152955');rect(X+.5,.9,W-1,H-1,R,'#0a1a3544','#08142a3d',1);k.restore();
   k.save();rect(X,0,W,H,R);k.clip();
   if(frost)k.drawImage(frost,X,0,W,H);else rect(X,0,W,H,R,'#17203596');
   rect(X,0,W,H,R,grad(0,0,0,H,[[0,'#faffff1c'],[.12,'#eff8ff08'],[.39,'#080d2212'],[.72,'#0811280b'],[1,'#c8e6ff22']]));
   const cx=barX(a),cy=64;
   let sh=k.createRadialGradient(cx,cy,0,cx,cy,67);
   sh.addColorStop(0,tone(.19));sh.addColorStop(.6,tone(.047));sh.addColorStop(1,tone(0));rect(X,0,W,H,R,sh);
   k.restore();
   rect(X+.45,.45,W-.9,H-.9,R,null,shine,.95);
   rect(X+1.83,1.74,W-3.66,H-3.48,R-1.42,null,grad(X,0,X+W,H,[[0,'#d1f7ffc5'],[.12,'#e5faff08'],[.78,'#fffffe03'],[1,'#eaffff91']]),.61);
   const modeList=WINTER.labels;
   function symbol(i,x,y,c){
     if(i===1){
       for(let j=-1;j<=1;j++)segment(x-(j===0?7.7:5.3),y+j*3.9,x+(j===0?7.1:5.6),y+j*3.9,c,1.7);
     }else if(i===4){
       k.save();k.translate(x,y);k.scale(.73,.73);k.fillStyle=c;k.fill(new Path2D('M4 -10A10.3 10.3 0 1 0 10 5Q-4 4 4 -10Z'));k.restore();
     }else if(i===5){
       for(let j=0;j<5;j++){const off=1.6*Math.cos(1.29*j+.72*t);segment(x-6.5+j*3.25,y-5.2+off,x-6.5+j*3.25,y+5.2+1.75*off,c,1.84);}
     }else{
       dot(x,y,4.2,c);
       for(let j=0;j<8;j++){
         const r=j*Math.PI*.25,dx=Math.cos(r),dy=Math.sin(r);
         segment(x+6.48*dx,y+6.48*dy,x+8.2*dx,y+8.2*dy,c,1.38);
       }
     }
   }
   k.save();
   shadow(1.85,1,'#06102c9d');
   for(let j=0;j<count;j++){
     const i=WINTER.ids[j],focus=Math.max(0,1-Math.abs(j-a)),mid=barX(j);
     symbol(i,mid-20,30,rgba(colours[i].map(v=>Math.round((v-232)*focus+232)),.79+.21*focus));
     k.fillStyle='rgba(255,255,255,'+(.82+.18*focus)+')';
     k.textAlign='center';k.textBaseline='middle';
     k.font=(focus>.51?'650 ':'470 ')+'17px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
     k.fillText(modeList[i],mid+10,30.7);
   }
   k.restore();
   // Etched transport track with available stops under the refractive thumb.
   rect(first-1.5,cy-1.94,length+3,4.25,2.12,'#08132950','#ffffff3f',.5);
   rect(first,cy-1.41,length,2.82,1.41,'#ffffff61');
   if(a>.001)rect(first,cy-1.46,cx-first,2.92,1.46,'#fffffff7');
   for(let i=0;i<count;i++)if(Math.abs(a-i)>.15)dot(barX(i),cy,2.96,'#fbfdffee','#ffffff6a',.58);
   const strain=Math.sin(Math.PI*frac),grip=options.grip||0,rx=17.65+3.8*strain+2.85*grip,ry=11.42-.8*strain+2.1*grip;
   k.save();shadow(3.15,1.95,'#02122694');
   rect(cx-rx,cy-ry,rx*2,ry*2,ry,'#1227478c','#e4f3ff95',.86);k.restore();
   k.save();rect(cx-rx,cy-ry,rx*2,ry*2,ry);k.clip();
   if(frost)k.drawImage(frost,(cx-X-rx*.55)*S,(cy-ry*.56)*S,rx*1.10*S,ry*1.12*S,cx-rx,cy-ry,rx*2,ry*2);
   rect(cx-rx,cy-ry,rx*2,ry*2,ry,grad(cx,cy-ry,cx,cy+ry,[[0,'#ffffffca'],[.2,'#e8f5ff6e'],[.42,tone(.31)],[.73,tone(.55)],[1,'#ffffffe4']]));
   // Track passing through the curved, transparent lens.
   segment(cx-rx+1,cy-.38,cx+rx-1,cy-.38,'#ffffff63',4.4);
   k.restore();
   const ring=grad(cx-rx,cy-ry,cx+rx,cy+ry,[[0,'#ffffff'],[.22,'#ffffffee'],[.56,'#f4faff80'],[.94,'#fffffffc'],[1,'#e9f6ff8a']]);
   rect(cx-rx+.42,cy-ry+.42,rx*2-.84,ry*2-.84,ry-.42,null,ring,1.11);
   const gleam=grad(cx-rx+5,0,cx+rx-4,0,[[0,'#ffffff32'],[.25,'#fff'],[.76,'#ffffff37'],[1,'#ffffff00']]);
   segment(cx-rx+7,cy-ry+2.15,cx+rx-6,cy-ry+2.15,gleam,.9);
   k.save();shadow(2.2,.5,'#17325259');dot(cx,cy,6.48,'#ffffffea');k.restore();
   dot(cx,cy,4.36,tone(.97));dot(cx-1.4,cy-1.63,1.05,'#ffffffab');
   k.restore();
 };
})();
window.paintLiquidBar=paintLiquidBar;

// A single locked grip across all holds. The film, lens and lighting use the
// same fractional stop index. Times denote arrival, not the start of a click.
window.dragProgress=function(t,arrivals,durations=1.0){
 return arrivals.reduce((sum,stop,i)=>{
   const d=Array.isArray(durations)?durations[i]:durations;
   const u=Math.min(1,Math.max(0,1+(t-stop)/d));
   const v=u+.19*u*(1-u);
   return sum+v*v*(3-2*v);
 },0);
};
window.paintHeldCursor=function(k,t,a,{y=144,press,release}){
 const ease=(l,r,value=t)=>{const u=Math.max(0,Math.min(1,(value-l)/(r-l)));return u*u*(3-2*u)};
 const arrive=ease(press-.79,press-.09),depart=ease(release+.094,release+.78);
 if(arrive<=0||depart>=1)return;
 const down=t>=press&&t<release;
 const x=barX(a),contact=ease(press-.04,press+.095)*(1-ease(release-.04,release+.12));
 const bend=Math.sin(arrive*Math.PI),out=Math.sin(depart*Math.PI);
 k.save();
 k.globalAlpha*=ease(0,.51,arrive)*(1-ease(.47,1,depart));
 k.translate(x+88*(1-arrive)+51*depart-9*bend+9*out,y+103*(1-arrive)+77*depart+14*bend-6*out);
 const zoom=1.10-.095*contact;
 k.scale(zoom,zoom);
 k.lineJoin='round';k.lineWidth=1.28;
 const arrow=new Path2D('M0 0 L.45 24.2 L6.95 18.2 L12.15 28.3 L17.12 25.83 L11.98 15.9 L21.05 15.45 Z');
 k.shadowColor='rgba(1,10,20,.50)';k.shadowOffsetY=k.canvas.width/290;k.shadowBlur=k.canvas.width/140;
 k.fillStyle=down?'#05070b':'#ffffff';k.strokeStyle=down?'#ffffff':'#111a27';
 k.fill(arrow);k.shadowColor='transparent';k.stroke(arrow);k.restore();
};


;

// Two quiet, separate beats followed by a location lockup on the last view.
// Times are relative to the final frame, so the same card works on cut-downs.
(function (root) {
 'use strict';
 const crest='M-27 14L-8 -15L-3 -7L2 -17L26 14H14L2 -4L-2 3L6 14H-4L-11 5L-17 14ZM-13 0L-9 -7L-5 0L-9 -2Z';
 function paintSignature(k,t,duration,opts={}) {
   if(opts.ending && opts.ending!=='signature')return;
   const len=Math.min(5.7,duration*.72),q=(t-duration+len)*5.7/len;
   if(q<0||!(len>0))return;
   const f=(a,b)=>{let u=Math.min(1,Math.max(0,(q-a)/(b-a)));return u*u*(3-2*u)};
   const question=opts.question||'Is this real?',answer=opts.reveal||'I remember this light.';
   const mark=String(opts.wordmark||'MEMORIES').trim().toUpperCase();
   const serif='"Baskerville","Times New Roman",serif',sans='-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
   k.save();k.setTransform(k.canvas.width/540,0,0,k.canvas.height/960,0,0);
   k.shadowColor='transparent';k.textBaseline='middle';k.textAlign='center';
   k.globalAlpha=f(0,.7);
   let shade=k.createLinearGradient(0,268,0,950);
   shade.addColorStop(0,'#03091a00');shade.addColorStop(.37,'#02091c78');shade.addColorStop(.65,'#050c1966');shade.addColorStop(1,'#05091608');
   k.fillStyle=shade;k.fillRect(0,268,540,692);
   function fit(s,weight,size,font,max,space=0){
     k.letterSpacing=space+'px';k.font=weight+' '+size+'px '+font;
     const ratio=Math.min(1,max/k.measureText(s).width);
     k.letterSpacing=space*ratio+'px';k.font=weight+' '+(size*ratio)+'px '+font;
     return k.measureText(s).width;
   }
   function line(s,size,phase,opacity){
     if(opacity<.001)return;
     k.save();k.globalAlpha=opacity;k.shadowBlur=k.canvas.width/92;k.shadowColor='#030913e9';k.shadowOffsetY=k.canvas.width/360;
     k.fillStyle='#fffdf6';fit(s,400,size,serif,454,.24);k.fillText(s,270,477+4*(1-phase),454);k.restore();
   }
   const first=f(.25,.78),second=f(2.24,2.83);
   line(question,42,first,first*(1-f(1.74,2.16)));
   line(answer,37,second,second);
   const arrive=f(2.90,3.54);
   if(arrive>0){
     k.save();k.globalAlpha=arrive;k.translate(0,4*(1-arrive));
     k.fillStyle='#fffeff';const span=fit(mark,560,35,sans,314,3.6);
     const left=(540-span-51)/2;
     k.save();k.translate(left+17,578);k.scale(.70,.70);k.fill(new Path2D(crest));k.restore();
     k.fillText(mark,left+51+span/2,579,314);
     k.globalAlpha=f(3.24,3.95)*.95;k.fillStyle='#f2f6ff';const credit=opts.software||'CODEX   +   THREE.JS';
     fit(credit,500,13,sans,416,2.83);k.fillText(credit,270,625,416);k.restore();
   }
   k.globalAlpha=f(5.05,5.673);k.fillStyle='#03050b';k.fillRect(0,0,540,960);k.restore();
 }
 root.paintSignature=paintSignature;
})(window);


;

// The short construction pass follows the opening camera. Build the ridge
// contours and village linework once, then reveal a depth-aware aerial pass.
const paintScan=(()=>{
  let sheet, layer, last=-1;
  const begin=4.20, end=5.55, w=1080, h=1920;
  const clip=v=>Math.max(0,Math.min(1,v)), smooth=v=>(v=clip(v),v*v*(3-2*v));
  function surface(){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const src=typeof q==='function'?q('gl'):document.getElementById('gl');
    if(!src||!(src.naturalWidth||src.width))return null;
    ctx.drawImage(src,0,0,w,h);
    const img=ctx.getImageData(0,0,w,h),p=img.data;
    const light=new Float32Array(w*h),edges=new Float32Array(w*h);
    for(let j=0,i=0;j<light.length;j++,i+=4)light[j]=p[i]*.30+p[i+1]*.57+p[i+2]*.13;
    // Separate the warm sky from the blue snow. The crest is derived from
    // this exact view, including the thin birches along the ridge.
    const crest=new Float32Array(w);
    for(let x=0;x<w;x++){
      let y=300;
      for(;y<545;y++){const i=(y*w+x)*4;if(p[i]-p[i+2]<13)break}
      crest[x]=y;
    }
    // Two-pixel derivatives with non-maximum suppression later on. This
    // keeps roof edges and snow-laden twigs finer than the ground mesh.
    for(let i=300*w;i<w*(h-2);i++){
      const a=light[i+2]-light[i-2],b=light[i+2*w]-light[i-2*w];
      edges[i]=Math.sqrt(a*a+b*b);
    }
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    // Emit sections from back to front. Lines run along the relief of
    // successive ridges and fan out as they approach the viewer.
    function section(top,bottom,rows,cols,warp,spread,tone,stepY=0){
      const prev=[],step=w/cols;
      for(let j=0;j<=rows;j++){
        const v=j/rows;
        ctx.beginPath();
        for(let n=-9;n<=cols+9;n++){
          const u=n*step, x=540+(u-540)*(1+spread*v)+warp*v*(Math.sin(.021*u+1.5*v)+1.7*Math.cos(.009*u));
          const xx=Math.max(0,Math.min(w-1,Math.round(x)));
          const lo=top(xx),hi=bottom(xx),relief=4*v*(1-v)*clip((hi-lo)/50);
          let y=lo+(stepY?stepY*j:(hi-lo)*v);
          if(stepY&&y>hi)break;
          const sample=light[Math.round(y)*w+xx];
          y+=relief*warp*(.75*Math.sin(x*.031+v*3)+.61*Math.sin(x*.059-v*6)+.48*Math.cos(x*.102+v*17)+(114-sample)*.028);
          if(n===-9||hi-lo<2)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          if(j&&n%3===0&&hi-lo>2&&prev[n]){const [a,b]=prev[n];ctx.moveTo(a,b);ctx.lineTo(x,y)}
          prev[n]=[x,y];
        }
        ctx.strokeStyle='rgba(255,255,255,'+(j?(.57+.38*Math.cos(j*2.3)**2)*tone:1)+')';
        ctx.lineWidth=j?1.22:2.2;ctx.stroke();
      }
    }
    const peak=new Float32Array(w);
    for(let x=0;x<w;x++)for(let i=-7;i<=7;i++)peak[x]+=crest[Math.max(0,Math.min(w-1,x+i))]/15;
    const sky=x=>peak[x],back=x=>Math.min(700,Math.max(sky(x),696-.413*Math.max(0,x-259)-.222*Math.max(0,x-516)+4*Math.sin(x*.018)));
    const trees=x=>876-15*Math.sin(x*.006)+10*Math.cos(x*.008);
    section(sky,back,34,147,3.7,.09,.92,7.1);
    section(back,trees,40,168,3.8,.19,.82);
    section(trees,x=>1210+8*Math.sin(x*.007),27,74,1.05,.62,.61);
    section(x=>1212-17*Math.sin(x*.009),x=>1610+13*Math.cos(x*.009),20,61,1.3,.32,.57);
    const mesh=ctx.getImageData(0,0,w,h).data;
    for(let j=0,i=0,y=0;y<h;y++){
      const fall=y/h;
      for(let x=0;x<w;x++,i+=4,j++){
        const l=light[j],m=edges[j],line=mesh[i]/255;
        if(y<crest[x]-2&&line<.01){
          const cloud=(l-175)*.118;
          p[i]=26+cloud;p[i+1]=46+cloud-y*.019;p[i+2]=77+cloud-y*.054;
          continue;
        }
        const dx=light[j+2]-light[j-2],dy=light[j+2*w]-light[j-2*w];
        const ax=Math.abs(dx),ay=Math.abs(dy);
        const d=ax>2*ay?1:ay>2*ax?w:dx*dy>0?w+1:w-1;
        const stronger=Math.max(edges[j-d]||0,edges[j+d]||0);
        const strong=clip((m-6)/54)*clip(.5*Math.min(x-1,w-2-x,h-3-y)),thin=clip(1-(stronger-m)/Math.max(2,m*.19));
        const mountain=clip((694-y)/95), near=clip((y-1350)/240);
        const snow=smooth((l-76)/84);
        const grid=line*(mountain*.71+(.095+.68*snow)*(1-mountain));
        let e=strong*(.11+.89*thin)*(.99-.53*mountain-.16*near);
        const z=Math.min(1,Math.max(e,grid)+.23*Math.min(e,grid));
        const shade=(l-100)*.075+12*(1-fall);
        p[i]=19+shade+184*z;p[i+1]=27+shade+198*z;p[i+2]=38+shade+202*z;
      }
    }
    ctx.putImageData(img,0,0);
    return canvas;
  }
  // A second, depth-aware construction pass uses the live aerial camera.
  // Geometry is read from the already-resolved scene, before the fog pass.
  // The colour render stays untouched, both in the viewer and offline.
  function aerial(){
    if(typeof beauty==='undefined'||!beauty||!beauty.depthTexture||
       typeof renderer==='undefined'||typeof T==='undefined')return null;
    const width=typeof renderMode!=='undefined'&&renderMode?w:Math.min(w,Math.max(450,Math.round(beauty.width/9)*9));
    const height=width*16/9;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
    const bytes=new Uint8Array(pixels.data.buffer);
    const rt=new T.WebGLRenderTarget(width,height,{depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
    const pass=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const uni={image:{value:null},dep:{value:null},worldRay:{value:new T.Matrix4()},
      origin:{value:new T.Vector3()},pixel:{value:new T.Vector2(1/width,1/height)},
      nearFar:{value:new T.Vector2()}};
    const mat=new T.ShaderMaterial({uniforms:uni,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:`varying vec2 v;
        void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;uniform sampler2D dep,image;
        uniform mat4 worldRay;
        uniform vec2 pixel,nearFar;
        uniform vec3 origin;
        float rangeAt(vec2 p){
          float z=texture2D(dep,p).x;
          return nearFar.x/max(1.e-6,1.-z*(1.-nearFar.x/nearFar.y));
        }
        float luma(vec2 p){return sqrt(max(0.,dot(texture2D(image,p).rgb,vec3(.225,.662,.113))));}
        void main(){
          float z=rangeAt(v);
          vec3 ray=(worldRay*vec4(v*2.-1.,1.,1.)).xyz;
          vec3 xyz=origin+ray*z;
          vec2 ex=vec2(pixel.x,0.),ey=vec2(0.,pixel.y);
          float a=luma(v),xp=luma(v+ex),xm=luma(v-ex),yp=luma(v+ey),ym=luma(v-ey);
          float dx=max(abs(xp-a),abs(a-xm)),dy=max(abs(yp-a),abs(a-ym));
          float relief=abs((xp+xm+yp+ym)*.25-a);
          float edge=smoothstep(.035,.335,length(vec2(dx,dy))+.91*relief);
          float zx=rangeAt(v+ex),zm=rangeAt(v-ex),zp=rangeAt(v+ey),zn=rangeAt(v-ey);
          float front=max(max(zx,zm),max(zp,zn))-z;
          float rim=smoothstep(.26,1.75,front);
          // The grid is measured in metres and turns with the scene. A
          // separate height contour traces chimneys and steep roof planes.
          vec2 xz=xyz.xz;
          vec2 uv=vec2(.943*xz.x-.333*xz.y,.333*xz.x+.943*xz.y)/1.42;
          vec2 fw=clamp(fwidth(uv),vec2(.006),vec2(.29));
          vec2 dd=abs(fract(uv+.5)-.5)/fw;
          vec2 bands=1.-smoothstep(vec2(.065),vec2(.96),dd);
          float ground=1.-smoothstep(.4,2.8,xyz.y);
          float floorGrid=(.24*max(bands.x,bands.y)+.39*bands.x*bands.y)*(.39+.61*ground);
          float level=xyz.y/.58;
          float dh=clamp(fwidth(level),.003,.9);
          float roofGrid=(1.-smoothstep(.16,.95,abs(fract(level+.5)-.5)/dh))*(1.-ground)*.25;
          float mask=1.-smoothstep(.9,3.75,max(max(zx,zm)-min(zx,zm),max(zn,zp)-min(zn,zp)));
          float ink=clamp(max(.88*rim,.78*edge)+.14*min(rim,edge)+
                        max(floorGrid,roofGrid)*mask,0.,1.);
          vec3 paper=vec3(.050,.083,.135)+a*vec3(.046,.052,.059);
          float foliage=.22*smoothstep(4.7,10.2,xyz.y);
          vec3 c=mix(paper,vec3(.773,.877,.948),ink*(.92-foliage));
          gl_FragColor=vec4(c,1.);
        }`});
    const plane=new T.PlaneGeometry(2,2);pass.add(new T.Mesh(plane,mat));
    return {
      frame(){
        uni.image.value=beauty.texture;uni.dep.value=beauty.depthTexture;
        uni.worldRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
        uni.origin.value.copy(cam.position);
        if(typeof overlook!=='undefined'){
          uni.origin.value.multiply(invertHill).add(overlook);
          uni.worldRay.value.premultiply(new T.Matrix4().makeScale(-1,1,-1));
        }
        uni.nearFar.value.set(cam.near,cam.far);
        const old=renderer.getRenderTarget();
        try{
          renderer.setRenderTarget(rt);renderer.render(pass,eye);
          renderer.readRenderTargetPixels(rt,0,0,width,height,bytes);
        }finally{renderer.setRenderTarget(old)}
        ctx.putImageData(pixels,0,0);
        return canvas
      },
      dispose(){rt.dispose();plane.dispose();mat.dispose()}
    }
  }
  function band(k,progress,back){
    const pos=-.27+1.54*progress,y=1-pos;
    const grad=k.createLinearGradient(w*.5-.047*h,(y+.103)*h,w*.5+.047*h,(y-.103)*h);
    for(let i=0;i<=8;i++){
      const f=smooth(i/8);
      grad.addColorStop(i/8,'rgba(0,0,0,'+(back?f:1-f)+')');
    }
    k.save();k.globalCompositeOperation='destination-in';k.fillStyle=grad;k.fillRect(0,0,w,h);k.restore();
  }
  function canvas2d(){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d')
  }
  let air,ridge;
  function reset(){
    if(air)air.dispose();
    air=ridge=sheet=layer=null;
  }
  return function paintScan(target,t,W,H){
    const split=4.80;
    if(t<last||t>=end)reset();
    last=t;
    if(t<=begin||t>=end)return;
    if(!layer)layer=canvas2d();
    const k=layer;
    k.clearRect(0,0,w,h);
    if(t<split){
      if(!sheet)sheet=surface();
    }else{
      if(!air)air=aerial();
      if(air)k.drawImage(air.frame(),0,0,w,h);
    }
    // Hold the mountain pose across the actual camera cut. The eye travels
    // towards the village on the ridge; the new view first opens there.
    if(sheet&&t<5.095){
      if(!ridge)ridge=canvas2d();
      const p=ridge;p.clearRect(0,0,w,h);
      const x=.496*w,y=.636*h;
      const run=clip((t-4.57)/.515),e=run*run;
      p.save();p.translate(x,y-178*e);p.scale(1+.67*e,1+.67*e);
      p.drawImage(sheet,-x,-y);p.restore();
      if(t<4.60)band(p,clip((t-begin)/.40),false);
      if(t>=split){
        const f=clip((t-split)/.295);
        p.save();p.translate(x,y-178*e);p.scale(1.24,1);
        const distance=1870*f-295;
        const g=p.createRadialGradient(0,0,0,0,0,2020);
        for(let i=0;i<=10;i++){
          const r=clip((distance+(i/10-.5)*525)/2020);
          g.addColorStop(r,'rgba(0,0,0,'+smooth(i/10)+')');
        }
        p.globalCompositeOperation='destination-in';p.fillStyle=g;p.fillRect(-w,-h,w*2,h*2);p.restore();
      }
      k.drawImage(p.canvas,0,0);
    }
    if(t>5.105)band(k,clip((t-5.105)/(end-5.105)),true);
    // The album uses half-size coordinates. Do not inherit its 2x scale
    // while the photo and the wire pass share the same overlay canvas.
    target.save();target.setTransform(target.canvas.width/W,0,0,target.canvas.height/H,0,0);
    target.drawImage(k.canvas,0,0,W,H);target.restore();
  };
})();


;

// Timed first-person path. The same controller drives the offline film and the in-app guided walk.
const modeCuts=WINTER.ids.length===6?[26.04,28.08,30.25,32.42,34.68]:
 Array.from({length:WINTER.ids.length-1},(_,i)=>WINTER.ids.length===2?30.25:26.04+i*8.64/(WINTER.ids.length-2));
let beforeTour,backFrame,shoot,overlay,plate,liveStart=0,cut=0;
const sequence=[];
function startFilm(){
 if(film)return;
 if(!renderMode)beforeTour={physics:savedBody(),uphill,mask:trace.getImageData(0,0,res,res),tracks:trail.slice(),fresh,now,player:{...player},view:{...view},zoom:fovWanted,hiddenHud,seatReturn};
 trace.save();trace.fillStyle='#000';trace.fillRect(0,0,res,res);trace.restore();
 trail.length=0;trackMat.needsUpdate=true;bits.length=0;
 home();film=true;now=0;cut=0;events.length=0;player.phase=.69;
 liveStart=mode;mode=0;if(!renderMode)audio.enterFilm?.();weather(0,true);fresh=false;q('snow').classList.remove('on');
 overlay=document.createElement('canvas');
 overlay.width=renderer.domElement.width;overlay.height=renderer.domElement.height;
 const density=1;
 overlay.style='position:absolute;inset:0;z-index:2;pointer-events:none';
 q('app').appendChild(overlay);shoot=overlay.getContext('2d');shoot.scale(density,density);toggleHud(true);q('recover').hidden=true;q('exitfilm').hidden=renderMode;
 if(renderMode){backFrame=document.createElement('canvas');backFrame.width=renderer.domElement.width;backFrame.height=renderer.domElement.height;plate=backFrame.getContext('2d',{alpha:false})}
}
function finishFilm(){if(!film)return;film=false;shutterVP=null;overlay.remove();toggleHud(false);q('exitfilm').hidden=true;home();mode=liveStart;audio.leaveFilm?.(mode);weather(0,true);Object.keys(controls).forEach(k=>controls[k]=false);now=0;
 if(beforeTour){
  trace.putImageData(beforeTour.mask,0,0);trackMat.needsUpdate=true;
  trail.splice(0,trail.length,...beforeTour.tracks);bits.length=0;
  now=beforeTour.now;fresh=beforeTour.fresh;q('snow').classList.toggle('on',!!fresh);
  Object.assign(player,beforeTour.player); Object.assign(view,beforeTour.view);
  fovWanted=beforeTour.zoom; seatReturn=beforeTour.seatReturn;uphill=beforeTour.uphill;putBody(beforeTour.physics);
  updateTrail(true);toggleHud(beforeTour.hiddenHud);beforeTour=null;
 }
}
// Camera animation in scene units. Both the interactive tour and 4K master use this path.
function direct(t,dt){
 const p=player,oldX=p.x,oldZ=p.z;
 // Linear travel with eased departure and braking. Progress determines elevation.
 const ramp=(s,e)=>s<=0?0:s<e?.5*s*s/e:s-.5*e;
 const progress=sat((ramp(t-1,3)-ramp(t-43,4))/42.5);
 const z=mix(turnZ,plazaZ,progress),x=roadX(z);
 const m=(a,b)=>sm(a,b,t);
 const yaw=roadYaw(z,6.4)+.15*(m(20,24)-m(24,28))-.23*(m(28,32)-m(32,36))+.23*(m(34,37)-m(37,40));
 const pitch=roadPitch(z)+.057*(1-m(1.7,4))+.062*(m(22,28)-m(33,39));
 Object.assign(p,{x,z,yaw,pitch,eye:1.61,fov:65.8+7.7*m(36,46)});
 fresh=t>14&&t<40;
 const moving=t>1&&hypot(p.x-oldX,p.z-oldZ)<.3;
 updateTrail();step(moving?p.x-oldX:0,moving?p.z-oldZ:0,true,dt);
 p.tilt*=.14;p.bob*=.25;p.side*=.29;setCamera()
}

function paintFilm(t){
 const k=shoot,W=overlay.width,H=overlay.height;
 k.clearRect(0,0,W,H);
 const fade=Math.max(1-sm(0,.65,t),sm(48.35,49.95,t));
 if(fade>0){k.fillStyle='rgba(3,9,17,'+fade+')';k.fillRect(0,0,W,H)}
 if(t<4.35){
  k.save();
  const d=Math.min(W/1340,H/900);
  k.translate(W*.062,H*.825);k.scale(d,d);
  k.globalAlpha=sm(.48,1.26,t)*(1-sm(3.34,4.26,t));
  k.fillStyle='#fff';k.shadowColor='#0b213cc9';k.shadowBlur=9*d;k.shadowOffsetY=d;
  k.font='500 48px "Songti SC","STSong",serif';k.fillText('雪 落 莱 希',0,0);
  k.font='500 13px "Helvetica Neue",sans-serif';k.fillText('L E C H   A M   A R L B E R G     /     A U S T R I A',2,34);
  k.restore()
 }
 if(t>=50&&!renderMode)finishFilm()
}

window.movieFrame=function(t,dt=1/30,draw=true,clean=false){
 now=t;
 direct(t,dt);weather(dt);refreshSnow(dt);drift(dt);
 if(!draw)return;
 lens();plate.drawImage(q('gl'),0,0,backFrame.width,backFrame.height);if(!clean){paintFilm(t);plate.drawImage(overlay,0,0,backFrame.width,backFrame.height)}
 return backFrame.toDataURL('image/jpeg',.971).slice(23)
}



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

// All values in this file are in half-resolution film coordinates (540 × 960).
// The album and editing controls are drawn locally and never submit a request.
const {albumSetup,paintOpening,paintWalk}=(()=>{
 let roll=[],desk;
 const white='#fff',ink='#17181c',muted='#737579';
 const promptLetters=typeof Intl.Segmenter==='function'
    ?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(WINTER.prompt),x=>x.segment)
    :Array.from(WINTER.prompt);
 const marks=[1.78,1.834,1.91,1.987,2.08,2.155,2.224,2.311,2.389];
 const typing=promptLetters.map((_,i)=>{
   const span=i*8/Math.max(1,promptLetters.length-1),j=Math.floor(span);
   return marks[j]+(span-j)*(marks[Math.min(j+1,8)]-marks[j]);
 });
 function prep({pan,entry,extras}){
   // One thumbnail per supplied viewpoint. The aligned lighting plates
   // belong to the landscape shader, never to this camera roll.
   roll=[...extras,entry].map(im=>{
     const phone=im.height/im.width>2.04;
     return {im,w:im.width,h:phone?im.height*.6115:im.height,x:0,y:phone?im.height*.1941:0};
   });
   desk=document.createElement('canvas');desk.width=150;desk.height=267;
   const d=desk.getContext('2d');d.filter='blur(14px)';d.drawImage(pan,-172,-30,490,327);d.filter='none';
   let g=d.createLinearGradient(0,0,0,267);
   g.addColorStop(0,'#172f61ea');g.addColorStop(.21,'#5269a6bd');g.addColorStop(.68,'#1e253458');g.addColorStop(1,'#181a21b0');
   d.fillStyle=g;d.fillRect(0,0,150,267);
 }
 function tools(k,t){
  k.scale(2,2);k.lineCap=k.lineJoin='round';
  const m=(a,b)=>sm(a,b,t),pulse=(a,b,c=.18)=>m(a,a+c)*(1-m(b-c,b));
  function fade(a,f){if(a<=.001)return;k.save();k.globalAlpha*=sat(a);f();k.restore()}
  function rect(x,y,w,h,r,c,s,l=1){k.beginPath();k.roundRect(x,y,w,h,r);if(c){k.fillStyle=c;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}}
  function dot(x,y,r,c,s,l=1){k.beginPath();k.arc(x,y,r,0,Math.PI*2);if(c){k.fillStyle=c;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}}
  function txt(a,x,y,px=17,w=400,c=ink,align='center',font='-apple-system, BlinkMacSystemFont, "Helvetica Neue", "PingFang SC", "Microsoft Yahei", sans-serif'){
   k.font=w+' '+px+'px '+font;k.textAlign=align;k.textBaseline='middle';k.fillStyle=c;k.fillText(a,x,y,align==='center'?Math.min(465,2*x-8,1072-2*x):540-x-8);return k.measureText(a).width
  }
  function line(v,c=ink,w=1.5,f=null){
   let p=typeof v==='string'?new Path2D(v):v;
   if(f){k.fillStyle=f;k.fill(p)}if(c){k.lineWidth=w;k.strokeStyle=c;k.stroke(p)}
  }
  function path(x,y,sc,d,c=ink,w=1.7,f=null){
    k.save();k.translate(x,y);k.scale(sc,sc);line(d,c,w,f);k.restore()
  }
  function shade(r,y,a=.24){k.shadowColor='rgba(0,0,0,'+a+')';k.shadowBlur=r*2;k.shadowOffsetY=y*2;}
  function photo(obj,x,y,w,h,r=0,vertical=.48){
   const {im,w:sw,h:sh,x:sx,y:sy}=obj,s=min(sw/w,sh/h),a=s*w,b=s*h;
   k.save();k.beginPath();k.roundRect(x,y,w,h,r);k.clip();
   k.drawImage(im,sx+(sw-a)/2,sy+(sh-b)*vertical,a,b,x,y,w,h);k.restore()
  }
  function cursor(x,y,s=1,plus=false,push=0){
   k.save();k.translate(x,y);k.scale(s*(1-push*.15),s*(1-push*.15));
   shade(2,1,.32);
   line('M0 0 L.7 25.4 L6.9 19.9 L11.3 30.1 L16.4 27.8 L11.9 17.9 L20.7 17.2 Z','#fff',1.55,'#0b0c0e');
   if(plus){dot(19,23,9.6,'#28c554','#ffffffcc',1.1);line('M19 18.5v9M14.5 23h9','#fff',2)}
   k.restore()
  }
  function album(locked=false){
   const last=roll.length-1;
   let browse=locked?last:0;
   if(!locked)for(let i=0;i<last;i++)browse+=m(.052+.55*i/last,.052+.55*(i+1)/last);
   const thumbX=index=>270+78*(index-last/2);
   const active=thumbX(browse);
   rect(0,0,540,960,0,'#070709');
   dot(38,92,30,'#1d1d20','#fff1');dot(502,92,30,'#1d1d20','#fff1');
   path(38,92,1.12,'M4 -10L-5 0 4 10',white,2.8);
   for(let x of [491,502,513])dot(x,92,2.6,white);
   k.font='600 25px "PingFang SC",system-ui,sans-serif';
   const headingWidth=Math.min(306,k.measureText(WINTER.title).width);
   path(255-headingWidth/2,78,.91,'M0 12 Q-9 1 -9 -2 A9 9 0 1 1 9 -2 Q9 1 0 12M3 -2 A3 3 0 1 0 -3 -2 A3 3 0 1 0 3 -2',white,1.8);
   k.fillStyle=white;k.textAlign='center';k.textBaseline='middle';k.fillText(WINTER.title,285,80,306);
   k.font='400 18px "PingFang SC",system-ui,sans-serif';k.fillStyle='#cdcdd0';k.fillText(WINTER.subtitle,270,111,344);
   for(let i=0;i<=last;i++){
     const dx=(i-browse)*546;
     if(abs(dx)<542&&(locked||i!==last||t<.81))photo(roll[i],dx,166,540,518,0,.44);
   }
   for(let i=0;i<roll.length;i++){
     const d=i-browse,a=1-sm(.01,.89,abs(d)),w=58+24*a,h=53+12*a,cx=thumbX(i);
     fade(.72+.28*a,()=>photo(roll[i],cx-w/2,760-h/2,w,h,4+3*a));
   }
   const hit=locked?0:m(.5,.607)*(1-m(.607,.75));
   rect(active-43-hit*2,725.5-hit*2,86+4*hit,69+4*hit,8,null,'#fff',2.3);
   for(let x of [56,484])dot(x,865,33,'#1c1c1f','#ffffff13',.8);
   rect(134,832,272,66,33,'#1c1c1f','#ffffff13',.8);
   path(56,865,1.34,'M-5 -5H-10V12H10V-5H5 M0 4V-14 M-5 -9L0 -14L5 -9',white,1.75);
   path(185,865,1.23,'M0 13C-3 10 -14 4 -14 -4C-14 -13 -4 -15 0 -8C4 -15 14 -13 14 -4C14 4 3 10 0 13Z',white,1.9);
   dot(270,865,15.5,null,white,2.4);dot(270,858,1.95,white);line('M268 864H270V873M267 873H273',white,2.4);
   for(let i=0;i<3;i++){let y=854+i*10.5;line('M339 '+y+'h32',white,2.1);dot([359,347,362][i],y,3.8,'#1c1c1f',white,1.9)}
   path(484,865,1.24,'M-11 -9H11 M-9 -8L-8 10Q-8 13 -5 13H5Q8 13 8 10L9 -8 M-4 -9V-13H4V-9M-3 -4V8M3 -4V8',white,1.75);
   rect(178,937,184,6,3,'#ffffffeb');
   return active;
  }
  return {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}
 }
 const bolt='M0 -10L-8 .5Q-9 3 -6 3H-1L-2 9Q-2 12 1 9L9 -2Q10 -4 7 -4H2L3 -9Q3 -12 0 -10Z';
 // This mock control is drawn into the film only. It has no model or
 // account connection and cannot change real settings.
 const inf='M0 0C-3 -4 -5 -5 -7 -5C-14 -5 -14 5 -7 5C-2 5 2 -5 7 -5C14 -5 14 5 7 5C4 5 2 3 0 0';
 function paintOpening(k,t){
   const {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}=tools(k,t);
   const selected=roll[roll.length-1],lift=m(.81,1.095),drop=m(1.045,1.615),enter=m(.88,1.27),zoom=m(1.81,2.74)*(1-m(3.48,3.76)),open=m(2.54,2.71)*(1-m(3.515,3.663)),fill=m(2.80,3.42),send=m(3.715,3.8),dive=m(3.838,4.205);
   let size=1+.288*zoom,px=270,py=562;
   const ax=x=>px+(x-px)*size,ay=y=>py+(y-py)*size;
   const current=t<1.26?album():0;
   if(t<.81){
     let a=m(.57,.817);
     cursor((current+12)*(1-a)+402*a+14*sin(a*PI),752-232*a,1.25,false,pulse(.55,.709,.052));return
   }
   if(t>=4.205){photo(selected,0,0,540,960,0);return}
   fade(m(.828,1.15),()=>k.drawImage(desk,0,0,540,960));
   const carried=t<1.595, extreme=fill>.923,ultra=fill>.52,level=extreme?'持续':ultra?'Ultra':fill>.175?'Max':'极高';
   const violet=extreme?'#4a227d':ultra?'#5d22c1':'#184d94';
   const startX=49,startY=365,pw=204,ph=158;
   function card(){
     const slide=176*(1-enter);
     k.save();k.translate(px+36*(1-enter),py+slide);k.scale(size*(.89+.11*enter),size*(.89+.11*enter));k.translate(-px,-py);
     k.save();shade(42,17,.26);rect(-7,187,554,566,22,'#fdfdfd');k.restore();
     k.save();rect(-7,187,554,566,22,'#fdfdfd');k.clip();
     const title=k.createLinearGradient(0,187,0,246);title.addColorStop(0,'#fdfdfe');title.addColorStop(1,'#f6f6f8');
     rect(-7,187,554,56,0,title);rect(-7,243,554,.7,0,'#dfdfe3');
     ['#ff5a56','#ffbd30','#26c841'].forEach((c,i)=>dot(23+26*i,215,8,c,'#0000000d'));
     rect(103,207,17,16,3,null,'#6d6d71',1.6);line('M109 208v14 M154 209l-5 6 5 6','#6b6c70',1.7);line('M181 209l5 6-5 6','#c6c6ca',1.7);
     txt('Codex',257,216,25,650,'#22242a');line('M306 213l5 5 5-5','#7c7d80',1.6);
     path(428,215,.81,'M-5 -4H-10V10H10V-4H5 M0 3V-12M-5 -7L0 -12L5 -7',ink,1.8);
     path(471,215,1,'M0 -6h8M-9 0H1M-2 6H8',ink,1.5);dot(465,209,2.8,null,ink,1.4);dot(477,215,2.8,null,ink,1.4);
     rect(503,207,17,16,3,null,ink,1.65);line('M514 208v14',ink,1.4);
     // Workspace icon, drawn in three layers.
     k.save();k.translate(56,295);k.rotate(-.09);shade(5,3,.19);
     let logo=k.createLinearGradient(0,-18,0,17);logo.addColorStop(0,'#bfafff');logo.addColorStop(.42,'#7189ff');logo.addColorStop(.8,'#4456e7');logo.addColorStop(1,'#3627b3');
     rect(-15,-19,29,36,11,logo);k.shadowBlur=0;k.shadowOffsetY=0;rect(-19,-12,38,27,10,logo);line('M-9 -4l4 5-4 5M0 5h8',white,2.6);k.restore();
     k.font='650 29px "PingFang SC",system-ui,sans-serif';k.fillStyle=ink;k.textAlign='left';
     const width=min(228,k.measureText(WINTER.title).width);
     k.fillText(WINTER.title,91,296,228);
     path(105+width,293,1,'M0 0l5 5 5-5',muted,1.8);
     rect(368,281,99,30,15,'#f0f2f5');txt('动画示意',417.5,297,16,500,'#626975');
     const focus=m(1.16,1.37)*(1-m(1.60,1.78));
     let oy=350+51*(1-m(1.10,1.55));
     k.save();shade(7,2,.048);rect(26,oy,488,643-oy,29,white);k.restore();
     rect(26,oy,488,643-oy,29,focus>.05?'#f4f8ff':'#fff',focus>.05?'#6396d9':'#e1e2e5',1.3+focus*.85);
     if(!carried&&t<3.838)photo(selected,startX,startY,pw,ph,13,.44);
     if(!carried&&t<3.83){dot(233,384,10,'#0e1119ad');line('M229.5 380.5l7 7m0-7-7 7','#fff',1.5)}
     const count=typing.filter(v=>v<=t).length;
     if(!count)txt('和 Codex 一起工作',50,551,20,400,'#a1a3a7','left');
     else {
       const text=promptLetters.slice(0,count).join(''),x=49+19*zoom;
       k.save();k.font='450 24.5px "PingFang SC",system-ui,sans-serif';
       k.textAlign='left';k.fillStyle='#101114';
       const scale=min(1,393/max(1,k.measureText(WINTER.prompt).width));
       const ww=k.measureText(text).width*scale;
       k.fillText(text,x,550,Math.max(1,ww));k.restore();
       fade(1-m(2.47,2.6),()=>rect(x+2+ww,534,1.85,29,1,'#2267c6'))
     }
     line('M43 610h16M51 602v16',ink,2.15);txt('三维场景',80,611,17,400,'#727476','left');
     fade(m(2.44,2.54)*(1-m(3.55,3.68)),()=>rect(199,593,210,34,18,'#efeff2'));
     path(218,610,.88,bolt,null,0,ink);
     const mw=txt('GPT-6.3 Astra',235,611,17.3,500,ink,'left');
     txt(level,241+mw,611,17.1,500,ultra?violet:'#464749','left');
     rect(428,600,8,13,4,null,ink,1.65);line('M424 609a8 8 0 0 0 16 0M432 617v4',ink,1.65);
     const press=pulse(3.66,3.812,.056);
     dot(481,610,19-2*press,!count?'#e7e8eb':send>.2?'#1a1b1f':'#235bbe');
     if(send>.2)rect(474,603,14,14,3,white);else line('M481 618v-16m-7 7 7-7 7 7',white,2.35);
     path(48,681,1,'M-10 -7H-2L1 -4H10V8H-10Z','#616367',1.52);
     txt('本地',67,682,16.3,400,'#57585c','left');line('M110 679l4 4 4-4','#74767b',1.4);
     line('M405 676v11m0-2q0-3 4-4l2-.5q5-1 5-5','#626368',1.5);
     for(let [x,y] of [[405,674],[405,688],[416,674]])dot(x,y,2.15,white,'#626368',1.5);
     txt('预览',429,682,16.3,400,'#57585c','left');line('M480 679l4 4 4-4','#74767b',1.4);
     k.restore();
     fade(open,()=>{
       let d=18*(1-open);
       k.save();k.translate(274,575+d);k.scale(.93+.07*open,.93+.07*open);k.translate(-274,-575);
       k.save();shade(15,5,.14);rect(82,422,376,147,24,'#fff');k.restore();
       rect(82,422,376,147,24,'#fefefe','#d9dadd',.92);
       let x=307+108*fill;
       path(108,452,.96,bolt,null,0,'#1164bc');txt(level,270,454,20.5,600,violet);
       txt('GPT-6.3 Astra',266,481,17,400,'#5f5f62');line('M331 477l4 4-4 4','#797a7c',1.2);
       line('M419 451a8.5 8.5 0 1 1 1 6m-1-6v-6m0 6h6','#7c7c80',1.55);
       rect(101,514,282,35,18,'#e8e8ec','#d9d9df',.75);
       for(let n=0;n<6;n++)dot(119+49*n,531.5,3,'#b7b7c0');
       let track=k.createLinearGradient(101,0,x,0);
       const ramp=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')';
       let v=sm(.19,.76,fill),u=sm(.70,.99,fill);
       track.addColorStop(0,ramp([15,141,255],[97,67,145],v));
       track.addColorStop(.55,ramp([6,124,255],[99,45,153],v));
       track.addColorStop(1,ramp([9+100*v,123-92*v,251-33*v],[64,25,105],u));
       rect(101,514,x-101+8,35,18,track);
       for(let i=0;i<29;i++){
        let sx=107+(i*92.618+t*(7+(i%4)*6))%307;
        if(sx>x-5)continue;
        let sy=532+((i*13.77)%25-12)+2.1*sin(t*7+i);
        dot(sx,sy,.75+(i%5)*.27,'rgba(255,255,255,'+(.25+.21*sin(i+t*7)+fill*.37)+')')
       }
       let b=m(3.23,3.39);
       if(x<403){dot(415,531.5,20,white,'#dcdee2',.95);path(415,531.5,.89,inf,'#77797e',1.8)}
       k.save();shade(3,1,.17);dot(x,531.5,19.6,white,'#dedee4',.6);k.restore();
       fade(b,()=>path(x,531.5,.93,inf,'#4c247e',2.4));
       k.restore()
     });
     k.restore()
   }
   if(t<4.20)fade(enter,card);
   if(carried){
     let a=m(.81,1.375),w=540-284*a-52*drop,h=518-320*a-40*drop;
     let x=270+83*lift-202*drop,y=425-86*lift+105*drop+18*m(1.475,1.59)*(1-drop);
     let angle=-.085*sin(PI*m(.81,1.595));
     k.save();k.translate(x,y);k.rotate(angle);
     if(lift>.01){k.save();shade(19*lift,12*lift,.35);rect(-w/2,-h/2,w,h,14*lift,'#050915c0');k.restore()}
     photo(selected,-w/2,-h/2,w,h,lift*14,.44);
     if(lift>.03)rect(-w/2,-h/2,w,h,lift*14,null,'#ffffff8a',1.25);
     k.restore();
     cursor(x+w*.244,y+h*.184,1.25,enter>.45);return
   }
   let a=m(1.594,1.877),b=m(2.14,2.558),c=m(2.634,2.825),d=m(3.45,3.724);
   let x=201+91*a+3*b+12*c+108*fill+66*d,y=473+74*a+63*b-78*c+78*d;
   x+=18*sin(a*PI)-14*sin(b*PI);y-=24*sin(a*PI)+10*sin(d*PI);
   fade(1-m(3.78,3.894),()=>cursor(ax(x),ay(y),1.02*size,false,max(pulse(2.51,2.63,.044),pulse(2.79,3.44,.06),pulse(3.69,3.8,.04))));
   if(t>=3.838){
     let width=pw+(540-pw)*m(3.838,4.082),height=ph+(960-ph)*dive;
     let cx=151+119*m(3.838,4.12),cy=444+36*dive;
     photo(selected,cx-width/2,cy-height/2,width,height,13*(1-dive),.44)
   }
 }
 function paintWalk(k,t){
  const {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}=tools(k,t);
  const key=(letter,x,y,down)=>{const s=down?33:34;rect(x-s/2,y-s/2,s,s,7,down?'#fffffff2':'#0f101587','#ffffff70',.95);txt(letter,x,y+1,17,550,down?'#121418':white)};
  const w=pulse(5.21,11.74,.24)+pulse(12.62,16.39,.24)+pulse(22.52,25.01,.21);
  fade(w,()=>{
    key('W',76,649,t>12.7&&t<16.12);key('A',35,690,(t>9.94&&t<10.79)||(t>14.1&&t<14.83));key('S',76,690,t<9.47||(t>9.7&&t<12.29)||t>22.72);key('D',117,690,t>23.21&&t<24.28)
  });
  function hint(a,s,label,y=526){
    fade(a,()=>{let x=270,ww=48+label.length*19;rect(x-ww/2,y-17,ww,34,14,'#0f13199c','#ffffff51',.55);rect(x-ww/2+7,y-11,22,22,5,'#ffffffeb');txt(s,x-ww/2+18,y+.5,14,600,'#111319');txt(label,x+13,y+.5,15,500,white);dot(x,y+30,1.7,white)})
  }
  hint(pulse(12.98,14.32),'N','飘雪');hint(pulse(15.52,16.73),'C','蹲下');hint(pulse(18.62,19.45),'C','起身');hint(pulse(21.06,21.82),'P','拍照');
  for(let snap of (WINTER.ending==="album"?[21.8,38.08]:[21.8]))fade((t>=snap?1:0)*(1-m(snap,snap+.21)),()=>rect(0,0,540,960,0,'#fffffff0'));
  fade(pulse(24.13,36.28,.29),()=>{
    const active=window.dragProgress(t,modeCuts,.91);
    const grip=m(24.92,25.08)*(1-m(35.18,35.35));
    paintLiquidBar(k,active,t,{grip});
    window.paintHeldCursor(k,t,active,{press:24.96,release:35.18});
  });
  // The walk clock is eight seconds behind the film clock here.
  if(WINTER.ending!=='album'){
    if(t>=36.3)window.paintSignature(k,t+8,50,WINTER);
    return
  }
  if(t>=37&&t<40.60){
    const title=m(37,37.24)*(1-m(40.37,40.60));
    fade(title,()=>{
      const veil=k.createLinearGradient(0,297,0,850);
      veil.addColorStop(0,'#04081000');veil.addColorStop(.42,'#040913a1');veil.addColorStop(.64,'#0409157a');veil.addColorStop(1,'#04091500');
      rect(0,297,540,553,0,veil);
      const serif='"Songti SC","Noto Serif CJK SC","STSong","Baskerville","Times New Roman",serif';
      function reveal(text,a,size){
        fade(a,()=>{
          shade(6,1,.7);k.letterSpacing='1.3px';
          txt(text,270,477+7*(1-a),size,500,white,'center',serif);
        });
      }
      reveal(WINTER.question,1-m(37.92,38.072),40);
      reveal(WINTER.reveal,m(38.18,38.48),35);
      fade(m(37.22,37.56),()=>{
        shade(4,1,.55);
        line('M251 557L262 542L267 549L274 538L289 557M259 548L262 550L264 548M271 543L276 546L278 544','#fff',1.55);
        k.letterSpacing='3px';
        txt(WINTER.displayPlace,270,592,28,600,white);
        k.letterSpacing='1.6px';
        txt(WINTER.credit,270,633,15.5,450,'#fbfcffed');
      });
    });
  }
  if(t>=40.60){
    // Collapse the live view into the exact source rectangle used at 0.8s.
    // The selected thumbnail and the large image both reference entry.
    album(true);
    if(t<41){
      const z=m(40.60,41),y=166*z,h=960-442*z;
      const live=q('gl');
      photo({im:live,w:live.width,h:live.height,x:0,y:0},0,y,540,h,0,.44);
      fade(m(40.635,40.963),()=>photo(roll[roll.length-1],0,y,540,h,0,.44));
    }
  }
 }
 return {albumSetup:prep,paintOpening,paintWalk}
})();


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


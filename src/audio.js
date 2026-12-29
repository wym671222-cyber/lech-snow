// Procedural ambience and interaction effects.
globalThis.sliderSounds = cuts => cuts.length ? [
  [32.96,'glassHold'],
  ...cuts.flatMap(stop=>[[stop+8-.91,'glassMove'],[stop+8,'glassStop']]),
  [43.18,'glassRelease']
] : [];
const introSounds = [
  [0.12,'uiAlbum'],[0.83,'uiLift'],[1.03,'uiDrag'],[1.61,'uiDrop'],
  [1.78,'uiTyping'],[2.57,'uiMenu'],[2.80,'uiSlider'],[3.42,'uiInfinity'],
  [3.73,'uiSend'],[3.86,'uiEnter'],[4.20,'uiMesh']
];
globalThis.createSound = function createSound(){
  const bank = new Map(), choices = Object.create(null);
  const random = (a,b)=> a+Math.random()*(b-a);
  const clamp = (x,a,b)=> Math.max(a,Math.min(x,b));
  // Remember the previous two takes for each surface independently.
  const variant=(base,count)=>{
    let used=choices[base]||(choices[base]=[]);
    const pool=Array.from({length:count},(_,i)=>i).filter(i=>!used.includes(i));
    let pick=pool[Math.floor(Math.random()*pool.length)];
    used.push(pick);if(used.length>Math.min(2,count-1))used.shift();
    return base+pick;
  };
  const winds=[.80,.66,.82,.95,.86,.63],cutoffs=[7000,3700,7800,9300,8200,5200];
  const running=new Set();
  let generation=0,guided=false,gripIndex=0;
  const stopCount=Math.max(1,WINTER.ids.length-1);
  const stopPitch=j=>2**([0,2,4,7,4][Math.max(0,j-1)%5]/12);
  const stereo=j=>clamp(.76*(j/stopCount-.5),-.38,.38);
  function glassHold(){gripIndex=0;play('glassHold',1,1,-.38)}
  function glassMove(){play('glassMove',1,1,stereo(gripIndex+.5))}
  function glassStop(){gripIndex++;play('glassStop',1,stopPitch(gripIndex),stereo(gripIndex))}
  function glassRelease(){play('glassRelease',1,1,.38)}
  let ctx,master,air,forest,fx,enabled=true,forestEnabled=true,index=2,airTone,boots;
  let lastShutter=-10,lastStep=-10,lastMode=-10,lastTap=-10,lr=-1;
  // Synthesize the public edition's ambience and Foley locally, with no sampled audio.
  function synthesize(name) {
    const hz=24000, loop=name==='wind'||name==='forest', flight=name==='fly';
    const boot=/^(soft|hard)/.test(name), soft=name.startsWith('soft');
    const shutter=name==='shutter', drag=/Drag|Move|Lift|Slider|Mesh/.test(name);
    const duration=loop?(name==='wind'?9:13):flight?10.9:boot?(soft?.37:.27):shutter?.19:drag?.28:.095;
    const buffer=ctx.createBuffer(loop?2:1,Math.ceil(duration*hz),hz);
    let seed=3397;
    for(const c of name)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    function noise(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/2147483648-1;
    }
    for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const samples=buffer.getChannelData(channel);
      let low=0, mid=0, high=0, flakes=0;
      for(let i=0;i<samples.length;i++){
        const t=i/hz, u=i/samples.length, n=noise();
        low+=.028*(n-low);mid+=.18*(n-mid);high+=.49*(n-high);
        let value;
        if(loop){
          const swell=.72+.18*Math.sin(2*Math.PI*u+channel*.34)+.10*Math.sin(6*Math.PI*u);
          value=(name==='wind'?low*.29+(mid-low)*.038:(mid-low)*.058+(high-mid)*.016)*swell;
        }else if(flight){
          value=(low*.70+(mid-low)*.09)*Math.sin(Math.PI*u)**2;
        }else if(boot){
          flakes*=.967;
          if(noise()>.966)flakes+=.6;
          const grit=(mid-low)*(soft?.26:.41)+(high-mid)*(soft?.06:.18);
          value=(low*1.35*Math.exp(-22*t)+grit*(.5+flakes)*Math.exp(-4*u)
            +mid*.19*Math.exp(-85*Math.abs(t-.11)))*Math.min(1,t*250);
        }else if(drag){
          value=(mid-low)*.23*Math.sin(Math.PI*u)**2;
        }else{
          const click=Math.exp(-125*t)+(shutter&&t>.075?.82*Math.exp(-90*(t-.075)):0);
          value=(mid*.55+(high-mid)*.25)*click*(shutter?1.65:1);
        }
        samples[i]=value*Math.min(1,i/64,(samples.length-1-i)/64);
      }
    }
    return buffer;
  }
  function decode(name){
    if(!bank.has(name))bank.set(name,Promise.resolve(synthesize(name)));
    return bank.get(name);
  }
  function gainNode(dest,value){
    const g=ctx.createGain(); g.gain.value=value;g.connect(dest); return g;
  }
  function change(param,value,t=.066){
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value,ctx.currentTime,t);
  }
  function play(name,volume=1,rate=1,pan=0,loop=false,dest=fx){
    const followTimeline=loop||name==='fly';
    if(!ctx||(!enabled&&!followTimeline))return;
    const when=ctx.currentTime, stamp=generation;
    decode(name).then(b=>{
      if(!b||!ctx||ctx.state==='closed'||stamp!==generation||(!followTimeline&&(!enabled||ctx.currentTime-when>.4)))return;
      const s=ctx.createBufferSource();
      s.buffer=b;s.loop=loop;s.playbackRate.value=rate;
      let node=dest;
      if(pan&&ctx.createStereoPanner){
        const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(dest);node=p;
      }
      const g=gainNode(node,volume);s.connect(g);
      const t=ctx.currentTime;
      if(!loop){
        const end=t+b.duration/rate;
        g.gain.setValueAtTime(volume,Math.max(t,end-.012));
        g.gain.linearRampToValueAtTime(0,end);
      }
      const clip={s,g,loop};running.add(clip);
      s.onended=()=>{running.delete(clip);s.disconnect();g.disconnect();if(node!==dest)node.disconnect()};
      s.start(t,followTimeline?(t-when)%b.duration:0);
    });
  }
  function start(){
    if(!ctx){
      const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!AC)return;
      try{ ctx=new AC({latencyHint:'interactive'}); }catch{ return; }
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-5;limiter.knee.value=6;limiter.ratio.value=8;
      limiter.attack.value=.002;limiter.release.value=.15;limiter.connect(ctx.destination);
      master=gainNode(limiter,0);
      fx=gainNode(master,.93);startMotionAudio();
      boots=[-2.8,-4.8].map(db=>{
        const shelf=ctx.createBiquadFilter();
        shelf.type='highshelf';shelf.frequency.value=2400;shelf.gain.value=db;shelf.connect(fx);
        return shelf;
      });
      air=gainNode(master,winds[index]);
      airTone=ctx.createBiquadFilter();
      airTone.type='lowpass';airTone.frequency.value=cutoffs[index];airTone.Q.value=-2;airTone.connect(air);
      forest=gainNode(master,forestEnabled ? .77 : 0);
      change(master.gain,enabled ? .9 : 0,.035);
      // Cache the opening gestures so a cold decode never delays the first slide.
      decode('uiAlbum');
      play('wind',1,1,0,true,airTone);play('forest',1,1,0,true,forest);
    }
    if(ctx.state!=='running')return ctx.resume().catch(()=>{});
  }
  function stopClips(includeLoops){
    const t=ctx.currentTime;
    for(const {s,g,loop} of running)if(includeLoops||!loop){
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0,t,.009);
      s.stop(t+.052);
    }
  }
  function enterFilm(){motion();
    guided=true;gripIndex=0;
    if(!ctx)return;
    generation++;stopClips(true);index=0;
    lastShutter=lastStep=lastMode=lastTap=-10;
    const t=ctx.currentTime;
    air.gain.cancelScheduledValues(t);
    air.gain.setValueAtTime(.048,t);
    air.gain.linearRampToValueAtTime(.11,t+3.32);
    air.gain.linearRampToValueAtTime(1.46,t+4.35);
    air.gain.linearRampToValueAtTime(winds[0],t+4.78);
    change(airTone.frequency,cutoffs[0],.08);
    play('wind',1,1,0,true,airTone);play('forest',1,1,0,true,forest);
    for(const [,name] of introSounds)decode(name);
    for(const id of ['fly','glassHold','glassMove','glassStop','glassRelease'])decode(id);
  }
  function leaveFilm(i){
    guided=false;gripIndex=0;
    index=clamp(Math.round(+i||0),0,5);
    if(!ctx)return;
    stopClips(false);
    change(air.gain,winds[index],.12);
    change(airTone.frequency,cutoffs[index],.17);
  }
  function setEnabled(flag){
    enabled=!!flag;
    if(ctx){ if(enabled)start();change(master.gain,enabled ? .9 : 0,.043); }
  }
  function setForest(flag){ forestEnabled=!!flag;if(ctx)change(forest.gain,forestEnabled ? .77 : 0,.145); }
  function fly(){
    if(!ctx)return;
    const t=ctx.currentTime;
    air.gain.cancelScheduledValues(t);
    for(const [delay,gain] of [[0,1],[.42,.68],[3.1,.48],[3.53,.28],[3.97,.48],[5.83,.43],
      [7.04,.6],[8.16,.42],[9.58,.57],[10,.58],[10.91,1]])
      air.gain.linearRampToValueAtTime(gain*winds[index],t+delay);
    // Keep the flight in time when a listener unmutes halfway through it.
    play('fly');
  }
  function step(depth=.5,run=false,backward=false,leg=0){
    if(!ctx||!enabled||ctx.currentTime-lastStep<.13)return;
    lastStep=ctx.currentTime;lr=leg===1||leg===-1?leg:-lr;
    const d=clamp(+depth||0,0,1);
    const soft=d+random(-.13,.13)>(backward?.36:.48);
    const speed=random(.922,1.069)*(run?1.138:1)*(1.047-.093*d)*(backward?.963:1);
    const level=10**(-4.5/20)*random(.93,1.115)*(run?1.08:1)*(soft?1.055:1)*(backward?.94:1);
    play(variant(soft?'soft':'hard',6),level,speed,lr*random(.115,.24),false,boots[backward?1:0]);
  }
  function shutter(){ if(!ctx||!enabled||ctx.currentTime-lastShutter<.27)return;lastShutter=ctx.currentTime;play('shutter',.88,1); }
  function click(){ if(!ctx||!enabled||ctx.currentTime-lastTap<.027)return;lastTap=ctx.currentTime;play(variant('tap',3),.63,random(.93,1.1),random(-.09,.09)); }
  function mode(i){
    index=clamp(Math.round(+i||0),0,5);
    if(!ctx)return;
    change(air.gain,winds[index],.47);
    change(airTone.frequency,cutoffs[index],.45);
    if(guided||!enabled||ctx.currentTime-lastMode<.092)return;
    // During a free drag the mode changes halfway between notches.
    // Wait for the thumb to reach that stop or snap into it on release.
    const stamp=generation,goal=index,j=WINTER.ids.indexOf(index);
    function settle(){
      if(guided||!enabled||goal!==index||stamp!==generation)return;
      const p=window.liveSunDrag;
      if(typeof p==='number'&&Math.abs(j-p)>.11){requestAnimationFrame(settle);return}
      if(ctx.currentTime-lastMode<.092)return;
      lastMode=ctx.currentTime;play('glassStop',1,stopPitch(j),stereo(j));
    }
    settle();
  }
  const gestures=Object.fromEntries(introSounds.map(([,name])=>[name,()=>play(name)]));
// Band-limited noise under the existing master volume. The low channel follows
// the air speed; edge hiss stops when the skis leave the snow.
  let breeze,edgeTone,edgeGain,airGain,lastAir=-1;
  function startMotionAudio(){
    const noise=ctx.createBuffer(2,ctx.sampleRate*2,ctx.sampleRate);
    let seed=783131;
    for(let c=0;c<2;c++){
      const a=noise.getChannelData(c);
      for(let i=0;i<a.length;i++)a[i]=((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648-1);
    }
    const src=ctx.createBufferSource();src.buffer=noise;src.loop=true;
    airGain=gainNode(fx,0);edgeGain=gainNode(fx,0);
    function shape(type,f,q,out){
      const filter=ctx.createBiquadFilter();filter.type=type;
      filter.frequency.value=f;filter.Q.value=q;src.connect(filter);filter.connect(out);return filter
    }
    breeze=shape('lowpass',300,-2,airGain);
    edgeTone=shape('bandpass',1550,.61,edgeGain);
    src.start()
  }
  function motion(speed=0,contact=false,force=0){
    if(!airGain||(!speed&&lastAir<0))return;
    if(speed&&ctx.currentTime-lastAir<.036)return;
    lastAir=speed?ctx.currentTime:-1;
    const amount=Math.min(1,speed/19),t=ctx.currentTime;
    change(breeze.frequency,162+468*amount,.12);
    change(airGain.gain,.26*amount**1.47*(.94+.06*Math.sin(t*4)),.09);
    change(edgeTone.frequency,770+1560*amount+220*force,.056);
    change(edgeGain.gain,contact?.085*amount*(.82+.54*force+.09*Math.sin(t*20)+.125*Math.sin(t*11)):0,.043)
  }


  function treeStrike(core,amount,side){
    if(!ctx||!enabled||guided||!fx)return;
    const t=ctx.currentTime,pan=ctx.createStereoPanner?.();
    if(pan){pan.pan.value=side*.36;pan.connect(fx)}
    const out=pan||fx;
    function pulse(node,peak,tail){
      const gain=ctx.createGain();node.connect(gain);gain.connect(out);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(peak,t+.005);
      gain.gain.exponentialRampToValueAtTime(.00001,t+tail)
    }
    if(core){
      const tone=ctx.createOscillator();
      tone.type='triangle';tone.frequency.setValueAtTime(166,t);
      tone.frequency.exponentialRampToValueAtTime(52,t+.132);
      pulse(tone,.38*amount,.34);tone.start(t);tone.stop(t+.35)
    }
    const src=ctx.createBufferSource(),noise=ctx.createBuffer(1,floor(ctx.sampleRate*.56),ctx.sampleRate);
    const field=noise.getChannelData(0);
    for(let k=0;k<field.length;k++)field[k]=Math.random()*2-1;
    src.buffer=noise;
    const band=ctx.createBiquadFilter();
    band.type='bandpass';band.frequency.setValueAtTime(core?1560:3620,t);
    band.frequency.exponentialRampToValueAtTime(core?271:1050,t+.17);band.Q.value=.65;
    src.connect(band);pulse(band,(core?.71:.83)*amount,core?.29:.50);
    src.onended=()=>{if(pan)pan.disconnect()};
    src.start(t)
  }

  return {treeStrike,motion,start,setEnabled,glassHold,glassMove,glassStop,glassRelease,step,shutter,click,mode,fly,setForest,enterFilm,leaveFilm,...gestures};
};


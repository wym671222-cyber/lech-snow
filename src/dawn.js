// Inlined by manifest.py. Use the game's own optical projection while its
// geometry loads. This layer is never counted as an interactive frame.
const lechMirror=location.origin==='https://wym671222-cyber.github.io'
  && location.pathname.startsWith('/lech-snow/') && !!globalThis.crypto?.subtle
  ? 'https://raw.githubusercontent.com/wym671222-cyber/lech-snow/main/' : null;
// A cold connection can spend more time opening the page than it takes a
// healthy one to deliver the whole first view. Only then warm the fallback.
const lateStart=!!lechMirror&&performance.now()>1600;
const firstLight=(presets=>{
  const params=new URLSearchParams(location.search);
  if(params.has('full')||params.has('render')||location.protocol==='file:'||typeof DecompressionStream!=='function')return null;
  const zoom=aspect=>Math.min(1,Math.pow(1.9/aspect,.73));
  const coarse=matchMedia('(pointer:coarse)').matches;
  const choices=coarse?['mobile','tablet','summit']:['trail','ridge','peak','summit'];
  const pick=name=>presets.find(p=>p.name===name);
  function best(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const d=Math.min(devicePixelRatio||1,3840/w,2160/h,Math.sqrt((coarse?2359296:8294400)/(w*h)));
    const pixels=Math.round(h*d/zoom(w/h));
    return w/h<.735&&coarse?pick('tall'):choices.map(pick).find(p=>p.reference+1>=pixels)||pick('summit');
  }
  const fallback=presets.find(p=>p.format==='webp');
  if(lateStart){
    const hint=document.createElement('link');
    hint.rel='preconnect';hint.href=new URL(lechMirror).origin;
    hint.crossOrigin='anonymous';hint.referrerPolicy='no-referrer';
    document.head.append(hint);
  }
  // Decode a two-pixel test image instead of inferring support from a UA.
  const probe=new Image();
  probe.src='data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAACIAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgQAMAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAqbWRhdBIACggYADaICGg0IDIUGIeHhiGGGGGGkAAAAEhUzYYwRU8=';
  const selected=probe.decode().then(best,()=>fallback);
  // Give the first exposure and the controls priority over background data.
  let releaseTransfer;
  const clearLane=new Promise(ok=>{releaseTransfer=ok});
  // Start a single owned fetch per packet. A parallel link preload would
  // keep draining the same connection after an aborted or resumed fetch.
  const queued=Promise.all([selected,clearLane]);
  // If a cache or server is slow, never let the exposure block the 3D files.
  // Budget the clear lane for one optical transfer at 5 Mbit/s. The
  // full-resolution image on a high-DPI screen needs longer than a phone.
  let laneTimeout;
  selected.then(({size})=>{
    const connection=Math.min(1400,Math.max(450,performance.now()));
    laneTimeout=setTimeout(releaseTransfer,Math.max(1040,connection+size/600));
  });
  let image=null,done=false,notify=null,resizeTimer=0,controller;
  function reframe(){
    if(done||!image||image.config===fallback)return;
    const target=best(),current=image.config;
    const field=innerWidth/innerHeight*zoom(innerWidth/innerHeight);
    if(current===target||current.width/current.reference>=field&&current.reference>=target.reference)return;
    // A rotation can demand more visible mountainside than a portrait frame
    // contains. Keep the angle of view and request only the missing format.
    controller?.abort();
    light(target,false,true).catch(()=>{});
  }
  function position(){
    if(!image)return;
    const {node,reference}=image,scale=innerHeight/(zoom(innerWidth/innerHeight)*reference);
    const w=Math.round(node.naturalWidth*scale),h=Math.round(node.naturalHeight*scale);
    // A device can rotate during download. Never stretch the shot to fit.
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(reframe,90);
    // Keep image.width/height at their native size. Three.js uses them to
    // allocate the texture; scaling those properties breaks uploads on Retina.
    node.style.transformOrigin='top left';
    node.style.transform='scale('+scale+')';
    node.style.left=Math.round((innerWidth-w)*.5)+'px';node.style.top=Math.round((innerHeight-h)*.5)+'px';
    node.parentElement?.classList.toggle('has-light',!node.hidden);
  }
  async function light(config,retry=false,rotated=false){
    const job=controller=new AbortController();
    const timer=setTimeout(()=>job.abort(),retry?12000:6800);
    let href;
    try{
      const url=retry&&lechMirror?lechMirror+config.path:config.path;
      const res=await fetch(url,{priority:'high',cache:retry?'reload':'force-cache',referrerPolicy:'no-referrer',
        integrity:config.integrity,signal:job.signal});
      if(!res.ok)throw Error('光照素材 '+res.status);
      clearTimeout(laneTimeout);releaseTransfer();
      const node=new Image();node.alt='';node.id='firstLight';
      node.src=href=URL.createObjectURL(await res.blob());await node.decode();
      if(config.width!==node.naturalWidth||config.height!==node.naturalHeight)throw Error('光照尺寸不符');
      if(document.readyState==='loading'&&!document.getElementById('wait'))
        await new Promise(ok=>document.addEventListener('DOMContentLoaded',ok,{once:true}));
      if(done||job.signal.aborted||(rotated&&config!==best()))return;
      const previous=image;
      image={node,reference:config.reference,config};
      if(notify){notify(image);return}
      previous?.node.remove();
      document.getElementById('wait').prepend(node);position();
      window.addEventListener('resize',position);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!done&&node.isConnected&&!node.hidden)performance.mark('lech-light');
      }));
    }finally{
      if(controller===job)controller=null;
      clearTimeout(timer);if(href)URL.revokeObjectURL(href);
    }
  }
  const ready=selected.then(async config=>{
    try{await light(config)}
    catch(error){
      if(done)return;
      try{await light(config,true)}
      catch(last){if(!done&&config!==fallback)await light(fallback);else throw last}
    }
  }).catch(error=>console.warn('使用三维雪景直接启动',error));
  return {selected,ready,queued,get image(){return image},
    attach(replace){
      notify=replace;
      image?.node.remove();
    },
    release(){
    done=true;notify=null;controller?.abort();clearTimeout(resizeTimer);
    window.removeEventListener('resize',position);
    image?.node.remove();image=null;
    document.getElementById('wait')?.classList.remove('has-light');
  }};
})(LIGHT_PRESETS);

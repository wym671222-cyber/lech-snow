// Same-origin assets. Give each binary its own ArrayBuffer so typed views start at byte 0.
// Match the terrain resolution once, even if a pointer is attached mid-download.
const touch = matchMedia('(pointer:coarse)').matches;
const localGridCache='lech-snow-grids-v1';
const inlineResource = (() => {
  // A cached entrance can follow either a fast visit with HTTP tables or a
  // slow visit with locally generated tables. Probe only our own cache name.
  // Storage is optional and this hint never blocks a request.
  let computedBefore;
  if(firstLight)try{
    caches.has(localGridCache).then(exists=>{computedBefore=exists},()=>{});
  }catch{}
  // Each consumer can wait for its own file while other requests are in flight.
  // Never keep a resolved promise here after its only consumer takes it.
  const assets = new Map(), pending = new Map(), urls = new Set();
  const transfers = new Set();
  // Only the published site can use its own verified data on GitHub's raw host.
  // No third-party scripts, personal URLs, local paths or referrers are sent.
  let entrance=[],rerouted=false;
  const resume = new WeakMap(),initialHost=new WeakMap();
  // Scope connection health to this load. Never save a transient fault as a
  // user setting. A slow response redirects only future packets, not scripts.
  const avoidUntil=[0,0],lastProblem=[-Infinity,-Infinity],openingOK=[0,0];
  function slowOrigin(host){
    const now=performance.now();
    // An isolated cache miss is not a connection failure. Two separate
    // requests stalling close together are enough to switch the queue.
    if(now-lastProblem[host]<12000)avoidUntil[host]=Math.max(avoidUntil[host],now+45000);
    lastProblem[host]=now;
  }
  function endpoint(asset,attempt,opening){
    if(!lechMirror||!/^assets\/[a-z0-9_.-]+(\?|$)/i.test(asset.path))return 0;
    if(!attempt){
      const now=performance.now(),first=avoidUntil[0]>now,second=avoidUntil[1]>now;
      const lag=lateStart||now>3850;
      const split=opening&&lag&&(asset===manifest.walk||asset===manifest.pines||
        asset.path.startsWith('assets/sky-'));
      initialHost.set(asset,Number(!second&&(first||split)));
    }
    const host=(initialHost.get(asset)+attempt)%2;
    // A rate-limited route stays closed for the rest of this page load,
    // including retries already scheduled by other workers.
    if(avoidUntil[host]!==Infinity)return host;
    if(avoidUntil[1-host]===Infinity)throw Error('获取请求受限，请稍后重试');
    return 1-host;
  }
  const root = document.getElementById('wait');
  const manifest = JSON.parse(document.getElementById('files').textContent);
  const profile = touch ? 'touch' : 'desktop';
  let selected = manifest.assets.filter(item => !item.profile || item.profile === profile);
  let total = selected.reduce((n, item) => n + item.size, 0);
  for (const file of selected) {
    const ready = new Promise((resolve,reject)=>pending.set(file.id,{resolve,reject}));
    // A fatal transfer can happen before the corresponding script has loaded.
    ready.catch(()=>{});
    assets.set(file.id,ready);
  }
  let complete = 0, assembled = 0, stage = '正在连接雪谷';
  function update() {
    if (failed) return;
    const caption = retrying.size ? '正在重试' : stage;
    const counts = complete < total ? ' · '+(complete/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB' : '';
    arrival.phase(.70*complete/total + .30*assembled, caption + counts);
  }
  function releaseURLs() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
  }
  let failed = false;
  let unsupported = false;

  function failure(error) {
    if (failed) return;
    failed = true;
    for (const controller of transfers) controller.abort();
    for (const job of pending.values()) job.reject(error);
    pending.clear();
    assets.clear();
    releaseURLs();
    window.albumError = String(error.message || error);
    console.error(error);
    arrival.offerRetry(location.protocol==='file:'
      ? '请通过网页链接或本地 HTTP 服务打开'
      : unsupported ? '需要 WebGL 2，请开启硬件加速或换用系统浏览器'
      : '雪谷未能完整载入，请重试或检查浏览器设置');
    if(window.snowWalk?.canWalk){
      window.snowWalk.failure();
    }else{
      // The optical layer has no walkable ground. Retire its listeners and
      // expose a working retry instead of leaving actions queued indefinitely.
      window.snowWalk?.reveal(true);
      window.snowWalk=null;
      root.hidden=false;
    }
  }

  // Count each byte at most once, even if a partial file has to be retried.
  let lastDraw = 0;
  const retrying = new Set();
  function progress(asset, size, force = false) {
    if (failed) return;
    if(entrance.includes(asset)){
      asset.received=Math.max(asset.received||0,size);
      const fraction=entrance.reduce((n,f)=>n+(f.received||0),0)/entrance.reduce((n,f)=>n+f.size,0);
      if(!window.walkReady)window.snowWalk?.status(fraction*.94,'雪路');
      return;
    }
    const prior = asset.received || 0;
    if (size > prior) {
      complete += size - prior;
      asset.received = size;
    }
    const now = performance.now();
    if (!force && now - lastDraw < 140) return;
    lastDraw = now;
    update();
  }

  async function verify(asset, bytes) {
    if (!globalThis.crypto?.subtle) return;
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
    if (hex !== asset.sha256) throw Error(asset.path + ' 校验失败');
  }

  async function download(asset, attempt, activity) {
    if(failed)throw Error('下载已停止');
    const host=endpoint(asset,attempt,!!activity);
    const controller = new AbortController(),started=performance.now();
    transfers.add(controller);
    const limits=activity
      ? (lechMirror?[lateStart?2300:3100,6000,8500]:[5400,6300,5400])
      : (lechMirror?[4700,12500,32000]:[7900,15000,40000]);
    // Restart the deadline on each received chunk. Parts still making
    // progress keep their connection even on a low-bandwidth network.
    let timer;
    const reset=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if(lechMirror)slowOrigin(host);
        controller.abort();
      },limits[attempt]);
    };
    reset();
    try {
      const url=host?lechMirror+asset.path:asset.path;
      const part=attempt===1?resume.get(asset):null;
      resume.delete(asset);
      const headers=part?{Range:'bytes='+part.count+'-'}:{};
      const response=await fetch(url,{headers,signal:controller.signal,referrerPolicy:'no-referrer',
        priority:activity?'high':'auto',credentials:host?'omit':'same-origin',cache:attempt?'reload':'force-cache'});
      if(!response.ok){
        const error=Error(asset.path+' HTTP '+response.status);
        error.temporary=response.status===429||response.status>=500;
        if(lechMirror&&error.temporary){
          slowOrigin(host);
          if(response.status===429)avoidUntil[host]=Infinity;
        }
        throw error;
      }
      let bytes;
      const offset=response.status===206 ? part?.count : 0;
      if(offset==null)throw Error(asset.path+' 分段传输异常');
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        bytes = offset ? part.bytes : new Uint8Array(asset.size);
        let received = offset;
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          reset();activity?.();
          if (received + value.length > bytes.length) {
            controller.abort();
            throw Error(asset.path + ' 长度不符');
          }
          bytes.set(value, received);
          received += value.length;
          if(lechMirror && !attempt && received>0 && received<bytes.length)
            resume.set(asset,{bytes,count:received});
          progress(asset, received);
          // A trickle keeps ordinary idle timeouts alive. Compare the two
          // connections, or detect a lone straggler after four successes.
          if(activity&&lechMirror){
            const elapsed=performance.now()-started,remaining=asset.size-received;
            const faster=openingOK[1-host]>=2&&received<asset.size*.42&&elapsed>2350;
            const rate=(received-offset)/elapsed; // bytes per millisecond
            const tail=openingOK[0]+openingOK[1]===entrance.length-1&&elapsed>3400&&
                       rate<48&&remaining>Math.max(65536,4500*rate);
            if((!attempt&&(faster||tail))||(attempt&&tail&&elapsed>8500&&rate<8)){
              slowOrigin(host);controller.abort();
              throw new DOMException('Switching verified source','AbortError');
            }
          }
        }
        if (received !== asset.size) throw Error(asset.path + ' 数据不完整');
      } else {
        const chunk = new Uint8Array(await response.arrayBuffer());
        if(chunk.length+offset!==asset.size)throw Error(asset.path+' 数据不完整');
        bytes=offset?part.bytes:chunk;
        if(offset)bytes.set(chunk,offset);
      }
      resume.delete(asset);
      if (bytes.length !== asset.size) throw Error(asset.path + ' 数据不完整');
      await verify(asset, bytes);
      if(activity){
        openingOK[host]++;
        if(host||attempt)rerouted=true;
      }
      return bytes;
    } catch(error){
      if(!failed&&lechMirror&&!controller.signal.aborted&&error.name==='TypeError')slowOrigin(host);
      throw error;
    } finally {
      transfers.delete(controller);
      clearTimeout(timer);
    }
  }

  function deliver(file, bytes) {
    if (failed) return;
    const value = file.mime ? URL.createObjectURL(new Blob([bytes], {type:file.mime})) : bytes;
    if (file.mime) urls.add(value);
    pending.get(file.id).resolve(value);
    pending.delete(file.id);
  }

  async function unpackFiles(pack, data) {
    let offset = 0;
    const parts = pack.files.map(file=>{
      const start = offset;
      offset += file.size;
      return data.subarray(start, offset);
    });
    if (offset !== data.byteLength) throw Error('资源合包长度不匹配');
    // Verify every member before publishing any of them, so fallback is atomic.
    await Promise.all(pack.files.map((f,i)=>verify(f,parts[i])));
    pack.files.forEach((f,i)=>deliver(f, f.mime ? parts[i] : parts[i].slice()));
  }

  async function worker(queue) {
    while (queue.length && !failed) {
      const asset = queue.shift();
      for (let attempt = 0; !failed; attempt++) {
        try {
          const bytes = await download(asset, attempt);
          if (asset.files) await unpackFiles(asset,bytes);
          else deliver(asset,bytes);
          progress(asset,asset.size);
          break;
        } catch (err) {
          if (attempt >= 2 || failed){resume.delete(asset);throw err}
          const retryPack=attempt===0&&lechMirror&&(resume.has(asset)||err.temporary||
            err.name==='AbortError'||err.name==='TypeError');
          if (asset.files && !retryPack) {
            // A stale CDN pack must never prevent an individual asset retry.
            let counted = asset.received || 0;
            for (const file of asset.files) {
              file.received = Math.min(counted,file.size);
              counted -= file.received;
            }
            queue.unshift(...asset.files.filter(f=>pending.has(f.id)));
            console.warn('切换为逐项载入',asset.path);
            break;
          }
          retrying.add(asset.id);
          progress(asset, 0, true);
          await new Promise(resolve=>setTimeout(resolve,attempt===0&&lechMirror?80:500*(attempt+1)));
        }
      }
      retrying.delete(asset.id);
      progress(asset, asset.received || 0, true);
    }
  }

  // A failed preload may be reused by the next script element. Give a retry
  // a fresh URL but keep the same integrity check. Never replay an executed script.
  async function loadScript(file) {
    for (let attempt=0; !failed; attempt++) {
      try {
        return await insertScript(file,attempt);
      } catch (err) {
        if (attempt===2 || failed) throw err;
        await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
      }
    }
  }

  function insertScript(file,attempt) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const url = new URL(file.path,location.href);
      if (attempt) url.searchParams.set('retry',attempt);
      script.src = url.href;
      script.integrity = file.integrity;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(Error('载入失败 ' + file.path));
      };
      document.head.append(script);
    });
  }

  async function packet(asset,type,activity){
    let bytes;
    for(let attempt=0;!bytes;attempt++){
      try{bytes=await download(asset,attempt,activity)}
      catch(error){
        if(failed||attempt===2||attempt&&!lechMirror&&error.name==='AbortError')throw error;
      }
    }
    const size=new DataView(bytes.buffer).getUint32(0,true);
    const stream=new Blob([bytes.subarray(4,4+size)]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data=decodeTrailHeader(new Uint8Array(await new Response(stream).arrayBuffer()));
    let at=4+size;
    data.images=Object.fromEntries(data.images.map(([name,n])=>{
      const start=at;at+=n;
      return [name,new Blob([bytes.subarray(start,at)],{type})];
    }));
    if(at!==bytes.length)throw Error('雪路数据不完整');
    return data;
  }

  async function startWalk(beginTransfer) {
    const core = manifest.scripts.find(file => file.path.startsWith('src/three.min.js?'));
    const library = loadScript(core);
    if (firstLight && window.walkGround && window.mountSnowWalk) {
      try {
        const {format}=await firstLight.selected;
        entrance=[manifest.walk,manifest.grove,manifest.pines,...manifest.horizon[format]];
        // A single late packet must not bring the large world downloads
        // forward while the other four packets are still flowing.
        let idle,settled=false;
        const activity=()=>{
          if(settled||failed)return;
          clearTimeout(idle);
          idle=setTimeout(beginTransfer,lechMirror?5500:2900);
        };
        const start=firstLight.queued.then(activity);
        const layers=entrance.map((file,i)=>start.then(()=>packet(file,i<3?'image/webp':'image/'+format,activity)));
        const packets=Promise.all(layers);
        const stop=()=>{settled=true;clearTimeout(idle)};
        packets.then(stop,stop);
        await library;
        // A stalled exposure must never hold a complete 3D scene hostage.
        await Promise.race([firstLight.ready,packets.then(()=>new Promise(ok=>setTimeout(ok,200)))]);
        if(failed)return;
        if(firstLight.image)window.snowWalk=window.mountSnowWalk(manifest.trail);
        else firstLight.release();
        const data=await layers[0];
        packets.then(([,,pines])=>{if(!failed)beginTransfer(pines.models['pine-ice'])},()=>{});
        const scene=window.snowWalk||window.mountSnowWalk(manifest.trail);
        try{await scene.enter(data,layers)}
        catch(error){
          // A hidden fallback may already own keyboard and pointer handlers.
          // A visible lookout can still accept input until the final handoff.
          if(!window.snowWalk)scene.reveal(true);
          throw error;
        }
        if(failed){scene.reveal(true);root.hidden=false;return}
        window.snowWalk=scene;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!window.snowWalk) return;
          performance.mark('lech-walk');
          window.walkReady = true;
        }));
      } catch (error) {
        console.warn('快速步行区未能载入，将继续打开完整雪谷。', error);
      }
    }
    await library;
    if(failed)throw Error('下载已停止');
  }

  async function start() {
    if (location.protocol === 'file:') throw Error('需要 HTTP 服务');
    // Check WebGL before requesting the large scene. Release the probe immediately.
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) {
      unsupported = true;
      throw Error('WebGL 2 不可用');
    }
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    const scripts = manifest.scripts.filter(file => !file.path.startsWith('src/three.min.js?'));
    let streaming;
    const begin=ice=>{if(!failed)streaming??=stream(scripts,ice).catch(failure)};
    await startWalk(begin);
    begin();
    await Promise.all([loadSceneScripts(scripts),streaming]);
  }

  async function stream(scripts,ice) {
    // When the entrance didn't stall, it already supplied every byte of the
    // original snow mesh. Skip a second request only on an exact digest match.
    if(ice&&globalThis.crypto?.subtle){
      const file=selected.find(item=>item.id===80);
      try{
        const bytes=restorePineSnow(ice);
        if(bytes.length!==file.size)throw Error('Pine snow size');
        await verify(file,bytes);
        if(failed)return;
        deliver(file,bytes);
        selected=selected.filter(item=>item!==file);total-=file.size;
      }catch{ /* Keep the standalone resource in the queue. */ }
    }
    // A fast first visit puts the shipped tables in the HTTP cache. A slow
    // visit computes the same tables while fetching the rest of the village.
    const transfer = performance.getEntriesByName(new URL(manifest.walk.path,location.href).href).at(-1);
    const useLocal = !transfer || (transfer.transferSize ? transfer.duration>165 : computedBefore!==false);
    const derive = firstLight && (rerouted||useLocal)
      && !new URLSearchParams(location.search).has('tables');
    if(derive){
      selected=selected.filter(item=>{
        if(item.id<84||item.id>91)return true;
        pending.get(item.id).resolve(null);pending.delete(item.id);
        total-=item.size;
        return false;
      });
    }
    // Preload requests do not execute the application until the walk is mounted.
    for (const file of scripts) {
      const hint = document.createElement('link');
      hint.rel = 'preload';
      hint.as = 'script';
      hint.href = file.path;
      hint.integrity = file.integrity;
      document.head.append(hint);
    }
    // Only two grids gate terrain construction. Surface imagery and models
    // stream independently while the terrain, paths and forest are built.
    const stageOf = id => {
      if (id===47||id===52||id>=84) return 0;
      if (id>=79&&id<=83) return 1;
      if (id===1||id===48) return 3;
      return 2;
    };
    const singles = new Map(selected.map(f=>[f.id,f]));
    const queue = [];
    for (const pack of manifest.packs || []) {
      const files = pack.ids.map(id=>singles.get(id));
      if (files.some(f=>!f)) continue;
      for (const file of files) singles.delete(file.id);
      queue.push({...pack, files, id:files[0].id});
    }
    queue.push(...singles.values());
    queue.sort((a,b)=>stageOf(a.id)-stageOf(b.id)||b.size-a.size);
    update();
    await Promise.all(Array.from({length: touch ? 3 : 4}, () => worker(queue)));
  }

  async function loadSceneScripts(scripts) {
    // All classic scripts share the original global lexical environment, in source order.
    // A classic script can load successfully yet throw during initialization.
    const onError = event => failure(event.error || Error(event.message));
    window.addEventListener('error', onError);
    try {
      for (const file of scripts) {
        if (failed) break;
        await loadScript(file);
      }
    } finally {
      window.removeEventListener('error', onError);
    }
  }

  start().catch(failure);
  function take(id) {
    const resource = assets.get(id);
    if (resource === undefined) throw Error('缺少场景资源 ' + id);
    assets.delete(id);
    return resource;
  }
  take.stage = (fraction,label) => {
    if (failed) throw Error('下载已停止');
    assembled = fraction;
    stage = label;
    update();
  };
  take.releaseURLs = releaseURLs;
  take.fail = failure;
  return take;
})();

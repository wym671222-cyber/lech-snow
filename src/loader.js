// Same-origin assets. Give each binary its own ArrayBuffer so typed views start at byte 0.
// Match the terrain resolution once, even if a pointer is attached mid-download.
const touch = matchMedia('(pointer:coarse)').matches;
const inlineResource = (() => {
  // Each consumer can wait for its own file while other requests are in flight.
  // Never keep a resolved promise here after its only consumer takes it.
  const assets = new Map(), pending = new Map(), urls = new Set();
  const transfers = new Set();
  const root = document.getElementById('wait');
  const manifest = JSON.parse(document.getElementById('files').textContent);
  const profile = touch ? 'touch' : 'desktop';
  const selected = manifest.assets.filter(item => !item.profile || item.profile === profile);
  const total = selected.reduce((n, item) => n + item.size, 0);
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
    arrival.stop();
    const info = root.querySelector('.stage');
    info.textContent = location.protocol === 'file:'
      ? '请通过网页链接或本地 HTTP 服务打开'
      : unsupported ? '需要 WebGL 2，请开启硬件加速或换用系统浏览器'
      : '雪谷未能完整载入，请重试或检查浏览器设置';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = location.protocol === 'file:' ? '打开在线版' : '重新载入';
    button.onclick = () => location.protocol === 'file:'
      ? location.assign(document.querySelector('link[rel="canonical"]').href) : location.reload();
    root.querySelector('button').replaceWith(button);
    window.snowWalk?.failure();
  }

  // Count each byte at most once, even if a partial file has to be retried.
  let lastDraw = 0;
  const retrying = new Set();
  function progress(asset, size, force = false) {
    if (failed || asset === manifest.walk) return;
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

  async function download(asset, attempt) {
    const controller = new AbortController();
    transfers.add(controller);
    // Time out stalled transfers. Do not penalize slow connections still making progress.
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), [25000, 45000, 90000][attempt]);
    };
    reset();
    try {
      const response = await fetch(asset.path, {signal: controller.signal, cache: attempt ? 'reload' : 'default'});
      if (!response.ok) throw Error(asset.path + ' HTTP ' + response.status);
      let bytes;
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        bytes = new Uint8Array(asset.size);
        let received = 0;
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          reset();
          if (received + value.length > bytes.length) {
            controller.abort();
            throw Error(asset.path + ' 长度不符');
          }
          bytes.set(value, received);
          received += value.length;
          progress(asset, received);
        }
        if (received !== asset.size) throw Error(asset.path + ' 数据不完整');
      } else {
        bytes = new Uint8Array(await response.arrayBuffer());
      }
      if (bytes.length !== asset.size) throw Error(asset.path + ' 数据不完整');
      await verify(asset, bytes);
      return bytes;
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
          if (attempt >= 2 || failed) throw err;
          if (asset.files) {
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
          await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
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

  async function startWalk() {
    const core = manifest.scripts.find(file => file.path.startsWith('src/three.min.js?'));
    const library = loadScript(core);
    const params = new URLSearchParams(location.search);
    if (!params.has('render') && !params.has('full') && typeof DecompressionStream==='function'
        && window.walkGround && window.mountSnowWalk) {
      try {
        const terrain = download(manifest.walk,0)
          .catch(()=>download(manifest.walk,1)).then(packet=>{
          const stream = new Blob([packet]).stream().pipeThrough(new DecompressionStream('gzip'));
          return new Response(stream).json();
        });
        const [data] = await Promise.all([terrain,library]);
        window.snowWalk = await window.mountSnowWalk(data);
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
    return manifest.scripts.filter(file => file !== core);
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
    const scripts = await startWalk();
    // Fetch the full game only after movement and collision are available.
    for (const file of scripts) {
      const hint = document.createElement('link');
      hint.rel = 'preload';
      hint.as = 'script';
      hint.href = file.path;
      hint.integrity = file.integrity;
      document.head.append(hint);
    }
    // The valley and local models gate terrain creation. Props and Rapier
    // aren't used until the terrain is built. Keep a few transfers in flight
    // during parsing, decompression, shader compilation and texture upload.
    const stageOf = id => {
      if ((id>=2&&id<=5)||id===52||id===53||id>=79) return 0;
      if (id===1||(id>=49&&id<=51)) return 2;
      return 1;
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
    await Promise.all([loadSceneScripts(scripts),
      ...Array.from({length: touch ? 3 : 4}, () => worker(queue))]);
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

// Same-origin assets. Give each binary its own ArrayBuffer so typed views start at byte 0.
// Match the terrain resolution once, even if a pointer is attached mid-download.
const touch = matchMedia('(pointer:coarse)').matches;
const inlineResource = (() => {
  const assets = new Map();
  const root = document.getElementById('wait');
  const manifest = JSON.parse(document.getElementById('files').textContent);
  const profile = touch ? 'touch' : 'desktop';
  const selected = manifest.assets.filter(item => !item.profile || item.profile === profile);
  const total = selected.reduce((n, item) => n + item.size, 0);
  let complete = 0;
  let failed = false;
  let unsupported = false;

  function failure(error) {
    if (failed) return;
    failed = true;
    window.albumError = String(error.message || error);
    console.error(error);
    arrival.stop();
    const info = root.querySelector('.stage');
    info.textContent = location.protocol === 'file:'
      ? '请通过网页链接或本地 HTTP 服务打开'
      : unsupported ? '需要 WebGL 2，请开启硬件加速或换用系统浏览器'
      : '雪谷未能完整载入，请检查网络后重试';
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
    if (asset === manifest.walk) return;
    const prior = asset.received || 0;
    if (size > prior) {
      complete += size - prior;
      asset.received = size;
    }
    const now = performance.now();
    if (failed || (!force && now - lastDraw < 140)) return;
    lastDraw = now;
    const label = retrying.size ? '正在重试' : '正在载入雪谷';
    arrival.phase(.70 * complete / total,
      label + ' · ' + (complete / 1e6).toFixed(1) + ' / ' + (total / 1e6).toFixed(1) + ' MB');
  }

  async function download(asset, attempt) {
    const controller = new AbortController();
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
      if (globalThis.crypto?.subtle) {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const hex = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
        if (hex !== asset.sha256) throw Error(asset.path + ' 校验失败');
      }
      return asset.mime ? URL.createObjectURL(new Blob([bytes], {type: asset.mime})) : bytes;
    } finally {
      clearTimeout(timer);
    }
  }

  async function worker(queue) {
    while (queue.length && !failed) {
      const asset = queue.shift();
      for (let attempt = 0; ; attempt++) {
        try {
          const content = await download(asset, attempt);
          assets.set(asset.id, content);
          break;
        } catch (err) {
          if (attempt >= 2 || failed) throw err;
          retrying.add(asset.id);
          progress(asset, 0, true);
          await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
        }
      }
      retrying.delete(asset.id);
      progress(asset, asset.size, true);
    }
  }

  function loadScript(file) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = file.path;
      script.integrity = file.integrity;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(Error('载入失败 ' + file.path));
      document.head.append(script);
    });
  }

  async function startWalk() {
    const core = manifest.scripts.find(file => file.path.startsWith('src/three.min.js?'));
    const library = loadScript(core).catch(() => loadScript(core));
    const params = new URLSearchParams(location.search);
    if (!params.has('render') && !params.has('full') && typeof DecompressionStream==='function'
        && window.walkGround && window.mountSnowWalk) {
      try {
        const [packet] = await Promise.all([download(manifest.walk, 0), library]);
        const stream = new Blob([packet]).stream().pipeThrough(new DecompressionStream('gzip'));
        const data = await new Response(stream).json();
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
    const queue = selected.sort((a, b) => b.size - a.size);
    arrival.phase(0, '正在连接雪谷');
    // Bound simultaneous transfers and decode buffers on slow and mobile networks.
    await Promise.all(Array.from({length: touch ? 3 : 4}, () => worker(queue)));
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
  return id => {
    const resource = assets.get(id);
    if (resource === undefined) throw Error('缺少场景资源 ' + id);
    // All IDs have a single call site. Keep image URLs valid for the page's lifetime.
    assets.delete(id);
    return resource;
  };
})();

// Same-origin assets. Give each binary its own ArrayBuffer so typed views start at byte 0.
const inlineResource = (() => {
  const assets = new Map();
  const root = document.getElementById('wait');
  const manifest = JSON.parse(document.getElementById('files').textContent);
  const total = manifest.assets.reduce((n, item) => n + item.size, 0);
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
  }

  async function download(asset) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(asset.path, {signal: controller.signal, cache: asset.retry ? 'reload' : 'default'});
      if (!response.ok) throw Error(asset.path + ' HTTP ' + response.status);
      const bytes = new Uint8Array(await response.arrayBuffer());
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
          const content = await download(asset);
          assets.set(asset.id, content);
          break;
        } catch (err) {
          if (attempt >= 2 || failed) throw err;
          asset.retry = true;
          await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
        }
      }
      if (!failed) {
        complete += asset.size;
        arrival.phase(.70 * complete / total,
          '正在载入雪谷 · ' + (complete / 1e6).toFixed(1) + ' / ' + (total / 1e6).toFixed(1) + ' MB');
      }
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

  async function start() {
    if (location.protocol === 'file:') throw Error('需要 HTTP 服务');
    // Check WebGL before requesting the large scene. Release the probe immediately.
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) {
      unsupported = true;
      throw Error('WebGL 2 不可用');
    }
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    const queue = manifest.assets.slice().sort((a, b) => b.size - a.size);
    arrival.phase(0, '正在连接雪谷');
    await Promise.all(Array.from({length: 6}, () => worker(queue)));
    // All classic scripts share the original global lexical environment, in source order.
    // A classic script can load successfully yet throw during initialization.
    const onError = event => failure(event.error || Error(event.message));
    window.addEventListener('error', onError);
    try {
      for (const file of manifest.scripts) {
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

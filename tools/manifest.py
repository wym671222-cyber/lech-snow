"""Refresh or verify the static site's preload links, file versions and integrity data."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def versioned(path):
    digest = hashlib.sha256((ROOT / path).read_bytes()).digest()
    sri = 'sha256-' + base64.b64encode(digest).decode('ascii')
    return f'{path}?v={digest.hex()[:12]}', sri


def refresh(html):
    tag = '<script type="application/json" id="files">'
    start = html.index(tag) + len(tag)
    end = html.index('</script>', start)
    manifest = json.loads(html[start:end])
    walk_path = 'assets/walk.bin'
    walk_bytes = (ROOT / walk_path).read_bytes()
    url, _ = versioned(walk_path)
    manifest['walk'] = dict(path=url, size=len(walk_bytes), sha256=hashlib.sha256(walk_bytes).hexdigest())
    preload = [f'<link rel="preload" as="fetch" crossorigin="anonymous" href="{url}">']
    for script in manifest['scripts']:
        url, sri = versioned(script['path'].split('?')[0])
        script.update(path=url, integrity=sri)
        if url.startswith('src/three.min.js'):
            preload.append(f'<link rel="preload" as="script" href="{url}" integrity="{sri}">')

    ids = []
    for item in manifest['assets']:
        path = item['path'].split('?')[0]
        data = (ROOT / path).read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        suffix = '' if digest[:10] in path else '?v=' + digest[:12]
        item.update(size=len(data), sha256=digest, path=path+suffix)
        ids.append(item['id'])
    referenced = []
    for file in (ROOT / 'src').glob('*.js'):
        referenced.extend(int(i) for i in re.findall(r'inlineResource\((\d+)\)', file.read_text(encoding='utf-8')))
    if sorted(ids) != sorted(referenced) or len(set(ids)) != len(ids):
        raise SystemExit('资源编号应与脚本中的引用一一对应')
    html = html[:start] + json.dumps(manifest, indent=2) + html[end:]
    first = html.index('<link rel="preload"')
    last = html.index('>', html.rindex('<link rel="preload"')) + 1
    html = html[:first] + '\n'.join(preload) + html[last:]
    for name in ['walk-ground', 'walk', 'loader']:
        path = f'src/{name}.js'
        url, _ = versioned(path)
        html = re.sub(re.escape(path) + r'\?v=[a-f0-9]+', url, html)
    return html


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify only')
    options = parser.parse_args()
    index = ROOT / 'index.html'
    old = index.read_text(encoding='utf-8')
    new = refresh(old)
    if old != new:
        if options.check:
            raise SystemExit('入口清单过期，请运行 python3 tools/manifest.py')
        index.write_text(new, encoding='utf-8')
        print('已更新入口清单')
    else:
        print('文件、引用和校验值一致')

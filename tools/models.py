"""Build lossless delivery copies of the district and the active CC0 model parts."""
import json
import struct
import zlib

SOURCES = {
    81: ('spruce', 'spruce-66fe11a392.bin'),
    82: ('pine', 'pine-7d6261a60e.bin'),
    83: ('rail', 'fence-6bc92e398b.bin'),
}


def compile_model(root, key):
    """Keep materials in draw order. Reuse procedural spruce parts and pine powder."""
    name, src = SOURCES[key]
    glb = zlib.decompress((root / 'assets' / src).read_bytes())
    if glb[:4] != b'glTF' or glb[16:20] != b'JSON':
        raise ValueError(f'Unexpected GLB header in {src}')
    start = 20 + struct.unpack_from('<I', glb, 12)[0]
    data = json.loads(glb[20:start])
    binary = glb[start+8:]
    body = bytearray()
    header = dict(images=[], parts=[])

    def write(source):
        body.extend(b'\0' * (-len(body) % 4))
        at = len(body)
        body.extend(source)
        return at

    def region(k):
        view = data['bufferViews'][k]
        at = view.get('byteOffset', 0)
        return binary[at:at+view['byteLength']]

    for image in data['images']:
        raw = region(image['bufferView'])
        header['images'].append([write(raw), len(raw), image['mimeType']])

    def texture(value):
        return data['textures'][value['index']]['source'] if value else None

    def attr(index):
        a = data['accessors'][index]
        width = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]
        stride = width * {5123: 2, 5125: 4, 5126: 4}[a['componentType']]
        view = data['bufferViews'][a['bufferView']]
        if view.get('byteStride', stride) != stride or 'sparse' in a:
            raise ValueError(f'Unexpected accessor in {src}')
        start = a.get('byteOffset', 0)
        length = stride * a['count']
        buf = region(a['bufferView'])[start:start+length]
        if len(buf) != length:
            raise ValueError(f'Truncated buffer in {src}')
        # Transpose index bytes only. Keep interleaved floats exactly as supplied.
        planes = b''.join(buf[i::stride] for i in range(stride)) if width == 1 else buf
        return [write(planes), a['count'], a['componentType'], width]

    for mesh in data['meshes']:
        tag = mesh.get('name', name)
        generated = (name == 'spruce' and tag in ('branches', 'needles', 'snow')
                     or name == 'pine' and tag == 'snow')
        for primitive in mesh['primitives']:
            mat = data['materials'][primitive['material']]
            pbr = mat['pbrMetallicRoughness']
            part = dict(tag=tag, base=pbr.get('baseColorFactor', [1, 1, 1, 1]),
                        color=texture(pbr.get('baseColorTexture')), normal=texture(mat.get('normalTexture')),
                        orm=texture(pbr.get('metallicRoughnessTexture')))
            if not generated:
                part['attributes'] = {k: attr(n) for k, n in primitive['attributes'].items()}
                part['index'] = attr(primitive['indices'])
            header['parts'].append(part)
    meta = json.dumps(header, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    raw = struct.pack('<I', len(meta)) + meta + body
    return struct.pack('<I', len(raw)) + zlib.compress(raw, 9)


def compile_district(root):
    """Delta-code like components and like corners of consecutive triangles."""
    from array import array
    import sys
    if sys.byteorder != 'little':
        raise ValueError('This release builder requires a little-endian host')
    source = (root / 'assets/district-fca98a58d2.bin').read_bytes()
    scene = (root / 'src/terrain.js').read_text(encoding='utf-8').split('window.LECH=', 1)[1]
    info, _ = json.JSONDecoder().raw_decode(scene.split('"pack":', 1)[1])
    if zlib.adler32(source) != info['check']:
        raise ValueError('District source mismatch')
    meta, _ = json.JSONDecoder().raw_decode(scene.split('"meta":', 1)[1])
    data = bytearray(zlib.decompress(source))
    for part in meta['parts']:
        for key, count, fmt, channels, step in (
                ('o', 'n', 'H', 3, 1), ('ou', 'n', 'H', 2, 1),
                ('oc', 'n', 'B', 4, 1), ('oi', 'm', 'I', 1, 3)):
            n = part[count]
            size = array(fmt).itemsize
            sign = 1 << (size * 8 - 1)
            mask = sign * 2 - 1
            for channel in range(channels):
                at = part[key] + channel * n * size
                component = bytearray(size * n)
                for j in range(size):
                    component[j::size] = data[at+j*n:at+(j+1)*n]
                current = array(fmt, component)
                prior = array(fmt, [0]*step) + current
                deltas = (((a - b + sign) & mask) - sign for a, b in zip(current, prior))
                encoded = array(fmt, ((d << 1) ^ (d >> 31) for d in deltas)).tobytes()
                for j in range(size):
                    data[at+j*n:at+(j+1)*n] = encoded[j::size]
    return zlib.compress(data, 9)

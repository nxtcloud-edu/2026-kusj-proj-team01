"""Add a uniform scene wrapper to the existing grounded cart without remeshing."""
import json
import struct
from pathlib import Path
root = Path(__file__).resolve().parents[2] / 'dist/assets/obstacles'
source = root / 'book-cart.glb'
output = root / 'book-cart-scaled.glb'
if output.exists():
    raise SystemExit('Output already exists')
data = source.read_bytes()
magic, version, length, n, kind = struct.unpack_from('<4sIII4s', data)
if (magic, version, length, kind) != (b'glTF', 2, len(data), b'JSON'):
    raise SystemExit('Invalid GLB')
doc = json.loads(data[20:20+n])
scene = doc['scenes'][doc.get('scene', 0)]
scale = 1.20 / 2.185
doc['nodes'].append({'name': 'Game_Scale', 'children': scene['nodes'], 'scale': [scale]*3})
scene['nodes'] = [len(doc['nodes'])-1]
meta = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
meta += b' ' * (-len(meta) % 4)
binary = data[20+n:]
result = struct.pack('<4sII', b'glTF', 2, 20 + len(meta) + len(binary)) + struct.pack('<I4s', len(meta), b'JSON') + meta + binary
with output.open('xb') as file:
    file.write(result)
print(f'{output}: uniform scale {scale:.6f}, original mesh unchanged')

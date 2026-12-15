"""Prepare static, grounded preview copies of the two supplied Meshy GLBs."""
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOWNLOADS = Path.home() / 'Downloads'
OUT = ROOT / 'dist/assets/obstacles'
MODELS = [
    ('Meshy_AI_student_riding_bicycle_20261214_image-to-3d-texture.glb', 'bicycle-student.glb', 2.15),
    ('Meshy_AI_student_riding_kick_scooter_20261214_image-to-3d-texture.glb', 'scooter-student.glb', 2.65),
]

for filename, output, height in MODELS:
    data = (DOWNLOADS / filename).read_bytes()
    magic, version, length, json_length, kind = struct.unpack_from('<4sIII4s', data)
    if (magic, version, length, kind) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError(f'Invalid GLB: {filename}')
    doc = json.loads(data[20:20 + json_length])
    identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
    if len(doc['nodes']) != 1 or doc['nodes'][0].get('mesh') is None or any(k in doc['nodes'][0] for k in ('translation', 'rotation', 'scale')) or doc['nodes'][0].get('matrix', identity) != identity:
        raise ValueError(f'Unexpected source transform; inspect manually: {filename}')
    mesh = doc['meshes'][doc['nodes'][0]['mesh']]
    positions = [doc['accessors'][p['attributes']['POSITION']] for p in mesh['primitives']]
    low = [min(a['min'][i] for a in positions) for i in range(3)]
    high = [max(a['max'][i] for a in positions) for i in range(3)]
    scale = height / (high[1] - low[1])
    offset = [-(low[0] + high[0]) * scale / 2, -low[1] * scale, -(low[2] + high[2]) * scale / 2]
    root = {'name': 'Grounded_Static_Preview', 'children': doc['scenes'][doc.get('scene', 0)]['nodes'],
            'translation': offset, 'scale': [scale] * 3}
    doc['scenes'][doc.get('scene', 0)]['nodes'] = [len(doc['nodes'])]
    doc['nodes'].append(root)
    metadata = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    metadata += b' ' * (-len(metadata) % 4)
    remainder = data[20 + json_length:]
    result = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(metadata) + len(remainder)) + struct.pack('<I4s', len(metadata), b'JSON') + metadata + remainder
    (OUT / output).write_bytes(result)
    triangles = sum((doc['accessors'][p['indices']]['count'] if 'indices' in p else doc['accessors'][p['attributes']['POSITION']]['count']) // 3 for p in mesh['primitives'])
    print(f'{output}: height={height:.2f}m, triangles={triangles:,}, bytes={len(result):,}, embedded images={len(doc.get("images", []))}')

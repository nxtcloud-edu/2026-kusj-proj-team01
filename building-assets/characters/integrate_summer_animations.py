"""Add the spring student's clips to the existing summer Running test GLB."""
import copy
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEST = ROOT / 'test-artifacts/seasonal-running-test-20261215'
BASE = TEST / 'summer-spring-running.glb'
OUTPUT = TEST / 'summer-spring-all-animations.glb'
SOURCES = [
    (ROOT / 'dist/assets/characters/student-1024.glb',
     ('Walking', 'Jump_Over_Obstacle_2', 'Hit_in_Back_While_Running')),
    (ROOT / 'dist/assets/characters/student-slide.glb', ('slide_right',)),
]


def read_glb(path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from('<4sII', data)
    if (magic, version, length) != (b'glTF', 2, len(data)):
        raise ValueError(f'Invalid GLB: {path}')
    json_len, json_type = struct.unpack_from('<I4s', data, 12)
    if json_type != b'JSON':
        raise ValueError('Missing JSON chunk')
    document = json.loads(data[20:20 + json_len])
    offset = 20 + json_len
    bin_len, bin_type = struct.unpack_from('<I4s', data, offset)
    if bin_type != b'BIN\x00' or offset + 8 + bin_len != len(data):
        raise ValueError('Expected one binary chunk')
    return document, data[offset + 8:offset + 8 + bin_len]


doc, base_bin = read_glb(BASE)
binary = bytearray(base_bin)
names = [node.get('name') for node in doc['nodes']]
if len(set(names)) != len(names):
    raise ValueError('Destination node names must be unique')
node_by_name = {name: i for i, name in enumerate(names)}
run_before = copy.deepcopy(next(a for a in doc['animations'] if a['name'] == 'Running'))

for path, wanted in SOURCES:
    source, data = read_glb(path)
    if len(source['buffers']) != 1 or source['buffers'][0].get('uri'):
        raise ValueError(f'Expected embedded buffer: {path}')
    while len(binary) % 4:
        binary.append(0)
    bin_offset = len(binary)
    binary.extend(data)
    view_offset = len(doc['bufferViews'])
    for view in source['bufferViews']:
        view = copy.deepcopy(view)
        if view['buffer'] != 0 or 'extensions' in view:
            raise ValueError('Unsupported buffer view')
        view['byteOffset'] = view.get('byteOffset', 0) + bin_offset
        doc['bufferViews'].append(view)
    accessor_offset = len(doc['accessors'])
    for accessor in source['accessors']:
        accessor = copy.deepcopy(accessor)
        if 'sparse' in accessor or 'bufferView' not in accessor:
            raise ValueError('Unsupported accessor')
        accessor['bufferView'] += view_offset
        doc['accessors'].append(accessor)
    selected = [a for a in source['animations'] if a.get('name') in wanted]
    if {a['name'] for a in selected} != set(wanted):
        raise ValueError(f'Missing animations in {path}')
    for animation in selected:
        animation = copy.deepcopy(animation)
        for sampler in animation['samplers']:
            sampler['input'] += accessor_offset
            sampler['output'] += accessor_offset
        for channel in animation['channels']:
            target = channel['target']
            target['node'] = node_by_name[source['nodes'][target['node']]['name']]
        doc['animations'] = [a for a in doc['animations'] if a.get('name') != animation['name']]
        doc['animations'].append(animation)

assert next(a for a in doc['animations'] if a['name'] == 'Running') == run_before
assert binary[:len(base_bin)] == base_bin
doc['buffers'][0]['byteLength'] = len(binary)
while len(binary) % 4:
    binary.append(0)
metadata = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
metadata += b' ' * (-len(metadata) % 4)
length = 12 + 8 + len(metadata) + 8 + len(binary)
OUTPUT.write_bytes(struct.pack('<4sII', b'glTF', 2, length)
                   + struct.pack('<I4s', len(metadata), b'JSON') + metadata
                   + struct.pack('<I4s', len(binary), b'BIN\x00') + binary)
print(f'Wrote {OUTPUT}: {", ".join(a["name"] for a in doc["animations"])}')

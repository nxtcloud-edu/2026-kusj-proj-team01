"""Copy compatible GLB animation tracks without retargeting.

Example (PowerShell, from the repository root):
  python building-assets/characters/integrate_student_animations.py `
    --source dist/assets/characters/student-1024.glb `
    --slide-source dist/assets/characters/student-slide.glb `
    --target path/to/rigged.glb --output path/to/new.glb

Clip data is unchanged: the game's existing loader supplies scale and in-place
handling. The output must be a new file; inputs are never overwritten.
"""
import argparse
import copy
import json
import struct
import sys
from pathlib import Path


class CompatibilityError(ValueError):
    pass


def load_glb(path):
    data = path.read_bytes()
    if len(data) < 28:
        raise CompatibilityError(f'{path}: truncated GLB')
    magic, version, length = struct.unpack_from('<4sII', data)
    json_length, json_type = struct.unpack_from('<I4s', data, 12)
    if magic != b'glTF' or version != 2 or length != len(data) or json_type != b'JSON':
        raise CompatibilityError(f'{path}: expected a glTF 2.0 GLB')
    offset = 20 + json_length
    if offset + 8 > len(data):
        raise CompatibilityError(f'{path}: missing binary chunk')
    doc = json.loads(data[20:offset])
    bin_length, bin_type = struct.unpack_from('<I4s', data, offset)
    binary = data[offset + 8:]
    if bin_type != b'BIN\x00' or len(binary) != bin_length:
        raise CompatibilityError(f'{path}: expected one embedded binary chunk')
    if len(doc.get('buffers', [])) != 1 or doc['buffers'][0].get('uri'):
        raise CompatibilityError(f'{path}: external or multiple buffers are unsupported')
    if doc.get('extensionsRequired'):
        raise CompatibilityError(f'{path}: required extensions need manual review: {doc["extensionsRequired"]}')
    return doc, binary


def parents(doc):
    result = {}
    for parent, node in enumerate(doc['nodes']):
        for child in node.get('children', []):
            if child in result:
                raise CompatibilityError('Node has multiple parents')
            result[child] = parent
    return result


def joint_names(doc):
    joints = {index for skin in doc.get('skins', []) for index in skin['joints']}
    if not joints:
        raise CompatibilityError('Target model has no skin joints')
    names = [doc['nodes'][i].get('name') for i in joints]
    if not all(names) or len(names) != len(set(names)):
        raise CompatibilityError('Target joints must have unique names')
    return {doc['nodes'][i]['name']: i for i in joints}


def clip_by_name(doc, name):
    matches = [a for a in doc.get('animations', []) if a.get('name') == name]
    if len(matches) != 1:
        raise CompatibilityError(f'Expected exactly one animation named {name!r}')
    return matches[0]


def check_compatibility(source, clips, target, target_joints):
    source_parents, target_parents = parents(source), parents(target)
    source_joints = {i for skin in source.get('skins', []) for i in skin['joints']}
    animated = {ch['target']['node'] for clip in clips for ch in clip['channels']}
    relevant = source_joints | animated
    names = [source['nodes'][i].get('name') for i in relevant]
    if not all(names) or len(names) != len(set(names)):
        raise CompatibilityError('Source joints and animation targets must have unique names')
    if source_joints:
        source_names = {source['nodes'][i]['name'] for i in source_joints}
        if source_names != set(target_joints):
            raise CompatibilityError(f'Joint mismatch: missing={sorted(source_names - set(target_joints))}, extra={sorted(set(target_joints) - source_names)}')
    for index in relevant:
        name = source['nodes'][index]['name']
        if name not in target_joints:
            raise CompatibilityError(f'Animation target or joint missing in target skin: {name}')
        sp = source_parents.get(index)
        tp = target_parents.get(target_joints[name])
        source_parent = source['nodes'][sp].get('name') if sp is not None else None
        target_parent = target['nodes'][tp].get('name') if tp is not None else None
        source_parent_joint = source_parent if source_parent in target_joints else None
        target_parent_joint = target_parent if target_parent in target_joints else None
        if source_parent_joint != target_parent_joint:
            raise CompatibilityError(f'Joint parent mismatch for {name}: {source_parent_joint!r} vs {target_parent_joint!r}')
    for clip in clips:
        for channel in clip['channels']:
            if channel['target'].get('path') not in ('translation', 'rotation', 'scale'):
                raise CompatibilityError(f'{clip["name"]}: unsupported animation channel')
        if clip['name'] != 'slide_right' and not any(
            source['nodes'][c['target']['node']]['name'].endswith('Hips') and
            c['target']['path'] == 'translation' for c in clip['channels']
        ):
            raise CompatibilityError(f'{clip["name"]}: missing Hips translation required by game loader')


def align_origin(doc, target_joints):
    scene_index = doc.get('scene', 0)
    roots = doc['scenes'][scene_index].get('nodes', [])
    if len(roots) != 1:
        raise CompatibilityError('Origin alignment requires exactly one scene root')
    root_index = roots[0]
    root = doc['nodes'][root_index]
    if root_index in target_joints.values():
        raise CompatibilityError('Scene root is a skin joint; cannot safely remove placement')
    if any(c['target'].get('node') == root_index for a in doc.get('animations', []) for c in a['channels']):
        raise CompatibilityError('Scene root is animated; cannot safely remove placement')
    reachable, pending = set(), [root_index]
    while pending:
        node = pending.pop()
        if node in reachable:
            raise CompatibilityError('Invalid cyclic node hierarchy')
        reachable.add(node)
        pending.extend(doc['nodes'][node].get('children', []))
    if not set(target_joints.values()).issubset(reachable):
        raise CompatibilityError('Not all skin joints are under the scene root')
    if 'matrix' in root:
        if any(key in root for key in ('translation', 'rotation', 'scale')):
            raise CompatibilityError('Scene root has both matrix and TRS')
        root['matrix'][12] = root['matrix'][14] = 0
    elif 'translation' in root:
        root['translation'][0] = root['translation'][2] = 0


def append_clips(target, binary, source, source_binary, clips, target_joints):
    binary.extend(b'\0' * (-len(binary) % 4))
    bin_offset = len(binary)
    binary.extend(source_binary)
    accessors, views = {}, {}
    def copy_accessor(index):
        if index in accessors:
            return accessors[index]
        accessor = copy.deepcopy(source['accessors'][index])
        if 'sparse' in accessor or 'bufferView' not in accessor or 'extensions' in accessor:
            raise CompatibilityError('Unsupported animation accessor')
        view_index = accessor['bufferView']
        if view_index not in views:
            view = copy.deepcopy(source['bufferViews'][view_index])
            if view.get('buffer') != 0 or 'extensions' in view:
                raise CompatibilityError('Unsupported animation buffer view')
            view['byteOffset'] = view.get('byteOffset', 0) + bin_offset
            views[view_index] = len(target.setdefault('bufferViews', []))
            target['bufferViews'].append(view)
        accessor['bufferView'] = views[view_index]
        accessors[index] = len(target.setdefault('accessors', []))
        target['accessors'].append(accessor)
        return accessors[index]
    for original in clips:
        clip = copy.deepcopy(original)
        for sampler in clip['samplers']:
            sampler['input'] = copy_accessor(sampler['input'])
            sampler['output'] = copy_accessor(sampler['output'])
        for channel in clip['channels']:
            name = source['nodes'][channel['target']['node']]['name']
            channel['target']['node'] = target_joints[name]
        target['animations'].append(clip)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--source', required=True, type=Path, help='GLB with Running, Walking, Jump and Hit')
    parser.add_argument('--target', required=True, type=Path, help='new rigged model GLB')
    parser.add_argument('--slide-source', type=Path, help='GLB with slide_right (defaults to --source)')
    parser.add_argument('--output', required=True, type=Path, help='new output GLB; cannot already exist')
    parser.add_argument('--jump-name', default='Jump_Over_Obstacle_2', help='exact game clip name in source')
    parser.add_argument('--hit-name', default='Hit_in_Back_While_Running', help='exact game clip name in source')
    args = parser.parse_args()
    slide_path = args.slide_source or args.source
    if args.output.resolve() in {p.resolve() for p in (args.source, args.target, slide_path)} or args.output.exists():
        raise CompatibilityError('Output must be a new file distinct from every input')
    source, source_binary = load_glb(args.source)
    slide, slide_binary = (source, source_binary) if slide_path.resolve() == args.source.resolve() else load_glb(slide_path)
    target, target_binary = load_glb(args.target)
    clips = [clip_by_name(source, name) for name in ('Running', 'Walking', args.jump_name, args.hit_name)]
    slide_clip = clip_by_name(slide, 'slide_right')
    target_joints = joint_names(target)
    check_compatibility(source, clips, target, target_joints)
    check_compatibility(slide, [slide_clip], target, target_joints)
    align_origin(target, target_joints)
    target['animations'] = []
    binary = bytearray(target_binary)
    append_clips(target, binary, source, source_binary, clips, target_joints)
    append_clips(target, binary, slide, slide_binary, [slide_clip], target_joints)
    target['buffers'][0]['byteLength'] = len(binary)
    binary.extend(b'\0' * (-len(binary) % 4))
    metadata = json.dumps(target, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    metadata += b' ' * (-len(metadata) % 4)
    length = 12 + 8 + len(metadata) + 8 + len(binary)
    output = (struct.pack('<4sII', b'glTF', 2, length) + struct.pack('<I4s', len(metadata), b'JSON') + metadata
              + struct.pack('<I4s', len(binary), b'BIN\x00') + binary)
    with args.output.open('xb') as file:
        file.write(output)
    print(f'Created {args.output}: {", ".join(a["name"] for a in target["animations"])}')
    print('Game loader applies character scale and in-place movement; animation tracks were not modified.')


if __name__ == '__main__':
    try:
        main()
    except (CompatibilityError, OSError, ValueError, KeyError, IndexError, struct.error) as error:
        print(f'WARNING: {error}. No compatible output was generated.', file=sys.stderr)
        sys.exit(1)

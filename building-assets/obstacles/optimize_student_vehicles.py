"""Run with Blender --background --python this_file -- INPUT OUTPUT HEIGHT TRIANGLES.

Creates a new static GLB, retaining UVs and materials while reducing geometry and
embedded images. The source GLB is never changed. Target triangle counts are
approximate; inspect fine parts and the contact pose before use.
"""
import bpy
import sys
from pathlib import Path
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
if len(args) != 4:
    raise SystemExit('Expected INPUT OUTPUT HEIGHT TRIANGLES after --')
source, output = Path(args[0]).resolve(), Path(args[1]).resolve()
height, target = float(args[2]), int(args[3])
if source == output or output.exists():
    raise SystemExit('Output must be a new file; original files are not overwritten')
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source))
meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
if not meshes:
    raise SystemExit('No mesh found')
def triangle_count():
    return sum(sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons) for obj in meshes)
before = triangle_count()
ratio = min(1, target / before)
print(f'INPUT triangles={before} decimate_ratio={ratio:.8f}', flush=True)
for obj in meshes:
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new('Geometry reduction', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'; mod.ratio = ratio; mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)
for img in bpy.data.images:
    if img.source != 'FILE' or max(img.size) <= 2048:
        continue
    w, h = img.size
    factor = 2048 / max(w, h)
    img.scale(max(1, round(w * factor)), max(1, round(h * factor)))
    img.file_format = 'JPEG'
    img.pack()
    print(f'TEXTURE {img.name}: {w}x{h} -> {img.size[0]}x{img.size[1]}', flush=True)
bpy.context.view_layer.update()
points = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
scale = height / (high.z - low.z)
roots = [obj for obj in bpy.context.scene.objects if obj.parent is None]
root = bpy.data.objects.new('Grounded_Static_Optimized', None); bpy.context.scene.collection.objects.link(root)
for obj in roots: obj.parent = root
root.scale = (scale, scale, scale)
root.location = (-(low.x + high.x) * scale / 2, -(low.y + high.y) * scale / 2, -low.z * scale)
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_animations=False,
                          export_image_format='JPEG', export_jpeg_quality=90, export_image_quality=90)
print(f'OUTPUT triangles={triangle_count()} height={height} bytes={output.stat().st_size}', flush=True)

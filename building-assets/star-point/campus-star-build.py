import bpy, bmesh, math, os, sys
from mathutils import Vector
root, render_path = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
points = [Vector((math.cos(math.pi / 2 + i * math.pi / 5), math.sin(math.pi / 2 + i * math.pi / 5))) * (.54 if i % 2 == 0 else .295) for i in range(10)]
outline = []
for i, point in enumerate(points):
    trim = .22 if i % 2 == 0 else .19
    a = point.lerp(points[(i - 1) % 10], trim)
    b = point.lerp(points[(i + 1) % 10], trim)
    for j in range(5):
        t = j / 4
        outline.append((1 - t)**2 * a + 2 * t * (1 - t) * point + t*t * b)

rings = [(0.73, -.135), (.91, -.099), (.985, -.056), (1, 0), (.985, .056), (.91, .099), (.73, .135)]
n = len(outline)
verts = [(p.x * scale, depth, p.y * scale) for scale, depth in rings for p in outline]
verts.extend([(0, -.195, 0), (0, .195, 0)])
faces, colors = [], []
# The beveled rim uses a warm gold band around the paler center facets.
palette = ['FFEAA0','FFDE7D','FFF3BC','F9CB66','FFE89A','F5BF54','FFF0AA','EFB34E','FFE28C','F9CD6C']
def shade(segment):
    i = segment // 5
    return palette[(i - (segment % 5 < 2)) % len(palette)]
for layer in range(len(rings) - 1):
    for i in range(n):
        j = (i + 1) % n
        faces.append((layer*n+i, layer*n+j, (layer+1)*n+j, (layer+1)*n+i))
        colors.append(shade(i) if layer in (0, 5) else ('FFE39A' if layer in (1, 4) else 'EEB952'))
for side in (0, 1):
    edge = 0 if side == 0 else (len(rings)-1)*n
    center = len(rings)*n + side
    for i in range(n):
        faces.append((center, edge+i, edge+(i+1)%n))
        colors.append(shade(i))

mesh = bpy.data.meshes.new('Rounded five-point geometry')
mesh.from_pydata(verts, [], faces)
mesh.update()
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.to_mesh(mesh)
bm.free()
mesh.update()
obj = bpy.data.objects.new('Gold star point', mesh)
bpy.context.collection.objects.link(obj)
paint = mesh.color_attributes.new(name='Gold facets', type='BYTE_COLOR', domain='CORNER')
for poly, color in zip(mesh.polygons, colors):
    rgba = tuple(int(color[i:i+2], 16)/255 for i in (0, 2, 4)) + (1,)
    for loop in poly.loop_indices:
        paint.data[loop].color_srgb = rgba
mesh.color_attributes.active_color = paint
mat = bpy.data.materials.new('Pastel gold')
mat.use_nodes = True
mat.use_backface_culling = True
nodes = mat.node_tree.nodes
shader = nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .35
shader.inputs['Metallic'].default_value = .12
attr = nodes.new('ShaderNodeVertexColor')
attr.layer_name = paint.name
mat.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])
mesh.materials.append(mat)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
mesh.calc_loop_triangles()
print('TRIANGLES', len(mesh.loop_triangles), 'BOUNDS', tuple(obj.dimensions), flush=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'building-assets', 'star-point.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(root, 'dist', 'assets', 'collectibles', 'star-point.glb'), export_format='GLB', use_selection=True, export_vertex_color='MATERIAL')
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 800
scene.render.resolution_y = 800
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
world = bpy.data.worlds.new('Studio environment')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .28
def aim(obj, target=(0, 0, 0)):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z', 'Y').to_euler()
for loc, power, size in [((-2,-3,4),230,3),((3,-2,1),115,2.5),((0,3,3),240,2.5)]:
    light = bpy.data.lights.new('Softbox', 'AREA')
    light.energy, light.size = power, size
    fixture = bpy.data.objects.new('Softbox', light)
    scene.collection.objects.link(fixture)
    fixture.location = loc
    aim(fixture)
camera = bpy.data.cameras.new('Product camera')
cam = bpy.data.objects.new('Product camera', camera)
scene.collection.objects.link(cam)
camera.type = 'ORTHO'
camera.ortho_scale = 1.32
scene.camera = cam
for side, loc in [('front', (.54,-3,.39)), ('back', (-.85,3,.5))]:
    cam.location = loc
    aim(cam)
    scene.render.filepath = os.path.join(render_path, 'campus-star-'+side+'.png')
    bpy.ops.render.render(write_still=True)

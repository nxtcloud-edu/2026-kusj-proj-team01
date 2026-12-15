"""Build a pastel three-shelf book cart and four standalone preview renders."""
import bpy, math, shutil
from pathlib import Path
from mathutils import Vector
ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
OUT = ROOT / 'test-artifacts/phase4b-book-cart'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)

def material(name, color):
    def linear(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    m=bpy.data.materials.new(name); m.diffuse_color=tuple(linear(color[i:i+2]) for i in (0,2,4))+(1,); m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF'); node.inputs['Base Color'].default_value=m.diffuse_color; node.inputs['Roughness'].default_value=.8
    return m
sage=material('Sage #829D8C','829D8C'); ivory=material('Ivory #E9DCC6','E9DCC6'); coral=material('Coral #D99589','D99589'); charcoal=material('Charcoal #42464B','42464B')
paper=material('Cream pages','F5ECDD'); blue=material('Pastel blue','9EB2C4'); lavender=material('Pastel lavender','B8A8BE'); mint=material('Muted green','9DB6A3'); peach=material('Peach','D6B7A7'); metal=material('Wheel hubs','CFC9BC'); ink=material('Binder clip','55535A')

def box(name, pos, size, mat, bevel=.018):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos); o=bpy.context.object; o.name=name; o.dimensions=size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(mat)
    if bevel:
        m=o.modifiers.new('Soft corners','BEVEL'); m.width=bevel; m.segments=3; o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o
def cylinder(name,pos,radius,depth,mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=radius,depth=depth,location=pos,rotation=(math.pi/2,0,0)); o=bpy.context.object; o.name=name; o.data.materials.append(mat)
    mod=o.modifiers.new('Rounded edges','BEVEL'); mod.width=.012; mod.segments=3; o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    for p in o.data.polygons: p.use_smooth=True
    return o
def tube(name, coords, mat):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.resolution_u=12; c.bevel_depth=.046; c.bevel_resolution=4
    s=c.splines.new('BEZIER'); s.bezier_points.add(len(coords)-1)
    for p,xyz in zip(s.bezier_points,coords): p.co=xyz; p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(mat)

# Blender Z is up; the open shelf side faces -Y (glTF +Z).
for x in (-.68,.68):
    box('Side panel',(x,0,1.08),(.065,.61,1.38),sage,.025)
    tube('Rounded handle',[(x,-.29,1.69),(x,-.29,1.98),(x,-.22,2.08),(x,.22,2.08),(x,.29,1.98),(x,.29,1.69)],sage)
    for y in (-.30,.30):
        box('Upright',(x,y,1.08),(.075,.075,1.48),sage,.03)
        for z in (.40,1.68):
            box('Coral bracket',(x,y,z),(.10,.105,.16),coral,.02)
            for dz in (-.045,.045): cylinder('Bracket rivet',(x,y-.057,z+dz),.012,.01,paper)
        box('Caster fork',(x,y,.23),(.15,.12,.18),ivory,.025)
        cylinder('Charcoal wheel',(x,y,.105),.105,.075,charcoal)
        cylinder('Wheel hub',(x,y-.042,.105),.035,.012,metal)
for z in (.39,.95,1.51):
    box('Ivory shelf',(0,0,z),(1.34,.59,.085),ivory,.025)
    box('Shelf front lip',(0,-.29,z+.055),(1.34,.055,.10),ivory,.017)
def book(x,y,z,w,h,d,cover,angle=0):
    parent=bpy.data.objects.new('Textbook',None); bpy.context.collection.objects.link(parent); parent.location=(x,y,z); parent.rotation_euler[1]=angle
    for name,loc,dims,mat in [('pages',(0,0,h/2),(w*.82,d*.93,h*.94),paper),('cover left',(-w*.46,0,h/2),(.018,d,h),cover),('cover right',(w*.46,0,h/2),(.018,d,h),cover),('spine',(0,-d*.48,h/2),(w,.025,h),cover)]:
        o=box('Textbook '+name,loc,dims,mat,.006); o.parent=parent
for z,items in [(.435,[(-.04,blue),(.11,mint),(.26,coral),(.41,lavender)]),(.995,[(.03,lavender),(.18,blue),(.33,peach),(.48,coral)]),(1.555,[(-.47,blue),(-.32,coral),(-.17,ivory),(-.02,mint)])]:
    for i,(x,c) in enumerate(items): book(x,0,z,.13,.34+(i%2)*.055,.36,c,(i-1.5)*.035)
for i,c in enumerate((blue,lavender,peach)):
    box('Horizontal book',(-.39,-.01,1.035+i*.075),(.43,.34,.07),c,.01)
    box('Horizontal pages',(-.39,-.185,1.035+i*.075),(.38,.008,.045),paper,.002)
box('Storage box',(-.39,0,.61),(.43,.37,.34),paper,.02); box('Storage lid',(-.39,0,.79),(.46,.40,.07),ivory,.02)
box('Storage label',(-.39,-.192,.64),(.18,.012,.07),metal,.005); box('Paper stack',(.35,0,1.62),(.48,.36,.10),paper,.008)
box('Binder clip',(.35,0,1.69),(.10,.065,.04),ink,.006); box('Coral bookmark',(-.28,-.327,1.01),(.055,.012,.16),coral,.006)

bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'book-cart.blend'))
bpy.ops.export_scene.gltf(filepath=str(HERE/'book-cart.glb'),export_format='GLB')
shutil.copy2(HERE/'book-cart.glb',ROOT/'dist/assets/obstacles/book-cart.glb')
floor=material('Preview ground','F4F2EF'); box('Preview floor',(0,0,-.05),(200,200,.1),floor,0)
bpy.context.scene.world.color=(.8,.8,.8)
for pos,power,size in [((4,-6,7),800,5),((-4,-2,5),500,4),((0,4,5),600,4)]:
    bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.data.energy=power; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(); camera=bpy.context.object; scene=bpy.context.scene; scene.camera=camera; camera.data.type='ORTHO'; camera.data.ortho_scale=2.85
scene.render.engine='CYCLES'; scene.cycles.samples=4; scene.render.resolution_x=640; scene.render.resolution_y=640; scene.render.resolution_percentage=100; scene.view_settings.view_transform='Standard'
for name,pos in [('front',(0,-6,1.2)),('side',(6,0,1.2)),('rear',(0,6,1.2)),('three-quarter',(4,-6,3.1))]:
    camera.location=pos; camera.rotation_euler=(Vector((0,0,1.05))-camera.location).to_track_quat('-Z','Y').to_euler(); scene.render.filepath=str(OUT/f'book-cart-{name}.png'); bpy.ops.render.render(write_still=True)
print('BOOK_CART_DONE')

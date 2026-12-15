"""Build the shared seasonal slide banner. Textures are cropped from the approved sheet."""
import bpy, os, math
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); OUT=os.path.join(ROOT,'dist','assets','obstacles'); SRC=os.path.join(OUT,'banners'); os.makedirs(OUT,exist_ok=True)
def mat(name, color, image=None):
 m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; bs=n.get('Principled BSDF'); bs.inputs['Roughness'].default_value=.82; bs.inputs['Base Color'].default_value=(*color,1)
 if image:
  tex=n.new('ShaderNodeTexImage'); tex.image=image; l.new(tex.outputs['Color'],bs.inputs['Base Color']); l.new(tex.outputs['Alpha'],bs.inputs['Alpha']); m.surface_render_method='DITHERED'
 return m
def clear(): bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def cyl(name,x,y,z,r,d,ma): bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d,location=(x,y,z)); o=bpy.context.object;o.name=name;o.data.materials.append(ma);q=o.modifiers.new('soft','BEVEL');q.width=.025;q.segments=2;return o
def cube(name,loc,scale,ma): bpy.ops.mesh.primitive_cube_add(location=loc);o=bpy.context.object;o.name=name;o.scale=(scale[0]/2,scale[1]/2,scale[2]/2);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(ma);q=o.modifiers.new('soft','BEVEL');q.width=.035;q.segments=3;return o
def cloth(ma):
 # Derived from dist/obstacles.js and dist/anim.js:
 # running model top ~= 2.65 m, slide pose top = 2.65 * .48 = 1.272 m.
 # Keep the lower hem just above the slide pose and the upper hem above the
 # running head, while leaving only a small post cap above the cloth.
 # Road edge = LANE_WIDTH * 1.5 + responsive avenue margin (~4.66 m at 16:9).
 # Keep bases outside the outer lane while the cloth stays strictly between posts.
 verts=[]; faces=[]; uvs=[]; nx,nz=64,14; w,h=9.10,1.45; bottom=2.00
 for j in range(nz+1):
  z=bottom+j*h/nz
  for i in range(nx+1):
   x=-w/2+i*w/nx; y=-.02-.10*math.sin(math.pi*i/nx)-.025*math.sin(math.pi*j/nz); verts.append((x,y,z)); uvs.append((i/nx,j/nz))
 for j in range(nz):
  for i in range(nx):
   a=j*(nx+1)+i; faces.append((a,a+1,a+nx+2,a+nx+1))
 me=bpy.data.meshes.new('banner_cloth'); me.from_pydata(verts,[],faces); me.uv_layers.new(name='UVMap');
 for poly in me.polygons:
  for li in poly.loop_indices: me.uv_layers['UVMap'].data[li].uv=uvs[me.loops[li].vertex_index]
 o=bpy.data.objects.new('seasonal_banner_cloth',me);bpy.context.collection.objects.link(o);o.data.materials.append(ma);return o
clear(); img=bpy.data.images.load(os.path.join(SRC,'spring.png')); banner=mat('spring_banner',(1,1,1),img); metal=mat('charcoal_support',(.12,.14,.17)); cloth(banner)
post_height=3.90
for x in (-4.66,4.66):
 cyl('support_post',x,0,post_height/2,.065,post_height,metal); cyl('base',x,0,.045,.28,.12,metal); cyl('top_ring',x,-.02,post_height,.085,.035,metal)
 # rope hooks at the banner corners
 cyl('fixing_hook',x,-.05,2.02,.025,.12,metal)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__),'seasonal-banner.blend')); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'seasonal-banner.glb'),export_format='GLB',use_selection=True)

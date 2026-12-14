import bpy, math, os
from mathutils import Vector
OUT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name, rgb, metal=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*[v/255 for v in rgb],1); m.metallic=metal; m.roughness=.48; m.use_nodes=True; bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=m.diffuse_color; bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=.48; return m
ivory=mat('Warm ivory',(231,220,197)); brown=mat('Brown',(152,112,82)); rattan=mat('Rattan',(176,139,94)); weave=mat('Rattan weave',(143,108,70)); dark=mat('Charcoal',(56,59,64)); silver=mat('Silver',(183,186,189),.35)
def empty(name,pos,parent=None):
 o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o); o.location=pos; o.parent=parent; return o
root=empty('Bicycle',(0,0,0)); frame=empty('Bicycle_Frame',(0,0,0),root)
def tube(name,a,b,r,material,parent,vertices=12):
 a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=d.length,location=(a+b)/2); o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(material); o.parent=parent
 for p in o.data.polygons: p.use_smooth=True
 return o
def curve(name,points,r,material,parent,cyclic=False):
 c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.resolution_u=12; c.bevel_depth=r; c.bevel_resolution=3; s=c.splines.new('BEZIER'); s.bezier_points.add(len(points)-1)
 for p,co in zip(s.bezier_points,points): p.co=co; p.handle_left_type='AUTO'; p.handle_right_type='AUTO'
 s.use_cyclic_u=cyclic; o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(material); o.parent=parent; return o
def box(name,loc,scale,material,parent,bevel=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(material); o.parent=parent
 if bevel: mod=o.modifiers.new('Rounded','BEVEL'); mod.width=bevel; mod.segments=2; o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def wheel(name,x):
 w=empty(name,(x,0,.4),root)
 for radius,minor,material,label in [(.36,.04,dark,'Tire'),(.315,.013,silver,'Rim')]:
  bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=8,location=(0,0,0),major_radius=radius,minor_radius=minor,rotation=(math.pi/2,0,0)); o=bpy.context.object; o.name=label; o.data.materials.append(material); o.parent=w
  for p in o.data.polygons: p.use_smooth=True
 tube('Hub',(0,-.08,0),(0,.08,0),.027,silver,w)
 for i in range(16):
  a=i*math.tau/16; tube('Spoke',(0,0,0),(.31*math.cos(a),0,.31*math.sin(a)),.004,silver,w,8)
wheel('Front_Wheel',.7); wheel('Rear_Wheel',-.7)
for a,b in [((-.7,0,.4),(-.25,0,.43)),((-.7,0,.4),(-.25,0,.98)),((-.25,0,.43),(-.25,0,.98)),((-.25,0,.43),(.36,0,.52)),((.36,0,.52),(.58,0,1.05)),((.7,0,.4),(.58,0,1.05))]: tube('Frame tube',a,b,.033,ivory,frame)
pts=[(-.25,0,.9),(-.18,0,.65),(-.05,0,.55),(.12,0,.57),(.27,0,.73),(.4,0,.98),(.58,0,1.05)]
curve('Step-through',pts,.028,ivory,frame)
for x in [-.7,.7]:
 pts=[(x+.44*math.cos(math.radians(a)),0,.4+.44*math.sin(math.radians(a))) for a in range(25,156,13)]
 curve('Mudguard',pts,.027,ivory,frame)
for y in [-.12,.12]:
 tube('Rear rack',(-.87,y,.87),(-.37,y,.87),.014,silver,frame); tube('Rack stay',(-.8,y,.87),(-.7,0,.4),.012,silver,frame)
box('Chain guard',(-.46,-.045,.42),(.55,.055,.12),ivory,frame,.045)
handle=empty('Handlebar',(.55,0,1.05),root); tube('Stem',(0,0,0),(0,0,.23),.018,silver,handle); curve('Swept handle',[(-.08,-.29,.26),(-.04,-.19,.25),(0,0,.23),(-.04,.19,.25),(-.08,.29,.26)],.016,silver,handle)
for y in [-.25,.25]: tube('Grip',(-.08,y-.045,.26),(-.08,y+.045,.26),.025,brown,handle)
saddle=empty('Saddle',(-.25,0,1.02),root); tube('Seat post',(0,0,-.12),(0,0,0),.025,silver,saddle)
bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,location=(-.035,0,.025)); o=bpy.context.object; o.name='Saddle cushion'; o.scale=(.16,.09,.045); o.data.materials.append(brown); o.parent=saddle
crank=empty('Crank',(-.25,0,.43),root); tube('Axle',(0,-.12,0),(0,.12,0),.024,silver,crank)
for side in [-1,1]:
 y=side*.16; z=side*.14; tube('Crank arm',(0,side*.1,0),(0,y,z),.018,silver,crank); p=empty('Pedal_L' if side==1 else 'Pedal_R',(0,y,z),crank); box('Pedal',(0,0,0),(.13,.12,.035),dark,p,.01)
basket=empty('Basket',(.72,0,.99),root)
verts=[(-.10,-.12,.02),(.10,-.12,.02),(.10,.12,.02),(-.10,.12,.02),(-.14,-.18,.26),(.14,-.18,.26),(.14,.18,.26),(-.14,.18,.26)]
mesh=bpy.data.meshes.new('Open basket'); mesh.from_pydata(verts,[],[(0,1,2,3),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]); mesh.materials.append(rattan); obj=bpy.data.objects.new('Open basket',mesh); bpy.context.collection.objects.link(obj); obj.parent=basket; solid=obj.modifiers.new('Wall thickness','SOLIDIFY'); solid.thickness=.012; bev=obj.modifiers.new('Soft corners','BEVEL'); bev.width=.015; bev.segments=3
curve('Basket rim',[(-.14,-.18,.26),(.14,-.18,.26),(.14,.18,.26),(-.14,.18,.26)],.014,weave,basket,True)
for z in [.07,.13,.19,.23]:
 t=(z-.02)/.24; x=.10+.04*t; y=.12+.06*t; curve('Horizontal weave',[(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],.0045,weave,basket,True)
for x in [-.06,0,.06]:
 for y in [-1,1]: tube('Vertical weave',(x,y*.125,.025),(x,y*.175,.25),.004,weave,basket,8)
tube('Headlight casing',(.79,-.035,.87),(.79,.035,.87),.045,silver,frame)
for name,pos in [('Seat_Anchor',(-.25,0,1.08)),('Grip_L',(.47,.25,1.31)),('Grip_R',(.47,-.25,1.31)),('Pedal_Anchor_L',(-.25,.16,.57)),('Pedal_Anchor_R',(-.25,-.16,.29))]: empty(name,pos,root)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'bicycle.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'bicycle.glb'),export_format='GLB',export_yup=True)
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=16; scene.render.resolution_x=800; scene.render.resolution_y=800; scene.render.resolution_percentage=100; scene.world.color=(.32,.32,.32)
def light(pos,power,size):
 bpy.ops.object.light_add(type='AREA',location=pos); o=bpy.context.object; o.data.energy=power; o.data.shape='DISK'; o.data.size=size; o.rotation_euler=(Vector((0,0,.6))-o.location).to_track_quat('-Z','Y').to_euler()
light((1,-3,5),700,5); light((-3,2,3),450,4)
bpy.ops.object.camera_add(); camera=bpy.context.object; scene.camera=camera; camera.data.type='ORTHO'; camera.data.ortho_scale=2.7
for name,pos in [('front',(4,0,1.1)),('side',(0,-4,1.1)),('rear',(-4,0,1.1)),('three-quarter',(3,-4,2.5))]:
 camera.location=pos; camera.rotation_euler=(Vector((0,0,.65))-camera.location).to_track_quat('-Z','Y').to_euler(); scene.render.filepath=os.path.join(OUT,'bicycle-'+name+'.png'); bpy.ops.render.render(write_still=True)
print('BICYCLE_POLYGONS',sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'))

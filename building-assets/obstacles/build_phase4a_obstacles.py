"""Build Phase 4-A jump obstacles. Run: blender -b --python this_file"""
import bpy, math, os
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); OUT=os.path.join(ROOT,'dist','assets','obstacles'); SOURCE=os.path.dirname(__file__); PREVIEW=os.path.join(SOURCE,'previews')
os.makedirs(OUT,exist_ok=True); os.makedirs(PREVIEW,exist_ok=True)
HEX={'mustard':'DDA62B','yellow':'F3C928','charcoal':'343943','ivory':'FFF7DF','paper':'F6F0DF','blue':'3F8FE8','pink':'E84F8D','mint':'35C99A','red':'E23D4F'}
def mat(n,h):
 m=bpy.data.materials.new(n); c=tuple(int(h[i:i+2],16)/255 for i in (0,2,4))+(1,); m.diffuse_color=c; m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=c; b.inputs['Roughness'].default_value=.62; b.inputs['Specular IOR Level'].default_value=.25; return m
M={k:mat(k,v) for k,v in HEX.items()}
def cube(n,l,s,m,b=.04,r=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(location=l,rotation=r); o=bpy.context.object; o.name=n; o.scale=(s[0]/2,s[1]/2,s[2]/2); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(M[m]); q=o.modifiers.new('soft_edges','BEVEL'); q.width=b; q.segments=3; return o
def cyl(n,l,rad,d,m,r=(0,0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=rad,depth=d,location=l,rotation=r); o=bpy.context.object; o.name=n; o.data.materials.append(M[m]); return o
def txt(n,body,l,size,m):
 bpy.ops.object.text_add(location=l,rotation=(0,0,0)); o=bpy.context.object; o.name=n; o.data.body=body; o.data.align_x='CENTER'; o.data.align_y='CENTER'; o.data.size=size; o.data.extrude=.008; o.data.materials.append(M[m]); return o
def clear(): bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def fence():
 p=[]
 for x in (-.82,.82): p += [cube('fence_frame',(x,.62,0),(.13,1.15,.13),'mustard',.06),cube('rubber_base',(x,.08,0),(.48,.16,.52),'charcoal',.07)]
 p += [cube('top_rail',(0,1.16,0),(1.8,.14,.14),'mustard',.07),cube('bottom_rail',(0,.19,0),(1.8,.12,.12),'mustard',.05)]
 for x in (-.62,-.31,0,.31,.62): p.append(cube('mesh_v',(x,.66,.02),(.055,.87,.055),'mustard',.025))
 for y in (.40,.66,.92): p.append(cube('mesh_h',(0,y,.02),(1.55,.055,.055),'yellow',.025))
 p.append(cube('warning_sign',(0,.68,.105),(.68,.38,.035),'ivory',.035)); p.append(cube('warning_icon',(0,.80,.13),(.14,.14,.018),'charcoal',.01,r=(0,0,.785))); p.append(cube('warning_exclamation',(0,.80,.145),(.018,.07,.02),'ivory',.004)); txt('construction_label','WORK',(0,.62,.13),.105,'charcoal')
 for i in range(7): p.append(cube('warning_stripe',(-.27+i*.09,.50,.13),(.075,.045,.018),'charcoal',.005,r=(0,0,.55)))
 return p
def homework():
 p=[]
 for i,(w,h,x) in enumerate([(1.55,.12,0),(1.42,.10,.04),(1.58,.11,-.03),(1.38,.10,.05),(1.50,.11,-.04),(1.34,.09,.08),(1.46,.1,-.06)]):
  p.append(cube('paper_sheet',(x,.10+i*.12,0),(w,h,.72),'paper',.018,r=(0,0,(i-3)*.045)))
  if i in (1,3): p.append(cube('sticky_note',(x-.45,.20+i*.22,.38),(.18,.13,.025),'yellow' if i==1 else 'pink',.02,r=(0,0,.15)))
 p += [cube('blue_binder',(-.48,.18,.12),(.78,.28,.78),'blue',.07),cube('pink_binder',(.45,.18,.10),(.76,.27,.76),'pink',.07),cube('mint_binder',(.18,.43,.12),(.72,.25,.75),'mint',.07)]
 for x,col in ((-.48,'ivory'),(.45,'ivory'),(.18,'paper')):
  p.append(cube('binder_label',(x-.12,.19,.515),(.30,.10,.018),col,.01)); p.append(cyl('binder_ring',(x+.23,.19,.40),.035,.12,'charcoal',r=(math.pi/2,0,0)))
 p.append(cube('dday_card',(.28,1.13,.20),(.55,.30,.035),'red',.035,r=(0,.15,-.08))); txt('dday','D-DAY!',(.28,1.13,.225),.13,'ivory'); p.append(cyl('clip',(.28,1.31,.20),.045,.02,'charcoal',r=(math.pi/2,0,0))); return p
def render(path, loc=(3.4,2.35,4.3)):
 bpy.ops.object.camera_add(location=loc); c=bpy.context.object; bpy.context.scene.camera=c; c.rotation_euler=(Vector((0,.65,0))-c.location).to_track_quat('-Z','Y').to_euler(); c.rotation_euler.rotate_axis('Z',math.pi); c.data.lens=58; s=bpy.context.scene; s.render.engine='BLENDER_EEVEE'; s.view_settings.view_transform='Standard'; s.view_settings.look='Medium High Contrast'; s.view_settings.exposure=0; s.render.resolution_x=720; s.render.resolution_y=520; s.render.resolution_percentage=100; s.render.film_transparent=False; s.world.color=(.08,.08,.08); s.render.filepath=path; bpy.ops.object.light_add(type='AREA',location=(2,4,3)); key=bpy.context.object; key.data.energy=350; key.data.shape='DISK'; key.data.size=4; key.rotation_euler=(Vector((0,.6,0))-key.location).to_track_quat('-Z','Y').to_euler(); bpy.ops.object.light_add(type='AREA',location=(-3,2,1)); fill=bpy.context.object; fill.data.energy=180; fill.data.size=3; fill.rotation_euler=(Vector((0,.6,0))-fill.location).to_track_quat('-Z','Y').to_euler(); bpy.ops.render.render(write_still=True)
def export(name,builder):
 clear(); builder(); bpy.ops.object.select_all(action='SELECT'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SOURCE,name+'.blend')); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB',use_selection=True); render(os.path.join(PREVIEW,name+'-front.png'),(0,2.1,5.8)); render(os.path.join(PREVIEW,name+'-three-quarter.png'),(3.4,2.35,4.3))
export('overdue-homework',homework)

"""Build and render the Step 4 social collectibles with background Blender.

Run: blender -b --python building-assets/social-items/build_social.py -- all
The two item names also work as individual targets.
"""
from math import cos, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
REST = SOURCE.parent / "rest-items"
sys.path.insert(0, str(REST))
from build_rest import (
    APPROVED, BUILDERS as REST_ITEMS, Model, ROOT, arc, ellipse_z,
    load_object, profile_y, render, reset, studio, sweep,
)

MODELS = ROOT / "dist/assets/collectibles/social"
PREVIEWS = SOURCE / "previews"
CORAL = "F59AAF"
ROSE = "DF7895"
DARK_ROSE = "B55370"
IVORY = "FFF5DA"
GOLD = "E9BF73"
WHITE = "FFF9F4"


def print_on_bottle(model, outline, radius, offset, color):
    """Project a subdivided solid-color symbol onto the label surface."""
    boundary = [Vector((x,y,0)) for x,y in outline]
    cuts = 4
    for triangle in tessellate_polygon([boundary]):
        a,b,c = (boundary[v] if isinstance(v,int) else v for v in triangle)
        indices = {(i,j): index for index,(i,j) in enumerate(
            (i,j) for i in range(cuts+1) for j in range(cuts+1-i))}
        vertices = []
        for i,j in indices:
            point = a+(b-a)*(i/cuts)+(c-a)*(j/cuts)
            vertices.append((point.x,point.y,sqrt(radius**2-point.x**2)+offset))
        faces = []
        for i,j in indices:
            if i+j < cuts:
                faces.append((indices[i,j],indices[i+1,j],indices[i,j+1]))
            if i+j < cuts-1:
                faces.append((indices[i+1,j],indices[i+1,j+1],indices[i,j+1]))
        model.add(vertices,faces,color)


def alcohol_bottle():
    m = Model()
    radius = .225
    profile_y(m,[(-.474,.176),(-.464,.207),(-.432,.222),(-.373,radius),
                 (.002,radius),(.068,.216),(.138,.190),(.192,.145),(.226,.102),
                 (.267,.087),(.400,.087),(.423,.091)],CORAL,segments=24)
    profile_y(m,[(.284,.087),(.290,.091),(.314,.091),(.321,.087)],GOLD,segments=24)
    profile_y(m,[(.399,.090),(.409,.105),(.462,.105),(.471,.100)],DARK_ROSE,segments=24)
    profile_y(m,[(.466,.104),(.480,.106),(.490,.096)],ROSE,segments=24)
    profile_y(m,[(-.356,.221),(-.351,.228),(-.338,.231),(-.054,.231),
                 (-.041,.227),(-.036,.223)],IVORY,segments=24)
    # Two inward-leaning glasses, with pink stems and a short gold highlight.
    goblet = [(-.051,.054),(.051,.054),(.040,-.028),(.014,-.050),(.009,-.106),
              (.042,-.109),(.042,-.128),(-.042,-.128),(-.042,-.109),(-.009,-.106),
              (-.014,-.050),(-.040,-.028)]
    highlight = [(-.028,.029),(.029,.029),(.022,.007),(-.022,.007)]
    for side in (-1,1):
        angle = side*.37
        def tilted(points):
            return [(side*.087+x*cos(angle)-y*sin(angle),
                     -.168+x*sin(angle)+y*cos(angle)) for x,y in points]
        print_on_bottle(m,tilted(goblet),.231,.004,DARK_ROSE)
        print_on_bottle(m,tilted(highlight),.231,.008,"F7C5C7")
    print_on_bottle(m,[(0,-.074),(.016,-.060),(0,-.045),(-.016,-.060)],.231,.005,GOLD)
    return m


def rounded_outline():
    """Trace the bubble and tail as one silhouette."""
    w,h,r = .478,.271,.177
    corners = [(w-r,h-r),(-w+r,h-r),(-w+r,-h+r),(w-r,-h+r)]
    outline = []
    for i,(x,y) in enumerate(corners):
        outline.extend((x+r*cos(a),y+r*sin(a)) for a in arc(i*pi/2,(i+1)*pi/2,7))
        if i==2:
            outline.extend([(-.249,-.271),(-.263,-.313),(-.283,-.367),
                            (-.279,-.386),(-.254,-.388),(-.210,-.370),
                            (-.158,-.334),(-.099,-.284),(-.065,-.271)])
    return outline


def friend_message():
    m = Model()
    outline = rounded_outline()
    # Soft convex faces and a full-volume tail share the same body mesh.
    layers = [(.84,-.137),(.95,-.105),(1,-.047),(1,.048),(.955,.108),(.84,.151)]
    body = [[(x*scale,y*scale,z) for x,y in outline] for scale,z in layers]
    sweep(m,body,CORAL,cap=True)
    for x in (-.184,-.018,.148):
        ellipse_z(m,x,-.011,[(.86,.146),(1,.155),(.93,.173),(.69,.183)],(.052,.052),WHITE,18)
    # The raised heart badge sits on the upper-right face.
    heart = []
    for a in reversed(arc(0,2*pi,28)[:-1]):
        x = 16*sin(a)**3
        y = 13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)
        heart.append((x*.0065,y*.0065))
    rings = [[(.311+x*scale,.178+y*scale,z) for x,y in heart]
             for scale,z in [(.80,.122),(1,.143),(1,.185),(.84,.204)]]
    sweep(m,rings,"DE5472",cap=True)
    return m


BUILDERS = {"alcohol_bottle": alcohol_bottle, "friend_message": friend_message}


def build_item(name):
    reset()
    obj = BUILDERS[name]().object(name)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"{name}.glb"),export_format="GLB",
                             use_selection=True,export_vertex_color="MATERIAL")
    scene,camera = studio()
    render(scene,camera,PREVIEWS/f"{name}-front.png",(0,-4,0),1.24)
    render(scene,camera,PREVIEWS/f"{name}-3q.png",(1.55,-4,1.75),1.24)


def comparison(paths, columns, label, sizes):
    reset()
    rows = (len(paths)+columns-1)//columns
    for i,path in enumerate(paths):
        obj = load_object(path)
        obj.location = ((i%columns-(columns-1)/2)*1.18,0,((rows-1)/2-i//columns)*1.13)
        obj.rotation_euler = (.29,.085,-.29)
    scene,camera = studio()
    fixtures = [obj for obj in scene.objects if obj.type=="LIGHT"]
    for fixture,energy in zip(fixtures,(2,.8,1.1)):
        light = bpy.data.lights.new("Comparison light","SUN")
        light.energy,light.angle = energy,.28
        fixture.data = light
    span = columns*1.18
    for size in sizes:
        scene.render.resolution_x = round(span*size/.97)
        scene.render.resolution_y = round(rows*1.17*size/.97)
        suffix = "full" if size==240 else f"{size}px"
        render(scene,camera,PREVIEWS/f"{label}-{suffix}.png",(0,-7,0),span)


def main(selected=None):
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    selected = selected or next((arg for arg in args if not arg.startswith("--")),"all")
    names = list(BUILDERS) if selected=="all" else [selected]
    if any(name not in BUILDERS for name in names):
        raise ValueError(f"Unknown social item: {selected}")
    outputs = [p for name in names for p in (
        SOURCE/f"{name}.blend",MODELS/f"{name}.glb",
        PREVIEWS/f"{name}-front.png",PREVIEWS/f"{name}-3q.png")]
    if selected=="all":
        outputs += [PREVIEWS/f"all-ten-{suffix}.png" for suffix in ("full","16px","26px","48px")]
        outputs.append(PREVIEWS/"social-lineup-full.png")
    if any(path.exists() for path in outputs) and "--overwrite" not in args:
        raise FileExistsError("Existing Step 4 outputs. Use --overwrite to regenerate only those outputs.")
    for folder in (MODELS,PREVIEWS):
        folder.mkdir(parents=True,exist_ok=True)
    for name in names:
        build_item(name)
    if selected=="all":
        new = [SOURCE/f"{name}.blend" for name in names]
        rest = [REST/f"{name}.blend" for name in REST_ITEMS]
        comparison(new,2,"social-lineup",[240])
        comparison(APPROVED+rest+new,5,"all-ten",[240,16,26,48])


if __name__ == "__main__":
    main()

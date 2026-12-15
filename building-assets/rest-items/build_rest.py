"""Generate Step 3 models and comparison renders with background Blender.

Run: blender -b --python building-assets/rest-items/build_rest.py -- all
Replace all with pillow, headphones or energy_drink to regenerate one item.
Existing files are protected unless --overwrite is supplied.
"""
from math import atan2, copysign, cos, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
ACADEMIC = SOURCE.parent / "academic-items"
sys.path.insert(0, str(ACADEMIC))
from build_academic import Model, ROOT, aim, render, reset, studio

MODELS = ROOT / "dist/assets/collectibles/rest"
PREVIEWS = SOURCE / "previews"
SKY = "83C9F4"
PALE = "C0E7FC"
BLUE = "457EB9"
CAN_BLUE = "58ADE8"
WHITE = "FFF9ED"
YELLOW = "FFE08D"
SILVER = "CBD8E4"


def sweep(model, rings, color, *, closed=False, cap=False):
    """Join equal-sized rings into one smooth surface."""
    n = len(rings[0])
    points = [point for ring in rings for point in ring]
    layers = len(rings) if closed else len(rings)-1
    faces = []
    for i in range(layers):
        a, b = i*n, ((i+1) % len(rings))*n
        for j in range(n):
            k = (j+1) % n
            faces.append((a+j, a+k, b+k, b+j))
    model.add(points, faces, color, smooth=True)
    if cap:
        model.add(rings[0], [tuple(reversed(range(n)))], color)
        model.add(rings[-1], [tuple(range(n))], color)


def arc(start, end, steps):
    return [start+(end-start)*i/steps for i in range(steps+1)]


def pillow():
    m = Model()
    angles = arc(0,2*pi,40)[:-1]
    outline = []
    for a in angles:
        # A soft squircle with a restrained outward lift at the four corners.
        corner = 1 + .075*abs(sin(2*a))**5
        outline.append((.475*corner*copysign(abs(cos(a))**.48,cos(a)),
                        .293*corner*copysign(abs(sin(a))**.56,sin(a))))
    profiles = [(.08,-.158),(.42,-.150),(.72,-.120),(.91,-.074),
                (1,0),(.91,.074),(.72,.120),(.42,.150),(.08,.158)]
    fabric = [[(x*scale,y*scale,z) for x,y in outline] for scale,z in profiles]
    sweep(m, fabric, WHITE, cap=True)
    trim = []
    for x,y in outline:
        normal = Vector((x/.475,y/.293)).normalized()
        trim.append([(x+.016*cos(b)*normal.x,y+.016*cos(b)*normal.y,.016*sin(b))
                     for b in arc(0,2*pi,8)[:-1]])
    sweep(m, [list(reversed(ring)) for ring in trim], SKY, closed=True)
    # Intersect two circles to form the crescent, then sit it on the inflated face.
    radius, offset = .163, .123
    half = offset/2
    angle = atan2(sqrt(radius*radius-half*half), half)
    outer = [(radius*cos(t),radius*sin(t)) for t in arc(angle,2*pi-angle,20)]
    inner = [(offset+radius*cos(t),radius*sin(t)) for t in arc(pi+angle,pi-angle,18)[1:-1]]
    mark = [(x-.046,y+.006,.160) for x,y in outer+inner]
    m.add(mark,[tuple(range(len(mark)))],YELLOW)
    star = []
    for i in range(8):
        a = pi/2 + i*pi/4
        r = .051 if i%2==0 else .021
        star.append((.158+r*cos(a),.036+r*sin(a),.161))
    m.add(star,[tuple(range(8))],"EAC173")
    return m


def ellipse_z(m, x, y, rings, sizes, color, segments=24):
    """Make a round or oval component that faces forward."""
    sx, sy = sizes
    sweep(m, [[(x+sx*scale*cos(a),y+sy*scale*sin(a),z)
               for a in arc(0,2*pi,segments)[:-1]] for scale,z in rings],
          color, cap=True)


def band(m, radius_x, radius_y, lower_y, width, depth, start, end, color):
    # Path centerline follows the arch. Rotate each elliptical section with the path.
    rings = []
    for a in arc(start,end,20):
        x,y = radius_x*cos(a), lower_y+radius_y*sin(a)
        outward = Vector((cos(a)/radius_x,sin(a)/radius_y)).normalized()
        rings.append([(x+width*cos(b)*outward.x,y+width*cos(b)*outward.y,depth*sin(b))
                      for b in arc(0,2*pi,8)[:-1]])
    # Reverse section loops to keep normals outside as the arch moves right to left.
    sweep(m,[list(reversed(ring)) for ring in rings],color,cap=True)


def headphones():
    m = Model()
    band(m,.373,.461,-.145,.057,.078,-.14,pi+.14,SKY)
    band(m,.332,.414,-.145,.038,.062,.32,pi-.32,WHITE)
    for x in (-.348,.348):
        m.panel(x,-.164,-.006,.124,.174,.134,.050,BLUE,.012,steps=3)
        ellipse_z(m,x,-.267,[(.78,-.105),(1,-.075),(1,.014),(.89,.041)],
                  (.137,.169),WHITE,20)
        ellipse_z(m,x,-.267,[(.90,.009),(1,.044),(1,.099),(.84,.139)],
                  (.120,.151),SKY,20)
        ellipse_z(m,x,-.267,[(.88,.127),(1,.139),(1,.146)],
                  (.077,.104),BLUE,20)
        m.ink([(x-.012,-.298),(x-.012,-.226),(x+.034,-.242)],
              .149,.015,WHITE)
        m.disc(x-.027,-.306,.149,.023,WHITE,12)
    return m


def profile_y(m, profile, color, segments=32):
    rings = [[(r*cos(a),y,-r*sin(a)) for a in arc(0,2*pi,segments)[:-1]]
             for y,r in profile]
    sweep(m,rings,color,cap=True)


def curved_mark(m, outline, radius, depth, color):
    """Conform a flat symbol to the front of the can without a texture."""
    def project(v):
        return (v.x,v.y,sqrt(radius*radius-v.x*v.x)+depth)
    boundary = [Vector((x,y,0)) for x,y in outline]
    for triangle in tessellate_polygon([boundary]):
        a,b,c = (boundary[v] if isinstance(v,int) else v for v in triangle)
        # Subdivide each planar triangle before projection to follow the cylinder.
        steps = 8
        points = {}
        for i in range(steps+1):
            for j in range(steps+1-i):
                points[i,j] = len(points)
        verts = [project(a+(b-a)*(i/steps)+(c-a)*(j/steps)) for i,j in points]
        faces = []
        for i,j in points:
            if i+j < steps:
                faces.append((points[i,j],points[i+1,j],points[i,j+1]))
            if i+j < steps-1:
                faces.append((points[i+1,j],points[i+1,j+1],points[i,j+1]))
        m.add(verts,faces,color)


def energy_drink():
    m = Model()
    radius = .199
    profile_y(m,[(-.444,.167),(-.420,.187),(-.385,radius),
                 (.361,radius),(.397,.183),(.425,.168)],CAN_BLUE)
    profile_y(m,[(-.475,.149),(-.464,.173),(-.441,.178),(-.428,.166)],SILVER)
    profile_y(m,[(.418,.164),(.436,.178),(.465,.178),(.474,.162)],SILVER)
    profile_y(m,[(.465,.147),(.475,.148)],"E8EEF4")
    # The flattened opening and raised ring are simple geometry on the lid.
    ellipse = [( .041*cos(a),.479,.078+.026*sin(a)) for a in arc(0,2*pi,16)[:-1]]
    m.add(ellipse,[tuple(reversed(range(16)))],"647A90")
    m.ring(0,.484,-.028,.044,.012,"E9F1F6",plane="xz",longitudinal=16,radial=6)
    slash = [(-.169,-.251),(.169,.076),(.169,.122),(-.169,-.204)]
    curved_mark(m,slash,radius,.004,WHITE)
    curved_mark(m,[(-.159,-.332),(.154,-.022),(.154,.006),(-.159,-.303)],
                radius,.005,PALE)
    bolt = [(-.090,-.252),(.006,-.018),(-.098,-.018),
            (.087,.253),(.016,.058),(.114,.058)]
    curved_mark(m,bolt,radius,.012,YELLOW)
    return m


BUILDERS = {"pillow": pillow, "headphones": headphones, "energy_drink": energy_drink}
APPROVED = [
    ACADEMIC/"textbook.blend", ACADEMIC/"visibility/exam_notes.blend",
    ACADEMIC/"certificate.blend", ACADEMIC/"visibility/resume.blend",
    ACADEMIC/"visibility/research_paper.blend",
]


def load_object(path):
    with bpy.data.libraries.load(str(path), link=False) as (available, target):
        target.objects = available.objects
    obj, = target.objects
    bpy.context.collection.objects.link(obj)
    return obj


def build_item(name):
    reset()
    obj = BUILDERS[name]().object(name)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"{name}.glb"), export_format="GLB",
                             use_selection=True, export_vertex_color="MATERIAL")
    scene, camera = studio()
    render(scene,camera,PREVIEWS/f"{name}-front.png",(0,-4,0),1.24)
    render(scene,camera,PREVIEWS/f"{name}-3q.png",(1.55,-4,1.75),1.24)


def comparison(paths, columns, label, sizes):
    reset()
    rows = (len(paths)+columns-1)//columns
    for i,path in enumerate(paths):
        obj = load_object(path)
        obj.location = ((i%columns-(columns-1)/2)*1.18,0,((rows-1)/2-i//columns)*1.13)
        obj.rotation_euler = (.29,.085,-.29)
    scene, camera = studio()
    lights = [obj for obj in scene.objects if obj.type=="LIGHT"]
    for fixture, energy in zip(lights,(2,.8,1.1)):
        light = bpy.data.lights.new("Comparison light","SUN")
        light.energy, light.angle = energy, .28
        fixture.data = light
    span = columns*1.18
    height = rows*1.17
    for size in sizes:
        scene.render.resolution_x = round(span*size/.97)
        scene.render.resolution_y = round(height*size/.97)
        suffix = "full" if size==240 else f"{size}px"
        render(scene,camera,PREVIEWS/f"{label}-{suffix}.png",(0,-7,0),span)


def main(selected=None):
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    selected = selected or next((arg for arg in args if not arg.startswith("--")),"all")
    names = list(BUILDERS) if selected=="all" else [selected]
    if any(name not in BUILDERS for name in names):
        raise ValueError(f"Unknown rest item: {selected}")
    outputs = [p for name in names for p in (
        SOURCE/f"{name}.blend",MODELS/f"{name}.glb",
        PREVIEWS/f"{name}-front.png",PREVIEWS/f"{name}-3q.png")]
    if selected=="all":
        outputs += [PREVIEWS/f"all-eight-{suffix}.png" for suffix in ("full","16px","26px","48px")]
        outputs.append(PREVIEWS/"rest-lineup-full.png")
    if any(path.exists() for path in outputs) and "--overwrite" not in args:
        raise FileExistsError("Existing Step 3 outputs. Use --overwrite to regenerate only those outputs.")
    for folder in (MODELS, PREVIEWS):
        folder.mkdir(parents=True,exist_ok=True)
    for name in names:
        build_item(name)
    if selected=="all":
        new = [SOURCE/f"{name}.blend" for name in names]
        comparison(new,3,"rest-lineup",[240])
        comparison(APPROVED+new,4,"all-eight",[240,16,26,48])


if __name__ == "__main__":
    main()

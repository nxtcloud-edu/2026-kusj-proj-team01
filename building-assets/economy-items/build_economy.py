"""Build Step 5 economy collectibles with Blender in background mode.

Run: blender -b --python building-assets/economy-items/build_economy.py -- all
Individual targets: cash_bundle or scholarship.
"""
from math import cos, sin
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
SOCIAL = SOURCE.parent / "social-items"
sys.path.insert(0, str(SOCIAL))
from build_social import (
    APPROVED, BUILDERS as SOCIAL_ITEMS, REST, REST_ITEMS, Model, ROOT,
    ellipse_z, load_object, render, reset, studio,
)

MODELS = ROOT / "dist/assets/collectibles/economy"
PREVIEWS = SOURCE / "previews"
GREEN = "A8D878"
LIGHT_GREEN = "D7E9A8"
MID_GREEN = "89B95F"
DARK_GREEN = "577A37"
IVORY = "FFF1D4"
GOLD = "EBC26B"
GOLD_DARK = "9A6935"


def cash_bundle():
    m = Model()
    for i,color in enumerate([DARK_GREEN, GREEN, MID_GREEN, LIGHT_GREEN, GREEN]):
        m.panel(0,0,-.111+i*.048,.94,.58,.049,.041,color,.007,steps=3)
    m.panel(0,0,.119,.943,.582,.019,.043,DARK_GREEN,.005,steps=3)
    m.panel(0,0,.132,.884,.524,.012,.034,GREEN,steps=3)
    # Keep the wide strap off-center so the won symbol stays readable.
    m.panel(.277,0,.009,.149,.615,.288,.030,IVORY,.012,steps=3)
    m.disc(-.097,0,.141,.153,LIGHT_GREEN,24)
    m.ring(-.097,0,.141,.142,.007,MID_GREEN,longitudinal=22,radial=5)
    m.ink([(-.190,.082),(-.148,-.080),(-.099,.055),(-.051,-.080),(-.010,.082)],
          .150,.024,DARK_GREEN)
    m.ink([(-.200,.020),(0,.020)],.154,.016,DARK_GREEN)
    m.ink([(-.191,-.016),(-.008,-.016)],.154,.016,DARK_GREEN)
    m.ink([(-.378,.176),(-.278,.176)],.140,.020,DARK_GREEN)
    m.ink([(-.378,-.176),(-.278,-.176)],.140,.020,DARK_GREEN)
    return m


def bill(m,x,y,z,angle,color):
    """One fanned, fictional note partly visible above the envelope."""
    start = len(m.vertices)
    m.panel(0,0,z,.36,.47,.035,.038,color,.007,steps=3)
    m.panel(0,0,z+.019,.310,.417,.009,.030,LIGHT_GREEN,steps=3)
    m.disc(0,.085,z+.025,.067,color,14)
    c,s = cos(angle),sin(angle)
    m.vertices[start:] = [(x+px*c-py*s,y+px*s+py*c,pz)
                          for px,py,pz in m.vertices[start:]]


def wall(m,outline,lower,upper,color):
    # Extrude a panel, leaving the top edge of the envelope cavity open.
    n = len(outline)
    vertices = [(x,y,z) for z in (lower,upper) for x,y in outline]
    faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):
        j = (i+1)%n
        faces.append((i,j,j+n,i+n))
    m.add(vertices,faces,color)


def scholarship():
    m = Model()
    m.panel(0,-.097,-.091,.963,.53,.051,.057,GREEN,.015,steps=4)
    m.panel(0,-.111,-.071,.88,.453,.016,.044,MID_GREEN,steps=3)
    # The back panel and two side folds hold the upper edge open.
    wall(m,[(-.469,-.285),(-.425,-.298),(-.438,.145),(-.482,.143)],
         -.075,.112,GREEN)
    wall(m,[(.425,-.298),(.469,-.285),(.482,.143),(.438,.145)],
         -.075,.112,GREEN)
    m.panel(0,-.307,.007,.876,.081,.161,.035,IVORY,.012,steps=3)
    bill(m,-.168,.119,-.034,.28,MID_GREEN)
    bill(m,.171,.131,-.016,-.26,GREEN)
    bill(m,.005,.169,.005,-.028,GREEN)
    front = [(-.446,-.347),(.446,-.347),(.480,-.309),(.480,.113),
             (.445,.145),(.372,.123),(0,-.018),(-.372,.123),(-.445,.145),
             (-.480,.113),(-.480,-.309)]
    wall(m,front,.080,.138,IVORY)
    m.ink([(-.460,.122),(-.375,.120),(0,-.019),(.375,.120),(.460,.122)],
          .141,.025,GREEN)
    for side in (-1,1):
        x = side*.070
        ribbon = [(x-.044,-.181),(x+.044,-.181),(x+.055,-.307),
                  (x+.002,-.280),(x-.046,-.317)]
        m.flat(list(reversed(ribbon)),.143,"D5A352")
    ellipse_z(m,0,-.123,[(.86,.138),(1,.151),(1,.173),(.91,.185)],
              (.139,.139),GOLD,28)
    m.ring(0,-.123,.185,.105,.008,"FFE39C",longitudinal=24,radial=5)
    m.flat([(-.046,-.168),(.044,-.168),(.053,-.119),(-.050,-.119)],
           .189,GOLD_DARK)
    m.flat([(-.077,-.108),(0,-.145),(.077,-.108),(0,-.077)],.193,GOLD_DARK)
    m.ink([(.068,-.113),(.068,-.157)],.194,.011,GOLD_DARK)
    return m


BUILDERS = {"cash_bundle": cash_bundle, "scholarship": scholarship}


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


def comparison(paths,columns,label,sizes):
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
        raise ValueError(f"Unknown economy item: {selected}")
    outputs = [p for name in names for p in (
        SOURCE/f"{name}.blend",MODELS/f"{name}.glb",
        PREVIEWS/f"{name}-front.png",PREVIEWS/f"{name}-3q.png")]
    if selected=="all":
        outputs += [PREVIEWS/f"all-twelve-{suffix}.png" for suffix in ("full","16px","26px","48px")]
        outputs.append(PREVIEWS/"economy-lineup-full.png")
    if any(path.exists() for path in outputs) and "--overwrite" not in args:
        raise FileExistsError("Existing Step 5 outputs. Use --overwrite to regenerate only those outputs.")
    for folder in (MODELS,PREVIEWS):
        folder.mkdir(parents=True,exist_ok=True)
    for name in names:
        build_item(name)
    if selected=="all":
        new = [SOURCE/f"{name}.blend" for name in names]
        rest = [REST/f"{name}.blend" for name in REST_ITEMS]
        social = [SOCIAL/f"{name}.blend" for name in SOCIAL_ITEMS]
        comparison(new,2,"economy-lineup",[240])
        comparison(APPROVED+rest+social+new,6,"all-twelve",[240,16,26,48])


if __name__ == "__main__":
    main()

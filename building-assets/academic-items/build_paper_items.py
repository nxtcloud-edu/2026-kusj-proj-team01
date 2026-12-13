"""Build Step 2 paper collectibles.

Run: blender -b --python build_paper_items.py -- all
Use resume or research_paper to regenerate just one model and its views.
"""
from math import cos, sin
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_academic import MODELS, PREVIEWS, SOURCE, Model, render, reset, studio

WHITE = "FFFDF7"
MINT = "74C7B1"
PALE_MINT = "DDF3E9"
DEEP_MINT = "3C857C"
SLATE = "748588"
IVORY = "FAF0DC"
NAVY = "485C84"
BLUE = "839ACC"


def resume():
    model = Model()
    model.panel(0, 0, 0, .70, 1, .112, .057, WHITE, .019)
    model.panel(0, .405, .060, .62, .107, .014, .027, PALE_MINT)
    model.panel(-.188, .212, .060, .205, .224, .016, .041, PALE_MINT)
    model.disc(-.188, .244, .070, .048, DEEP_MINT)
    model.panel(-.188, .162, .071, .135, .079, .014, .035, DEEP_MINT, steps=3)
    for y, end, width in [(.257,.254,.026),(.190,.226,.019),(.129,.169,.019)]:
        model.ink([(-.028,y),(end,y)], .059, width, SLATE)
    model.ink([(-.274,.035),(.271,.035)], .060, .016, MINT)
    for y, end in [(-.070,.245),(-.167,.211),(-.264,.093)]:
        model.ink([(-.274,y),(-.253,y-.019),(-.211,y+.023)], .062, .025, DEEP_MINT)
        model.ink([(-.165,y),(end,y)], .060, .021, SLATE)
    model.disc(.232,-.354,.062,.067,MINT,18)
    model.ink([(.201,-.351),(.223,-.375),(.266,-.329)], .067, .023, WHITE)
    model.ink([(-.23,.27),(.18,.27)], -.059, .025, MINT)
    return model


def paper_layer(model, x, y, z, angle, color):
    start = len(model.vertices)
    model.panel(0,0,z,.735,.955,.052,.037,color,.008,steps=3)
    c, s = cos(angle), sin(angle)
    model.vertices[start:] = [(x+px*c-py*s, y+px*s+py*c, pz)
                              for px,py,pz in model.vertices[start:]]


def research_paper():
    model = Model()
    for layer in [
        (-.018,-.046,-.157,-.105,"D6C8B6"),
        (.027,-.028,-.105,.075,"F0E1CB"),
        (-.026,-.022,-.053,-.060,"E3D3BD"),
        (.021,-.013,-.001,.045,"F7E8CC"),
        (0,0,.051,0,IVORY),
    ]:
        paper_layer(model,*layer)
    # A wide clamp wraps over the upper edge. The pale stroke is the raised handle.
    model.panel(.023,.439,.044,.237,.116,.139,.029,NAVY,.012,steps=3)
    model.panel(.023,.486,.011,.237,.076,.113,.029,NAVY,.009,steps=3)
    model.panel(.023,.481,.121,.136,.104,.020,.025,BLUE,.005,steps=3)
    model.panel(.023,.502,.134,.075,.024,.012,.009,"E4EAF7",steps=2)
    model.ink([(-.272,.303),(.195,.303)], .081, .035, NAVY)
    for y,end in [(.224,.275),(.154,.227),(.086,.265)]:
        model.ink([(-.263,y),(end,y)], .081, .019, "8B8D9E")
    model.ink([(-.247,-.036),(-.247,-.306),(.272,-.306)], .082, .021, NAVY)
    for x,height,color in [(-.144,.101,BLUE),(-.002,.168,"A0B2DE"),(.143,.225,NAVY)]:
        model.panel(x,-.275+height/2,.084,.095,height,.014,.018,color,steps=3)
    return model


BUILDERS = {"resume": resume, "research_paper": research_paper}
STEP_ONE = ["textbook", "exam_notes", "certificate"]


def create_item(name):
    reset()
    obj = BUILDERS[name]().object(name)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS / f"{name}.glb"), export_format="GLB",
                             use_selection=True, export_vertex_color="MATERIAL")
    scene, camera = studio()
    render(scene,camera,PREVIEWS/f"{name}-front.png",(0,-4,0),1.22)
    render(scene,camera,PREVIEWS/f"{name}-3q.png",(1.6,-4,1.7),1.22)


def load_object(name):
    with bpy.data.libraries.load(str(SOURCE/f"{name}.blend"), link=False) as (src, dst):
        dst.objects = src.objects
    obj, = dst.objects
    bpy.context.collection.objects.link(obj)
    return obj


def comparison(names, filename, scale, compact=False):
    reset()
    for i, name in enumerate(names):
        obj = load_object(name)
        obj.location.x = (i-(len(names)-1)/2)*1.17
        obj.rotation_euler = (0,.08,-.24)
    scene, camera = studio()
    width = round(scale * (27 if compact else 270))
    scene.render.resolution_x = width
    scene.render.resolution_y = 42 if compact else 420
    render(scene,camera,PREVIEWS/filename,(0,-6,2.05),scale)


def main(selected=None):
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    selected = selected or next((arg for arg in args if not arg.startswith("--")), "all")
    names = list(BUILDERS) if selected == "all" else [selected]
    if any(name not in BUILDERS for name in names):
        raise ValueError(f"Unknown Step 2 model: {selected}")
    lineups = [
        (names, "paper-items-lineup.png", 2.52, False),
        (STEP_ONE+names, "collectibles-five-lineup.png", 5.98, False),
        (STEP_ONE+names, "collectibles-five-lineup-26px.png", 5.98, True),
    ] if selected == "all" else []
    outputs = [path for name in names for path in (
        SOURCE/f"{name}.blend", MODELS/f"{name}.glb",
        PREVIEWS/f"{name}-front.png", PREVIEWS/f"{name}-3q.png")]
    outputs.extend(PREVIEWS/filename for _,filename,_,_ in lineups)
    if "--overwrite" not in args and any(path.exists() for path in outputs):
        raise FileExistsError("Step 2 outputs already exist. Pass --overwrite to regenerate them.")
    for name in names:
        create_item(name)
    for lineup in lineups:
        comparison(*lineup)


if __name__ == "__main__":
    main()

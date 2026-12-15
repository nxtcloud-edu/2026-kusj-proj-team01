"""Build Step 6 career collectibles in background Blender.

Run: blender -b --python building-assets/career-items/build_career.py -- all
Individual targets: trophy or briefcase. Use --overwrite to rebuild Step 6 only.
"""
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
ECONOMY = SOURCE.parent / "economy-items"
sys.path.insert(0, str(ECONOMY))
from build_economy import (
    APPROVED, BUILDERS as ECONOMY_ITEMS, Model, REST, REST_ITEMS, ROOT,
    SOCIAL, SOCIAL_ITEMS, load_object, render, reset, studio,
)
from build_rest import arc, band, profile_y, sweep

MODELS = ROOT / "dist/assets/collectibles/career"
PREVIEWS = SOURCE / "previews"
MINT = "58C9AD"
PALE_MINT = "88DCC5"
DEEP_MINT = "347C72"
DARK_TEAL = "2E655F"
GOLD = "F1CD80"
DARK_GOLD = "D9A64F"
LIGHT_GOLD = "FFE7A2"


def oval_handle(m,x,y,rx,ry,tube,color):
    loops = []
    for a in arc(0,2*pi,20)[:-1]:
        loops.append([(x+(rx+tube*cos(b))*cos(a),
                       y+(ry+tube*cos(b))*sin(a),tube*sin(b))
                      for b in arc(0,2*pi,6)[:-1]])
    sweep(m,[list(reversed(loop)) for loop in loops],color,closed=True)


def trophy():
    m = Model()
    m.panel(0,-.411,0,.59,.113,.375,.048,DEEP_MINT,.020,steps=3)
    m.panel(0,-.325,0,.479,.088,.314,.037,MINT,.015,steps=3)
    profile_y(m,[(-.283,.127),(-.268,.150),(-.235,.142),(-.203,.082),
                 (-.150,.063),(-.092,.085),(-.071,.123)],DARK_GOLD,segments=16)
    # The profile returns down into the opening, forming a true hollow bowl.
    profile_y(m,[(-.078,.119),(-.048,.146),(-.004,.177),(.077,.215),(.165,.246),
                 (.254,.264),(.318,.276),(.338,.274),(.342,.250),(.329,.244),
                 (.278,.231),(.202,.216),(.129,.187),(.067,.154),(.026,.100)],
              GOLD,segments=20)
    for x in (-.331,.331):
        oval_handle(m,x,.179,.088,.131,.024,DARK_GOLD)
        direction = 1 if x>0 else -1
        m.panel(x,.295,.023,.073,.056,.074,.024,MINT,.007,steps=2)
        ribbon = [(x-.027,.292),(x+.028,.285),(x+.024+direction*.025,.154),
                  (x+direction*.018,.177),(x-.027,.150)]
        m.flat(list(reversed(ribbon)),.058,PALE_MINT)
    star = []
    for i in range(10):
        a = pi/2+i*pi/5
        r = .105 if i%2==0 else .053
        star.append((r*cos(a),.174+r*sin(a)))
    sweep(m,[[(x*k,.174+(y-.174)*k,z) for x,y in star]
             for k,z in [(1,.224),(1,.253),(.86,.269)]],LIGHT_GOLD,cap=True)
    return m


def briefcase():
    m = Model()
    m.panel(0,-.077,0,.970,.574,.278,.086,DARK_TEAL,.026,steps=4)
    m.panel(0,-.060,.120,.915,.519,.057,.070,DEEP_MINT,.015,steps=4)
    # The bright flap spans the upper front of the case.
    m.panel(0,.036,.149,.912,.347,.043,.061,MINT,.013,steps=4)
    m.ink([(-.350,-.220),(.350,-.220)],.152,.017,"6AC8B4")
    band(m,.174,.127,.239,.044,.060,0,pi,DEEP_MINT)
    for x in (-.176,.176):
        m.panel(x,.222,0,.129,.065,.166,.025,DEEP_MINT,.011,steps=2)
    for x in (-.230,.230):
        m.panel(x,-.110,.163,.109,.139,.023,.023,DEEP_MINT,.008,steps=2)
        m.panel(x,-.113,.175,.097,.096,.024,.022,DARK_GOLD,.007,steps=2)
        m.panel(x,-.106,.189,.071,.064,.011,.016,LIGHT_GOLD,steps=2)
        m.ink([(x-.019,-.108),(x+.019,-.108)],.196,.012,DARK_GOLD)
    for x in (-.385,.385):
        m.panel(x,-.231,.140,.141,.105,.031,.044,"438F83",.009,steps=3)
    return m


BUILDERS = {"trophy": trophy, "briefcase": briefcase}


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
        raise ValueError(f"Unknown career item: {selected}")
    outputs = [p for name in names for p in (
        SOURCE/f"{name}.blend",MODELS/f"{name}.glb",
        PREVIEWS/f"{name}-front.png",PREVIEWS/f"{name}-3q.png")]
    if selected=="all":
        outputs += [PREVIEWS/f"all-fourteen-{suffix}.png" for suffix in ("full","16px","26px","48px")]
        outputs += [PREVIEWS/f"{label}-full.png" for label in ("career-new","career-lineup")]
    if any(path.exists() for path in outputs) and "--overwrite" not in args:
        raise FileExistsError("Existing Step 6 outputs. Use --overwrite to regenerate only those outputs.")
    for folder in (MODELS,PREVIEWS):
        folder.mkdir(parents=True,exist_ok=True)
    for name in names:
        build_item(name)
    if selected=="all":
        new = [SOURCE/f"{name}.blend" for name in names]
        rest = [REST/f"{name}.blend" for name in REST_ITEMS]
        social = [SOCIAL/f"{name}.blend" for name in SOCIAL_ITEMS]
        economy = [ECONOMY/f"{name}.blend" for name in ECONOMY_ITEMS]
        resume, = (path for path in APPROVED if path.stem=="resume")
        comparison(new,2,"career-new",[240])
        comparison([resume]+new,3,"career-lineup",[240])
        comparison(APPROVED+rest+social+economy+new,7,"all-fourteen",[240,16,26,48])


if __name__ == "__main__":
    main()

"""Build the research laptop and render the final approved collection.

Run: blender -b --python building-assets/research-items/laptop.py
Pass --overwrite to regenerate only Step 7 outputs.
"""
from math import cos, radians, sin
import os
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
CAREER = SOURCE.parent / "career-items"
sys.path.insert(0, str(CAREER))
from build_career import Model, ROOT, load_object, render, reset, studio

MODELS = ROOT / "dist/assets/collectibles/research"
PREVIEWS = SOURCE / "previews"
GROUPS = [
    ["star-point"],
    ["academic-items/textbook", "academic-items/visibility/exam_notes", "academic-items/certificate"],
    ["rest-items/pillow", "rest-items/headphones", "rest-items/energy_drink"],
    ["social-items/alcohol_bottle", "social-items/friend_message"],
    ["economy-items/cash_bundle", "economy-items/scholarship"],
    ["academic-items/visibility/resume", "career-items/trophy", "career-items/briefcase"],
    ["academic-items/visibility/research_paper", "research-items/laptop"],
]
NAVY = "344D7A"
RESEARCH_BLUE = "5275B5"
BLUE_GRAY = "829ECD"
DECK = "B6CEE4"
KEY_BLUE = "6E8CB5"
SCREEN = "BDDEFA"
LINE = "345D9F"
WHITE = "F3F9FF"


def rotate_section(model,start,angle,y,z):
    c,s = cos(angle),sin(angle)
    model.vertices[start:] = [(x,y+py*c-pz*s,z+py*s+pz*c)
                              for x,py,pz in model.vertices[start:]]


def laptop():
    m = Model()
    # The keyboard plane faces up. Its local +Y edge is the rear hinge.
    m.panel(0,0,0,.945,.641,.104,.060,RESEARCH_BLUE,.021,steps=4)
    m.panel(0,.020,.054,.865,.563,.020,.045,DECK,.006,steps=3)
    for y, width, centers in [
        (.180,.128,[-.288,-.096,.096,.288]),
        (.085,.128,[-.288,-.096,.096,.288]),
        (-.010,.147,[-.258,.258]),
    ]:
        for x in centers:
            m.panel(x,y,.068,width,.061,.016,.018,KEY_BLUE,steps=2)
    m.panel(0,-.010,.068,.247,.061,.016,.018,KEY_BLUE,steps=2)
    m.panel(0,-.175,.067,.278,.137,.012,.027,"86AACB",steps=3)
    m.panel(0,-.175,.0735,.246,.106,.006,.023,"A6C2D9",steps=3)
    rotate_section(m,0,radians(-90),-.255,.159)

    # A 110-degree lid measured against the keyboard deck at the hinge.
    screen_start = len(m.vertices)
    m.panel(0,.272,0,.929,.570,.094,.066,NAVY,.019,steps=4)
    m.panel(0,.274,.049,.815,.455,.015,.041,SCREEN,.005,steps=3)
    m.ink([(-.318,.438),(-.318,.141),(.329,.141)],.059,.017,"83A6CD")
    points = [(-.268,.189),(-.114,.290),(.064,.267),(.263,.419)]
    m.ink(points,.062,.032,LINE)
    for x,y in points:
        m.disc(x,y,.066,.036,WHITE,16)
        m.disc(x,y,.069,.024,LINE,14)
    rotate_section(m,screen_start,radians(-20),-.233,-.154)
    for x in (-.306,.306):
        m.panel(x,-.226,-.155,.183,.091,.113,.031,BLUE_GRAY,.009,steps=3)

    # Tilt the whole collectible so the keyboard is visible head-on.
    rotate_section(m,0,radians(19),0,0)
    return m


def save_laptop():
    reset()
    obj = laptop().object("laptop")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/"laptop.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS/"laptop.glb"),export_format="GLB",
                             use_selection=True,export_vertex_color="MATERIAL")
    scene,camera = studio()
    render(scene,camera,PREVIEWS/"laptop-front.png",(0,-4,0),1.24)
    render(scene,camera,PREVIEWS/"laptop-3q.png",(1.55,-4,1.75),1.24)


def comparison(rows,folder,label,sizes):
    reset()
    columns = max(map(len,rows))
    for row, models in enumerate(rows):
        for col, name in enumerate(models):
            obj = load_object(SOURCE.parent/f"{name}.blend")
            obj.location = ((col-(columns-1)/2)*1.18,0,((len(rows)-1)/2-row)*1.10)
            obj.rotation_euler = (.24,.075,-.27)
    scene,camera = studio()
    fixtures = [obj for obj in scene.objects if obj.type=="LIGHT"]
    camera.data.sensor_fit = "HORIZONTAL"
    for fixture,energy in zip(fixtures,(2,.8,1.1)):
        light = bpy.data.lights.new("Comparison light","SUN")
        light.energy,light.angle = energy,.28
        fixture.data = light
    span = columns*1.18
    for size in sizes:
        scene.render.resolution_x = round(span*size/.97)
        scene.render.resolution_y = round(len(rows)*1.10*size/.97)
        suffix = "full" if size==240 else f"{size}px"
        render(scene,camera,folder/f"{label}-{suffix}.png",(0,-7,0),span)


def main():
    outputs = [SOURCE/"laptop.blend", MODELS/"laptop.glb"]
    outputs += [PREVIEWS/f"{name}.png" for name in (
        "laptop-front","laptop-3q","research-lineup-full","final-16-full",
        "final-16-16px","final-16-26px","final-16-48px")]
    if any(path.exists() for path in outputs) and "--overwrite" not in sys.argv:
        raise FileExistsError("Step 7 outputs exist. Use --overwrite to regenerate only those outputs.")
    for folder in (MODELS,PREVIEWS):
        folder.mkdir(parents=True,exist_ok=True)
    save_laptop()
    comparison([GROUPS[-1]],PREVIEWS,"research-lineup",[240])
    ordered = [name for group in GROUPS for name in group]
    comparison([ordered[i:i+4] for i in range(0,len(ordered),4)],
               PREVIEWS,"final-16",[240,16,26,48])
    comparison(GROUPS,Path(os.environ.get("TEMP",bpy.app.tempdir)),
               "campus-step7-categories",[128])


if __name__ == "__main__":
    main()

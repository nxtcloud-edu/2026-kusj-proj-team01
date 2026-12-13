"""Render Step 2.5 variants without opening any previous output for writing.
Run: blender -b --python build_visibility.py
"""
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_academic import (
    Model, MODELS, PREVIEWS, SOURCE, DARK, IVORY, LAVENDER, CREASE,
    RULE, RED, LILAC, GOLD, render, reset, studio,
)
from build_paper_items import (
    WHITE, MINT, DEEP_MINT, SLATE, NAVY, paper_layer, load_object,
)

def exam_notes():
    m = Model()
    m.panel(.045, 0, -.054, .71, .99, .058, .060, DARK, .013)
    m.panel(.045, 0, -.006, .695, .965, .061, .051, IVORY, .013)
    m.panel(.045, 0, .045, .705, .985, .050, .055, LAVENDER, .013)
    m.panel(.074, 0, .075, .575, .883, .018, .043, "F9F0FC", steps=3)
    m.panel(.394, .215, .006, .145, .115, .023, .020, "EE78A4", steps=2)
    m.panel(.395, -.013, -.004, .152, .106, .023, .020, "FFCF65", steps=2)
    m.panel(.389, -.151, -.019, .125, .093, .019, .018, "F4AD55", steps=2)
    for y in [.342, .205, .068, -.069, -.206, -.343]:
        m.ring(-.295, y, .006, .085, .014, DARK, plane="xz", longitudinal=12)
        m.disc(-.213, y, .0725, .024, CREASE, 10)
    for y, end in [(.309,.295),(.242,.234),(.168,.286),(-.121,.292),(-.188,.235),(-.261,.294),(-.319,.178)]:
        m.ink([(-.154,y),(-.063,y)], .088, .021, LAVENDER)
        m.ink([(-.027,y),(end,y)], .088, .016, RULE)
    m.ink([(-.034,-.014),(.018,.104),(.067,-.014)], .092, .023, "CA415D")
    m.ink([(-.012,.032),(.049,.032)], .095, .017, "CA415D")
    m.ink([(.087,.044),(.159,.044)], .092, .021, "CA415D")
    m.ink([(.123,.008),(.123,.080)], .095, .021, "CA415D")
    m.ring(.059, .043, .094, .137, .013, RED, longitudinal=18)
    return m

def certificate():
    m = Model()
    m.panel(0, 0, 0, 1, .65, .123, .093, "91D0BD", .024, steps=5)
    m.panel(0, 0, .062, .932, .582, .035, .072, IVORY, .012, steps=5)
    m.panel(0, 0, -.061, .918, .570, .025, .068, LILAC, .009)
    m.panel(-.258, -.030, .082, .254, .306, .018, .036, "CEF0E4", steps=3)
    m.disc(-.258, .011, .094, .059, "438C7F", 18)
    m.panel(-.258, -.101, .093, .173, .104, .013, .049, "438C7F", steps=3)
    for y, end in [(.071,.346),(.004,.301),(-.064,.220),(-.132,.156)]:
        m.ink([(-.071,y),(end,y)], .084, .020, CREASE)
    m.ink([(-.14,.186),(.171,.186)], .084, .028, DARK)
    m.ink([(-.367,.190),(-.297,.190)], .084, .022, GOLD)
    m.ink([(.303,.190),(.373,.190)], .084, .022, GOLD)
    m.disc(.314,-.131,.089,.0955,GOLD,20)
    m.ring(.314,-.131,.092,.069,.008,"FFD781",longitudinal=18)
    m.ink([(.280,-.130),(.303,-.154),(.350,-.106)], .101, .019, IVORY)
    m.ink([(-.32,.10),(.33,.10)], -.075, .024, "AA9ACB")
    m.ink([(-.32,.031),(.13,.031)], -.075, .014, "B9AAD6")
    return m

def resume():
    model = Model()
    model.panel(0, 0, 0, .70, 1, .112, .057, WHITE, .019)
    model.panel(0, .400, .060, .62, .145, .014, .027, "50BCA0")
    model.panel(-.188, .212, .060, .226, .244, .016, .041, "C3EDDF")
    model.disc(-.188, .244, .070, .0552, DEEP_MINT)
    model.panel(-.188, .156, .071, .155, .091, .014, .035, DEEP_MINT, steps=3)
    for y, end, width in [(.257,.254,.026),(.190,.226,.019),(.129,.169,.019)]:
        model.ink([(-.028,y),(end,y)], .059, width, SLATE)
    model.ink([(-.274,.035),(.271,.035)], .060, .020, "51BBA0")
    for y, end in [(-.070,.245),(-.167,.211),(-.264,.093)]:
        model.ink([(-.278,y),(-.254,y-.022),(-.206,y+.026)], .062, .02875, DEEP_MINT)
        model.ink([(-.165,y),(end,y)], .060, .021, SLATE)
    model.disc(.232,-.354,.062,.077,"4DB99F",18)
    model.ink([(.196,-.351),(.222,-.378),(.271,-.325)], .067, .023, WHITE)
    model.ink([(-.23,.27),(.18,.27)], -.059, .025, MINT)
    return model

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
    paper_layer(model, -.006, -.026, -.206, -.024, "506589")
    # A wide clamp wraps over the upper edge. The pale stroke is the raised handle.
    model.panel(.023,.423,.044,.296,.145,.139,.034,"34496F",.012,steps=3)
    model.panel(.023,.475,.011,.296,.095,.113,.034,"34496F",.009,steps=3)
    model.panel(.023,.469,.121,.170,.130,.020,.027,"6586C3",.005,steps=3)
    model.panel(.023,.496,.134,.094,.028,.012,.009,"E4EAF7",steps=2)
    model.ink([(-.272,.303),(.195,.303)], .081, .035, NAVY)
    for y,end in [(.224,.275),(.154,.227),(.086,.265)]:
        model.ink([(-.263,y),(end,y)], .081, .019, "8B8D9E")
    model.ink([(-.265,.006),(-.265,-.326),(.286,-.326)], .082, .026, "405E94")
    for x,height,color in [(-.152,.128,"719FDE"),(.003,.204,"637FDB"),(.165,.285,"3B5DA3")]:
        model.panel(x,-.295+height/2,.084,.112,height,.014,.018,color,steps=3)
    return model


VARIANTS = {
    "exam_notes": exam_notes, "certificate": certificate,
    "resume": resume, "research_paper": research_paper,
}
STEMS = ["textbook", *VARIANTS]
SOURCE_OUT = SOURCE / "visibility"
MODELS_OUT = MODELS / "visibility"
PREVIEW_OUT = PREVIEWS / "visibility"


def save_variant(name, build):
    reset()
    obj = build().object(name)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE_OUT / f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS_OUT / f"{name}.glb"),
                             export_format="GLB", use_selection=True, export_vertex_color="MATERIAL")


def lineup():
    reset()
    # Upper row is the original set; lower row is the adjusted set.
    for row, height in enumerate((.61, -.61)):
        for i, name in enumerate(STEMS):
            obj = VARIANTS[name]().object(name) if row and name in VARIANTS else load_object(name)
            obj.location = ((i - 2) * 1.17, 0, height)
            obj.rotation_euler = (.24, .07, -.25)
    scene, camera = studio()
    # Directional lighting gives both rows the same illumination at different heights.
    lights = [obj for obj in scene.objects if obj.type == "LIGHT"]
    for fixture, energy in zip(lights, (2.0, .8, 1.1)):
        light = bpy.data.lights.new("Comparison light", "SUN")
        light.energy = energy
        light.angle = .25
        fixture.data = light
    for size in (240, 16, 26, 48):
        scale = 5.98
        scene.render.resolution_x = round(scale * size / .97)
        scene.render.resolution_y = round(2.46 * size / .97)
        label = "full" if size == 240 else f"{size}px"
        render(scene, camera, PREVIEW_OUT / f"before-after-{label}.png", (0, -7, 0), scale)


def main():
    if "--previews-only" in sys.argv:
        lineup()
        return
    outputs = [folder / f"{name}.{suffix}" for name in VARIANTS
               for folder, suffix in ((SOURCE_OUT, "blend"), (MODELS_OUT, "glb"))]
    outputs += [PREVIEW_OUT / f"before-after-{label}.png" for label in ("full", "16px", "26px", "48px")]
    if any(path.exists() for path in outputs) and "--overwrite" not in sys.argv:
        raise FileExistsError("Step 2.5 outputs exist. Use --overwrite to regenerate only these variants.")
    for folder in (SOURCE_OUT, MODELS_OUT, PREVIEW_OUT):
        folder.mkdir(parents=True, exist_ok=True)
    for name, build in VARIANTS.items():
        save_variant(name, build)
    lineup()


if __name__ == "__main__":
    main()

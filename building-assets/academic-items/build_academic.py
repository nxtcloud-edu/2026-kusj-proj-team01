"""Build the three academic collectibles and their previews in background Blender.

Run from any directory with:
    blender -b --python build_academic.py -- all
Use textbook, exam_notes or certificate in place of all for one item.
Pass --overwrite to replace outputs from an earlier run of this script.
"""
import bpy
from math import cos, pi, sin
from mathutils import Vector
from pathlib import Path
import sys

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[1]
MODELS = ROOT / "dist" / "assets" / "collectibles" / "academic"
PREVIEWS = SOURCE / "previews"
# The shipped star is .93 units tall and approximately .97 units wide.
STAR_SPAN = .97

PURPLE = "8174BD"
LAVENDER = "B5A5DF"
LILAC = "E6DDF5"
DARK = "5F508E"
CREASE = "9C87CB"
IVORY = "FFF4DC"
RULE = "DAD1EA"
GOLD = "EDBE5F"
RED = "DA6173"
PINK = "F598B5"


class Model:
    """Build one mesh with a single glTF vertex-color material."""
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.colors = []
        self.smooth = []

    def add(self, points, faces, color, smooth=False):
        offset = len(self.vertices)
        self.vertices.extend(points)
        for face in faces:
            self.faces.append(tuple(offset + index for index in face))
            self.colors.append(color)
            self.smooth.append(smooth)

    def panel(self, x, y, z, width, height, depth, radius, color, bevel=0, steps=4):
        """Extrude a rounded rectangle around its center, optionally beveling the rim."""
        def outline(inset):
            w, h, r = width / 2 - inset, height / 2 - inset, radius - inset
            corners = [(w-r, h-r), (-w+r, h-r), (-w+r, -h+r), (w-r, -h+r)]
            return [(x+cx+r*cos(a), y+cy+r*sin(a))
                    for i, (cx, cy) in enumerate(corners)
                    for a in [i*pi/2 + j*pi/(2*steps) for j in range(steps+1)]]

        low, high = z - depth / 2, z + depth / 2
        ring_defs = [(low, 0), (high, 0)]
        if bevel:
            ring_defs = [(low, bevel), (low+bevel, 0), (high-bevel, 0), (high, bevel)]
        n = len(outline(0))
        points = [(px, py, pz) for pz, inset in ring_defs for px, py in outline(inset)]
        faces = [tuple(reversed(range(n)))]
        for layer in range(len(ring_defs)-1):
            for i in range(n):
                a, b = layer*n+i, layer*n+(i+1)%n
                faces.append((a, b, b+n, a+n))
        faces.append(tuple(range(len(points)-n, len(points))))
        self.add(points, faces, color)

    def flat(self, xy, z, color):
        points = [(x, y, z) for x, y in xy]
        self.add(points, [tuple(range(len(points)))], color)

    def disc(self, x, y, z, r, color, segments=14):
        self.flat([(x+r*cos(i*2*pi/segments), y+r*sin(i*2*pi/segments))
                   for i in range(segments)], z, color)

    def ink(self, xy, z, width, color, closed=False):
        """Add flat connected strokes with round joins."""
        pairs = list(zip(xy, xy[1:] + (xy[:1] if closed else [])))
        direction = -1 if z < 0 else 1
        start = len(self.faces)
        for index, ((ax, ay), (bx, by)) in enumerate(pairs):
            side = Vector((ay-by, bx-ax)).normalized() * (width/2)
            dx, dy = side
            self.flat([(ax+dx, ay+dy), (ax-dx, ay-dy),
                       (bx-dx, by-dy), (bx+dx, by+dy)], z + direction * index * .00025, color)
        for x, y in xy:
            self.disc(x, y, z + direction * .002, width/2, color, 8)
        if direction < 0:
            self.faces[start:] = [tuple(reversed(face)) for face in self.faces[start:]]

    def ring(self, x, y, z, major, tube, color, plane="xy", longitudinal=16, radial=5):
        points = []
        for i in range(longitudinal):
            a = 2*pi*i/longitudinal
            for j in range(radial):
                b = 2*pi*j/radial
                r = major + tube*cos(b)
                u, v, w = r*cos(a), r*sin(a), tube*sin(b)
                offset = (u, v, w) if plane == "xy" else (u, -w, v)
                points.append(tuple(a+b for a,b in zip((x,y,z), offset)))
        faces = [(i*radial+j, ((i+1)%longitudinal)*radial+j,
                  ((i+1)%longitudinal)*radial+(j+1)%radial, i*radial+(j+1)%radial)
                 for i in range(longitudinal) for j in range(radial)]
        self.add(points, faces, color, smooth=True)

    def object(self, name):
        # Author in the XY plane. Export upright with +Y up and +Z facing the camera in glTF.
        lower = Vector(tuple(min(p[i] for p in self.vertices) for i in range(3)))
        upper = Vector(tuple(max(p[i] for p in self.vertices) for i in range(3)))
        center = (lower + upper) / 2
        scale = STAR_SPAN / max(upper.x - lower.x, upper.y - lower.y)
        points = [((x-center.x)*scale, -(z-center.z)*scale, (y-center.y)*scale)
                  for x, y, z in self.vertices]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(points, [], self.faces)
        mesh.update()
        color = mesh.color_attributes.new(name="Academic palette", type="BYTE_COLOR", domain="CORNER")
        for polygon, hex_rgb, smooth in zip(mesh.polygons, self.colors, self.smooth):
            polygon.use_smooth = smooth
            rgba = tuple(int(hex_rgb[i:i+2], 16)/255 for i in (0, 2, 4)) + (1,)
            for loop in polygon.loop_indices:
                color.data[loop].color_srgb = rgba
        mesh.color_attributes.active_color = color
        material = bpy.data.materials.get("Academic pastel")
        if not material:
            material = bpy.data.materials.new("Academic pastel")
            material.use_nodes = True
            nodes = material.node_tree.nodes
            shader = nodes.get("Principled BSDF")
            shader.inputs["Roughness"].default_value = .48
            shader.inputs["Metallic"].default_value = 0
            attribute = nodes.new("ShaderNodeVertexColor")
            attribute.layer_name = color.name
            material.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.calc_loop_triangles()
        count = len(mesh.loop_triangles)
        if not 500 <= count <= 2000:
            raise ValueError(f"{name}: {count} triangles outside the target budget")
        print(f"{name}: {count} triangles; dimensions {tuple(obj.dimensions)}", flush=True)
        return obj


def textbook():
    m = Model()
    m.panel(.025, 0, 0, .69, .92, .215, .075, IVORY, .023)
    m.panel(0, 0, -.12, .755, .99, .081, .078, DARK, .023)
    m.panel(0, 0, .12, .755, .99, .083, .078, PURPLE, .024)
    m.panel(-.308, 0, 0, .16, .95, .295, .068, DARK, .022)
    m.panel(-.238, 0, .157, .024, .82, .018, .010, LAVENDER, steps=2)
    m.panel(.05, 0, .163, .55, .775, .014, .062, CREASE, steps=3)
    for z in [-.062, -.028, .012, .05]:
        # Page-edge rules are on the fore-edge and foot of the book.
        m.add([(.370,-.37,z),(.370,.37,z),(.370,.37,z+.007),(.370,-.37,z+.007)],
              [(0,1,2,3)], "DFCFB8")
        m.add([(-.25,-.461,z),(.30,-.461,z),(.30,-.461,z+.007),(-.25,-.461,z+.007)],
              [(0,1,2,3)], "DFCFB8")
    m.ink([(-.072,.226),(.063,.283),(.197,.226),(.183,.100),(.063,.025),(-.057,.100)],
          .175, .022, GOLD, closed=True)
    m.ink([(.017,.192),(.017,.124),(.038,.095),(.088,.095),(.109,.124),(.109,.192)],
          .176, .025, IVORY)
    for y, end in [(-.095,.197),(-.157,.158),(-.219,.113)]:
        m.ink([(-.104,y),(end,y)], .175, .018, LILAC)
    ribbon = [(.282,-.204),(.448,-.225),(.417,-.259),(.452,-.294),(.282,-.272)]
    m.flat(list(reversed(ribbon)), .035, GOLD)
    m.flat(ribbon, .025, "D99148")
    return m


def exam_notes():
    m = Model()
    m.panel(.045, 0, -.054, .71, .99, .058, .060, DARK, .013)
    m.panel(.045, 0, -.006, .695, .965, .061, .051, IVORY, .013)
    m.panel(.045, 0, .045, .705, .985, .050, .055, LAVENDER, .013)
    m.panel(.074, 0, .075, .575, .883, .018, .043, "F9F0FC", steps=3)
    m.panel(.394, .215, .006, .145, .115, .023, .020, PINK, steps=2)
    m.panel(.395, -.013, -.004, .152, .106, .023, .020, "FFE38A", steps=2)
    m.panel(.389, -.151, -.019, .125, .093, .019, .018, GOLD, steps=2)
    for y in [.342, .205, .068, -.069, -.206, -.343]:
        m.ring(-.295, y, .006, .085, .014, DARK, plane="xz", longitudinal=12)
        m.disc(-.213, y, .0725, .024, CREASE, 10)
    for y, end in [(.309,.295),(.242,.234),(.168,.286),(-.121,.292),(-.188,.235),(-.261,.294),(-.319,.178)]:
        m.ink([(-.154,y),(-.063,y)], .088, .021, LAVENDER)
        m.ink([(-.027,y),(end,y)], .088, .016, RULE)
    m.ink([(-.050,.054),(-.005,.035),(.033,.060),(.082,.038),(.123,.056),(.161,.047)], .092, .023, DARK)
    m.ring(.059, .043, .094, .119, .011, RED, longitudinal=18)
    return m


def certificate():
    m = Model()
    m.panel(0, 0, 0, 1, .65, .123, .093, PURPLE, .024, steps=5)
    m.panel(0, 0, .062, .932, .582, .035, .072, IVORY, .012, steps=5)
    m.panel(0, 0, -.061, .918, .570, .025, .068, LILAC, .009)
    m.panel(-.258, -.030, .082, .254, .306, .018, .036, LAVENDER, steps=3)
    m.disc(-.258, .011, .094, .059, DARK, 18)
    m.panel(-.258, -.101, .093, .173, .104, .013, .049, DARK, steps=3)
    for y, end in [(.071,.346),(.004,.301),(-.064,.220),(-.132,.156)]:
        m.ink([(-.071,y),(end,y)], .084, .020, CREASE)
    m.ink([(-.14,.186),(.171,.186)], .084, .028, DARK)
    m.ink([(-.367,.190),(-.297,.190)], .084, .022, GOLD)
    m.ink([(.303,.190),(.373,.190)], .084, .022, GOLD)
    m.disc(.314,-.131,.089,.083,GOLD,20)
    m.ring(.314,-.131,.092,.060,.007,"FFD781",longitudinal=18)
    m.ink([(.284,-.130),(.304,-.151),(.345,-.109)], .101, .019, IVORY)
    m.ink([(-.32,.10),(.33,.10)], -.075, .024, "AA9ACB")
    m.ink([(-.32,.031),(.13,.031)], -.075, .014, "B9AAD6")
    return m


BUILDERS = {"textbook": textbook, "exam_notes": exam_notes, "certificate": certificate}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0


def studio():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 600
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("Preview lighting")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = .44
    for position, energy, size in [((-2,-3,3),250,3),((3,-2,1),145,3),((1,2,3),195,2)]:
        light = bpy.data.lights.new("Softbox", "AREA")
        light.energy, light.size = energy, size
        obj = bpy.data.objects.new("Softbox", light)
        scene.collection.objects.link(obj)
        obj.location = position
        aim(obj)
    data = bpy.data.cameras.new("Preview")
    data.type = "ORTHO"
    camera = bpy.data.objects.new("Preview", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene, camera


def aim(obj, target=(0,0,0)):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z", "Y").to_euler()


def render(scene, camera, path, position, scale):
    camera.location = position
    camera.data.ortho_scale = scale
    aim(camera)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def build_item(name):
    reset()
    obj = BUILDERS[name]().object(name)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=str(MODELS / f"{name}.glb"), export_format="GLB",
                              use_selection=True, export_vertex_color="MATERIAL")
    scene, camera = studio()
    render(scene, camera, PREVIEWS / f"{name}-front.png", (0,-4,0), 1.22)
    side = 1.6 if name == "textbook" else -1.6
    render(scene, camera, PREVIEWS / f"{name}-3q.png", (side,-4,1.7), 1.22)


def comparison():
    reset()
    for index, (name, build) in enumerate(BUILDERS.items()):
        obj = build().object(name)
        obj.location.x = (index-1)*1.20
        obj.rotation_euler = (0, .10, -.24)
    scene, camera = studio()
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 450
    render(scene, camera, PREVIEWS / "academic-lineup.png", (0,-6,2.05), 3.72)
    # Same-angle line-up at about 26 screen pixels per item.
    scene.render.resolution_x = 102
    scene.render.resolution_y = 43
    render(scene, camera, PREVIEWS / "academic-lineup-26px.png", (0,-6,2.05), 3.72)


def main(selected=None):
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    selected = selected or next((arg for arg in args if not arg.startswith("--")), "all")
    names = list(BUILDERS) if selected == "all" else [selected]
    if not all(name in BUILDERS for name in names):
        raise ValueError(f"Unknown model: {selected}")
    outputs = [path for name in names for path in (
        SOURCE / f"{name}.blend", MODELS / f"{name}.glb",
        PREVIEWS / f"{name}-front.png", PREVIEWS / f"{name}-3q.png")]
    if selected == "all":
        outputs.extend(PREVIEWS / name for name in ("academic-lineup.png", "academic-lineup-26px.png"))
    if "--overwrite" not in args:
        existing = [path for path in outputs if path.exists()]
        if existing:
            raise FileExistsError(f"Refusing to replace existing outputs: {existing}")
    MODELS.mkdir(parents=True, exist_ok=True)
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    for name in names:
        build_item(name)
    if selected == "all":
        comparison()


if __name__ == "__main__":
    main()

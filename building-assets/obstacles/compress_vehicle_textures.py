"""Re-export an existing optimized model using high-quality JPEG textures."""
import bpy
import sys
from pathlib import Path
source, output = map(lambda x: Path(x).resolve(), sys.argv[sys.argv.index('--') + 1:])
if source == output or output.exists():
    raise SystemExit('Output must be a new file')
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source))
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_animations=False,
                          export_image_format='JPEG', export_jpeg_quality=90, export_image_quality=90)
print(f'COMPACT {output} {output.stat().st_size} bytes')

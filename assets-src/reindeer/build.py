"""Regenerate the original reindeer. Run with blender -b -P assets-src/reindeer/build.py"""
from pathlib import Path
import sys
import bpy
here=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(here))
from geometry import Skin,materials
from anatomy import body
from rig import create,animations

project=here.parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=24
arm=create()
skin=Skin()
body(skin)
mesh=skin.object(materials(),arm)
# Individual variation is editable in Blender and carried into glTF as a shape key.
mesh.shape_key_add(name="Basis")
fan=mesh.shape_key_add(name="AntlerFan")
for vertex in fan.data:
    x,y,z=vertex.co
    growth=max(0,min(1,(z-1.83)/.59))
    if growth:
        vertex.co.x += x*.21*growth
        vertex.co.y -= .084*growth*growth
        vertex.co.z += (.05 if x>0 else -.042)*growth
animations(arm)
mesh["species"]="Rangifer tarandus"
arm["animation notes"]="Eight editable NLA strips. For a grounded pose, enable each hoof placement IK constraint and move the corresponding IK target."
bpy.ops.object.select_all(action="DESELECT")
mesh.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"WinterReindeer.blend"),compress=True)
bpy.ops.export_scene.gltf(filepath=str(project/"public/models/reindeer.glb"),
    export_format="GLB",export_yup=True,export_animations=True,export_def_bones=True,
    export_animation_mode="NLA_TRACKS",export_morph_normal=False,export_all_vertex_colors=True,export_force_sampling=True)

"""Bake the hand-rigged Blender animal's eight clips into identical camera projections."""
import os
from pathlib import Path
import bpy
from mathutils import Vector

folder=Path(os.environ.get("REINDEER_FRAME_DIR","/tmp/reindeer-flight-frames"))
folder.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=5
scene.cycles.use_denoising=False
scene.render.resolution_x=160
scene.render.resolution_y=208
scene.render.resolution_percentage=100
scene.render.film_transparent=True
world=bpy.data.worlds.new("Blue-hour ambient light")
scene.world=world
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.36,.49,.73,1)
for position,power,color in [((-3,-3,4),410,(1,.79,.54)),((3,2,5),740,(.83,.9,1))]:
    bpy.ops.object.light_add(type='AREA',location=position)
    light=bpy.context.object
    light.data.energy=power
    light.data.shape='DISK'
    light.data.size=4
    light.data.color=color
    light.rotation_euler=(Vector((0,0,1))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.24,-4.6,2.05))
camera=bpy.context.object
scene.camera=camera
camera.rotation_euler=(Vector((0,.06,1.20))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'
camera.data.ortho_scale=2.75
arm=next(ob for ob in scene.objects if ob.type=='ARMATURE')
for track in arm.animation_data.nla_tracks: track.mute=True
for row,name in enumerate(["Idle","Launch","Stride","Glide","BankLeft","BankRight","Boost","Brake"]):
    action=bpy.data.actions[name]
    arm.animation_data.action=action
    first,last=action.frame_range
    for col in range(8):
        scene.frame_set(round(first+(last-first)*col/8))
        scene.render.filepath=str(folder/f"r{row}-c{col}.png")
        bpy.ops.render.render(write_still=True)

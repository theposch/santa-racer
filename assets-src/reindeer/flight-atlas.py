"""Render one direction of the original Blender animal's eight flight clips.

Set REINDEER_VIEW_DEGREES to 3, 24 or 48, and REINDEER_FRAME_DIR to a scratch directory.
Use the same environment variables with pack-atlas.py to write the browser texture.
"""
import os
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector


folder = Path(os.environ.get('REINDEER_FRAME_DIR', '/tmp/reindeer-flight-frames'))
folder.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 5
scene.cycles.use_denoising = False
scene.render.resolution_x = 160
scene.render.resolution_y = 208
scene.render.resolution_percentage = 100
scene.render.film_transparent = True

world = bpy.data.worlds.new('Blue-hour ambient light')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.36, 0.49, 0.73, 1)
for position, power, color in [((-3, -3, 4), 410, (1, 0.79, 0.54)), ((3, 2, 5), 740, (0.83, 0.9, 1))]:
    bpy.ops.object.light_add(type='AREA', location=position)
    light = bpy.context.object
    light.data.energy = power
    light.data.shape = 'DISK'
    light.data.size = 4
    light.data.color = color
    light.rotation_euler = (Vector((0, 0, 1)) - light.location).to_track_quat('-Z', 'Y').to_euler()

angle = radians(float(os.environ.get('REINDEER_VIEW_DEGREES', '3')))
bpy.ops.object.camera_add(location=(4.6 * sin(angle), -4.6 * cos(angle), 2.05))
camera = bpy.context.object
scene.camera = camera
camera.rotation_euler = (Vector((0, 0.06, 1.20)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 2.75

armature = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
for track in armature.animation_data.nla_tracks:
    track.mute = True
clips = ['Idle', 'Launch', 'Stride', 'Glide', 'BankLeft', 'BankRight', 'Boost', 'Brake']
for row, name in enumerate(clips):
    action = bpy.data.actions[name]
    armature.animation_data.action = action
    first, last = action.frame_range
    for column in range(8):
        scene.frame_set(round(first + (last - first) * column / 8))
        scene.render.filepath = str(folder / f'r{row}-c{column}.png')
        bpy.ops.render.render(write_still=True)

"""Verify the stored kit against its runtime dimensions, contact planes and sample builds."""
import bpy
import json
from mathutils import Vector

scene=bpy.context.scene
mounts=json.loads(scene['Equipment mounts'])
parts=json.loads(scene['Equipment catalog'])
assert len(mounts)==5 and len(parts)==15
assert all(image.packed_file for image in bpy.data.images if image.source=='FILE')
options={c['part_id']:c for c in bpy.data.collections if 'part_id' in c}
assert len(options)==15
clips=0
for part in parts:
    id,slot=part['id'],part['slot']
    group=options[id]
    assert group.hide_viewport==(id!='stock-'+slot) and group.hide_render==group.hide_viewport
    parent=bpy.data.objects['Part.'+id]
    socket=bpy.data.objects['Socket.'+slot]
    assert parent.parent==socket
    assert parent.location.length<.00001
    assert (socket.location-Vector(mounts[slot]['origin'])).length<.00001
    group.hide_viewport=False
    group.hide_render=False
    bpy.context.view_layer.update()
    meshes=[m for m in group.objects if m.type=='MESH']
    assert len(meshes)==group['runtime_meshes'] and len(meshes)>2
    corners=[o.matrix_world@Vector(point) for o in meshes for point in o.bound_box]
    for axis in range(3):
        assert abs(min(v[axis] for v in corners)-group['runtime_min'][axis])<1e-4,(id,'min',axis)
        assert abs(max(v[axis] for v in corners)-group['runtime_max'][axis])<1e-4,(id,'max',axis)
    for index,centre in enumerate(mounts[slot]['feet']):
        name=slot+'.'+str(index)
        receiver=next(mesh for mesh in bpy.data.objects if mesh.get('fitting')=='Receiver.'+name)
        foot=next(mesh for mesh in meshes if mesh['fitting']=='Foot.'+name)
        c=Vector(centre)
        r=receiver.matrix_world.translation
        f=foot.matrix_world.translation
        assert abs(f.z+.011-c.z)<.00001
        assert abs(r.z-.011-c.z)<.00001
        assert (r.xy-f.xy).length<.00001
        clips+=1
    group.hide_viewport=True
    group.hide_render=True

builds=[{s:'stock-'+s for s in mounts},
        {'drive':'longstride','runners':'carvers','booster':'stock-booster','gear':'quickrack','harness':'snapline'},
        {'drive':'quickstart','runners':'stock-runners','booster':'afterglow','gear':'glidewrap','harness':'steadyline'},
        {'drive':'stock-drive','runners':'streamlines','booster':'flashpair','gear':'stock-gear','harness':'stock-harness'}]
for build in builds:
    for id,c in options.items():
        c.hide_viewport=c.hide_render=id!=build[c['slot']]
    bpy.context.view_layer.update()
    actual={o['part_id'] for o in bpy.context.visible_objects if o.get('part_id')}
    assert actual==set(build.values()),actual
print(f'Kit verification passed: {len(mounts)} mount datums, {len(options)} distinct modules, {clips} mating planes, {len(builds)} mixed loadouts; all linked texture files packed.')

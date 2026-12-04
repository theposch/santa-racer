"""Build the editable modular carriage from the exact unbatched game geometry."""
import bpy
import json
import pathlib
import sys
from mathutils import Vector

source, output, texture_dir = sys.argv[sys.argv.index('--') + 1:]
model = json.load(open(source))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene['Vehicle forward'] = '+Y'
scene['Vehicle up'] = '+Z'
scene['Game units'] = 'metres'
scene['Equipment mounts'] = json.dumps(model['mounts'])
scene['Equipment catalog'] = json.dumps(model['parts'])

def collection(label, parent):
    result = bpy.data.collections.new(label)
    parent.children.link(result)
    return result

def empty(label, parent, coll, position=(0,0,0)):
    obj = bpy.data.objects.new(label,None)
    coll.objects.link(obj)
    obj.empty_display_type='PLAIN_AXES'
    obj.empty_display_size=.092
    obj.parent=parent
    obj.location=position
    return obj

fixed = collection('01 · Coach and chassis',scene.collection)
kit = collection('02 · Interchangeable equipment',scene.collection)
vehicle=empty('Alpine S-01',None,fixed)
sockets={}
variants={}
fixed_groups={}
material_cache={}
def material(spec):
    key=json.dumps(spec,sort_keys=True)
    if key in material_cache: return material_cache[key]
    label='Cranberry lacquer' if spec['coat'] else spec['texture'] or 'Finish'
    m=bpy.data.materials.new(label.title())
    m.diffuse_color=(*spec['color'],1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    for name,value in [('Base Color',m.diffuse_color),('Roughness',spec['roughness']),
                       ('Metallic',spec['metalness']),('Coat Weight',spec['coat']),('Coat Roughness',spec['coatRoughness']),
                       ('Emission Color',(*spec['emissive'],1)),('Emission Strength',spec['strength'])]:
        bs.inputs[name].default_value=value
    if spec['texture']:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(pathlib.Path(texture_dir)/('sleigh-'+spec['texture']+'.webp')),check_existing=True)
        if spec.get('alpha'): m.node_tree.links.new(tex.outputs['Alpha'],bs.inputs['Alpha'])
        tint=m.node_tree.nodes.new('ShaderNodeMixRGB')
        tint.blend_type='MULTIPLY'
        tint.inputs[0].default_value=1
        tint.inputs[1].default_value=m.diffuse_color
        m.node_tree.links.new(tex.outputs['Color'],tint.inputs[2])
        m.node_tree.links.new(tint.outputs[0],bs.inputs['Base Color'])
    def packed_data_texture(name):
        node=m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image=bpy.data.images.load(str(pathlib.Path(texture_dir)/('sleigh-'+name+'.webp')),check_existing=True)
        node.image.colorspace_settings.name='Non-Color'
        return node
    if spec.get('normal'):
        normal=packed_data_texture(spec['normal'])
        normal_node=m.node_tree.nodes.new('ShaderNodeNormalMap')
        normal_node.inputs['Strength'].default_value=spec['normalScale']
        m.node_tree.links.new(normal.outputs['Color'],normal_node.inputs['Color'])
        m.node_tree.links.new(normal_node.outputs['Normal'],bs.inputs['Normal'])
    if spec.get('orm'):
        orm=packed_data_texture(spec['orm'])
        split=m.node_tree.nodes.new('ShaderNodeSeparateColor')
        factor=m.node_tree.nodes.new('ShaderNodeMath')
        factor.operation='MULTIPLY'
        factor.inputs[1].default_value=spec['roughness']
        m.node_tree.links.new(orm.outputs['Color'],split.inputs['Color'])
        m.node_tree.links.new(split.outputs['Green'],factor.inputs[0])
        m.node_tree.links.new(factor.outputs[0],bs.inputs['Roughness'])
    material_cache[key]=m
    return m

for slot,mount in model['mounts'].items():
    coll=collection(slot.title(),kit)
    pivot=empty('Socket.'+slot,vehicle,coll,mount['origin'])
    pivot['slot']=slot
    pivot['Mount datum XYZ in metres']=mount['origin']
    receiver=collection('Receiver · '+slot,coll)
    sockets[slot]=(pivot,receiver)
    for part in (p for p in model['parts'] if p['slot']==slot):
        label=part['id']
        option=collection('Module · '+label,coll)
        option['part_id']=label
        option['slot']=slot
        is_stock=label=='stock-'+slot
        option.hide_render=not is_stock
        option.hide_viewport=not is_stock
        handle=empty('Part.'+label,pivot,option)
        handle['catalog_id']=label
        handle['display_name']=part['name']
        variants[label]=(handle,option)

for piece in model['pieces']:
    slot=piece['slot']
    if piece['partId']:
        parent,coll=variants[piece['partId']]
    elif slot:
        parent,coll=sockets[slot]
    else:
        parent=vehicle
        key=piece['group'] or 'Fittings'
        if key not in fixed_groups: fixed_groups[key]=collection(key,fixed)
        coll=fixed_groups[key]
    verts=piece['verts']
    # Pivot each component on its own bounding-box centre for convenient editing.
    midpoint=Vector([(min(v[i] for v in verts)+max(v[i] for v in verts))*.5 for i in range(3)])
    mesh=bpy.data.meshes.new(piece['name'])
    mesh.from_pydata([tuple(Vector(v)-midpoint) for v in verts],[],piece['triangles'])
    mesh.update()
    obj=bpy.data.objects.new(piece['name'],mesh)
    coll.objects.link(obj)
    obj.parent=parent
    obj.location=midpoint-(Vector(model['mounts'][slot]['origin']) if slot else Vector((0,0,0)))
    mesh.materials.append(material(piece['mat']))
    uv=mesh.uv_layers.new(name='Surface')
    for loop in mesh.loops: uv.data[loop.index].uv=piece['uvs'][loop.vertex_index]
    for face in mesh.polygons: face.use_smooth=True
    mesh.normals_split_custom_set_from_vertices(piece['normals'])
    if piece['partId']: obj['part_id']=piece['partId']
    obj['fitting']=piece['name']

# Store runtime-reference bounds for the checker, independently of Blender transforms.
for part_id,(parent,coll) in variants.items():
    pieces=[p for p in model['pieces'] if p['partId']==part_id]
    coll['runtime_min']=[min(min(v[i] for v in p['verts']) for p in pieces) for i in range(3)]
    coll['runtime_max']=[max(max(v[i] for v in p['verts']) for p in pieces) for i in range(3)]
    coll['runtime_meshes']=len(pieces)

scene.world=bpy.data.worlds.new('Workshop ambient')
scene.world.color=(.17,.19,.21)
for loc,power,size in [((3,4,5),450,4),((-3,2,3),360,2),((2,-3,3.5),650,3)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    light=bpy.context.object
    light.data.energy=power
    light.data.shape='DISK'
    light.data.size=size
    light.rotation_euler=(Vector((0,0,.6))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(-4.2,3.5,2.3))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,.68))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera=cam
scene.render.resolution_x=1280
scene.render.resolution_y=800
scene.view_settings.view_transform='AgX'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.region_3d.view_distance=4.2
        view.region_3d.view_location=(0,0,.7)
        view.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        view.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=output,compress=True)

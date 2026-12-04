"""Surface lofts for an original winter reindeer, in meters, facing +Y."""
import math
import random
import bpy
from mathutils import Vector, noise
from math import pi, sin, cos

class Skin:
    def __init__(self):
        self.vertices, self.faces, self.colors, self.weights, self.uvs, self.slots = [], [], [], [], [], []

    def vert(self, point, color, weight, uv):
        self.vertices.append(tuple(point))
        self.colors.append(tuple(color) + (1,))
        self.weights.append({weight: 1} if isinstance(weight, str) else weight)
        self.uvs.append(uv)
        return len(self.vertices) - 1

    def face(self, indices, material):
        self.faces.append(indices)
        self.slots.append(material)

    def tube(self, keys, material, color, bone, sides=12, steps=3):
        """Catmull-Rom centerline with variable elliptical section and smooth tapered ends.
        Each key is x,y,z, transverse radius, depth radius. Cross-section 0 is anatomically lateral.
        """
        keys = [tuple(p) for p in keys]
        rings = []
        for i in range((len(keys)-1)*steps + 1):
            k = min(i//steps, len(keys)-2)
            t = i/steps - k
            a,b,c,d = keys[max(0,k-1)],keys[k],keys[k+1],keys[min(len(keys)-1,k+2)]
            vals=[.5*(2*y+(-x+z)*t+(2*x-5*y+4*z-w)*t*t+(-x+3*y-3*z+w)*t**3) for x,y,z,w in zip(a,b,c,d)]
            tangent=Vector([(-x+z)+2*(2*x-5*y+4*z-w)*t+3*(-x+3*y-3*z+w)*t*t for x,y,z,w in zip(a[:3],b[:3],c[:3],d[:3])]).normalized()
            if tangent.length < 0.00001: tangent=Vector((0,1,0))
            ref=Vector((1,0,0))
            if abs(tangent.x) > .94: ref=Vector((0,1,0))
            across=(ref-ref.dot(tangent)*tangent).normalized()
            normal=across.cross(tangent).normalized()
            ring=[]
            for j in range(sides+1):
                ang = 2*pi*j/sides
                v=Vector(vals[:3])+across*cos(ang)*max(.0003, vals[3])+normal*sin(ang)*max(.0003,vals[4])
                col = color(v) if callable(color) else color
                wt = bone(v) if callable(bone) else bone
                ring.append(self.vert(v, col, wt, (j/sides*2,i/(len(keys)*steps)*3)))
            rings.append(ring)
        for a,b in zip(rings,rings[1:]):
            for j in range(sides): self.face((a[j],b[j],b[j+1],a[j+1]),material)
        self.face(tuple(rings[0][:-1]),material)
        self.face(tuple(reversed(rings[-1][:-1])),material)

    def ellipse(self, center, scale, mat, color, bone, sides=16):
        x,y,z=center
        rx,ry,rz=scale
        keys=[]
        for i in range(9):
            a=-pi/2+pi*i/8
            keys.append((x,y+ry*sin(a),z,rx*max(.003,cos(a)),rz*max(.003,cos(a))))
        self.tube(keys,mat,color,bone,sides,1)

    def object(self, materials, arm):
        mesh=bpy.data.meshes.new("Winter coat • stitched harness • antlers")
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        obj=bpy.data.objects.new("Rangifer winter adult",mesh)
        bpy.context.collection.objects.link(obj)
        for m in materials: mesh.materials.append(m)
        col=mesh.color_attributes.new(name="Pigment",type="FLOAT_COLOR",domain="POINT")
        for item,rgba in zip(col.data,self.colors): item.color=rgba
        uv=mesh.uv_layers.new(name="Fiber coordinates")
        for polygon,slot in zip(mesh.polygons,self.slots):
            polygon.material_index=slot
            polygon.use_smooth=True
            for li in polygon.loop_indices: uv.data[li].uv=self.uvs[mesh.loops[li].vertex_index]
        groups={b.name:obj.vertex_groups.new(name=b.name) for b in arm.data.bones}
        for i,weights in enumerate(self.weights):
            for name,weight in weights.items():
                if weight>0: groups[name].add([i],weight,"REPLACE")
        mod=obj.modifiers.new("Anatomical armature","ARMATURE")
        mod.object=arm
        obj.parent=arm
        return obj

def clamp(v): return max(0,min(1,v))
def mix(a,b,t): return tuple(x+(y-x)*clamp(t) for x,y in zip(a,b))
def coat(v):
    x,y,z=v
    fleck=noise.noise_vector(Vector((x*17,y*13,z*19))).x
    mottling=noise.noise_vector(v*4).y
    cream=(.49,.39,.265)
    saddle=(.142,.082,.047)
    if y<.50:
        chest=clamp((y-.03)*2.4)*clamp((1.43-z)*4)
        belly=clamp((.98-z)*5)
        color=mix(saddle,cream,max(chest,belly*.87))
        # A cool silver winter saddle and a pale rump surround the dark tail.
        color=mix(color,(.27,.22,.16),clamp((z-.98)*2)*.8)
        color=mix(color,cream,clamp((-y-.63)*7)*.85)
    else:
        ruff=clamp((.95-y)*3.7)*clamp((1.75-z)*7)
        color=mix((.18,.107,.059),cream,ruff)
        color=mix(color,(.38,.285,.18),clamp((y-1.13)*5))
    value=1+.14*fleck+.24*mottling
    return tuple(c*value for c in color)

def materials():
    """Layer fine, directional coat marks over the hand-authored regional pigment."""
    import numpy as np
    rng=np.random.default_rng(520)
    size=128
    grain=rng.normal(0,1,(size,size))
    fibers=sum(np.roll(grain,(j,j//4),axis=(0,1))*(1-j/12) for j in range(12))
    fibers=np.clip(.84+.065*fibers+.018*grain,.62,.99)
    rgba=np.ones((size,size,4),dtype='float32')
    rgba[:,:,:3]=fibers[:,:,None]
    img=bpy.data.images.new("Original winter guard hair",width=size,height=size)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    out=[]
    for name,rough,metal in [('Winter coat',.88,0),('Velvet antler',.79,0),('Hoof and muzzle',.5,0),('Glass eye',.16,0),('Bridle leather',.54,0),('Sleigh brass',.31,.78)]:
        m=bpy.data.materials.new(name)
        m.use_nodes=True
        bs=m.node_tree.nodes.get("Principled BSDF")
        bs.inputs["Roughness"].default_value=rough
        bs.inputs["Metallic"].default_value=metal
        pigment=m.node_tree.nodes.new("ShaderNodeVertexColor")
        pigment.layer_name="Pigment"
        if not out:
            tex=m.node_tree.nodes.new("ShaderNodeTexImage")
            tex.image=img
            blend=m.node_tree.nodes.new("ShaderNodeMixRGB")
            blend.blend_type="MULTIPLY"
            blend.inputs[0].default_value=1
            m.node_tree.links.new(tex.outputs["Color"],blend.inputs[1])
            m.node_tree.links.new(pigment.outputs["Color"],blend.inputs[2])
            m.node_tree.links.new(blend.outputs[0],bs.inputs["Base Color"])
        else: m.node_tree.links.new(pigment.outputs["Color"],bs.inputs["Base Color"])
        out.append(m)
    return out

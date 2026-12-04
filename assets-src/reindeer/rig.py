"""Rangifer skeleton and authored, phase-offset flight cycles."""
import bpy
from math import sin,cos,pi,radians
from mathutils import Quaternion,Vector
from anatomy import legs

def create():
    data=bpy.data.armatures.new("Rangifer • flight rig")
    arm=bpy.data.objects.new("Rangifer Rig",data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,head,tail,parent=None,deform=True):
        b=data.edit_bones.new(name)
        b.head=head
        b.tail=tail
        if parent: b.parent=data.edit_bones[parent]
        b.use_deform=deform
    bone("Pelvis",(0,-.55,1.05),(0,-.08,1.05))
    bone("Withers",(0,-.08,1.05),(0,.37,1.15),"Pelvis")
    bone("Neck",(0,.37,1.15),(0,.72,1.55),"Withers")
    bone("Poll",(0,.72,1.55),(0,1.116,1.532),"Neck")
    bone("Tail",(0,-.742,1.146),(0,-.87,.99),"Pelvis")
    for side,sg in [('L',1),('R',-1)]:
        bone("Ear."+side,(sg*.083,.719,1.672),(sg*.275,.591,1.735),"Poll")
    for name,p in legs():
        parent="Withers" if "fore" in name else "Pelvis"
        for n,suffix in enumerate(['arm','shin','cannon','hoof']):
            if n==3:
                start,end=p[3],(p[4][0],p[4][1]+.045,.023)
            else:start,end=p[n],p[n+1]
            bone(name+"."+suffix,start,end,parent)
            parent=name+"."+suffix
        x,y,z=p[3]
        bone(name+".IK",(x,y,z),(x,y+.1,z),None,False)
    bpy.ops.object.mode_set(mode='POSE')
    for name,p in legs():
        end=arm.pose.bones[name+".cannon"]
        ik=end.constraints.new("IK")
        ik.name="Hoof placement • blend in for grounded poses"
        ik.target=arm
        ik.subtarget=name+".IK"
        ik.chain_count=3
        ik.influence=0
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.show_in_front=True
    arm.data.display_type="OCTAHEDRAL"
    return arm

def animations(arm):
    tdata=arm.animation_data_create()
    for clip in ['Idle','Launch','Stride','Glide','BankLeft','BankRight','Boost','Brake']:
        action=bpy.data.actions.new(clip)
        tdata.action=action
        count=25 if clip in ['Stride','Launch','Boost'] else 49
        for step in range(9):
            frame=1+(count-1)*step/8
            phase=step*2*pi/8
            def rot(name,x=0,y=0,z=0):
                b=arm.pose.bones[name]
                basis=b.bone.matrix_local.to_quaternion()
                delta=Quaternion((0,0,1),radians(z)) @ Quaternion((0,1,0),radians(y)) @ Quaternion((1,0,0),radians(x))
                b.rotation_quaternion=basis.inverted() @ delta @ basis
                b.keyframe_insert(data_path="rotation_quaternion",frame=frame,group=name)
            tilt=13 if clip=="BankLeft" else -13 if clip=="BankRight" else 0
            movement=1 if clip in ['Launch','Stride','Boost'] else .18 if clip!="Idle" else .045
            wave=sin(phase)
            rot("Withers",movement*3*wave,tilt*.45)
            rot("Neck",movement*2.5*sin(phase-.6)+(6 if clip=="Brake" else -4 if clip=="Boost" else 0),tilt*.28,-tilt*.17)
            rot("Poll",-movement*2.6*sin(phase-.8),-tilt*.23)
            rot("Tail",5*sin(phase-.4),0,4*cos(phase))
            rot("Ear.L",3*sin(phase+.8),4*cos(phase),-2)
            rot("Ear.R",2*sin(phase-.5),-3*cos(phase),3)
            for name,p in legs():
                fg='fore' in name
                asym=.39 if name.startswith('L') else -.39
                a=phase+asym+(0 if fg else pi*.89)
                if clip=="Idle": vals=[.8*sin(a),-.6*sin(a),.6*sin(a),0]
                elif clip in ["Stride","Launch","Boost"]:
                    vals=([28*sin(a)+4,-22+24*cos(a),-21+24*sin(a-.46),9+12*cos(a)] if fg else
                          [29*sin(a)+4,21+29*cos(a-.2),-20-19*cos(a),9+12*cos(a)])
                    if clip=="Boost":vals[0]+= -19 if fg else -11
                    if clip=="Launch":
                        gather=sin(step*pi/8)
                        vals[0]+=14*gather
                        vals[1]+=(18 if fg else -16)*gather
                elif clip=="Brake":
                    vals=([-19,18,-43,-12] if fg else [17,49,-29,7])
                else: vals=([-23,-30,-35,-12] if fg else [-18,42,-38,-18])
                for suffix,value in zip(['arm','shin','cannon','hoof'],vals):
                    rot(name+"."+suffix,value+(sin(a)*2 if clip not in ['Stride','Launch','Boost','Idle'] else 0))
        action.use_fake_user=True
        tdata.action=None
        track=tdata.nla_tracks.new()
        track.name=clip
        strip=track.strips.new(clip,1,action)
        track.mute=True
    for bone in arm.pose.bones:
        bone.rotation_quaternion.identity()
    bpy.context.scene.frame_set(1)

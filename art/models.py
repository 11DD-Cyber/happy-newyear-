"""Rebuild with Blender 5.1 bpy. Coordinates in metres, Y up like the game."""
import bpy, bmesh, math
from mathutils import Vector, Euler
from pathlib import Path
from math import sin,cos,pi
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={}
def mat(hexcode):
    if hexcode not in palette:
        m=bpy.data.materials.new(hexcode)
        rgb=[(int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4)]
        m.diffuse_color=(*rgb,1)
        m.roughness=.42
        palette[hexcode]=m
    return list(palette).index(hexcode)
bm=bmesh.new()
def finish(name):
    global bm
    mesh=bpy.data.meshes.new(name)
    for m in palette.values():mesh.materials.append(m)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    bm.free()
    bm=bmesh.new()
def part(kind,c,x,y,z,w,h,d,b=.024,a=0,ry=0,rx=0):
    tmp=bmesh.new()
    if kind=='box':
        bmesh.ops.create_cube(tmp,size=1)
    elif kind=='ball':
        bmesh.ops.create_uvsphere(tmp,u_segments=16,v_segments=10,radius=.5)
    else:
        bmesh.ops.create_cone(tmp,cap_ends=True,segments=20,radius1=.5,radius2=.5 if kind=='rod' else .15,depth=1)
    bmesh.ops.scale(tmp,vec=(w,d,h),verts=list(tmp.verts))
    if kind!='ball' and b:
        bmesh.ops.bevel(tmp,geom=list(tmp.edges),offset=min(b,w*.44,h*.44,d*.44),segments=3,affect='EDGES')
    rot=Euler((rx,-a,ry),'XYZ').to_matrix()
    vs={v:bm.verts.new(rot@v.co+Vector((x,-z,y))) for v in tmp.verts}
    idx=mat(c)
    for f in tmp.faces:
        q=bm.faces.new([vs[v] for v in f.verts])
        q.material_index=idx
        q.smooth=kind=='ball' or (kind=='rod' and len(f.verts)==4)
    tmp.free()
def box(*args,**kw):part('box',*args,**kw)
def ball(*args,**kw):part('ball',*args,**kw)
def rod(*args,**kw):part('rod',*args,**kw)
navy='182541'; cream='fff1d2'; white='fffafa'; brass='edaa52'; cherry='d82743'; teal='118eac'; gold='ffe49b'; dark='331e32'
def sculpt(c,fn,n=48,rows=30):
    # Parametric soft volumes, one continuous surface across the muzzle.
    rings=[]
    for j in range(rows+1):
        t=j/rows
        line=[]
        for i in range(n):
            x,y,z=fn(i*2*pi/n,t)
            line.append(bm.verts.new((x,-z,y)))
        rings.append(line)
    idx=mat(c)
    for j in range(rows):
        for i in range(n):
            k=(i+1)%n
            face=bm.faces.new((rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k]))
            face.material_index=idx
            face.smooth=True
def dome(c,x,y,z,rx,ry,rz,power=.82,flare=.09):
    def make(a,t):
        f=cos(pi*t)
        r=sin(pi*t)**power*(1+flare*f)
        return x+rx*r*cos(a),y-ry*f,z+rz*r*sin(a)
    sculpt(c,make)
def sculpt_soft(name, color, voxel):
    # Union intersecting forms in Blender, relax, simplify and re-smooth the silhouette.
    finish(name)
    obj=bpy.data.objects[name]
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    obj.data.remesh_voxel_size=voxel
    obj.data.use_remesh_preserve_volume=True
    bpy.ops.object.voxel_remesh()
    for tag,kind,settings in [
        ('Round','SMOOTH',dict(factor=.86,iterations=14)),
        ('Game mesh','DECIMATE',dict(ratio=.27)),
        ('Finish','SMOOTH',dict(factor=.5,iterations=3))]:
        mod=obj.modifiers.new(tag,kind)
        for k,v in settings.items():setattr(mod,k,v)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for face in obj.data.polygons:
        face.use_smooth=True
        face.material_index=mat(color)
    obj.select_set(False)
def ear(s):
    def make(a,t):
        r=sin(t*pi)**(.58 if rabbit else .47)
        if rabbit:
            return (s*(.25+.111*t+.134*t**3)+.186*r*cos(a),
                1.407+t*(.86 if s>0 else .797),
                .018-.174*t**5+.153*r*sin(a))
        return (s*(.42+.139*t)+.348*r*(1-.753*t)*cos(a),
                1.326+.608*t,.007+.23*r*(1-.41*t)*sin(a))
    sculpt(fur,make,36,32)
def charm(x,y,z,r):
    ball(brass,x,y,z,r,r,r)
    for j in range(5):
        a=2*pi*j/5
        ball('fff3ab',x+.46*r*sin(a),y+.46*r*cos(a),z,.70*r,.73*r,.70*r)
for name,fur,cloth,trim in [('berry','ffeedf','d74159','ffadb4'),('mint','f6af68','168b91','92f9da')]:
    rabbit=name=='berry'
    # Flatten the cheeks very slightly. The chin and ears share the same continuous skin.
    dome(fur,0,1.2,0,.733,.584,.598,.948,.115)
    for side in [-1,1]:ear(side)
    sculpt_soft(name+'Head',fur,.016)
    dome(fur,0,.497,0,.453,.423,.39,.94,.19)
    for side in (-1,1):
        ball(fur,side*.377,.486,-.195,.292,.356,.338,a=side*.36)
    sculpt_soft(name+'Torso',fur,.016)
    if rabbit:
        ball('fff7ec',0,.351,.387,.358,.349,.339)
    else:
        def tail(a,t):
            r=.113*sin(pi*t)**.38
            return (.533*sin(t*2.3)+r*cos(a),.31+t**2*.47,.312+.14*t+r*sin(a))
        sculpt(fur,tail)
    # Folded wool muffler, hanging end with piping and pompom
    dome(cloth,0,.689,0,.524,.13,.491,.84,0)
    dome(trim,0,.646,0,.508,.048,.477,.9,0)
    dome(cloth,0,.642,0,.52,.092,.486,.96,0)
    box(cloth,.19,.497,-.412,.197,.347,.107,.049,a=.31)
    box(trim,.228,.377,-.414,.199,.05,.111,.024,a=.31)
    ball(cream,.248,.313,-.414,.205,.14,.138)
    ball(brass,0,.602,-.489,.132,.133,.117)
    ball(dark,0,.576,-.547,.027,.026,.016)
    # Glossy bead eyes inset into fur
    for side in [-1,1]:
        x=side*.277
        dome('331923',x,1.145,-.559,.071,.079,.052,1,0)
        ball('ffffff',x-.018,1.176,-.607,.042,.042,.017)
        ball('ffe1c1',x+.02,1.127,-.61,.017,.018,.012)
    for z in [-.261,.209]:
        charm(-.431,1.716,z,.122)
    finish(name)
    dome(fur,0,.145,-.052,.187,.151,.228,.86)
    finish(name+'Boot')
# Primary and secondary feathers with a curved shaft and rounded tips.
for j in range(7):
    def plume(a,t):
        u=sin(t*pi)**.41
        x=.08+t*(1.19-j*.099)
        y=.098+t*(.31-j*.185)+.318*t*t
        return x,y+u*.149*cos(a),.029*j+.094*u*sin(a)
    sculpt('fffbed' if j%2==0 else 'e3eeff',plume,16,18)
for j in range(4):
    ball(white,.31+j*.095,.082+j*.06,.286,.48,.208,.132,a=.49)
charm(.201,.098,.366,.126)
finish('wing')
# Two-seat velvet and lacquer sled
box(cherry,0,.57,0,2.51,.664,2.92,.25)
box(brass,0,.39,0,2.53,.105,2.94,.05)
box(navy,0,.818,0,2.23,.15,2.46,.072)
for s in [-1,1]:
    box(cherry,s*1.16,.93,0,.22,.712,2.79,.1)
    box(brass,s*1.16,1.27,0,.235,.077,2.63,.036)
    box(dark,.551*s,1.128,.699,1.028,1,.29,.14,rx=.136)
    box('8d1735',.551*s,1.148,.59,.952,.81,.28,.136,rx=.136)
    for j in (-1,1):
        rod(navy,.855*s,.308,j*.943,.496,.235,.496,rx=0,a=pi/2)
box(cherry,0,1.014,-1.237,2.45,.798,.41,.165)
box(brass,0,1.388,-1.237,2.307,.09,.381,.042)
for s in (-1,1):
    ball(gold,.814*s,1.08,-1.431,.323,.323,.113)
    box(brass,0,.792,s*1.451,2.056,.058,.082)
box(brass,0,1.313,-.704,2.351,.075,.095)
finish('sled')
# Carriage for the observation wheel
rod(cherry,0,.503,0,3.25,.78,3.25,.092)
rod(brass,0,.858,0,3.322,.126,3.322,.058)
rod(navy,0,.92,0,3.1,.064,3.1)
for s in [-1,1]:
    for z in [-.98,.98]:
        rod(brass,s*1.12,1.952,z,.085,2.277,.085)
    box(navy,0,1.541,s*.99,2.193,.067,.055)
part('cone',cherry,0,3.38,0,3.744,.716,3.744)
rod(brass,0,3.062,0,3.795,.126,3.795,.058)
part('cone',white,0,3.53,0,3.177,.571,3.177)
rod(navy,0,3.997,0,.206,.562,.206)
for i in range(16):
    a=i*pi/8
    ball(gold,1.785*sin(a),2.961,1.785*cos(a),.135,.158,.135)
finish('cabin')
# Brass gas light
for y,r,h,c in [(.16,.69,.32,navy),(.53,.412,.576,navy),(.83,.461,.14,brass),(2,.19,2.44,navy),(3.16,.411,.169,brass),(3.32,.626,.144,navy),(3.811,.613,.865,gold),(4.26,.862,.132,navy)]:
    rod(c,0,y,0,r,h,r)
for s in [-1,1]:
    for t in [-1,1]:box(navy,s*.24,3.83,t*.24,.049,1,.049)
part('cone',navy,0,4.482,0,1.03,.464,1.03)
part('cone',white,0,4.55,0,.95,.413,.95)
ball(brass,0,4.862,0,.187,.24,.187)
finish('lamp')
# Chalet with gingerbread trim and striped canvas awning, front facing +Z
wood='7d3940'
box(wood,0,1.862,0,5.309,3.75,4.344,.11)
for j in range(6):
    box(wood,0,3.768+j*.31,0,5.26-.815*j,.35,4.34)
for s in [-1,1]:
    box(navy,s*1.505,4.613,0,3.94,.326,5.469,.081,a=-s*.608)
    box(white,s*1.545,4.838,0,3.959,.284,5.59,.132,a=-s*.608)
    box(brass,s*1.505,4.613,2.747,3.94,.11,.041,a=-s*.608)
    box(dark,s*2.507,1.834,2.19,.274,3.712,.312)
    for j in range(8):
        ball(gold,s*(.16+j*.39),5.374-j*.273,2.7,.132,.174,.135)
    box(gold,s*1.527,1.844,2.219,1.387,1.529,.09)
    for j in [-1,0,1]:
        box(wood,s*1.527+j*.674,1.844,2.28,.081,1.611,.107)
        box(wood,s*1.527,1.844+j*.72,2.28,1.439,.079,.107)
    box(white,s*1.527,1.031,2.284,1.553,.126,.407,.058)
box(navy,0,1.348,2.22,1.314,2.7,.172)
box(gold,0,1.88,2.318,.858,1.095,.052)
ball(brass,.42,.942,2.352,.177,.177,.163)
for j in range(15):
    c=cream if j%2 else cherry
    box(c,(j-7)*.338,3.04,2.707,.34,.135,1.277,rx=.31)
    box(c,(j-7)*.338,2.741,3.28,.34,.25,.092,.043)
box(wood,1.624,5.32,-.884,.88,2.52,.883)
box(white,1.624,6.59,-.884,1.08,.291,1.08,.11)
ball(gold,0,4.302,2.201,.746,.746,.145)
finish('lodge')
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'park.glb'),export_format='GLB',export_yup=True,export_texcoords=False)

# Arrange a contact sheet for inspection in the editable Blender source.
for obj in list(bpy.context.scene.objects):
    if obj.name.startswith(('berry','mint')):
        x=-1.5 if obj.name.startswith('berry') else 1.5
        if obj.name.endswith('Boot'):
            obj.location.x=x-.19
            other=obj.copy()
            other.location.x=x+.19
            bpy.context.collection.objects.link(other)
        else:obj.location.x=x
    else:
        obj.location.x={'wing':-6,'sled':5,'lamp':8,'cabin':11,'lodge':17}.get(obj.name,0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'park.blend'))

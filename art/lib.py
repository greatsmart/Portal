import bpy, math, sys
from mathutils import Vector, Euler
import addon_utils
addon_utils.enable('cycles')
S=None
def col(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]+[1]
MATS={}
def mat(h,rough=0.32,metal=0.0,emit=0.0,coat=0.35):
    k=(h,rough,metal,emit,coat)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(h); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=col(h); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=0.12
    b.inputs['Subsurface Weight'].default_value=0.0 if metal else 0.06; b.inputs['Subsurface Radius'].default_value=(0.1,0.1,0.1)
    if emit: b.inputs['Emission Color'].default_value=col(h); b.inputs['Emission Strength'].default_value=emit
    MATS[k]=m; return m
PARENT=None
def fin(o,m,loc=(0,0,0),rot=(0,0,0),bevel=0,seg=5,smooth=True):
    o.data.materials.clear(); o.data.materials.append(m if not isinstance(m,str) else mat(m))
    o.location=loc; o.rotation_euler=Euler([math.radians(a) for a in rot])
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(35)
    if smooth and o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
        if bevel: w=o.modifiers.new('n','WEIGHTED_NORMAL'); w.keep_sharp=False
    if PARENT: o.parent=PARENT
    return o
def box(x,y,z,m,loc=(0,0,0),rot=(0,0,0),r=0.08,seg=6):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=(x,y,z); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return fin(o,m,loc,rot,min(r,min(x,y,z)*0.49),seg)
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),bev=0.04,n=64,r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=n)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,vertices=n)
    return fin(bpy.context.object,m,loc,rot,bev)
def ball(r,m,loc=(0,0,0),sc=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=64,ring_count=32); o=bpy.context.object; o.scale=sc; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return fin(o,m,loc,rot)
def torus(R,r,m,loc=(0,0,0),rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=96,minor_segments=32); return fin(bpy.context.object,m,loc,rot)
def poly(pts,d,m,loc=(0,0,0),rot=(0,0,0),r=0.06,holes=(),fillet=0):
    """A flat shape in X/Z, d deep along Y, with soft edges."""
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(d/2-r,0.001); c.bevel_depth=r; c.bevel_resolution=5; c.offset=-r
    for ring in (pts,*holes):
        ring=rounded(ring,fillet) if fillet and ring is pts else ring
        s=c.splines.new('POLY'); s.points.add(len(ring)-1); s.use_cyclic_u=True
        for p,(x,z) in zip(s.points,ring): p.co=(x,z,0,1)
    o=bpy.data.objects.new('p',c); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.ops.object.convert(target='MESH'); o=bpy.context.object
    o.rotation_euler=(math.radians(90),0,0); bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
    fin(o,m,loc,rot); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=math.radians(40); return o
def rounded(pts,f,n=7):
    out=[]; L=len(pts)
    for i,p in enumerate(pts):
        a,b,c=Vector(pts[i-1]),Vector(p),Vector(pts[(i+1)%L]); u=(a-b); v=(c-b); k=min(f,u.length/2.05,v.length/2.05); s=b+u.normalized()*k; t=b+v.normalized()*k
        for j in range(n+1):
            w=j/n; out.append(tuple(s*(1-w)**2+b*2*w*(1-w)+t*w*w))
    return out
def circle(r,cx=0,cz=0,n=48,a0=0,a1=360): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cz+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n)]
def tube(pts,r,m,loc=(0,0,0),rot=(0,0,0),closed=False,taper=None):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True; c.resolution_u=24
    s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=min(4,len(pts)); s.use_cyclic_u=closed
    for i,(p,q) in enumerate(zip(s.points,pts)): p.co=(*q,1); p.radius=taper[i] if taper else 1
    o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); c.materials.append(mat(m) if isinstance(m,str) else m)
    o.location=loc; o.rotation_euler=Euler([math.radians(a) for a in rot])
    if PARENT: o.parent=PARENT
    if not closed and not taper:
        for q in (pts[0],pts[-1]): b=ball(r,m); b.parent=o; b.location=q
    return o
def lathe(prof,m,loc=(0,0,0),n=72):
    V=[(r*math.cos(2*math.pi*j/n),r*math.sin(2*math.pi*j/n),z) for r,z in prof for j in range(n)]; F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]
    me=bpy.data.meshes.new('l'); me.from_pydata(V,[],F); me.update(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); return fin(o,m,loc)
class group:
    def __init__(s,loc=(0,0,0),rot=(0,0,0),sc=1): s.a=(loc,rot,sc)
    def __enter__(s):
        global PARENT
        e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e); e.location=s.a[0]; e.rotation_euler=Euler([math.radians(a) for a in s.a[1]]); e.scale=(s.a[2],)*3
        e.parent=PARENT; s.old=PARENT; PARENT=e; return e
    def __exit__(s,*a):
        global PARENT; PARENT=s.old
def light(loc,size,power,c='#ffffff'):
    l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=col(c)[:3]; o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def start():
    MATS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
    s=bpy.context.scene; s.render.engine='CYCLES'; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=col('#dfe8ff'); w.node_tree.nodes['Background'].inputs[1].default_value=0.55
    light((-4,-4,6),3,420,'#fff3e2'); light((5,-3,2.5),4,130,'#cfe0ff'); light((1.5,5,4),3,260,'#ffffff'); light((0,-6,0.5),5,60)
def shoot(name,px=256,samples=48,pad=1.07,view=(0.95,-2.35,1.15)):
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(o); s.camera=o
    cam.type='PERSP'; cam.lens=85; d=Vector(view).normalized(); o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); P=[]
    for q in bpy.context.scene.objects:
        if q.type in('MESH','CURVE'): e=q.evaluated_get(dg); P+= [q.matrix_world@Vector(c) for c in e.bound_box] if q.type!='MESH' else [q.matrix_world@v.co for v in e.data.vertices]
    R=o.rotation_euler.to_matrix(); right,up=R@Vector((1,0,0)),R@Vector((0,1,0)); t=Vector((0,0,0)); tan=18/85
    for _ in range(6):
        X=[];Y=[];D=14
        for p in P: q=p-t; z=D-q.dot(d); X.append(q.dot(right)/z); Y.append(q.dot(up)/z)
        t+=right*(max(X)+min(X))/2*D+up*(max(Y)+min(Y))/2*D
    half=max(max(X)-min(X),max(Y)-min(Y))/2*pad; cam.lens=18/half; o.location=t+d*D; cam.clip_end=100
    r=s.render; r.resolution_x=r.resolution_y=px; r.film_transparent=True; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
    s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.max_bounces=6; s.view_settings.view_transform='Khronos PBR Neutral' if 'Khronos PBR Neutral' in [v.identifier for v in s.view_settings.bl_rna.properties['view_transform'].enum_items] or True else 'Standard'
    s.view_settings.exposure=0.15
    # A quick look first, to fit the drawing to the frame exactly.
    import numpy as np
    r.resolution_x=r.resolution_y=160; r.filepath='/tmp/b3d/out/_%s.png'%name; s.cycles.samples=1; s.cycles.use_denoising=False; cam.lens*=.8; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(r.filepath); A=np.array(im.pixels).reshape(160,160,4)[:,:,3]>.05; ys,xs=np.where(A); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    f=max(x1-x0,y1-y0)/160*1.03; cam.shift_x=((x0+x1)/320-.5)/f; cam.shift_y=((y0+y1)/320-.5)/f; cam.lens/=f
    r.resolution_x=r.resolution_y=px; s.cycles.samples=samples; s.cycles.use_denoising=True
    r.filepath=f'/tmp/b3d/out/{name}.png'; bpy.ops.render.render(write_still=True)

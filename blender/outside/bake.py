import bpy,os,sys,numpy as np,math
from mathutils import Vector as V
W=os.path.dirname(os.path.abspath(__file__))+'/'; bpy.ops.wm.open_mainfile(filepath=W+'outside_raw.blend'); S=bpy.context.scene; D=bpy.data; VL=bpy.context.view_layer; root=D.objects['outside']; obs=list(root.children)
def sel(l): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; VL.objects.active=l[0]
sel(obs)
for o in obs: o.data.uv_layers.active=o.data.uv_layers['Lightmap']
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.001); bpy.ops.uv.smart_project(angle_limit=1.0,island_margin=0,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
for o in obs:   # 依重要程度決定光照圖密度
    A=sum(p.area for p in o.data.polygons); u=o.data.uv_layers['Lightmap'].data; a=np.empty(len(u)*2,'f'); u.foreach_get('uv',a); q=a.reshape(-1,2); ua=0
    for p in o.data.polygons: c=q[p.loop_start:p.loop_start+p.loop_total]; x,y=c[:,0],c[:,1]; ua+=abs(np.dot(x,np.roll(y,1))-np.dot(y,np.roll(x,1)))/2
    k=.3 if o.name[:3]=='far' else .5 if o.name in('trees','vehicles','ground') or o.name[-1] in '34' else 1
    q*=math.sqrt(A/ua)*k*.01; u.foreach_set('uv',q.ravel())
sel(obs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(shape_method='AABB',rotate=True,scale=True,margin_method='FRACTION',margin=.0012); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath=W+'outside_uv.blend',compress=True)
cp=[]
for o in obs: c=o.copy(); c.data=o.data.copy(); c.parent=None; S.collection.objects.link(c); cp.append(c); o.hide_render=True
sel(cp); bpy.ops.object.join(); j=VL.objects.active; j.data.uv_layers.active=j.data.uv_layers['Lightmap']; N=2048
im=D.images.new('lm',N,N,float_buffer=True); m=D.materials['city']; n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; m.node_tree.nodes.active=n
S.render.engine='CYCLES'; S.cycles.samples=int(os.environ.get('SPP','512')); S.cycles.sample_clamp_indirect=2; S.render.bake.margin=4; S.cycles.max_bounces=5; S.cycles.transparent_max_bounces=16
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(x,'use',x.type=='METAL') for x in p.devices]; S.cycles.device='GPU'
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-4,-1.5)); own=bpy.context.object; own.scale=(26,12.6,16.2); om=D.materials.new('own'); om.use_nodes=True; own.data.materials.append(om)
S.world=w=D.worlds.new('w'); w.use_nodes=True; bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
def bake(col,k):
    bg.inputs[0].default_value=(*col,1); bg.inputs[1].default_value=k; sel([j]); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},use_clear=True); a=np.empty(N*N*4,'f'); im.pixels.foreach_get(a); a=a.reshape(N,N,4)[...,:3].copy()
    med=np.median(np.stack([np.roll(a,(y,x),(0,1)) for y in(-1,0,1) for x in(-1,0,1)]),0); hot=a.max(2)>med.max(2)*1.5+.05; a[hot]=med[hot]; return a
l=D.lights.new('sun','SUN'); l.energy=4.2; l.color=(1,.9,.74); l.angle=.009; so=D.objects.new('sun',l); S.collection.objects.link(so); so.rotation_mode='QUATERNION'; so.rotation_quaternion=V((-3.5,-7,-6)).to_track_quat('-Z','Y')
day=bake((.62,.8,1),.95); D.objects.remove(so)
c=list(root['lamps'])
for i in range(0,len(c),3): l=D.lights.new('p','POINT'); l.energy=420; l.shadow_soft_size=.25; o=D.objects.new('p',l); o.location=(c[i],c[i+1],c[i+2]-.25); S.collection.objects.link(o)
for x,y in((-9,9.2),(5,9.2),(-3.9,16),(1.6,24)): l=D.lights.new('p','POINT'); l.energy=60; l.shadow_soft_size=.4; o=D.objects.new('p',l); o.location=(x,y,-7.4); S.collection.objects.link(o)
night=bake((.5,.6,1),.035)
np.savez_compressed(W+'lm.npz',day=day.astype('f2'),night=night.astype('f2')); print('BAKED',day.max(),np.percentile(day,[50,95,99]),np.percentile(night,[50,95,99]))

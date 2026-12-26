import bpy,os,numpy as np
W=os.path.dirname(os.path.abspath(__file__))+'/'; O=W+'../props/outside.blend'; bpy.ops.wm.open_mainfile(filepath=W+'outside_uv.blend'); D=bpy.data; z=np.load(W+'lm.npz'); N=2048
def img(n,a,data): h=a.shape[0]; i=D.images.new(n,h,h); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; i.pixels.foreach_set(np.dstack([np.clip(a,0,1),np.ones((h,h))]).astype('f').ravel()); i.update(); i.pack(); return i
d=np.clip(z['day'].astype('f')/4,0,1); d=np.where(d<.0031308,d*12.92,1.055*d**(1/2.4)-.055)
n=z['night'].astype('f').mean(2).reshape(1024,2,1024,2).mean((1,3)); n=np.sqrt(np.clip(n/2.5,0,1)); a=D.images['atlas.png']
m=D.materials['city']; t=m.node_tree; P=t.nodes['Principled BSDF']; u=t.nodes.new('ShaderNodeUVMap'); u.uv_map='Lightmap'
def tex(i): x=t.nodes.new('ShaderNodeTexImage'); x.image=i; t.links.new(u.outputs[0],x.inputs[0]); return x.outputs[0]
t.links.new(tex(img('outside_day',d,False)),P.inputs['Emission Color']); P.inputs['Emission Strength'].default_value=1; s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(img('outside_night',np.repeat(n[...,None],3,2),True)),s.inputs[0]); t.links.new(s.outputs[1],P.inputs['Roughness'])
bpy.ops.wm.save_as_mainfile(filepath=O,compress=True)

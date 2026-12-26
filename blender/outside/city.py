import bpy,bmesh,math,random,os
from mathutils import Vector as V, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(11); D=bpy.data; G=-9.6; FH=3.1; R=random.uniform; W=os.path.expanduser('~/work/')
im=D.images.load(W+'atlas.png'); im.pack()
mat=D.materials.new('city'); mat.use_nodes=True; nt=mat.node_tree; P=nt.nodes['Principled BSDF']; tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=im; uvn=nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map='UVMap'; nt.links.new(uvn.outputs[0],tx.inputs[0]); ca=nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name='Tint'
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; nt.links.new(tx.outputs[0],mx.inputs[6]); nt.links.new(ca.outputs[0],mx.inputs[7]); nt.links.new(mx.outputs[2],P.inputs['Base Color']); nt.links.new(tx.outputs[1],P.inputs['Alpha']); P.inputs['Roughness'].default_value=.9
root=D.objects.new('outside',None); bpy.context.collection.objects.link(root)
class B:
    def __init__(s,name): s.n=name; s.v=[]; s.f=[]; s.uv=[]; s.c=[]; s.e=[]
    def quad(s,o,a,b,cell,tint=(1,1,1),rep=None,seed=None):   # o 左下角, a 橫向, b 縱向
        o,a,b=V(o),V(a),V(b); i=len(s.v); s.v+=[o,o+a,o+a+b,o+b]; s.f.append((i,i+1,i+2,i+3)); r,c=divmod(cell,8); e=.012/8; u,v=c/8+e,1-(r+1)/8+e; w=1/8-2*e; k,l=rep or (1,1); s.uv+=[(u,v),(u+w*k,v),(u+w*k,v+w*l),(u,v+w*l)]; s.c.append(tint); s.e.append(random.random() if seed is None else seed)
    def box(s,lo,hi,cell=19,tint=(1,1,1),skip='',cells={}):
        x,y,z=lo; X,Y,Z=hi; dx,dy,dz=(X-x,0,0),(0,Y-y,0),(0,0,Z-z); q={'S':((x,y,z),dx,dz),'N':((X,Y,z),(x-X,0,0),dz),'E':((X,y,z),dy,dz),'W':((x,Y,z),(0,y-Y,0),dz),'T':((x,y,Z),dx,dy),'B':((x,Y,z),dx,(0,y-Y,0))}
        for k,(o,a,b) in q.items():
            if k not in skip: s.quad(o,a,b,cells.get(k,cell),tint)
    def done(s):
        me=D.meshes.new(s.n); me.from_pydata(s.v,[],s.f); me.materials.append(mat); u=me.uv_layers.new(name='UVMap'); me.uv_layers.new(name='Lightmap'); x=me.uv_layers.new(name='Seed'); t=me.color_attributes.new('Tint','BYTE_COLOR','CORNER')
        for p in me.polygons:
            for k,l in enumerate(p.loop_indices): u.data[l].uv=s.uv[4*p.index+k]; x.data[l].uv=(s.e[p.index],.5); t.data[l].color=(*s.c[p.index],1)
        o=D.objects.new(s.n,me); bpy.context.collection.objects.link(o); o.parent=root; return o
TINT=[(.93,.9,.84),(.86,.8,.72),(.9,.84,.8),(.78,.82,.8),(.95,.94,.92),(.82,.74,.66),(.88,.9,.86),(.74,.74,.72)]
def facade(b,o,a,n,floors,L,tint,lod,arcade=True):   # o 左下, a 單位橫向, n 朝外法線, L 寬
    o,a,n=V(o),V(a),V(n); up=V((0,0,1)); bays=max(1,round(L/2.9)); w=L/bays; kinds=[random.choice([0,1,2,3,4,5,2,1]) for _ in range(bays)]; trim=tuple(t*.82 for t in tint)
    def obox(p,sx,sy,sz,cell=19,t=(1,1,1),cells={}):   # 從牆面 p 往外長的盒子（沒有靠牆那面）
        for q,e,f,k in ((p+n*sy,a*sx,up*sz,'F'),(p+n*0,n*sy,up*sz,'L'),(p+a*sx+n*sy,-n*sy,up*sz,'R'),(p+n*sy+up*sz,a*sx,-n*sy,'T'),(p,a*sx,n*sy,'B')): b.quad(q,e,f,cells.get(k,cell),t)
    if lod==0:
        for i in range(max(1,round(L/11))):
            k=max(1,round(L/11)); c=random.choice([16,17,18]); m=math.ceil(floors/4)
            for j in range(m): h=min(4,floors-4*j); r=h/4; b.quad(o+a*(i*L/k)+up*(j*4*FH),a*(L/k),up*(h*FH),c,tint,(1,r))
        return
    for f in range(floors):
        for i in range(bays):
            p=o+a*(i*w)+up*(f*FH); k=kinds[i] if f else (random.choice([9,9,20,20,6]) if arcade else 6); s=random.random(); b.quad(p,a*w,up*FH,k,tint if f else (.9,.9,.9),None,s)
            if not f: continue
            if lod==2 or (lod==1 and k in(2,5)):
                if k in (2,5):   # 陽台
                    d=1.05 if lod==2 else .8; obox(p+a*.12,w-.24,d,.12,19,trim); obox(p+a*.12+n*(d-.1)+up*.12,w-.24,.1,.85,6,tint)
                    b.quad(p+a*.12+up*.12,n*d,up*.85,6,tint); b.quad(p+a*(w-.12)+n*d+up*.12,-n*d,up*.85,6,tint)
                    if s>.5: b.quad(p+a*.12+n*(d-.03)+up*.97,a*(w-.24),up*(FH-.97),8,(.9,.9,.88)); b.quad(p+a*.12+up*.97,n*d,up*(FH-.97),8); b.quad(p+a*(w-.12)+n*d+up*.97,-n*d,up*(FH-.97),8)
                    elif lod==2:
                        for q in range(random.randint(2,5)): g=random.choice([(.8,.82,.86),(.32,.4,.52),(.75,.45,.38),(.9,.88,.8),(.35,.36,.38)]); x=.35+q*.42; b.quad(p+a*x+n*(d-.35)+up*(1.35+R(0,.2)),a*R(.3,.38),up*R(.6,.8),19,g) if x<w-.6 else 0
                elif k in (0,1,4) and s>.45:   # 凸出的鐵窗
                    x0,x1,z0,z1=.1*w,.9*w,.7,2.55; q=p+a*x0+up*z0; g=(.95,.95,.92); d=.5; b.quad(q+n*d,a*(x1-x0),up*(z1-z0),8,g); b.quad(q,n*d,up*(z1-z0),8,g); b.quad(q+a*(x1-x0)+n*d,-n*d,up*(z1-z0),8,g); obox(q-up*.05,x1-x0,d,.05,14,(.7,.72,.72)); b.quad(q+up*(z1-z0+.18),a*(x1-x0),n*(d+.15)-up*.18,14,random.choice([(.5,.68,.6),(.75,.75,.74),(.6,.66,.74)]))
                    if random.random()<.5:
                        for h in range(3): b.quad(q+a*(.2+h*.5)+n*.25+up*.05,a*.4,up*.42,13,(1,1,1))
                if random.random()<.38: g=.9; obox(p+a*(w*.1+R(0,.2))+up*.12,.8,.34,.56,19,(g,g,g*.97),{'F':10})   # 冷氣室外機
        if lod==2 and f: obox(o+up*(f*FH-.07),L,.07,.14,19,trim)
    if lod==2:
        for x in (.06,L-.16): obox(o+a*x+up*3,.09,.1,floors*FH-3,19,(.72,.72,.7))
def tower(b,x,y,z,r=.62,h=1.35):   # 不鏽鋼水塔
    b.box((x-r,y-r,z),(x+r,y+r,z+.08),19,(.5,.5,.5),'NTB'); 
    for sx in(-1,1):
        for sy in(-1,1): b.box((x+sx*r*.7-.04,y+sy*r*.7-.04,z),(x+sx*r*.7+.04,y+sy*r*.7+.04,z+1.1),19,(.45,.46,.46),'TB')
    z+=1.1; n=12; pt=[V((x+r*math.cos(i*2*math.pi/n),y+r*math.sin(i*2*math.pi/n),z)) for i in range(n)]
    for i in range(n):
        p,q=pt[i],pt[(i+1)%n]; b.quad(p,q-p,V((0,0,h)),15); c=V((x,y,z+h+.22)); b.quad(p+V((0,0,h)),q-p,(c-p-V((0,0,h)))*.92,15)
def building(name,x0,x1,y0,y1,floors,tint,sides,lod,roof=1):
    b=B(name); z=G; top=G+floors*FH
    for s in sides:
        o,a,n,L={'S':((x0,y0,z),(1,0,0),(0,-1,0),x1-x0),'E':((x1,y0,z),(0,1,0),(1,0,0),y1-y0),'W':((x0,y1,z),(0,-1,0),(-1,0,0),y1-y0)}[s]; facade(b,o,a,n,floors,L,tint,lod)
    for s in set('SEWN')-set(sides): b.box((x0,y0,z),(x1,y1,top),6 if lod else 7,tint,'TB'+''.join(set('SEWN')-{s}))
    b.quad((x0,y0,top),(x1-x0,0,0),(0,y1-y0,0),11,random.choice([(.62,.86,.7),(.9,.88,.84),(.75,.8,.78)])); h=.95
    for lo,hi in (((x0,y0,top),(x1,y0+.15,top+h)),((x0,y1-.15,top),(x1,y1,top+h)),((x0,y0+.15,top),(x0+.15,y1-.15,top+h)),((x1-.15,y0+.15,top),(x1,y1-.15,top+h))): b.box(lo,hi,6,tint,'B')
    if roof:
        w,l=x1-x0,y1-y0; cx,cy=x0+w*R(.3,.7),y0+l*R(.55,.72); b.box((cx-1.5,cy-1.7,top),(cx+1.5,cy+1.7,top+2.6),6,tint,'B',{'S':3})   # 樓梯間
        tower(b,cx-.65,cy-.2,top+2.6); tower(b,cx+.75,cy+.3,top+2.6,.55)
        if roof==2:   # 頂樓加蓋鐵皮屋
            X0,X1,Y0,Y1=x0+.6,x1-.8,y0+l*.42,y1-.5; c=random.choice([(.45,.62,.55),(.62,.66,.7),(.7,.42,.36)]); b.box((X0,Y0,top),(X1,Y1,top+2.4),14,(.85,.86,.84),'B',{'S':1}); b.quad((X0-.3,Y0-.5,top+2.45),(X1-X0+.6,0,0),(0,(Y1-Y0)/2+.5,.9),14,c); b.quad((X1+.3,Y1+.4,top+2.45),(X0-X1-.6,0,0),(0,(Y0-Y1)/2-.4,.9),14,c)
        for q in range(5): px,py=R(x0+.4,x1-.8),y0+R(.35,.9); b.box((px,py,top),(px+.35,py+.35,top+.32),19,(.55,.32,.24),'B'); b.quad((px-.2,py+.17,top+.3),(.75,0,0),(0,0,R(.6,1)),13); b.quad((px+.17,py-.2,top+.3),(0,.75,0),(0,0,.8),13)
        b.box((x1-1.2,y0+1.4,top),(x1-1.14,y0+1.46,top+3.2),19,(.5,.5,.5),'B'); [b.box((x1-1.8,y0+1.41,top+2.3+k*.35),(x1-.6,y0+1.44,top+2.33+k*.35),19,(.55,.55,.55)) for k in range(3)]
    return b.done()
L,Q=-4.4,2.0   # 對面巷子的左右緣
building('left_1',-15.5,L,10,19.5,5,TINT[1],'SE',2,2); building('left_0',-29,-15.7,10,20,4,TINT[3],'S',1,2)
building('left_2',-15,L-.4,19.7,30,3,TINT[4],'SE',2,2); building('left_3',-16,L,30.2,44,5,TINT[2],'SE',1,1); building('left_4',-17,L-.3,44.3,60,4,TINT[5],'SE',1,2)
building('right_1',Q,11,10,18.5,3,TINT[0],'SW',2,1); building('right_0',11.3,25,10,20,5,TINT[6],'SW',1,1); building('right_2',Q+.3,13,18.8,31,4,TINT[2],'SW',2,2); building('right_3',Q,15,31.4,46,6,TINT[7],'SW',1,1); building('right_4',Q+.5,16,46.4,62,4,TINT[1],'SW',1,2)
far=[(-34,-19,34,48,9,3),(-31,-20,58,72,12,0),(-15,-7,68,80,8,4),(3,15,70,84,11,6),(19,33,38,52,10,1),(20,34,64,80,14,4),(-8,2.5,92,106,7,2),(-26,-12,96,110,15,6),(8,22,104,118,16,3),(-52,-36,74,92,13,5),(37,52,72,90,12,2),(-48,-33,22,36,6,6),(28,44,20,34,7,5),(26,40,110,124,19,0),(-44,-30,112,126,18,4)]
for i,(a,b_,c,d,f,t) in enumerate(far): building(f'far_{i}',a,b_,c,d,f,TINT[t],'SEW',0,1 if i<6 else 0)
b=B('ground'); g=G
for i in range(-5,6):
    for j in range(13): b.quad((i*11-1.2-5.5,2.4+j*10,g),(11,0,0),(0,10,0),12)
for y in (9.0,): 
    for x0,x1 in((-40,L-.2),(Q+.2,40)):
        for k in range(8): w=(x1-x0)/8; b.box((x0+k*w,y,g),(x0+k*w+w,10,g+.14),11,(1.1,1.08,1.02),'BN')
for x0,x1 in ((L,L+.8),(Q-.8,Q)):
    for k in range(6): b.quad((x0,10+k*9,g+.02),(x1-x0,0,0),(0,9,0),11,(.62,.9,.7))
for k in range(9): b.quad((-3.3+k*.62,9.3,g+.02),(.34,0,0),(0,1.9,0),19)   # 斑馬線
for k in range(7): b.quad((-1.26,14+k*6,g+.02),(.12,0,0),(0,2.6,0),19)
for x in range(-30,30,5): b.quad((x,5.7,g+.02),(2.6,0,0),(0,.12,0),19,(1,.82,.4))
b.done()
def car(b,x,y,rot,c):
    n=B('t'); n.box((-.85,-2.1,.28),(.85,2.1,.82),19,c); n.box((-.74,-1.3,.82),(.74,1.0,1.4),19,(.16,.18,.2),'B'); n.box((-.7,-1.1,1.38),(.7,.75,1.43),19,c,'B')
    for sx in(-.86,.7):
        for sy in(-1.5,1.1): n.box((sx,sy,0),(sx+.16,sy+.6,.6),19,(.07,.07,.07))
    m=Matrix.Translation((x,y,G))@Matrix.Rotation(rot,4,'Z'); i=len(b.v); b.v+=[m@p for p in n.v]; b.f+=[tuple(k+i for k in f) for f in n.f]; b.uv+=n.uv; b.c+=n.c; b.e+=n.e
def scoot(b,x,y,rot,c):
    n=B('t'); K=(.08,.08,.08); n.box((-.06,-.85,0),(.06,-.4,.46),19,K); n.box((-.06,.42,0),(.06,.88,.46),19,K); n.box((-.16,.0,.35),(.16,.8,.72),19,c); n.box((-.14,-.05,.72),(.14,.75,.82),19,K); n.box((-.16,-.35,.22),(.16,.05,.3),19,c); n.box((-.2,-.5,.25),(.2,-.34,.95),19,c); n.box((-.34,-.5,.98),(.34,-.44,1.03),19,K); n.box((-.3,-.48,1.03),(-.24,-.45,1.25),19,K)
    m=Matrix.Translation((x,y,G))@Matrix.Rotation(rot,4,'Z'); i=len(b.v); b.v+=[m@p for p in n.v]; b.f+=[tuple(k+i for k in f) for f in n.f]; b.uv+=n.uv; b.c+=n.c; b.e+=n.e
b=B('vehicles'); P2=math.pi/2
for x,y,r,c in ((-9,8.1,P2,(.86,.86,.86)),(6.5,8.1,P2,(.3,.34,.4)),(-3.3,24,.03,(.62,.12,.1)),(1.0,36,0,(.8,.8,.78)),(-3.2,48,0,(.2,.22,.25)),(-1,3.6,P2,(.75,.74,.7))): car(b,x,y,r,c)
for i in range(9): scoot(b,3.0+i*.72 if i<5 else -7.6+i*.7-5,9.55 if i<5 else 9.5,R(-.1,.1),random.choice([(.8,.8,.78),(.15,.3,.45),(.6,.14,.12),(.2,.2,.2),(.55,.68,.62)]))
for i in range(6): scoot(b,1.55,13+i*.8+(i>2)*6,P2+R(-.1,.1),random.choice([(.8,.8,.78),(.7,.6,.2),(.2,.2,.22)]))
b.done()
def tree(b,x,y,h,r):
    for k in range(5): a=k*2*math.pi/5; q=2*math.pi/5; p0=V((x+.16*math.cos(a),y+.16*math.sin(a),G)); p1=V((x+.16*math.cos(a+q),y+.16*math.sin(a+q),G)); b.quad(p0,p1-p0,(0,0,h),7,(.42,.34,.26))
    for k in range(int(26*r)):
        u=R(-1,1); a=R(0,6.283); s=(1-u*u)**.5; q=R(.45,1)*r; c=V((x+q*s*math.cos(a),y+q*s*math.sin(a),G+h+u*q*.75)); d=R(.8,1.25)*r*.62; n=(V((s*math.cos(a),s*math.sin(a),u+.35))+V((R(-.5,.5),R(-.5,.5),R(-.3,.3)))).normalized(); t=n.cross(V((0,0,1))).normalized(); w=t.cross(n); g=.75+.35*(u+1)/2+R(-.08,.08); b.quad(c-t*d-w*d*.8,t*2*d,w*1.6*d,13,(g*1.05,g,g*.85))
b=B('trees'); [tree(b,*t) for t in ((-5.6,9.4,6.8,2.3),(-12,9.4,5.8,2),(9.8,9.4,6.2,2.2),(17,9.4,6,2),(-3.95,27,5.2,1.6),(1.7,33,5.6,1.8),(-3.9,42,5,1.7),(1.6,52,5.6,1.9),(-1,64,6,3.4))]; b.done()
b=B('street_lamps'); lamps=[]
for x,y,s in ((-4.05,11.5,1),(1.7,22,-1),(-4.0,33,1),(1.6,45,-1),(6,9.3,-1),(-10,9.3,1)):
    b.box((x-.09,y-.09,G),(x+.09,y+.09,G+7.4),19,(.5,.5,.48),'B'); b.box((min(x,x+s*1.5),y-.04,G+7.2),(max(x,x+s*1.5),y+.04,G+7.28),19,(.5,.5,.48)); b.box((x+s*1.5-.3,y-.12,G+7.12),(x+s*1.5+.3,y+.12,G+7.2),19,(1,1,1)); lamps.append((x+s*1.5,y,G+7.0))
for y0,y1 in((11.5,33),(33,60)):   # 電線
    for k in range(3):
        pts=[V((-4.05+k*.12,y0+(y1-y0)*t/8,G+7.35-k*.35-1.1*4*(t/8)*(1-t/8))) for t in range(9)]
        for p,q in zip(pts,pts[1:]): b.quad(p,q-p,(0,0,.025),19,(.08,.08,.08)); b.quad(p,q-p,(.025,0,0),19,(.08,.08,.08))
b.done(); root['lamps']=[c for l in lamps for c in l]
print('TRIS',{o.name:len(o.data.polygons)*2 for o in root.children}, sum(len(o.data.polygons)*2 for o in root.children)); bpy.ops.wm.save_as_mainfile(filepath=W+'outside_raw.blend',compress=True)

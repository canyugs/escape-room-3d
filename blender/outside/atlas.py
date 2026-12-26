from PIL import Image, ImageDraw, ImageFilter
import numpy as np, random
random.seed(5); rng=np.random.default_rng(5); N=256; A=np.ones((2048,2048,4),np.float32)
def noise(n,f):
    k=np.fft.fftfreq(n,1/n); z=np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,n)))*np.exp(-(k[None]/f[0])**2-(k[:,None]/f[1])**2)).real; return (z-z.mean())/z.std()
def wall(tile=1):
    b=.86+.035*noise(N,(5,5))+.02*noise(N,(60,60)); y,x=np.mgrid[:N,:N]
    if tile: b=b-.05*((y%10==0)|((x+(y//10%2)*10)%20==0))+.02*rng.standard_normal((26,14))[y//10,x//20]
    b=b-np.clip(noise(N,(26,1.2))-.7,0,2)*.05; return np.dstack([b,b*.99,b*.965])
def put(i,rgb,a=None):
    r,c=divmod(i,8); A[r*N:r*N+N,c*N:c*N+N,:3]=np.clip(rgb,0,1); A[r*N:r*N+N,c*N:c*N+N,3]=1 if a is None else a
def win(x0,y0,x1,y1,panes,base=None,curtain=.5,door=False):
    im=Image.fromarray((np.clip(wall() if base is None else base,0,1)*255).astype('uint8')); d=ImageDraw.Draw(im); m=Image.new('L',(N,N),255); q=ImageDraw.Draw(m)
    d.rectangle((x0-7,y1+3,x1+7,y1+9),fill=(200,198,190)); 
    for k in range(18): s=random.randint(x0-6,x1+6); l=random.randint(8,45); d.line((s,y1+10,s,min(255,y1+10+l)),fill=(178,174,164),width=2)
    d.rectangle((x0-5,y0-5,x1+5,y1+5),fill=(96,96,94)); d.rectangle((x0-3,y0-3,x1+3,y1+3),fill=(206,208,206)); w=(x1-x0)/panes
    for p in range(panes):
        a,b=int(x0+p*w)+2,int(x0+p*w+w)-2; q.rectangle((a,y0+2,b,y1-2),fill=190)
        for y in range(y0+2,y1-1): t=(y-y0)/(y1-y0); d.line((a,y,b,y),fill=tuple(int(v*(1.05-.45*t)) for v in (92,108,116)))
        if random.random()<curtain:
            e=b if random.random()<.5 else a+(b-a)*2//3; col=random.choice([(196,186,166),(168,178,182),(206,200,190)])
            for x in range(a,e): s=1+.1*np.sin(x*.9); d.line((x,y0+2,x,y1-2),fill=tuple(int(v*s*.9) for v in col))
        d.line((b+2,y0,b+2,y1),fill=(200,202,200),width=4)
        d.rectangle((a,y0+2,b,y0+7),fill=(50,56,60))
    if door: d.line((x0,(y0+y1)//2+20,x1,(y0+y1)//2+20),fill=(200,202,200),width=4)
    return np.asarray(im)/255.,np.asarray(m)/255.
put(0,*win(50,60,206,178,2)); put(1,*win(28,50,228,184,4)); put(2,*win(40,52,216,252,3,door=True)); put(3,*win(84,84,172,142,2,curtain=.2)); put(4,*win(46,56,210,180,2,wall(0),1)); put(5,*win(60,50,196,252,2,wall(0),.8,True))
put(6,wall()); put(7,wall(0))
im=Image.new('RGBA',(N,N),(150,152,150,0)); d=ImageDraw.Draw(im)                                   # 8 鐵窗
for x in range(4,N,21): d.line((x,0,x,N),fill=(176,178,174,255),width=5)
for y in (3,64,128,192,252): d.line((0,y,N,y),fill=(160,162,158,255),width=7)
a=np.asarray(im)/255.; put(8,a[...,:3],a[...,3])
b=np.full((N,N,3),.62); b*=(1+.13*np.sin(np.arange(N)*2*np.pi/12.8))[:,None,None]; b+=.02*noise(N,(40,3))[...,None]; put(9,b*np.array([.97,1,1.02]))   # 鐵捲門
im=Image.new('RGB',(N,N),(214,212,204)); d=ImageDraw.Draw(im); d.ellipse((26,38,206,218),fill=(70,72,74)); [d.ellipse((116-r,128-r,116+r,128+r),outline=(150,150,148),width=3) for r in range(12,92,11)]; d.line((222,30,222,226),fill=(150,150,146),width=6); put(10,np.asarray(im)/255.)
g=.5+.05*noise(N,(6,6))+.03*noise(N,(70,70)); put(11,np.dstack([g*.98,g*1.0,g*.95]))                                            # 屋頂
g=.30+.025*noise(N,(5,5))+.02*noise(N,(100,100)); put(12,np.dstack([g,g,g*1.02]))                                              # 柏油
im=Image.new('RGBA',(N,N),(52,78,38,0)); d=ImageDraw.Draw(im)                                       # 13 樹葉
for k in range(520):
    r=112*random.random()**.5; t=random.random()*6.283; x,y=128+r*np.cos(t),128+r*np.sin(t)*.92; s=random.uniform(7,13); l=random.uniform(.6,1.25)*(1.15-.3*(y/N)); h=random.random()*3.14; dx,dy=np.cos(h)*s,np.sin(h)*s
    d.polygon([(x-dx,y-dy),(x+dy*.4,y-dx*.4),(x+dx,y+dy),(x-dy*.4,y+dx*.4)],fill=(int(72*l),int(104*l),int(46*l),255))
a=np.asarray(im)/255.; put(13,a[...,:3],a[...,3])
b=np.full((N,N,3),.8); b*=(1+.12*np.sin(np.arange(N)*2*np.pi/16))[None,:,None]; b-=np.clip(noise(N,(20,2)),0,2)[...,None]*np.array([.03,.05,.07]); put(14,b)   # 浪板
x=np.arange(N)/N; b=(.55+.35*np.sin(x*np.pi)**2)[None,:,None]*np.ones((N,1,3)); b*=(1-.18*(np.arange(N)%42<4))[:,None,None]; put(15,b*np.array([.96,.98,1]))   # 水塔
for k,(nx,ny,ww,hh) in enumerate([(4,4,.62,.5),(5,4,.5,.55),(3,4,.8,.45)]):                              # 16-18 遠處外牆
    im=Image.fromarray((np.clip(wall(0),0,1)*255).astype('uint8')); d=ImageDraw.Draw(im); m=Image.new('L',(N,N),255); q=ImageDraw.Draw(m); cw,ch=N/nx,N/ny
    for i in range(nx):
        for j in range(ny): x0,y0=(i+.5-ww/2)*cw,(j+.45-hh/2)*ch; x1,y1=x0+ww*cw,y0+hh*ch; v=random.randint(0,40); d.rectangle((x0-2,y0-2,x1+2,y1+2),fill=(226,224,218)); d.rectangle((x0,y0,x1,y1),fill=(88+v,102+v,110+v)); q.rectangle((x0,y0,x1,y1),fill=190); d.line(((x0+x1)/2,y0,(x0+x1)/2,y1),fill=(210,210,206),width=2); d.rectangle((i*cw,(j+.93)*ch,(i+1)*cw,(j+1)*ch),fill=(188,184,176))
    put(16+k,np.asarray(im)/255.,np.asarray(m)/255.)
put(19,np.full((N,N,3),.85)); 
im=Image.new('RGB',(N,N),(150,146,138)); d=ImageDraw.Draw(im); m=Image.new('L',(N,N),255); d.rectangle((14,30,242,250),fill=(84,94,98)); ImageDraw.Draw(m).rectangle((14,60,242,240),fill=190); d.rectangle((14,30,242,60),fill=(196,188,170)); [d.line((x,60,x,250),fill=(180,180,176),width=5) for x in (14,90,166,242)]; [d.rectangle((random.randint(20,200),random.randint(110,190),random.randint(205,236),250),fill=random.choice([(140,110,80),(110,130,120),(160,150,140)])) for _ in range(3)]; put(20,np.asarray(im)/255.,np.asarray(m)/255.)
Image.fromarray((A*255).astype('uint8')).save('atlas.png')

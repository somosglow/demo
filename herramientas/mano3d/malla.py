import numpy as np, numba as nb, math
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
D=[[112,376,-36,138,50,41],[134,262,-9,150,43,36],[181,248,-1,172,44,37],[228,257,7,156,42,35],[268,286,17,120,36,30]]
G=.9 # dedos más finos
def loc(d,ly,lx=0):
    a=math.radians(d[2]); return (d[0]+lx*math.cos(a)-ly*math.sin(a), d[1]+lx*math.sin(a)+ly*math.cos(a))
# conos redondeados: x0,y0,z0,r0,x1,y1,z1,r1
F=[]
for i,d in enumerate(D):
    l,b,t=d[3:]; dip=.73 if i else .60; pip=.42 if i else .16
    p=lambda f,z: (*loc(d,-l*f),z)
    c=[]
    P=[(*loc(d,34 if i else 40),-3,b*.5),(*p(.06,0),b*.485),(*p(pip-.11,3),b*.455),(*p(pip,4),b*.468),(*p(pip+.12,3.5),b*.445),(*p(dip-.02,1),(b*.4+t*.6)*.475),(*p(dip+.08,-1),t*.475),(*p(1-t*.5/l,-4),t*.49)]
    for u,v in zip(P,P[1:]): c.append([*u,*v])
    c=np.array(c,float); c[:,3]*=G; c[:,7]*=G; F.append(c)
PAL=[[140,296,1,24,166,505,-4,30],[182,284,3,25,186,510,-2,31],[224,291,2,24,206,510,-3,30],[258,318,-2,20,226,505,-6,28],[150,440,-10,34,118,384,-6,27],[120,390,-8,24,150,330,-10,20],
     [164,500,-5,33,160,690,-4,35],[222,500,-6,31,226,690,-4,35],[190,500,-4,34,192,690,-3,38],[150,350,-6,24,250,350,-8,22]]
NU=[[138,292,11,15],[181,279,13,16],[225,287,12,15],[260,314,7,12.5],[236,528,9,17]]
PAL=np.array(PAL,float); NU=np.array(NU,float)
@nb.njit
def rc(px,py,pz,c):
    ax,ay,az,ra,bx,by,bz,rb=c[0],c[1],c[2],c[3],c[4],c[5],c[6],c[7]; dx,dy,dz=bx-ax,by-ay,bz-az; L=dx*dx+dy*dy+dz*dz
    t=((px-ax)*dx+(py-ay)*dy+(pz-az)*dz)/L; t=min(1.,max(0.,t)); return math.sqrt((px-ax-t*dx)**2+(py-ay-t*dy)**2+((pz-az-t*dz)*1.1)**2)-(ra+(rb-ra)*t)
@nb.njit
def sm(a,b,k):
    h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*h*k/6
@nb.njit(parallel=True)
def campo(X,Y,Z,F,n,PAL,NU):
    O=np.empty((len(X),len(Y),len(Z)),np.float32)
    for i in nb.prange(len(X)):
        for j in range(len(Y)):
            for k in range(len(Z)):
                x,y,z=X[i],Y[j],Z[k]; p=1e3
                for q in range(len(PAL)): p=sm(p,rc(x,y,z,PAL[q]),34.)
                for q in range(len(NU)): p=sm(p,math.sqrt((x-NU[q,0])**2+(y-NU[q,1])**2*.8+(z-NU[q,2])**2)-NU[q,3],20.)
                d=p
                for f in range(5):
                    g=1e3
                    for q in range(n): g=sm(g,rc(x,y,z,F[f,q]),7.)
                    d=min(d,sm(p,g,30. if f==0 else 21.))
                O[i,j,k]=d
    return O
s=1.4; X=np.arange(-20,390,s); Y=np.arange(-40,680,s); Z=np.arange(-52,52,s)
O=campo(X,Y,Z,np.array(F),7,PAL,NU); O=gaussian_filter(O,.8)
v,f,_,_=marching_cubes(O,0.,spacing=(s,s,s)); v+=[X[0],Y[0],Z[0]]
np.savez('malla.npz',v=np.c_[v[:,0]/100,-v[:,1]/100,v[:,2]/100],f=f); print(len(v),len(f))
# ---------- detalle de piel (mapa de altura y de color), 4 puntos por unidad
R=4; W,H=390*R,500*R; gx,gy=np.meshgrid(np.arange(W)/R-15,np.arange(H)/R-35); rg=np.random.default_rng(5)
def ruido(sig): n=gaussian_filter(rg.standard_normal((H,W)),sig*R); return n/n.std()
def celdas(sz):
    n=int(390*500/sz**2); p=np.c_[rg.uniform(-15,375,n),rg.uniform(-35,465,n)]; d,_=cKDTree(p).query(np.c_[gx.ravel(),gy.ravel()],k=2,workers=2); return (d[:,1]-d[:,0]).reshape(H,W)/sz
wx,wy=ruido(5)*1.2,ruido(5)*1.2
c1=celdas(2.6); c2=celdas(1.35); h=gaussian_filter(np.clip(c1*2.4,0,1)*.3+np.clip(c2*2.2,0,1)*.3,.9)+ruido(.35)*.03
enr=np.zeros((H,W)); osc=np.zeros((H,W)); pl=np.zeros((H,W)); bulto=np.zeros((H,W))
for i,d in enumerate(D):
    a=math.radians(d[2]); lx=(gx+wx*.35-d[0])*math.cos(a)+(gy-d[1])*math.sin(a); ly=-(gx-d[0])*math.sin(a)+(gy+wy*.35-d[1])*math.cos(a); l,b,t=d[3:]
    for fr,am,n,esp in ((.42 if i else .2,1.,7,3.6),(.73 if i else .6,.62,4,2.9)):
        y0=-l*fr; an=b*.5*(1 if fr<.5 else .85); M=np.exp(-(lx/(an*.82))**4)
        for k in range(n):
            o=(k-(n-1)/2)*esp; cur=(1 if o>0 else -1)*(1-(lx/an)**2)*abs(o)*.42; j=rg.uniform(-.5,.5)+np.interp(lx.ravel(),np.linspace(-30,30,9),rg.uniform(-.8,.8,9)).reshape(H,W); q=ly-(y0+o+cur*.8+j)
            pl+=am*rg.uniform(.55,1)*np.exp(-(q/.62)**2)*M*np.exp(-(o/(n*esp*.42))**2)
        z=np.exp(-((ly-y0)/(b*.27))**2-(lx/(an*.9))**2); osc+=z*(.9 if fr<.5 else .5); enr+=z*.5; bulto+=z*.8
    enr+=np.exp(-((ly+l*.93)/(t*.62))**2-(lx/(t*.62))**2)*1.05
for x,y,z,r in NU[:4]: g=np.exp(-((gx-x)/16)**2-((gy-y)/13)**2); enr+=g*.65; osc+=g*.5; [pl.__iadd__(.22*np.exp(-((gy-y-o+((gx-x)/16)**2*2+wy*.6)/.8)**2)*np.exp(-((gx-x)/13)**4)) for o in (-7,-3,1,5)]
def curva(P,w):
    P=np.array(P,float); t=np.linspace(0,1,260); k=np.linspace(0,1,len(P)); from scipy.interpolate import CubicSpline; c=CubicSpline(k,P)(t); d,_=cKDTree(c).query(np.c_[(gx+wx*1.2).ravel(),(gy+wy*1.2).ravel()],workers=2); return np.exp(-(d.reshape(H,W)/w)**2)
ven=np.zeros((H,W))
for P,w,m in (([[158,302],[163,340],[172,378],[170,420],[176,470],[172,520]],3.1,1),([[204,300],[201,335],[190,360],[172,382]],2.6,.8),([[204,300],[212,345],[214,392],[206,440],[212,500]],2.9,.9),([[244,318],[236,356],[224,388],[214,398]],2.5,.75),([[136,400],[150,424],[168,440],[172,470]],2.4,.6)): ven=np.maximum(ven,curva(P,w)*m)
ten=np.zeros((H,W))
for P in ([[142,308],[158,380],[172,460]],[[181,296],[185,380],[188,460]],[[222,302],[212,380],[203,460]],[[256,326],[236,390],[217,460]]): ten=np.maximum(ten,curva(P,5.5))
alto=h*.2-pl*.6+ven*.22*np.clip((gy-296)/30,0,1)+ten*.8+bulto*.25+ruido(9)*.1
alto-=alto.min(); alto/=alto.max(); 
import imageio.v3 as iio
iio.imwrite('alto.png',(alto*65535).astype(np.uint16))
man=ruido(7)*.5+ruido(2.2)*.35+ruido(18)*.4
PI=[('#F0C7AE',(.90,.42,.36),.5),('#DFAD86',(.80,.40,.27),.55),('#BE8058',(.60,.27,.16),.7),('#8E5836',(.42,.18,.10),.8),('#5F3823',(.27,.11,.065),.8)]
for n,(hx,rj,ok) in enumerate(PI):
    b=np.array([int(hx[i:i+2],16)/255 for i in (1,3,5)]); rj=np.array(rj); c=np.ones((H,W,3))*b
    e=np.clip(enr*.3+man*.045+.03,0,.55)[...,None]; c=c*(1-e)+rj*e
    c*=(1-np.clip(osc,0,1.2)[...,None]*.07*ok*np.array([.75,1,1.1])); c*=(1-np.clip(pl,0,1)[...,None]*.09*np.array([.7,1,1.05])); vv=np.clip(ven*np.clip((gy-296)/30,0,1),0,1)[...,None]; c=c*(1-vv*np.array([.035,.012,.004])); c*=1+(man*.022)[...,None]; c*=(.99+.012*np.clip(c1*2,0,1))[...,None]
    iio.imwrite(f'piel{n}.png',(np.clip(c,0,1)*255).astype(np.uint8))

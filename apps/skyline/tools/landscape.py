"""SKYLINE 지형, 하늘과 숲의 텍스처를 오프라인에서 생성한다."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent.parent / 'art'
out.mkdir(exist_ok=True)
f = np.float32
rng = np.random.default_rng(8319)
sun = np.array([.37,.305,1.0], dtype=f)
sun /= np.linalg.norm(sun)
def sat(x):
    return np.clip(x,0,1)
def blend(a,b,t):
    t = sat(t)
    return a*(1-t)+b*t
def mix(a,b,t):
    return blend(np.asarray(a,dtype=f),np.asarray(b,dtype=f),t[...,None])
def smooth(a,b,v):
    x = sat((v-a)/(b-a))
    return x*x*(3-2*x)
def save(a,name,q=94):
    pic=Image.fromarray(np.uint8(np.clip(a,0,255)))
    pic.save(out/name,quality=q,optimize=True,subsampling=0)
def N(x,y,size,period=512):
    a = rng.standard_normal((period,period),dtype=f)
    return map_coordinates(a,np.broadcast_arrays(y/size,x/size),mode='grid-wrap',order=1)
def fbm(x,y,size,n=7,falloff=.52):
    total=0
    for i in range(n):
        total=total+N(x,y,size)*falloff**i
        x,y=x*.82+y*.5724,y*.82-x*.5724
        size/=2.1
    return total

def sky():
    # 전방위 대기와 두 층의 구름
    w,h = 4096,1024
    angle=np.arange(w,dtype=f)[None,:]*f(2*np.pi/w)-f(np.pi)
    elev=np.arange(h-1,-1,-1,dtype=f)[:,None]*f(np.pi/(2*h))-.04
    xx,yy,zz=np.cos(elev)*np.sin(angle),np.sin(elev),np.cos(elev)*np.cos(angle)
    dist=np.sqrt(np.maximum(0,2-2*(sun[0]*xx+sun[1]*yy+sun[2]*zz)))
    sky=mix([255,218,174],[102,163,201],1-np.exp(-3.75*np.maximum(yy,0)))
    sky=mix(sky,[16,68,130],1-np.exp(-2.35*np.maximum(yy,0)))
    sky=mix(sky,[255,211,155],.55*np.exp(-2.9*dist))
    for layer in [0,1]:
        x=xx/(.075+np.maximum(yy,0))*185
        z=zz/(.075+np.maximum(yy,0))*185
        if layer==0:
            noise=fbm(x+fbm(x,z,120,4)*25,z*3.5,146,8,.63)
            sky=mix(sky,[249,244,242],smooth(.36,2.85,noise)*.54*smooth(.02,.34,yy))
        else:
            x+=407
            base=fbm(x,z,230,4)
            detail=fbm(x+base*46,z,45,7,.64)
            density=base+.55*detail+.23*fbm(x,z,8,4,.65)
            # 구름의 하이라이트와 자체 그림자
            alpha=smooth(.26,1.34,density)*smooth(.02,.16,yy)
            occlusion=gaussian_filter(np.maximum(0,density-.55),sigma=7)
            edge=gaussian_filter(density,2)-density
            light=sat(.68-.48*occlusion-.16*detail-1.2*edge+.25*base)
            cloud=mix([108,130,158],[255,245,225],light)
            cloud=mix(cloud,[255,199,153],.68*np.exp(-3*yy)+.45*np.exp(-3*dist))
            cloud+=np.array([75,64,44],dtype=f)*np.exp(-4*dist)[...,None]
            sky=mix(sky,cloud,alpha)
    sky+=np.array([114,96,65],dtype=f)*(np.exp(-5*dist)+np.exp(-18*dist))[...,None]
    sky+=np.array([44,49,58],dtype=f)*np.exp(-46*dist)[...,None]
    # 스카이라인을 둘러싼 먼 설산의 암릉과 눈
    for k in [1,0]:
        u=np.sin(angle)*820
        v=np.cos(angle)*820
        z=np.arange(490,0,-1,dtype=f)[:,None]
        x=u+np.sin(angle)*z
        t=v+np.cos(angle)*z
        base=fbm(x,t,143,4)
        height=48+72*base+fbm(x+base*11,t,64,6,.55)*16
        height+=57+22*k+72*np.cos(z*.011-2)
        height*=1-.26*np.exp(-19*(angle-.35)**2)
        height-=.00098*(z-275)**2
        height=np.maximum(height,-110)
        rows=h-1-np.int32((np.arctan(height/(z+880+410*k))+.04)*h/(np.pi/2))
        dy,dx=np.gradient(height)
        dx/=2
        sunlit=((sun[1]+dx*(-np.cos(angle)*sun[0]+np.sin(angle)*sun[2])+dy*(np.sin(angle)*sun[0]+np.cos(angle)*sun[2]))/np.sqrt(1+dx*dx+dy*dy))
        snow=sat((height-137)/73-.24*np.hypot(dx,dy)+.15*base)
        color=mix([66,79,105],[135,159,187],snow)+mix([144,107,76],[164,143,116],snow)*sat(sunlit)[...,None]
        color=mix(color,[220,215,211],.64+.17*k-.19*smooth(40,240,height))
        color=mix(color,[240,199,161],.31*np.exp(-2*abs(angle-.37)))
        columns=np.arange(w)
        for j in range(len(z)-1):
            a=rows[j];b=rows[j+1]
            for i in range(16):
                valid=(a+i<=b)&(a+i<h)
                sky[(a+i)[valid],columns[valid]]=color[j,valid]
    sky=mix(sky,[174,190,202],smooth(.126,.015,yy))
    sky=mix(sky,[255,232,201],.53*np.exp(-5*dist))
    sky=mix(sky,[255,255,243],smooth(.021,.014,dist))
    save(sky,'sky.jpg',95)

def terrain():
    # 지도 한 픽셀은 0.75m, 전진 방향은 +t
    x=np.arange(2048,dtype=f)[None,:]*.75-768
    t=np.arange(4096,dtype=f)[:,None]*.75-256
    center=32*np.sin(t*.009)+18*np.sin(t*.016)
    side=np.abs(x-center)
    n=fbm(x,t,48)
    shore=side-57-15*np.sin(.016*t+.024*x)-10*np.sin(.049*t+.01*x)-n*7
    shore=np.minimum(shore,side-27)
    # 빙하 계곡과 암반
    warp=fbm(x,t,105,4)
    rx=x+warp*14
    rt=t+n*3.2
    ridge=1.-np.abs(fbm(rx,rt,170,5))
    mountain=(.45+.27*ridge+.27*warp+.23*np.sin(t*.008+x*.01))
    mountain=smooth(-.38,1.5,mountain)
    m=fbm(rx,rt,47,7,.60)
    foot=np.maximum(0,shore)
    h=shore*.29
    h+=foot*smooth(15,185,foot)*(.84*mountain-.21)
    h+=smooth(21,145,foot)*(21*m+21*ridge+5*n)
    h+=smooth(0,26,foot)*(m*2+N(x,t,5)*.81)
    h+=smooth(-8,8,shore)*.68*fbm(x,t,4,4,.7)
    h+=16*smooth(7,67,foot)*np.sin(t*.022+.009*x)
    h+=smooth(65,195,foot)*29*np.cos(.018*t-.021*x)
    h=blend(h,20+105*mountain+18*m,smooth(350,740,foot))
    h=np.maximum(h,np.minimum(.135*shore,43+8*n))
    h=np.maximum(-24,h)
    # 고도맵은 렌더링과 충돌 검사가 공유한다.
    np.rint((h[::4,::3]+32)*64).astype('<u2').tofile(out/'ridge.bin')
    print('지형 고도',h.min(),h.max(),flush=True)
    dy,dx=np.gradient(h,.75)
    slope=np.hypot(dx,dy)
    # 태양을 향한 지평선 추적. 산 뒤의 부드러운 그림자를 미리 계산한다.
    horizon=h.copy()
    last=0
    for i in range(len(h)-2,-1,-1):
        off=round((len(h)-i)*.37)
        move=off-last
        last=off
        horizon[i]=np.maximum(h[i],np.roll(horizon[i+1],-move)-.305*.75)
    exposed=smooth(-6,.7,h-horizon)
    lit=sat((sun[1]-dx*sun[0]-dy*sun[2])/np.sqrt(1+dx**2+dy**2))
    occ=np.ones_like(h)
    for scale in [1.6,6,26]:
        occ-=.23*sat((gaussian_filter(h,scale)-h)*3/scale)

    shaded=np.ones_like(h)
    # 소나무 군락과 나무별 지면 그림자
    dens=fbm(x,t,27,5)
    candidates=(h>1.4)&(h<64+dens*10)&(slope<1.14)&(dens>-.52)&(side<239)
    it,ix=np.nonzero(candidates & (rng.random(h.shape,dtype=f)<.073))
    size=(4.5+7.5*rng.random(len(it)))*(.78+.21*sat(dens[it,ix]))
    br=np.clip((.62+.34*exposed[it,ix]+.13*dens[it,ix]+.21*rng.standard_normal(len(it))),.38,1.24)
    trees=np.stack([ix*.75-768,h[it,ix],it*.75-256,size,br],axis=-1)
    trees.astype('<f4').tofile(out/'grove.bin')
    print('나무',len(trees),flush=True)
    for d in range(0,44):
        valid=(size>d*.22875)&(it>d)
        rows=it[valid]-d
        cols=ix[valid]-round(.37*d)
        shaded[rows,cols]=.26
        if d<25:shaded[rows,cols+1]=.31
    shade=gaussian_filter(shaded,1.17)
    # 지층과 바위 노출부, 바위 위 잔설
    rock=fbm(x*.42+t*.16+h*.77,t,8,4,.62)
    grain=N(x,t,1.3)
    g=fbm(x,t,16,5)
    base=mix([93,109,126],[183,162,128],.5+rock*.24+n*.17)
    meadow=mix([32,83,55],[139,173,64],.6+g*.28+dens*.16)
    grass=smooth(1.41,.57,slope+.25*rock)*smooth(112,47,h)*smooth(.6,4,h)
    base=mix(base,meadow,grass)
    base=mix(base,[208,189,153],.84*smooth(2,0,h)*smooth(1,.25,slope))
    snow=smooth(101,146,h+g*8+m*12-18*slope+12*rock)
    base=mix(base,[236,242,251],snow)
    ambient=np.array([.42,.565,.68],dtype=f)
    direct=np.array([1.36,1.04,.57],dtype=f)
    base*=((ambient+direct*(exposed*lit*shade)[...,None])*
           (occ*(.67+.33*shade)*np.maximum(.44,1+grain*.139+.133*rock+.081*m))[...,None])
    sea=mix([7,69,88],[37,163,155],np.exp(np.minimum(0,h)*.19))
    sea=mix(sea,[188,212,179],smooth(-1.5,.65,h+grain*.24))
    sea*=((.61+.39*exposed)*(.94+.022*grain+.05*n))[...,None]
    save(mix(sea,base,smooth(-.15,.35,h)),'alpine.jpg',94)

def detail():
    # 반복 가능한 암석과 파도 법선
    x,y=np.meshgrid(np.arange(512,dtype=f),np.arange(512,dtype=f))
    def noise(sx,sy):
        a=rng.standard_normal((sy,sx),dtype=f)
        return map_coordinates(a,[y*sy/512,x*sx/512],order=3,mode='grid-wrap')
    waves=sum(noise(5*2**k,12*2**k)*.49**k for k in range(6))
    normals=[(np.roll(waves,1,axis=a)-np.roll(waves,-1,axis=a)) for a in [0,1]]
    rock=sum((np.abs(noise(7*2**k,5*2**k))-.63)*.80**k for k in range(7))
    save(np.stack([128+normals[1]*485,128+normals[0]*244,132+rock*48],axis=2),'detail.png')

def pine():
    # 나뭇가지와 잎을 텍스처에 그려 먼 거리에서도 수관을 구별한다.
    w,h=512,1024
    im=Image.new('RGBA',(w*3,h))
    d=ImageDraw.Draw(im)
    for tree in range(3):
        center=tree*w+w//2
        d.polygon([(center-8,h),(center,10),(center+9,h)],fill='#40352e')
        for i in range(460,0,-1):
            y=10+i*1.94
            size=(.34+.19*tree)*(y/1024)**.78*345
            size=(size+10)*rng.uniform(.54,1.25)
            length=size*rng.choice([-1,1])*rng.uniform(.03,1)
            light=rng.uniform(.34,.78)+.36*(length>0)+.12*(y<500)
            color=np.array([83,106,81])*light
            for j in range(36):
                k=j/36
                x=center+length*k
                v=y+size*(.34*k+.18*np.sin(3.7*k))
                l=(.36-k*.25)*size
                c=tuple(np.uint8(color*max(.24,k+.27)))
                off=rng.uniform(-.34,.34)
                d.line((x,v,x+l*off,v+l*rng.uniform(-.37,.75)),fill=c,width=4)
                for a in range(5):
                    s=x+off*l*rng.random()
                    b=v+l*rng.uniform(-.22,.6)
                    d.line((s,b,s+rng.uniform(-7,7),b+rng.uniform(-9,7)),fill=c,width=3)
    im.resize((768,512),Image.Resampling.LANCZOS).save(out/'pine.png')
if __name__=='__main__':
    terrain()
    sky()
    detail()
    pine()

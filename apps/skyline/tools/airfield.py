"""두 공항에서 사용하는 활주로와 유도로의 오프라인 표면 생성기."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

rng=np.random.default_rng(412)
w,h=1536,4096
x=np.linspace(-160,160,w,dtype=np.float32)[None,:]
z=np.linspace(950,-50,h,dtype=np.float32)[:,None]
def noise(n,m):
    a=rng.standard_normal((n,m),dtype=np.float32)
    return np.array(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC))
def tint(base,v):
    return np.array(base,dtype=np.float32)+v[...,None]
grain=noise(h,w)
grass=tint([109,122,70],grain*7+noise(76,66)*6+noise(16,14)*8+noise(465,280)*4)
grass+=((x//5)%2)[...,None]*[9,8,2]
pave=tint([107,109,103],noise(h//2,w//2)*6+grain*7+noise(80,115)*6)
pave-=((x%4.9<.22)|(z%5.3<.18))[...,None]*23
pave+=noise(180,60)[...,None]*3
# 계류장, 평행 유도로, 고속 탈출로
parking=((x<-51)&(x>-145)&(z>56)&(z<801))|((x>64)&(x<141)&(z>212)&(z<527))
parallel=(abs(x+61)<10)&(z>31)&(z<866)
cross=((abs(z-44)<13)|(abs(z-410)<13)|(abs(z-853)<13))&(x<0)&(x>-72)
right=(abs(z-280)<11)&(x>0)&(x<126)
road=(abs(x-112)<3)&(z>32)&(z<893)
surface=np.where((parking|parallel|cross|right|road)[...,None],pave,grass)
asphalt=tint([65,69,76],noise(h,w)*6.4+noise(1440,660)*4+noise(44,46)*4+noise(6,331)*3)
asphalt-=((abs(x)>20)&(abs(x)<24))[...,None]*10
asphalt-=((x%5<.17)|(z%14<.22))[...,None]*6
runway=(abs(x)<=24)&(z>=-7)&(z<=907)
surface=np.where(runway[...,None],asphalt,surface)
del grass,pave,asphalt
# 표지와 마모
mask=Image.new('L',(w,h))
def xy(a,b):
    return (int((a+160)*w/320),int((950-b)*h/1000))
def box(a,b,c,d):
    draw.rectangle([xy(a,d),xy(c,b)],fill=255)
def line(points,l=.27):
    draw.line([xy(*p) for p in points],fill=255,width=max(1,round(l*w/320)),joint='curve')
def apply(value):
    global surface
    alpha=np.asarray(mask,dtype=np.float32)[:,:,None]/255
    surface=surface*(1-alpha)+alpha*(value+grain[:,:,None]*8)
    mask.paste(0,(0,0,w,h))
draw=ImageDraw.Draw(mask)
for side in [-1,1]:
    box(19.55*side-.29,0,19.55*side+.29,900)
    for t in [0,900]:
        k=1 if t==0 else -1
        def patch(a,b,width,height):
            p,q=side*a,t+k*b
            box(p-width/2,q-height/2,p+width/2,q+height/2)
        for i in range(6):patch(2+2.78*i,16,1.65,24)
        for i in range(3):patch(6+2.12*i,86,1.33,19)
        patch(8,150,4.25,34)
        for i in range(2):patch(6+2.12*i,234,1.33,20)
        patch(6,317,1.33,20)
for t in range(69,847,39):box(-.32,t,.32,t+21)
def numeral(a,b,num,k):
    segs=['abcdef','bc','abged','abgcd','fgbc','afgcd','afegcd','abc','abcdefg','abfgcd']
    for key,(u,v,r,s) in zip('abcdefg',[(0,1,1,1),(1,1,1,.5),(1,.5,1,0),(0,0,1,0),(0,0,0,.5),(0,.5,0,1),(0,.5,1,.5)]):
        if key in segs[num]:
            line([(a+k*5*u,b+k*16*v),(a+k*5*r,b+k*16*s)],1.36)
numeral(-6.5,39,3,1);numeral(1.5,39,6,1)
numeral(4.25,861,1,-1);numeral(-1.5,861,8,-1)
apply([231,230,218])
for a in [24,-24]:
    for t in range(80,820,38):line([(a,t),(a,t+19)],.19)
for t in [44,410,853]:
    sign=-1 if t==853 else 1
    line([(-61,t+sign*18),(-60,t+sign*9),(-54,t+sign*3),(-45,t),(-16,t),(-9,t+sign*2),(-3,t+sign*8),(0,t+sign*17)],.35)
    for u in [-1,1]:
        line([(-53,t+u*10),(-24,t+u*10)])
    for a in [-41,-40]:line([(a,t-9),(a,t+9)],.42)
line([(-61,62),(-61,835)],.35)
line([(0,260),(4,274),(11,280),(114,280)],.36)
for t in range(112,770,78):
    line([(-61,t),(-91,t),(-91,t+14)],.34)
    line([(-96,t+14),(-86,t+14)],.4)
for t in range(-6,0,3):
    for i in range(5):line([(-17+i*7,t),(-14+i*7,t+2),(-11+i*7,t)],.66)
apply([250,179,48])
# 바퀴 마찰 흔적과 접지 구역
for i in range(610):
    start=rng.normal(153,39)
    a=rng.normal(1.8*rng.choice([-1,1]),1.68)
    b=a+rng.normal(0,.45)
    l=rng.uniform(14,105)
    for t,k in [(0,1),(900,-1)]:
        draw.line([xy(a,t+start*k),xy(b,t+(start+l)*k)],fill=int(rng.uniform(28,145)),width=int(rng.integers(1,4)))
surface*=1-.68*(gaussian_filter(np.array(mask,dtype=np.float32),.76)/255)[...,None]
surface*=(1-.15*np.exp(-(x/6)**2))[...,None]
Image.fromarray(np.clip(surface,0,255).astype('uint8')).save(
    Path(__file__).resolve().parent.parent/'art'/'apron.jpg',quality=93,optimize=True)

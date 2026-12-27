"""Generate original layered landscape plates for the game. Run with Pillow and NumPy on Windows."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math, random, numpy as np
from pathlib import Path
out=Path('art')
out.mkdir(exist_ok=True)
S=2
W,H=1440*S,810*S
def col(hex):
    if not isinstance(hex,str):return hex
    return tuple(bytes.fromhex(hex.lstrip('#')))
def mix(a,b,t):
    return tuple(round(c+(d-c)*t) for c,d in zip(col(a),col(b)))
def line(pts,fill,width=1):
    d.line([(round(x*S),round(y*S)) for x,y in pts],fill=col(fill),width=max(1,round(width*S)),joint='curve')
def shape(pts,fill):
    d.polygon([(round(x*S),round(y*S)) for x,y in pts],fill=col(fill))
def oval(x,y,w,h,fill):
    d.ellipse(((x-w)*S,(y-h)*S,(x+w)*S,(y+h)*S),fill=col(fill))
def rect(x,y,w,h,c):
    d.rectangle((x*S,y*S,(x+w)*S,(y+h)*S),fill=col(c))
r=random.uniform
def ridge(x,y,X,Y,a):
    if abs(X-x)<3:return [(x,y),(X,Y)]
    mid=(x+X)*.5;h=(y+Y)/2+r(-a,a)
    return ridge(x,y,mid,h,a*.63)[:-1]+ridge(mid,h,X,Y,a*.63)
def brush(x,y,w,h,c):
    pts=[(x+math.cos(i*.314)*w*r(.44,1.1),y+math.sin(i*.314)*h*r(.55,1)) for i in range(20)]
    shape(pts,c)
def fir(x,y,h,c,snow=False):
    line([(x,y),(x-1,y-h)],c,max(.5,h*.038))
    for i in range(1,8):
        t=i/8;w=h*(.028+t*.16);b=y-h+t*h*.85
        shape([(x-w,b+r(.05,.11)*h),(x-1,b-h*.2),(x+w,b+h*.1),(x,b+.055*h)],c)
        if snow:line([(x-w,b+h*.1),(x-1,b-.08*h),(x+w*.62,b+.05*h)],'e7eee5',.85)
def pine(x,y,a,L,w,depth):
    X=x+math.cos(a)*L;Y=y+math.sin(a)*L
    shape([(x-w*.6,y),(x+w*.6,y+1),(X+w*.36,Y),(X-w*.36,Y)],ink)
    line([(x-w*.29,y),(X-w*.18,Y)],mix(ink,'efdbae',.19),w*.13)
    if depth<2:
        for j in range(18):
            dx=r(-40,40)*L/26;dy=r(-10,10)
            brush(X+dx,Y+dy,14,8,random.choice([ink,dark,mix(dark,ink,r(.2,.9))]))
            if snowy and dy<-4:brush(X+dx,Y+dy-3,11,4,'dce2d6')
    if depth:
        pine(X,Y,a+r(-.32,.3),L*.74,w*.65,depth-1)
        pine(X,Y,a+random.choice([-1,1])*r(.43,1),L*.62,w*.54,depth-1)
def boat(x,y,s,c):
    shape([(x-60*s,y-9*s),(x-52*s,y+2*s),(x+44*s,y+2*s),(x+65*s,y-12*s),(x+38*s,y-5*s),(x-35*s,y-4*s)],c)
    line([(x+6*s,y-3*s),(x+4*s,y-91*s)],c,2*s)
    for i in range(7):
        k=i/7;yy=y-s*(85-10*i);w=s*(25+14*math.sin(k*2))
        shape([(x-w,yy+3*s),(x+13*s,yy),(x+15*s,yy+9*s),(x-w-2*s,yy+12*s)],mix(c,'ede1bf',.65))
        line([(x-w,yy+3*s),(x+13*s,yy)],c,s)
    line([(x+4*s,y-85*s),(x+50*s,y-6*s)],c,s)
    for i in range(18):
        xx=x+r(-44,45)*s; yy=y+r(3,23)*s
        line([(xx,yy),(xx+r(4,19)*s,yy)],mix(c,paper,r(.35,.7)),.7)
def pavilion(x,y,w,h,n,c):
    for j in range(n):
        ww=w*(1-.095*j);yy=y-h*j;top=yy-h*.69
        rect(x-ww*.29,top,ww*.58,h*.73,mix(c,'a86445',.42))
        for k in range(7):
            xx=x-ww*.29+ww*.58*k/6
            line([(xx,top),(xx,yy)],c,ww*.022)
            if k<6:
                rect(xx+ww*.021,top+h*.18,ww*.046,h*.31,random.choice(['ffc373','eb9957',mix(c,'f8d594',.34)]))
        for k in [0,4]:line([(x-ww*.36,yy-k),(x+ww*.36,yy-k)],c,2)
        for k in range(-5,6):line([(x+ww*.06*k,yy),(x+ww*.06*k,yy-h*.22)],c,1.3)
        ht=h*(.99 if j==n-1 else .52)
        roof=[(x-ww*.55,top-h*.2),(x-ww*.4,top-h*.07),(x-ww*.25,top-h*.13),(x-ww*.12,top-ht*.76),(x,top-ht),(x+ww*.12,top-ht*.76),(x+ww*.25,top-h*.13),(x+ww*.4,top-h*.07),(x+ww*.55,top-h*.2)]
        shape(roof+[(x+ww*.43,top+h*.07),(x,top+h*.14),(x-ww*.43,top+h*.07)],c)
        line(roof,'f2edde' if snowy else mix(c,'e3bd7e',.46),2.3)
        line([(x-ww*.4,top+h*.07),(x,top+h*.14),(x+ww*.4,top+h*.07)],ink,1.7)
    line([(x,top-ht),(x,top-ht*1.64)],c,2)
    oval(x,top-ht*1.16,2.8,3,c)
def terrain(i):
    global im,d,paper,ink,dark,snowy
    random.seed(403+i)
    snowy=i<2
    paper,sky,water,dark,ink=[
     ('fff0cf','bbd0cc','8ab6b6','325d61','152d35'),
     ('ffe9c9','8babbb','739ea8','335564','182e3b'),
     ('f8e8be','a6cbc3','649f94','315f56','142f30'),
     ('fff0cc','e3aa84','ab8470','604a43','312830')][i]
    im=Image.new('RGB',(W,H));d=ImageDraw.Draw(im)
    horizon=405
    for y in range(811):rect(0,y,1440,1,mix(sky,paper,min(1,(y/314)**.7)))
    sunX,sunY=(1020,206) if not i else (910,195)
    oval(sunX,sunY,87,87,'d9583d' if i!=1 else 'fff0cf')
    for j in range(85):
        x,y=r(-120,1480),r(85,324);w=r(30,290)
        shape([(x,y),(x+w*.37,y-r(.3,4)),(x+w,y),(x+w*.44,y+r(0,3))],mix(paper,sky,r(0,.35)))
    for l in range(4):
        base=338+l*23;shade=mix(paper,dark,.23+l*.135)
        pts=[]
        for j in range(11):
            x=-140+j*180;y=base-r(25,135)-max(0,abs(x-680)-220)*r(.12,.32)
            if not i and 100<x<800:y+=80
            if j:pts+=ridge(X,Y,x,y,48-l*7)
            X,Y=x,y
        shape(pts+[(1600,base+50),(-200,base+50)],shade)
        for x,y in pts:
            if random.random()<.28:
                width=r(10,60)
                shape([(x,y+1),(x-width,y+(base-y)*r(.3,.9)),(x-width*r(.6,.93),y+(base-y)*.7)],mix(shade,paper,r(.015,.15)))
            if l>=2 and random.random()<.49:fir(x,y+5,r(4,18),shade)
        fog=Image.new('L',(1,H))
        fog.putdata([int(230*max(0,min(1,(j/S-base+85)/103))) for j in range(H)])
        im=Image.composite(Image.new('RGB',im.size,col(paper)),im,fog.resize(im.size));d=ImageDraw.Draw(im)
    for j in range(10):
        x=760+j*21+r(-17,17);y=157+math.sin(j*.52)*23+r(-21,9);k=r(4,10)
        line([(x-k,y-k*.57),(x-k*.47,y-k*.52),(x,y),(x+k*.3,y-k*.62),(x+k,y-k*.9)],mix(ink,paper,.19),1.8)
    for y in range(horizon,811):rect(0,y,1440,1,mix(paper,water,min(1,.23+(y-horizon)/160)))
    for _ in range(2200):
        x=r(-80,1450);y=r(horizon,690)
        line([(x,y),(x+r(3,89),y)],mix(water,paper,r(.11,.92)),r(.3,1.4))
    for x in range(-20,1460,4):
        y=406+math.sin(x*.026)*4
        brush(x,y-5,13,9,mix(dark,paper,.32))
        if random.random()<.4:fir(x,y,r(13,43),mix(dark,paper,.31))
    for x in (70,162,275,359,808,874,945,1325,1390):pavilion(x,408,r(62,98),24,1,mix(dark,paper,.16))
    for x in range(980,1540,5):
        y=439-max(0,1-abs(x-1240)/250)*51+r(-5,5)
        line([(x,y),(x,443)],dark,6)
        if random.random()<.58:fir(x,y+7,r(23,85),mix(dark,ink,r(0,.5)))
    for x in [1060,1175,1325]:pavilion(x,427,116,39,1,ink)
    pavilion(1215,389,143,43,4,ink)
    for j in range(46):
        x=r(955,1550);y=r(418,445)
        brush(x,y,r(20,70),r(8,32),mix(dark,ink,r(.04,.85)))
        line([(x-15,y+19),(x+42,y+18)],dark,2)
    for j in range(65):
        x=r(940,1440);y=r(447,476);line([(x,y),(x+r(11,100),y)],mix(dark,paper,r(.25,.67)),1)
    boat(767,446,.52,dark);boat(646,468,.86,dark)
    if i==0:boat(878,514,1.24,ink)
    for j in range(140):
        x=r(-5,285);y=r(437,481)
        brush(x,y,66,14,mix(dark,ink,r(.05,.5)))
    pavilion(108,449,184,62,2,ink)
    if i==0:
        for j in range(3):
            pts=ridge(-60,635+j*48,1510,570+j*40,55)
            shape(pts+[(1500,860),(-10,860)],mix(dark,ink,j*.3))
            for x,y in pts:
                if random.random()<.36:fir(x,y+8,r(10,48)+abs(x-820)*.086,mix(dark,ink,j*.33))
        pine(1480,560,-2.04,185,48,5)
        pine(-118,409,-1.09,115,32,5)
    else:
        rect(0,482,1440,220,'dfd7bb' if i!=1 else 'eceddf')
        for _ in range(1200):
            x=r(-20,1450);y=r(487,690);w=r(2,66)
            shade=mix(water,paper,r(.43,.97))
            line([(x,y),(x+w,y+r(-1,1))],shade,r(.3,2.1))
        for x in range(0,1440,82):
            line([(x,451),(x,487)],dark,5);line([(x,450),(x+82,450)],dark,3);line([(x,466),(x+82,466)],dark,1)
        for x in [40,1380]:
            line([(x,470),(x,310)],ink,5)
            shape([(x,310),(x+50,319),(x+37,359),(x+53,382),(x,372)],'a7392a' if x>1000 else '26665e')
        pine(-22,449,-1.39,165,30,4);pine(1490,479,-1.97,166,33,4)
    pts=ridge(-60,673,1530,645,32)
    shape(pts+[(1530,840),(-60,840)],ink)
    for _ in range(860):
        x=r(-20,1460);y=r(681,826);h=r(8,80)
        shape([(x-3,y),(x+r(-13,43),y-h),(x+3,y)],mix(ink,dark,r(0,.84)))
    small=im.resize((1728,972),Image.Resampling.LANCZOS)
    rng=np.random.default_rng(294)
    noise=rng.normal(0,3.75,(972,1728))
    for q,v in [(14,3.4),(100,2.6),(380,1.8)]:
        noise+=np.asarray(Image.fromarray(rng.normal(0,v,(q,2*q)).astype('float32')).resize(small.size,Image.Resampling.BICUBIC))
    Image.fromarray(np.clip(np.asarray(small)+noise[:,:,None],0,255).astype('uint8')).save(out/f'plate{i}.jpg',quality=88,optimize=True)
for i in range(4):terrain(i)
# Painted title on transparent ground
im=Image.new('RGBA',(1500,510));d=ImageDraw.Draw(im)
font=ImageFont.truetype('C:/Windows/Fonts/STXINGKA.TTF',376)
for j,k in enumerate('水泊奇兵'):
    a=Image.new('L',(550,550));dd=ImageDraw.Draw(a)
    dd.text((274,265),k,255,font,anchor='mm',stroke_width=4)
    a=a.rotate([8,-6,6,-7][j],resample=Image.Resampling.BICUBIC)
    a=a.crop(a.getbbox()).resize([(373,359),(341,312),(395,397),(358,347)][j],Image.Resampling.LANCZOS)
    data=np.asarray(a).copy()
    rng=np.random.default_rng(j)
    data[rng.random(data.shape)<.024]=0
    im.paste((20,42,47,255),([35,347,649,1020][j],[85,116,29,83][j]),Image.fromarray(data))
im.resize((1000,340),Image.Resampling.LANCZOS).save(out/'title.png',optimize=True)

from PIL import Image, ImageDraw, ImageFont
import pathlib
W,H=1200,630
BG=(6,34,46);ICE=(223,241,247);SOFT=(159,195,208);DK=(6,34,46)
C=[(127,182,200),(245,166,35),(183,140,255),(255,46,126)]
im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
F='/usr/share/fonts/opentype/inter/'
fb=lambda s:ImageFont.truetype(F+'InterDisplay-Bold.otf',s)
fm=lambda s:ImageFont.truetype(F+'Inter-SemiBold.otf',s)
fr=lambda s:ImageFont.truetype(F+'Inter-Regular.otf',s)
d.text((64,56),'Picking a router setup',font=fb(72),fill=ICE)
d.text((66,152),'llm-d scheduling, profiles and flow control in plain words,',font=fr(28),fill=SOFT)
d.text((66,190),'with a picker that turns your workload into a config.',font=fr(28),fill=SOFT)
items=[('1 Request handler','What is it? Let it in?'),('2 Flow control','Wait or go? Who first?'),('3 Profile handler','Which profiles run?'),('4 Scheduling profile','Which pod gets it?')]
x=64;w=252;g=20;y=300
for i,(t,s) in enumerate(items):
    xx=x+i*(w+g);fg=(255,255,255) if i==3 else DK;sub=(255,224,236) if i==3 else DK
    d.rounded_rectangle((xx,y,xx+w,y+150),radius=18,fill=C[i])
    d.text((xx+20,y+26),t,font=fm(22),fill=fg)
    d.text((xx+20,y+78),s,font=fr(20),fill=sub)
    if i<3:
        ax=xx+w+2;d.line((ax,y+75,ax+g-4,y+75),fill=SOFT,width=3)
d.text((66,500),'Pick: chat app, RAG, chat plus batch, tenants, latency targets, P/D split',font=fr(24),fill=SOFT)
d.text((66,540),'Get: the combination, a config you can copy, and why',font=fm(24),fill=ICE)
im.save(pathlib.Path(__file__).parent.parent/'og-image.png',optimize=True);print(im.size)

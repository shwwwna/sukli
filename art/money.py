# Renders the game's own money: struck coins from a height map, engraved notes from line work.
# Deliberately NOT the official artwork: no portraits, seal, signatures or state name. Issuer is a made-up store.
import io, os, sys, urllib.request
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
HERE=os.path.dirname(os.path.abspath(__file__)); F=HERE+'/fonts/'; OUT=os.path.join(HERE,'..','public','')
FONTS={'cinzel':'cinzel/Cinzel%5Bwght%5D.ttf','jost':'jost/Jost%5Bwght%5D.ttf'}   # both under the SIL Open Font License
def fetch_fonts():
    os.makedirs(F,exist_ok=True)
    for name,path in FONTS.items():
        if not os.path.exists(F+name+'.ttf'): urllib.request.urlretrieve('https://raw.githubusercontent.com/google/fonts/main/ofl/'+path,F+name+'.ttf')
def font(name,size,w):
    f=ImageFont.truetype(F+name+'.ttf',int(size)); f.set_variation_by_axes([w]); return f
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
gb=ndi.gaussian_filter
def ramp(b,stops):
    p=[s[0] for s in stops]; return np.stack([np.interp(b,p,[s[1][i] for s in stops]) for i in range(3)],-1)
NICKEL=[(0,(38,41,48)),(.3,(112,117,126)),(.55,(176,180,187)),(.78,(222,225,229)),(1,(255,255,255))]
BRASS=[(0,(58,34,8)),(.3,(140,94,30)),(.55,(203,154,66)),(.78,(236,201,122)),(1,(255,248,220))]

# ------------------------------------------------------------------ coins
def rest(im,W,H,k=.90,dy=.030,bl=.030,al=.42):
    w,h=int(W*k),int(H*k); o=Image.new('RGBA',(W,H),(0,0,0,0)); t=im.resize((w,h),Image.LANCZOS); x,y=(W-w)//2,int((H-h)*.36)
    sh=Image.new('L',(W,H),0); sh.paste(t.getchannel('A'),(x,y+int(H*dy))); sh=sh.filter(ImageFilter.GaussianBlur(H*bl)).point(lambda q:int(q*al)); b=Image.new('RGBA',(W,H),(14,24,20,255)); b.putalpha(sh)
    o.alpha_composite(b); o.alpha_composite(t,(x,y)); return o
def arc(img,text,f,rad,mid,gap,flip=False):
    """capital letters around the rim; flip puts them upright along the bottom"""
    N=img.size[0]; c=N/2; ws=[f.getlength(ch)+gap for ch in text]; tot=sum(ws); a=mid-(tot/2/rad)*(-1 if flip else 1)
    for ch,w in zip(text,ws):
        s=(w/2/rad)*(-1 if flip else 1); a+=s
        S=int(f.size*2); t=Image.new('L',(S,S),0); ImageDraw.Draw(t).text((S/2,S/2),ch,font=f,fill=255,anchor='mm')
        t=t.rotate(-np.degrees(a)-90+(180 if flip else 0),resample=Image.BICUBIC)
        img.paste(255,(int(c+rad*np.cos(a)-S/2),int(c+rad*np.sin(a)-S/2)),t); a+=s
def leaf(d,x,y,a,l,w):
    t=np.linspace(0,np.pi,18); px=np.concatenate([np.linspace(0,l,18),np.linspace(l,0,18)]); py=np.concatenate([-w*np.sin(t)**1.15,w*np.sin(t)**1.15])
    d.polygon([(x+u*np.cos(a)-v*np.sin(a),y+u*np.sin(a)+v*np.cos(a)) for u,v in zip(px,py)],fill=255)
def coin(v):
    rng=np.random.default_rng(v); N=1120; c=(N-1)/2; Y,X=np.mgrid[0:N,0:N]; X=(X-c)/c; Y=(Y-c)/c; R=np.hypot(X,Y); T=np.arctan2(Y,X)
    if v==5:
        d=np.min([.935-(X*np.cos(a)+Y*np.sin(a)) for a in (2*np.pi*(i+.5)/9-np.pi/2 for i in range(9))],0); d=np.minimum(d,.974-R)
    else: d=.985-R
    bev=lambda m,w,h:h*np.sqrt(1-(1-np.clip(ndi.distance_transform_edt(np.asarray(m)>127)/w,0,1))**2)
    new=lambda:Image.new('L',(N,N),0)
    h=.95*ss(0,.022,d)*(1-ss(.058,.088,d))+.16*ss(.05,.09,d)
    bi=v==20; core=.985-.655
    # lettering around the rim
    m=new(); f=font('cinzel',N*.062,700); rad=N*.5*(.80 if bi else .815)
    arc(m,'TINDAHAN NI ALING NENA',f,rad,-np.pi/2,N*.008); arc(m,'LARO LANG',f,rad,np.pi/2,N*.010,True); h=h+bev(m,N*.008,.42)
    # beaded ring
    k=84; ang=(T%(2*np.pi/k))-np.pi/k; rb=.985-(core-.028 if bi else .285); bead=np.hypot(R-rb,ang*R)
    if not bi: h=h+.34*np.sqrt(np.clip(1-(bead/.0115)**2,0,1))
    # two sprigs of leaves around the value
    m=new(); dr=ImageDraw.Draw(m); rr=(.50 if bi else .555)*N/2
    for side in(1,-1):
        for i in range(7):
            a=np.pi/2-side*(.52+i*.27); x=N/2+rr*np.cos(a); y=N/2+rr*np.sin(a)
            for o in(-1,1): leaf(dr,x,y,a-side*(np.pi/2+o*.62),N*(.052-.0022*i)*(.86 if bi else 1),N*.0125)
    h=h+bev(m,N*.011,.36)
    # value
    s=str(v); size={1:.56,5:.56,10:.49,20:.41}[v]*N; m=new(); dr=ImageDraw.Draw(m); f=font('jost',size,640)
    dr.text((N/2,N*(.475 if not bi else .478)),s,font=f,fill=255,anchor='mm'); val=np.asarray(m)/255.
    h=np.maximum(h,.16*ss(.05,.09,d)+bev(m,N*.013,.62))
    m=new(); ImageDraw.Draw(m).text((N/2,N*(.700 if not bi else .660)),'PISO',font=font('cinzel',N*(.075 if not bi else .055),800),fill=255,anchor='mm'); h=h+bev(m,N*.008,.42)
    if bi: h=h-.34*np.exp(-((d-core)/.010)**2)
    h=gb(h,N/900)
    gy,gx=np.gradient(h); q=N/15; nx,ny=-gx*q,-gy*q; nz=1/np.sqrt(1+nx*nx+ny*ny); nx*=nz; ny*=nz
    b=.565+.52*(-.60*nx-.72*ny)+.42*np.exp(-((nx+.42)**2+(ny+.50)**2)/.05)-.20*np.exp(-((nx-.45)**2+(ny-.50)**2)/.09)
    flat=np.clip(nz*nz*4-3,0,1)
    b+=flat*(.105*np.cos(2*(T-2.42))+.045*np.cos(5*T+.6)+.05*np.cos(3*(T+.9)))*np.clip(R*1.6,0,1)     # turning lustre of struck metal
    b+=flat*(-.10*(X*.55+Y*.75)); b-=.55*np.clip(gb(h,N/70)-h,0,1); b+=val*.20*flat-.105*(1-val)*ss(.09,.14,d)*(R<(.60 if bi else .72))-.03*(1-val)
    streak=gb(rng.normal(size=(N,N)),(.6,11)); b+=streak/streak.std()*.0085+gb(rng.normal(size=(N,N)),1.1)*.022
    b-=.20*(1-ss(0,.012,d))+.05*(.5+.5*np.sin(150*T))*(1-ss(.004,.016,d))
    b=np.clip(b,0,1); rgb=ramp(b,NICKEL)
    if bi: k=ss(core-.004,core+.004,d)[...,None]; rgb=rgb*k+ramp(b,BRASS)*(1-k)
    a=ss(0,.007,d)*255; im=Image.fromarray(np.dstack([rgb,a]).clip(0,255).astype('uint8'),'RGBA'); im=rest(im,240,240)
    im.save(f'{OUT}c{v}.webp',quality=90,method=6); return f'c{v}.webp'

# ------------------------------------------------------------------ notes
NOTE={50:('LIMAMPUNG PISO',(251,228,222),(205,84,84),(116,20,30),(238,176,132),'boat'),
      100:('SANDAANG PISO',(236,228,245),(132,96,176),(60,32,102),(170,160,214),'hut'),
      200:('DALAWANDAANG PISO',(222,239,224),(76,148,102),(14,74,46),(190,206,128),'terrace'),
      500:('LIMANDAANG PISO',(252,241,206),(212,160,48),(118,72,8),(238,178,120),'volcano'),
      1000:('SANLIBONG PISO',(218,233,247),(76,136,192),(14,56,106),(142,204,206),'vinta')}
def palm(d,x,y,s,lean=0,t=205):
    p=[(x+lean*s*(k/12)**2,y-s*k/12) for k in range(13)]
    for i in range(12): d.line([p[i],p[i+1]],fill=t,width=max(2,int(s*.05*(1-.45*i/12))))
    tx,ty=p[-1]
    for a in(-172,-150,-122,-92,-60,-30,-8,14,-196):
        r=np.radians(a); q=[(tx+s*.40*u*np.cos(r),ty+s*.40*u*np.sin(r)+s*.30*u*u) for u in np.linspace(0,1,12)]
        for i in range(11): w=s*.055*np.sin(np.pi*(i+1)/12.5)+1; d.line([q[i],q[i+1]],fill=t+15,width=int(max(2,w)))
def scene(kind,W,H,rng):
    """tone map, 0 white to 1 dark, for the engraved picture"""
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); Y,X=np.mgrid[0:H,0:W]; u=X/W; v=Y/H
    base=.10+.16*np.clip(.55-v,0,1)
    cl=gb(rng.normal(size=(H,W)),(H*.05,W*.10)); cl/=cl.std(); base=base-.055*np.clip(cl,0,2)*(v<.55)
    def ridge(y0,amp,f,ph,tone,seed):
        r=np.random.default_rng(seed); n=gb(r.normal(size=W),W*.03); n/=n.std(); y=y0+amp*np.sin(2*np.pi*f*np.arange(W)/W+ph)+.018*n
        sl=np.gradient(y)*W; m=ss(0,.006,v-y[None,:]); return m,tone+np.clip(sl*.22,-.16,.20)[None,:]-(v-y[None,:])*.5
    def lay(m,t):
        nonlocal base; base=base*(1-m)+np.clip(t,.03,.97)*m
    if kind in('boat','vinta'):
        lay(*ridge(.50,.05,1.1,.6,.42,3)); lay(*ridge(.545,.035,1.7,2.4,.55,5))
        hz=.60; w=np.sin(2*np.pi*np.clip(v-hz,0,None)**.55*20+2.2*np.sin(2*np.pi*u*3+v*9)+1.2*np.sin(2*np.pi*u*7.3)); lay(ss(0,.004,v-hz),.36+.20*w+.18*(v-hz))
        sun=np.hypot((u-.76)*W/H,v-.27); base[...]=np.where(sun<.105,.02,base+.05*np.exp(-((sun-.105)/.02)**2)*(v<hz))
        cx,cy,s=.42*W,.76*H,W*.30
        if kind=='boat':
            d.line([(cx,cy),(cx-.02*s,cy-1.08*s)],fill=230,width=9); d.polygon([(cx+.03*s,cy-1.05*s),(cx+.62*s,cy-.16*s),(cx+.03*s,cy-.12*s)],fill=62); d.polygon([(cx-.07*s,cy-.92*s),(cx-.48*s,cy-.14*s),(cx-.06*s,cy-.12*s)],fill=120)
        else:
            d.line([(cx,cy),(cx,cy-1.12*s)],fill=230,width=9); A=np.array([cx-.62*s,cy-.20*s]);B=np.array([cx-.30*s,cy-1.10*s]);C=np.array([cx+.62*s,cy-.86*s]);D=np.array([cx+.40*s,cy-.12*s])
            for i in range(7):
                a,b=i/7,(i+1)/7; d.polygon([tuple(A+(D-A)*a),tuple(B+(C-B)*a),tuple(B+(C-B)*b),tuple(A+(D-A)*b)],fill=[210,40,150,60,225,45,130][i])
        d.polygon([(cx-.95*s,cy-.13*s),(cx+.95*s,cy-.13*s),(cx+.72*s,cy+.06*s),(cx-.70*s,cy+.06*s)],fill=235); d.line([(cx-1.02*s,cy+.13*s),(cx+1.0*s,cy+.13*s)],fill=215,width=11)
        for q in(-.5,.5): d.line([(cx+q*s,cy-.1*s),(cx+(q+.08)*s,cy+.13*s)],fill=215,width=8)
    if kind=='hut':
        lay(*ridge(.44,.07,.9,2.2,.36,8)); lay(*ridge(.56,.03,1.6,.4,.50,9)); lay(ss(0,.01,v-.76),.30+.14*np.sin(60*v+5*np.sin(9*u)))
        x,y,s=.44*W,.80*H,W*.30
        for q in(-.62,-.22,.22,.62): d.rectangle([x+q*s-6,y-.30*s,x+q*s+6,y+.04*s],fill=225)
        d.rectangle([x-.70*s,y-.86*s,x+.70*s,y-.28*s],fill=118);
        for i in range(12): d.line([(x-.70*s+i*.127*s,y-.86*s),(x-.70*s+i*.127*s,y-.28*s)],fill=165,width=4)
        d.rectangle([x-.12*s,y-.74*s,x+.16*s,y-.28*s],fill=238); d.rectangle([x+.32*s,y-.70*s,x+.58*s,y-.46*s],fill=225); d.rectangle([x-.54*s,y-.70*s,x-.28*s,y-.46*s],fill=225)
        d.polygon([(x-.98*s,y-.76*s),(x-.40*s,y-1.42*s),(x+.40*s,y-1.42*s),(x+.98*s,y-.76*s)],fill=196)
        for i in range(26): d.line([(x+(-.40+.8*i/25)*s,y-1.42*s),(x+(-.98+1.96*i/25)*s,y-.76*s)],fill=140,width=3)
        d.line([(x-.12*s,y-.28*s),(x-.20*s,y+.04*s)],fill=230,width=6); d.line([(x+.10*s,y-.28*s),(x+.06*s,y+.04*s)],fill=230,width=6)
        palm(d,.83*W,.84*H,.66*H,-.10); palm(d,.92*W,.86*H,.50*H,.12); palm(d,.10*W,.84*H,.54*H,-.16)
    if kind=='terrace':
        lay(*ridge(.36,.09,.8,1.2,.34,12)); lay(*ridge(.44,.06,1.3,3.4,.46,13))
        for i in range(11):
            y=.47+.052*i; e=y+.030*np.sin(2*np.pi*(1.05*u)+i*.28)+.010*np.sin(2*np.pi*2.6*u+i*.55); t=v-e; lay(ss(0,.004,t),np.where(t<.016,.78,.16+2.4*np.clip(t-.016,0,.2)))
        palm(d,.86*W,.72*H,.44*H,-.12); palm(d,.94*W,.78*H,.36*H,.10)
    if kind=='volcano':
        lay(*ridge(.60,.03,1.3,.4,.44,21)); x=u-.52; top=.20; e=top+np.clip(np.abs(x)-.035,0,1)**.74*.78+.010*np.sin(60*x); m=ss(0,.005,v-e)*(v<.72)
        gul=np.sin(38*np.arctan2(x,v-.10)); lay(m,.40+.42*ss(-.05,.16,x)+.10*gul-.25*np.clip(v-.45,0,1))
        for cx,cy,r in((.40,.42,.15),(.62,.47,.17),(.50,.51,.20)): q=np.exp(-(((u-cx)/r)**2+((v-cy)/.030)**2)); base[...]=base*(1-.92*q)+.05*.92*q
        lay(ss(0,.012,v-.70-.012*np.sin(9*u)),.46+.16*np.sin(75*v+4*np.sin(11*u))); palm(d,.12*W,.86*H,.50*H,-.14); palm(d,.22*W,.88*H,.38*H,.10); palm(d,.90*W,.86*H,.46*H,.08)
    ink=np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)))/255.; return np.where(ink>.02,ink*.94+base*(1-np.clip(ink*3,0,1)),base)
def note(v):
    words,light,mid,dark,alt,kind=NOTE[v]; rng=np.random.default_rng(v); W,H=1920,792; Y,X=np.mgrid[0:H,0:W].astype(float); u=X/W; q=Y/H
    L,M,D,A=[np.array(c,float) for c in(light,mid,dark,alt)]
    side=np.clip(np.abs(u-.40)*1.7,0,1)[...,None]; im=L*(1-.42*side)+(L*.45+A*.55)*.42*side; im=im*.86+255*.14*(1-.5*side)+im*.07*side
    inn=ss(.018,.022,u)*ss(.018,.022,1-u)*ss(.040,.048,q)*ss(.040,.048,1-q)
    def ink(m,c,k):
        nonlocal im; m=(np.clip(m,0,1)*k)[...,None]; im=im*(1-m)+c*m
    line=lambda f,s,w:1-ss(w,w+1.3,np.abs((f%1)-.5)*s)
    for s,ph,am,k,c in((15,0,1.6,.50,M),(15,np.pi,1.6,.44,A*.80),(21,1.2,3.1,.30,M)):
        f=Y/s+am*np.sin(2*np.pi*u*2.6+ph)+.7*am*np.sin(2*np.pi*(u*5.2+q*.8)+ph*1.3); ink(line(f,s,1.0)*inn,c,k)
    # rosettes
    ov=Image.new('L',(W,H),0); d=ImageDraw.Draw(ov); th=np.linspace(0,2*np.pi,900)
    def ros(cx,cy,r,n,m,a,w=2,t=150):
        for i in range(n):
            rr=r*(1+a*np.sin(m*th+2*np.pi*i/n))*(1-.0*i); d.line(list(zip(cx+rr*np.cos(th),cy+rr*np.sin(th))),fill=t,width=w)
    ros(.185*W,.60*H,205,14,9,.22); ros(.185*W,.60*H,128,10,14,.26); ros(.185*W,.60*H,292,8,18,.06,2,110); ros(.925*W,.17*H,72,8,8,.22)
    ink(np.asarray(ov)/255.,M,.62)
    # engraved picture, thickness of line follows tone
    x0,x1,y0,y1=int(.435*W),int(.965*W),int(.085*H),int(.90*H); w,h=x1-x0,y1-y0; t=scene(kind,w,h,rng)
    yy,xx=np.mgrid[0:h,0:w]; a,b=xx/w,yy/h; edge=ss(0,.15,a)*ss(0,.05,1-a)*ss(0,.10,b)*ss(0,.09,1-b); t=np.clip(t,0,1)*edge; soft=gb(t,9); s=6.2
    f1=(yy+soft*17+2.4*np.sin(xx/46))/s; f2=(xx*.62+yy*.78+soft*11)/s
    e=np.clip((t*1.10-np.abs((f1%1)-.5)*2)*s*.55+.5,0,1); e=np.maximum(e,np.clip((np.clip(t-.46,0,1)*1.7-np.abs((f2%1)-.5)*2)*s*.55+.5,0,1))
    veil=np.zeros((H,W)); veil[y0:y1,x0:x1]=edge; ink(veil,L*.5+255*.5,.80); full=np.zeros((H,W)); full[y0:y1,x0:x1]=e; ink(full,D,.90); soft2=np.zeros((H,W)); soft2[y0:y1,x0:x1]=t; ink(soft2,M*.75+D*.25,.30)
    # watermark window and thread
    wm=np.hypot((u-.385)*W/150,(q-.50)*H/235); ink(1-ss(.72,1.0,wm),L*.35+255*.65,.62); pet=.62+.26*np.cos(5*np.arctan2((q-.50)*H,(u-.385)*W)); ink((1-ss(pet*.55,pet*.62,wm))*(1-.6*np.exp(-(wm/.16)**2)),M,.13)
    thr=(np.abs(u-.462)<.0034)*((Y%62)<38); ink(gb(thr.astype(float),.8),np.array([150,164,160.]),.85); ink((np.abs(u-.4612)<.0010)*((Y%62)<38),np.array([245,250,248.]),.7)
    # lettering
    def text(xy,s,f,c,k=1,anchor='ls',halo=0):
        t=Image.new('L',(W,H),0); ImageDraw.Draw(t).text(xy,s,font=f,fill=255,anchor=anchor); m=np.asarray(t)/255.
        if halo: ink(np.clip(gb(ndi.grey_dilation(m,size=(halo,halo)),2.2),0,1),L*.35+255*.65,.92)
        ink(m,c,k); return m
    text((.045*W,.165*H),'TINDAHAN NI ALING NENA',font('cinzel',45,700),D); text((.045*W,.235*H),'Laro lang, hindi pera',font('jost',32,500),D,.85)
    s=str(v); f=font('jost',{2:330,3:300,4:232}[len(s)],650); m=text((.040*W,.845*H),s,f,D,1,'ls',15); hi=np.clip((.86-q)*2.4,0,1); ink(m*(1-ss(0,.5,np.abs(gb(m,5)-.5)))*0+m*hi*.0,M,1); ink(m*ss(.42,.84,q),M*.35+D*.65,.55)
    text((.045*W,.925*H),words,font('cinzel',36,700),D); text((.955*W,.200*H),s,font('jost',98 if v<1000 else 82,650),D,1,'rs',9); ser=f'SK {v*7919%1000000:06d}'
    text((.952*W,.945*H),ser,font('jost',38,600),np.array([70,18,24.]) if v!=50 else np.array([40,28,40.]),.92,'rs',7)
    # paper: fibre, soft curl, the ghost of a fold, wear at the edges
    fib=gb(rng.normal(size=(H,W)),(.8,3.2)); g=gb(rng.normal(size=(H,W)),26); lum=1+.010*fib/fib.std()+.010*g/g.std()+.022*np.sin(2*np.pi*(u*.95+.08))+.016*(.5-q)
    lum+=-.050*np.exp(-((u-.5)/.0022)**2)+.040*np.exp(-((u-.5042)/.0030)**2)-.018*np.exp(-((q-.5)/.004)**2)+.015*np.exp(-((q-.509)/.005)**2)
    e=np.minimum(np.minimum(X,W-1-X),np.minimum(Y,H-1-Y)); lum-=.10*np.exp(-e/5.); im=np.clip(im*lum[...,None]*.985,0,255)
    r=11; cx=np.clip(r-X,0,None)+np.clip(X-(W-1-r),0,None); cy=np.clip(r-Y,0,None)+np.clip(Y-(H-1-r),0,None); al=np.clip(r-np.hypot(cx,cy)+.5,0,1)*255
    o=Image.fromarray(np.dstack([im,al]).astype('uint8'),'RGBA').resize((660,272),Image.LANCZOS); o.save(f'{OUT}n{v}.webp',quality=84,method=6); return f'n{v}.webp'

# ------------------------------------------------------------------ a wrapped hard candy
def candy():
    W,H=1100,700; Y,X=np.mgrid[0:H,0:W].astype(float); cx,cy,r=W/2,H/2,208; x,y=(X-cx)/r,(Y-cy)/r; R=np.hypot(x,y); al=np.zeros((H,W)); rgb=np.zeros((H,W,3))
    for sgn in(-1,1):                                        # twisted wrapper ends: folds fan out from the knot
        px=sgn*x-.93; a=np.arctan2(y,px+.02); rad=np.hypot(px,y); lim=1.42+.05*np.sin(a*26)+.03*np.sin(a*11); m=ss(0,.02,px)*(1-ss(lim-.02,lim,rad))*(1-ss(.60,.64,np.abs(a)))
        f=np.sin(a*23+.6*np.sin(rad*5)); b=.66+.26*f+.10*np.sin(a*51+1); c=ramp(np.clip(b,0,1),[(0,(172,22,58)),(.5,(226,62,98)),(.8,(250,168,186)),(1,(255,244,247))]); o=m*(.93-.10*rad); rgb=rgb*(1-o[...,None])+c*o[...,None]; al=al+o*(1-al)
    a=np.arctan2(y,x); z=np.sqrt(np.clip(1-R*R*.96,0,1)); st=ss(-.12,.12,np.sin(4*(a+1.35*R))); c=np.array([206,24,62.])*(1-st[...,None])+np.array([252,240,240.])*st[...,None]
    lam=np.clip(.40*(-x)+.55*(-y)+.74*z,0,1); c=c*(.40+.68*lam)[...,None]; sp=np.exp(-(((x+.36)/.20)**2+((y+.46)/.11)**2)); sp2=.55*np.exp(-(((x-.42)/.11)**2+((y-.52)/.05)**2)); crk=.10*np.sin(26*x+5*np.sin(5*y))*np.exp(-((np.abs(x)-.80)/.17)**2)
    c=c+(sp+sp2)[...,None]*255*.9+crk[...,None]*255; m=(1-ss(.99,1.005,R))[...,None]; rgb=rgb*(1-m)+c*m; al=al*(1-m[...,0])+m[...,0]
    Image.fromarray(np.dstack([rgb,al*255]).clip(0,255).astype('uint8'),'RGBA').save(buf:=io.BytesIO(),'PNG'); rest(Image.open(buf).crop((90,100,1010,600)),350,190,.94).save(OUT+'kendi.webp',quality=88,method=6); return 'kendi.webp'
def job(a): return {'c':coin,'n':note}[a[0]](a[1]) if a[0]!='k' else candy()
if __name__=='__main__':
    todo=[('c',1),('c',5),('c',10),('c',20),('n',50),('n',100),('n',200),('n',500),('n',1000),('k',0)]
    if len(sys.argv)>1: todo=[t for t in todo if t[0]+(str(t[1]) if t[1] else '') in sys.argv[1:]]
    fetch_fonts()
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(job,todo): print(r,os.path.getsize(OUT+r)//1024,'KB')

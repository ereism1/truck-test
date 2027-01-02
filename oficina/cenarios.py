"""Cenários 2 e 3 da mesa: madeira, pano, faixa e franja. Roda dentro de oficina/. Todos repetem sem emenda."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1
from scipy.spatial import cKDTree
rng=np.random.default_rng(21)
def noise(h,w,sy,sx,wrap=True):
  n=G(rng.standard_normal((h,w)),(sy,sx),mode='wrap' if wrap else 'nearest'); return n/n.std()
mix=lambda a,b,t:a+(b-a)*t[...,None]; C=lambda *x:np.array(x,float)
sv=lambda a,p,**k:Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save('../jogo/img/'+p,**k)
def luz(alt,f=1.,ang=(-.5,-.7)):                                   # relevo: claro de quem olha pra luz
  gy,gx=np.gradient(alt); return f*(gx*ang[0]+gy*ang[1])
def veio(h,w,anel=30):
  y=np.arange(h)[:,None]/60; x=np.arange(w)[None]/w; d=np.hypot((x-rng.uniform(0,1))*3.2,(y-rng.uniform(.4,2.2))*1.6)+noise(h,w,14,160,False)*.33+noise(h,w,5,60,False)*.06
  kx,ky=rng.uniform(.15,.85),rng.uniform(.5,max(.6,h/60-.5)); kd=np.hypot((x-kx)*w/60/1.7,y-ky); d+=.9*np.exp(-kd**2*1.4)
  return (.5+.5*np.sin(d*anel+rng.uniform(0,6)))**2.2,kd
def tabuas(W,H,ys,escuro,claro,tom,tinta=None):
  img=np.zeros((H,W,3)); hg,fi,big=noise(H,W,.7,60),noise(H,W,.6,9),noise(H,W,40,200)
  for a,b in zip(ys,ys[1:]):
    h=b-a; r,kd=veio(h,W); t=np.clip(.45+.30*r+.10*hg[a:b]+.05*fi[a:b]+.1*big[a:b],0,1); base=mix(escuro,claro,t)*rng.uniform(*tom); base*=1-.7*np.exp(-kd**2*9)[...,None]
    e=np.minimum(np.arange(h),h-1-np.arange(h))[:,None]
    if tinta is not None:                                          # tinta velha: some nas quinas, nos nós e onde a mão passa
      gasto=noise(h,W,3,26,False)*.55+noise(h,W,1.2,7,False)*.35+noise(h,W,30,120,False)*.5+1.5*np.exp(-e/7)+1.2*np.exp(-kd**2*2)+.25*r
      m=np.clip((1.12-gasto)*3.2,0,1); casca=G(m,.8); cor=tinta*(.84+.10*r+.05*hg[a:b]+.035*fi[a:b]+.07*big[a:b])[...,None]*rng.uniform(.9,1.1)
      base=mix(base*1.05,cor,m)+luz(casca,.16)[...,None]
    base*=(1-.92*np.exp(-(e/2.2)**2)-.25*np.exp(-e/9))[...,None]; base+=(.08*np.exp(-((np.arange(h)-5)/1.6)**2))[:,None,None]
    por=noise(h,W,.6,14,False)>2.1; base[por]*=.6; img[a:b]=base
  return img
def pregos(img,ys,xs):
  H,W,_=img.shape; Y,X=np.mgrid[0:H,0:W]
  for a,b in zip(ys,ys[1:]):
    for x0 in xs:
      for yy in (a+26,b-26):
        x1,y1=x0+rng.uniform(-5,5),yy+rng.uniform(-4,4); s=(slice(int(y1)-22,int(y1)+30),slice(int(x1)-16,int(x1)+16)); d=np.hypot(X[s]-x1,Y[s]-y1); a_=np.clip(6.2-d,0,1)
        escorre=np.exp(-((X[s]-x1)/4.5)**2)*np.clip((Y[s]-y1)/6,0,1)*np.exp(-np.clip(Y[s]-y1,0,99)/14)*.5; img[s]=mix(img[s],C(.20,.085,.03),escorre)
        img[s]=img[s]*(1-.5*np.exp(-((d-6.5)/1.8)**2))[...,None]; z=np.sqrt(np.clip(1-(d/6.4)**2,0,1)); img[s]=mix(img[s],C(.17,.14,.12)*1.,a_*.95)+((a_*(.16*np.exp(-np.hypot(X[s]-x1+2,Y[s]-y1+2)**2/5)+.05*z))[...,None])
  return img
# ---------- 2: galpão ----------
ys=[0,152,331,498,664,826,1000]
sv(pregos(tabuas(1400,1000,ys,C(.12,.075,.045),C(.40,.27,.17),(.85,1.05),C(.115,.20,.155)),ys,(90,1310)),'madeira2.jpg',quality=80)
def couro(h,w,cor,semente=1700):
  """grão de couro: células irregulares com vinco entre elas"""
  p=rng.uniform(0,1,(int(semente*h*w/384**2),2))*[h,w]; q=np.concatenate([p+[i*h,j*w] for i in(-1,0,1) for j in(-1,0,1)]); Y,X=np.mgrid[0:h,0:w]; d,_=cKDTree(q).query(np.stack([Y+noise(h,w,2,2)*1.1,X+noise(h,w,2,2)*1.1],-1),k=2)
  v=np.clip((d[...,1]-d[...,0])/3.2,0,1)**.7; alt=G(v,.7,mode='wrap')
  t=1+.055*noise(h,w,26,26)+.05*noise(h,w,8,8)+.02*noise(h,w,.7,.7)-.17*(1-v)+np.roll(luz(alt),0)*.34
  return cor*np.clip(t,.3,1.6)[...,None],alt
CO=C(.47,.255,.125); c,_=couro(384,384,CO); sv(c,'pano2.jpg',quality=84)
h,w=108,192; Y,X=np.mgrid[0:h,0:w].astype(float); c,_=couro(h,w,CO*.84)
# lavrado: flor de quatro pétalas e losangos baixos, batidos no couro
cx=lambda a:((X-a+w/2)%w)-w/2; dY=Y-54; rx=cx(96); ang=np.arctan2(dY,rx); rr=np.hypot(dY,rx); flor=np.clip((27*(.50+.50*np.abs(np.cos(2*ang))**.8)-rr)/2.5,0,1); miolo=np.clip((7-rr)/2,0,1); rz=cx(0); los=np.clip((25-(np.abs(rz)*.75+np.abs(dY)))/2.5,0,1); los2=np.clip((13-(np.abs(rz)*.75+np.abs(dY)))/2,0,1)
folha=sum(np.clip((1-((cx(48+s*96)-0)*np.cos(.0)/15)**2-((dY-t*17)/6.5)**2)*4,0,1) for s in(0,1) for t in(-1,1))
alt=G(flor-.9*miolo+los-.9*los2+folha*.9,1.1,mode=('nearest','wrap')); fundo=np.clip(1-alt,0,1)*(np.abs(dY)<37); pique=(np.sin(X*np.pi/4)*np.sin(Y*np.pi/4)>.25)*fundo
c*=(1-.50*fundo-.16*pique+.30*alt)[...,None]; c+=luz(alt,.44)[...,None]*C(1,.8,.6)
for y0 in(15,93): c*=(1-.45*np.exp(-((Y-y0)/1.7)**2))[...,None]; c+=(.07*np.exp(-((Y-y0-3)/1.3)**2))[...,None]
for y0 in(7,101):                                                   # costura de linha encerada
  u=((X+6)%16)-8; a=np.clip(1.25-((u/5.6)**4+((Y-y0-u*.10)/2.3)**2),0,.25)*4; c*=(1-.5*np.exp(-((Y-y0-2)/2.6)**2)*(np.abs(u)<7))[...,None]; c=mix(c,C(.97,.89,.68),a*(.86+.18*np.sin((u+Y)*1.7)))
c*=(1-.6*np.exp(-Y/1.6)-.6*np.exp(-(h-1-Y)/1.6))[...,None]; sv(c,'faixa2.png')
def franja(nome,n,larg,cores,couro_=False):
  w,h=192,60; al=np.zeros((h,w)); cl=np.zeros((h,w,3)); passo=w/n
  for k in range(n):
    c0=k*passo+passo/2+rng.uniform(-.6,.6); am=rng.uniform(-2,2); L=rng.uniform(48,59); co=cores[k%len(cores)]*rng.uniform(.84,1.1); fase=rng.uniform(0,6)
    for j in range(int(L)):
      cc=c0+am*np.sin(j/24+fase*0)*j/40; rad=larg*(1-.12*j/60)
      for x in range(int(cc-larg-2),int(cc+larg+3)):
        dx=(x-cc)/rad; a=np.clip((1-abs(dx))*rad+.5,0,1)*np.clip(L-j-(abs(dx)*3 if couro_ else 0),0,1)
        if a>0:
          s=(.80-.22*dx+.05*np.sin(j*.9+x*2.1+fase)+(.25 if dx<-.72 else 0)-(.35 if dx>.78 else 0)) if couro_ else .55+.45*np.sqrt(max(0,1-dx*dx))+.13*np.sin((j+dx*4)*1.15)
          if j<5 and couro_: s*=.55+j*.09
          if j in(9,10) and not couro_: s*=.6
          X_=x%w; cl[j,X_]=cl[j,X_]*(1-a)+co*s*a; al[j,X_]=max(al[j,X_],a)
  sv(np.dstack([cl,al]),nome)
franja('franja2.png',16,4.7,[CO*.95,CO*.82,CO*1.05],True)
# ---------- 3: poncho de inverno ----------
ys=[0,118,241,352,478,590,713,829,1000]; m=tabuas(1400,1000,ys,C(.21,.115,.045),C(.56,.345,.165),(.84,1.04)); sv(m,'madeira3.jpg',quality=80)
def trama(h,w,cor,pw=6):
  y,x=np.mgrid[0:h,0:w]; ln=y//pw; xx=(x+ln*(pw//2))%w; u=(xx%pw)/pw-.5+.5/pw; v=(y%pw)/pw-.5+.5/pw; hgt=np.sqrt(np.clip(1-(u*1.75)**2-(v*1.75)**2,0,1))
  per=np.kron(noise(h//pw,w//pw,.55,.8),np.ones((pw,pw))); return np.clip(cor*(.50+.42*hgt-.30*v-.14*u+np.sin((u*1.4+v)*pw*2.4)*.05+per*.045+noise(h,w,.6,.6)*.035)[...,None]*1.18,0,1)
AZ=C(.085,.155,.315); sv(trama(384,384,AZ),'pano3.jpg',quality=84)
P=6; pal=dict(a=C(.05,.085,.18),w=C(.93,.88,.76),c=C(.40,.60,.74),r=C(.66,.16,.12)); D=np.full((18,32),'a')     # guarda-pampa: cruz em degraus
D[0]=D[17]='w'; D[1]=D[16]='c'
for j in range(18):
  for i in range(32):
    for ox in(0,16):
      x=abs(((i-ox-7.5+16)%32)-16); y=abs(j-8.5)
      deg=(y<1 and x<7)or(y<2 and x<6)or(y<3 and x<4)or(y<4 and x<3)or(y<5.6 and x<2)
      if 3<=j<=14 and deg: D[j,i]='w' if ox==0 else 'c'
      if ((y<1 and x<3) or (y<2 and x<2)) : D[j,i]='r' if ox==0 else 'w'
cor=np.kron(np.array([[pal[k] for k in l] for l in D]),np.ones((P,P,1))); sv(trama(108,192,cor),'faixa3.png')
franja('franja3.png',24,3.3,[C(.93,.88,.76),C(.93,.88,.76),AZ*1.5,C(.93,.88,.76)])

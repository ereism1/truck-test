import numpy as np
from PIL import Image
rng=np.random.default_rng(7)
def blur1(a,s,ax,wrap):
  r=int(3*s)+1;k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum()
  p=np.take(a,np.arange(-r,a.shape[ax]+r),axis=ax,mode='wrap' if wrap else 'clip')
  return np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),ax,p)
def noise(h,w,sy,sx):
  n=blur1(blur1(rng.standard_normal((h,w)),sy,0,1),sx,1,1);return n/n.std()
def lerp(a,b,t): return a+(b-a)*t[...,None]
sv=lambda a,p,**k:Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(p,**k)
# --- mesa de madeira: tábuas horizontais ---
W,H=1400,1000;img=np.zeros((H,W,3));ys=[0,168,352,505,690,838,1000]
hg=noise(H,W,.7,60);fi=noise(H,W,.6,9);big=noise(H,W,40,200)
for a,b in zip(ys,ys[1:]):
  h=b-a;y=np.arange(h)[:,None]/60;x=np.arange(W)[None]/W
  ox,cy=rng.uniform(0,1),rng.uniform(.5,2.2)
  v=noise(h,W,14,160)*.33+noise(h,W,5,60)*.06
  d=np.hypot((x-ox)*3.2,(y-cy)*1.6)+v
  # nó da madeira
  kx,ky=rng.uniform(.15,.85),rng.uniform(.6,h/60-.6);kd=np.hypot((x-kx)*W/60/1.7,y-ky);d+=.9*np.exp(-kd**2*1.4)
  ring=.5+.5*np.sin(d*30+rng.uniform(0,6));ring=ring**2.2
  t=np.clip(.45+.30*ring+.10*hg[a:b]+.05*fi[a:b]+.1*big[a:b],0,1)
  base=lerp(np.array([.13,.066,.036]),np.array([.43,.245,.135]),t)*rng.uniform(.82,1.08)
  base*=1-.7*np.exp(-kd**2*9)[...,None]
  e=np.minimum(np.arange(h),h-1-np.arange(h))[:,None]
  base*=(1-.92*np.exp(-(e/2.2)**2)-.25*np.exp(-e/9))[...,None]; base+=(.10*np.exp(-((np.arange(h)-5)/1.6)**2))[:,None,None]
  por=(noise(h,W,.6,14)>2.1);base[por]*=.55
  img[a:b]=base
for _ in range(26): # riscos
  x0,y0,L,an=rng.uniform(0,W),rng.uniform(0,H),rng.uniform(30,190),rng.uniform(-.5,.5);n=int(L*2)
  X=(x0+np.cos(an)*np.linspace(0,L,n)).astype(int)%W;Y=(y0+np.sin(an)*np.linspace(0,L,n)).astype(int)%H;img[Y,X]=img[Y,X]*.8+.09
sv(img,'../jogo/img/madeira.jpg',quality=80)
# --- lã tecida (repete sem emenda) ---
def trama(h,w,cor,pw=6,fz=1.):
  y,x=np.mgrid[0:h,0:w];ln=y//pw;xx=(x+ln*(pw//2))%w
  u=(xx%pw)/pw-.5+.5/pw;v=(y%pw)/pw-.5+.5/pw
  hgt=np.sqrt(np.clip(1-(u*1.75)**2-(v*1.75)**2,0,1))
  sh=.50+.42*hgt-.30*v-.14*u
  fio=np.sin((u*1.4+v)*pw*2.4)*.05
  per=noise(h//pw,w//pw,.55,.8);per=np.kron(per,np.ones((pw,pw)))
  return np.clip(cor*(sh+fio+per*.045*fz+noise(h,w,.6,.6)*.035)[...,None]*1.18,0,1)
S=384;sv(trama(S,S,np.array([.70,.115,.09])),'../jogo/img/pala.jpg',quality=82)
# --- faixa tecida com greca: cada ponto da trama é um ponto do desenho ---
P=6;rows,cols=18,32;C=dict(k=[.10,.06,.05],w=[.93,.87,.74],y=[.91,.62,.13],r=[.70,.11,.09],b=[.12,.26,.42],g=[.16,.36,.22])
G=np.full((rows,cols),'k',dtype='<U1');G[0]=G[-1]='w';G[1]=G[-2]='r';G[2]=G[-3]='y'
for j in range(rows):
  for i in range(cols):
    d=abs(j-8.5)+abs(i-15.5)*.72
    if 3<=j<=14:
      if d<8:G[j,i]='y'
      if d<6:G[j,i]='r'
      if d<4:G[j,i]='w'
      if d<2:G[j,i]='b'
      e=abs(j-8.5)+min(i+.5,cols-i-.5)*.72
      if e<4:G[j,i]='g'
      if e<2:G[j,i]='w'
cor=np.array([[C[c] for c in l] for l in G]);cor=np.kron(cor,np.ones((P,P,1)))
sv(trama(rows*P,cols*P,cor,P),'../jogo/img/faixa.png',optimize=False)
# --- franja ---
w,h=192,60;al=np.zeros((h,w));cl=np.zeros((h,w,3));y=np.arange(h)
for k in range(24):
  cx=k*8+4+rng.uniform(-1,1);am=rng.uniform(-3,3);L=rng.uniform(46,59);tint=rng.uniform(.8,1.08);co=np.array(C['w'] if k%4 else C['r'])*tint
  for j in range(h):
    if j>L:break
    c=cx+am*np.sin(j/26);rad=3.1 if j>9 else 3.9
    for x in range(int(c-6),int(c+7)):
      dx=(x-c)/rad;a=np.clip((1-abs(dx))*rad+.5,0,1)*np.clip(L-j,0,1)
      if a>0:
        s=.55+.45*np.sqrt(max(0,1-dx*dx))+.13*np.sin((j+dx*4)*1.15);X=x%w
        if j in(9,10):s*=.6
        cl[j,X]=cl[j,X]*(1-a)+co*s*a;al[j,X]=max(al[j,X],a)
sv(np.dstack([cl,al]),'../jogo/img/franja.png')
# --- feijões ---
s=4;fw,fh=112,80;out=np.zeros((fh,fw*s,4))
cores=[([.80,.60,.42],[.42,.20,.12]),([.74,.52,.36],[.36,.16,.10]),([.86,.68,.50],[.50,.26,.16]),([.70,.46,.32],[.32,.14,.09])]
for n in range(s):
  y,x=np.mgrid[0:fh,0:fw].astype(float);an=rng.uniform(-.3,.3);X=(x-54);Y=(y-36);X,Y=X*np.cos(an)+Y*np.sin(an),-X*np.sin(an)+Y*np.cos(an)
  Y2=Y-.0062*X**2+5 ;e=(X/44)**2+(Y2/(26+.03*X))**2;z=np.sqrt(np.clip(1-e,0,1))
  gy,gx=np.gradient(z*24);nz=1/np.sqrt(1+gx**2+gy**2);nx,ny=-gx*nz,-gy*nz
  Lv=np.array([-.45,-.62,.64]);dif=np.clip(nx*Lv[0]+ny*Lv[1]+nz*Lv[2],0,1);hv=np.array([-.25,-.34,.9]);sp=np.clip(nx*hv[0]+ny*hv[1]+nz*hv[2],0,1)**55
  m=np.clip((noise(fh,fw,1.6,6)+.5*noise(fh,fw,1,2)-.55)*1.6,0,1)
  c=lerp(np.array(cores[n][0]),np.array(cores[n][1]),m)*(.28+.85*dif)[...,None]+sp[...,None]*.75
  hil=np.exp(-((X/7)**2+((Y2-23)/3)**2));c=c*(1-.6*hil[...,None])+np.array([.9,.85,.75])*.35*hil[...,None]
  a=np.clip((1-e)*14,0,1);sm=np.clip(1-((X-3)/50)**2-((Y2-7)/30)**2,0,1)**.8*.6
  A=a+sm*(1-a);out[:,n*fw:(n+1)*fw,:3]=c*(a/np.maximum(A,1e-6))[...,None];out[:,n*fw:(n+1)*fw,3]=A
sv(out,'../jogo/img/feijao.png')

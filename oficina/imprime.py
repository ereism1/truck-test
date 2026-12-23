"""Transforma cada desenho em carta impressa: volume por região, hachura de buril, tinta e papel."""
import asyncio,sys,io,os
import numpy as np, cv2
from PIL import Image
from playwright.async_api import async_playwright
W,H=1000,1550
rng=np.random.default_rng(3)
def ruido(s,seed):
  r=np.random.default_rng(seed);h,w=int(H/s)+3,int(W/s)+3
  n=cv2.resize(r.standard_normal((h,w)).astype('f4'),(W,H),interpolation=cv2.INTER_CUBIC);return n/n.std()
yy,xx=np.mgrid[0:H,0:W].astype('f4')
borda=np.minimum(np.minimum(xx,W-1-xx),np.minimum(yy,H-1-yy))
canto=((xx<310)&(yy<275))|((xx>W-310)&(yy>H-275))
calma=cv2.GaussianBlur(np.where((borda<92)|canto,.16,1).astype('f4'),(0,0),12)
DX,DY=(ruido(44,1)*.95+ruido(9,2)*.28)*calma,(ruido(44,4)*.95+ruido(9,5)*.28)*calma
GRAO,MANCHA,FIBRA=ruido(2.2,6),ruido(60,7),cv2.GaussianBlur(ruido(1.6,8),(0,0),2.2,sigmaY=.7)
FIBRA/=FIBRA.std()
def imprime(rgb,verso=False,minimo=9000):
  a=cv2.remap(rgb,xx+DX,yy+DY,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f4')/255
  lum=a@np.array([.3,.59,.11],'f4');sat=a.max(2)-a.min(2)
  tinta=np.clip((.36-lum)/.2,0,1)*np.clip((.30-sat)/.14,0,1)
  branco=np.clip((lum-.93)/.05,0,1)
  # regiões entre traços: distância até a tinta vira relevo
  cheio=((tinta<.45)).astype('u1')
  fora=cheio.copy();m=np.zeros((H+2,W+2),'u1')
  # fundo = branco ligado à moldura
  bg=((branco>.5)&(cheio>0)).astype('u1');n,lab=cv2.connectedComponents(bg,connectivity=4)
  tam=np.bincount(lab.ravel());tam[0]=0;fundo=np.isin(lab,np.where(tam>minimo)[0])
  # miolo dos números também é papel
  cx=np.where((lab>0)&canto)
  for i in np.unique(lab[cx]):
    ys,xs=np.where(lab==i)
    if canto[ys,xs].all(): fundo|=lab==i
  dist=cv2.distanceTransform(np.where(fundo,0,cheio).astype('u1'),cv2.DIST_L2,5)
  R=30.;u=np.clip(dist/R,0,1);z=np.sqrt(1-(1-u)**2)*R;z=cv2.GaussianBlur(z,(0,0),3.2)
  gx=cv2.Sobel(z,cv2.CV_32F,1,0,ksize=3)/8;gy=cv2.Sobel(z,cv2.CV_32F,0,1,ksize=3)/8
  nz=1/np.sqrt(1+gx*gx+gy*gy);luz=np.clip((-gx*-.50-gy*-.58)*nz+.66*nz,0,1);luz=cv2.GaussianBlur(luz,(0,0),1.6)
  pele=np.minimum(np.linalg.norm(a-np.array([.961,.804,.651],'f4'),axis=2),np.linalg.norm(a-np.array([.863,.624,.447],'f4'),axis=2))
  pele=cv2.GaussianBlur((pele<.13).astype('f4'),(0,0),2.5);luz=luz*(1-.62*pele)+.735*.62*pele
  if verso: tinta=tinta*0
  col=a.copy()
  # repõe a cor debaixo do traço para o deslocamento de registro não abrir buraco
  mask=(tinta>.25).astype('u1');k=np.ones((3,3),'u1')
  for _ in range(4):
    viz=cv2.blur((col*(1-mask[...,None])),(3,3));w=cv2.blur((1-mask).astype('f4'),(3,3))
    nov=(mask>0)&(w>0);col[nov]=viz[nov]/w[nov][:,None];mask=(mask&~nov).astype('u1')
  col[mask>0]=1
  desenho=~fundo
  s=np.where(desenho,luz,.66)
  if not verso:
    # sombra colorida, não cinza: escurece e satura
    esc=np.clip((.66-s)*1.7,0,1)[...,None];cla=np.clip((s-.70)*2.1,0,1)[...,None]
    col=col*(1-esc*np.array([.42,.52,.50],'f4'));col=col+(1-col)*cla*np.array([.62,.58,.44],'f4')
  # hachura: linhas a 40 graus que se curvam com o relevo; engrossam no escuro
  amt=np.clip((.70-s)*2.0,0,1)*desenho
  esp=np.clip(1-lum,0,1)*.0
  f1=(xx*.643+yy*.766+z*1.15)/7.6;f2=(xx*.766-yy*.643+z*1.0)/8.6
  tri=lambda f:np.abs((f%1)-.5)*2
  larg=np.clip(amt*.74+.02*GRAO,0,.62);h1=np.clip((larg-tri(f1))*3.6+.0,0,1)*(amt>.05)*(1-.55*pele)
  l2=np.clip((amt-.52)*1.0,0,.45);h2=np.clip((l2-tri(f2))*3.6,0,1)
  hach=np.maximum(h1,h2)*(0 if verso else .78)
  # brilho em traço claro
  cl=np.clip((s-.80)*2.6,0,.42)*desenho;h3=np.clip((cl-tri(f1+.5))*3.2,0,1)*(0 if verso else .55)
  col=col+(1-col)*h3[...,None]
  # tinta: chapado com falhas, registro 1.5px fora
  M=np.float32([[1,0,1.6],[0,1,-1.1]]);col=cv2.warpAffine(col,M,(W,H),borderMode=cv2.BORDER_REPLICATE)
  cob=1-(col.min(2));falha=np.clip(1-.055*np.clip(GRAO,-2,2)*cob-.05*MANCHA*cob,.7,1.2)
  densa=1-(1-col)*falha[...,None]*.95
  preto=np.maximum(np.clip(tinta*1.15+.10*GRAO*tinta,0,1),hach)
  papel=np.array([.985,.968,.925],'f4')*(1+.010*FIBRA+.006*MANCHA)[...,None]
  out=papel*np.clip(densa,0,1.02)
  out=out*(1-preto[...,None])+np.array([.10,.075,.07],'f4')*(papel*.4+.6)*preto[...,None]
  # verniz, canto encardido e quina
  g=1+.045*np.exp(-((xx/W*.8+yy/H-.42)/.22)**2)-.05*(xx/W*.4+yy/H*.6)
  b=np.minimum(np.minimum(xx,W-1-xx),np.minimum(yy,H-1-yy));g=g-.10*np.exp(-b/16)-.10*(b<4)
  out=out*g[...,None]
  return (np.clip(out,0,1)*255).astype('u1')
async def main(sel,dest):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    g=await b.new_page(viewport={'width':W,'height':H});await g.set_content('<body style="margin:0"></body>');await g.add_script_tag(path='baralho.js')
    os.makedirs(dest,exist_ok=True)
    for k in sel:
      await g.evaluate("""async k=>{const i=new Image();i.style.display='block';i.src=k=='verso'?Baralho.verso:Baralho.src({n:parseInt(k),s:k.at(-1)});document.body.replaceChildren(i);await i.decode()}""",k)
      a=np.array(Image.open(io.BytesIO(await g.screenshot())).convert('RGB'))
      o=imprime(a,k=='verso',1500 if k=='1O' else 9000)
      Image.fromarray(o).resize((420,651),Image.LANCZOS).save(f'{dest}/{k}.webp',quality=58 if k=='verso' else 80,method=6)
      if len(sel)<8: Image.fromarray(o).save(f'/tmp/{k}.png')
    await b.close()
if __name__=='__main__':
  sel=sys.argv[1:] or [f'{n}{s}' for s in 'EPOC' for n in(1,2,3,4,5,6,7,10,11,12)]+['verso']
  asyncio.run(main(sel,'../jogo/img/c'))

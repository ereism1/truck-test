from esqueleto import *
Y=(0,1,0);X=(1,0,0);Z=(0,0,1)
def pose(fl,abre=(0,0,0,0),pol=None):
  """fl: por dedo (prox,inter,dist) em graus de flexão pra palma (+x)"""
  p={}
  for (k,d),f,a in zip(DEDOS.items(),fl,abre):
    p[d+'-phalanx-proximal']=[(X,a),(Y,-f[0])];p[d+'-phalanx-intermediate']=[(Y,-f[1])];p[d+'-phalanx-distal']=[(Y,-f[2])]
  p.update(pol or {});return p
def cartas(x,centro,n=3,ang=13,alt=.095,desl=.0006):
  """leque de mentira pra conferir; centro = ponto em volta do qual o leque gira"""
  w=alt*200/310;os=[]
  for i in range(n):
    a=math.radians((i-(n-1)/2)*ang)
    q=[(-w/2,.0),(w/2,.0),(w/2,alt),(-w/2,alt)]
    # no plano da imagem: direita=-y, cima=-z
    pts=[]
    for u,v in q:
      v+=PIV
      uu=u*math.cos(a)+v*math.sin(a);vv=-u*math.sin(a)+v*math.cos(a)
      pts.append((x+i*desl,uu,vv))
    os.append(pts)
  return os
PIV=.06

from modelo import *
from PIL import Image
LADO=int(sys.argv[1]) if len(sys.argv)>1 else 1100;AM=int(sys.argv[2]) if len(sys.argv)>2 else 96
GIRO=-42;ESC=.27;XC=.004
pol=lambda a,b,c:{'thumb-metacarpal':a,'thumb-phalanx-proximal':b,'thumb-phalanx-distal':c}
fl=[(4,6,4),(8,26,36),(13,40,46),(20,48,46)]
Q,r,up=monta(fl,(4,0,-3,-6),pol([(Y,-16),(X,-34)],[(X,-20)],[(X,-6)]),GIRO,-14,3)
c=Vector((XC,.012,-.022));luzes(c,r,up);motor(AM);camera(c-Vector(up)*.012,ESC,GIRO,w=LADO,h=LADO)
T=SAIDA;grava(T+'tras.png')
q=.3;pl=malha('pl',[c+Vector(r)*a+Vector(up)*b+Vector((.0025,0,0)) for a,b in((-q,-q),(q,-q),(q,q),(-q,q))],[(0,1,2,3)]);pl.is_holdout=True
for k in('visible_shadow','visible_diffuse','visible_glossy','visible_transmission'): setattr(pl,k,False)
grava(T+'frente.png')
# sombra do polegar nas cartas: plano claro com e sem a mão
pl.is_holdout=False;pl.data.materials.append(liso('b',(.8,.8,.8,1),1));outros=[o for o in bpy.data.objects if o.type=='MESH' and o is not pl]
for o in outros: o.visible_camera=False;o.visible_diffuse=False
bpy.context.scene.cycles.samples=32;grava(T+'s1.png')
for o in outros: o.hide_render=True
grava(T+'s0.png')
S1=np.array(Image.open(T+'s1.png').convert('L')).astype(float);S0=np.array(Image.open(T+'s0.png').convert('L')).astype(float);al=np.clip(1-S1/np.maximum(S0,1),0,1)
# só dentro da carta do meio e arredores
yy,xx=np.mgrid[0:LADO,0:LADO]/LADO;x=(xx-.5)*ESC;y=-(yy-.5)*ESC-.012      # metros em volta de c, y pra cima
b0=-.052+.06;al*=ss(-.001,.006,y-b0)*ss(.045,.034,np.abs(x))*.75
f=np.array(Image.open(T+'frente.png').convert('RGBA')).astype(float)/255;A=f[...,3];Af=A+al*(1-A);rgb=(f[...,:3]*A[...,None]+np.array([.10,.05,.03])*(al*(1-A))[...,None])/np.maximum(Af,1e-4)[...,None]
Image.fromarray((np.dstack([rgb,Af]).clip(0,1)*255).round().astype(np.uint8)).save(T+'frente2.png')

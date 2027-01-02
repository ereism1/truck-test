import sys
from pose import *
import pose as PP
from mathutils.bvhtree import BVHTree
V0,F0,W0,G,J=carrega()
DORSO={};
bpy.ops.import_scene.gltf(filepath=os.path.join(AQUI,'left.glb'))
_a=bpy.data.objects['Armature']
for b in _a.data.bones: DORSO[b.name]=(np.array(b.tail_local)-np.array(b.head_local));DORSO[b.name]/=np.linalg.norm(DORSO[b.name])
for x in list(bpy.data.objects): bpy.data.objects.remove(x)
def fina(nivel):
  o=malha('b',V0,F0)
  for i,g in enumerate(G):
    vg=o.vertex_groups.new(name=g)
    for v in np.nonzero(W0[:,i]>1e-4)[0]: vg.add([int(v)],float(W0[v,i]),'REPLACE')
  s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=nivel
  me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
  V=np.array([v.co for v in me.vertices]);N=np.array([v.normal for v in me.vertices]);F=[tuple(p.vertices) for p in me.polygons];W=np.zeros((len(V),len(G)))
  for v in me.vertices:
    for g in v.groups: W[v.index,g.group]=g.weight
  W/=W.sum(1,keepdims=True);o.to_mesh_clear();bpy.data.objects.remove(o);return V,N,F,W
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def detalha(V,N,W):
  """dobras das juntas, linhas da palma e mapa de vermelhidão"""
  d=np.zeros(len(V));cor=np.zeros(len(V));gi={g:i for i,g in enumerate(G)}
  nomes=[v for v in DEDOS.values()]+['thumb']
  for n in nomes:
    dedo=W[:,[gi[g] for g in G if g.startswith(n+'-') and 'metacarpal' not in g]].sum(1)
    js=[n+'-phalanx-proximal',n+'-phalanx-intermediate',n+'-phalanx-distal',n+'-tip'] if n!='thumb' else ['thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
    for k,j in enumerate(js[:-1]):
      eixo=J[js[k+1]]-J[j];eixo/=np.linalg.norm(eixo);off=.0 if k or n=='thumb' else .019      # a dobra da base fica onde o dedo sai da palma
      t=(V-J[j])@eixo-off;do=N@DORSO[j];pal=ss(-.1,.5,-do);cos=ss(-.1,.5,do)
      raio=np.linalg.norm((V-J[j])-np.outer((V-J[j])@eixo,eixo),axis=1);perto=ss(.02,.014,raio)*ss(.3,.7,dedo)
      ond=.0006*np.sin(raio*900+k)
      for c,a,l in((0,.00075,.0008),(.0022,.0004,.0006)): d-=a*np.exp(-((t-c+ond)/l)**2)*pal*perto
      if k or n=='thumb':
        for c,a in((-.0034,.00022),(-.0018,.0003),(0,.00036),(.0017,.0003),(.0033,.0002)): d-=a*np.exp(-((t-c+ond*1.6)/.00055)**2)*cos*perto
        cor+=.55*np.exp(-(t/.007)**2)*cos*perto
    cor+=ss(.022,.0,np.linalg.norm(V-J[js[-1]],axis=1))*.9
  pal=ss(.15,.6,N[:,0]);P=V[:,1:3]
  for pts,a,l in(([(.021,-.022),(.008,-.012),(-.002,.004),(-.005,.022),(-.001,.040)],.0009,.0011),([(.021,-.020),(.004,-.013),(-.016,-.005),(-.034,.007)],.0008,.001),([(.006,-.036),(-.006,-.027),(-.022,-.020),(-.042,-.016)],.0008,.001)):
    # curva suave pelos pontos
    q=np.array(pts);s=np.linspace(0,1,len(q));u=np.linspace(0,1,80);c=np.c_[np.polyval(np.polyfit(s,q[:,0],3),u),np.polyval(np.polyfit(s,q[:,1],3),u)]
    D=np.sqrt(((P[:,None]-c[None])**2).sum(2));i=D.argmin(1);m=D.min(1);f=np.sin(np.pi*np.clip(u[i]*.9+.08,0,1))**.5
    d-=a*np.exp(-(m/l)**2)*pal*f*(W[:,[gi['thumb-phalanx-distal'],gi['thumb-tip'],gi['thumb-phalanx-proximal']]].sum(1)<.3)
  cor+=.35*pal*np.exp(-(((V-np.array([0,.03,.01]))[:,1:]/.02)**2).sum(1))+.3*pal*np.exp(-(((V-np.array([0,-.035,.02]))[:,1:]/.02)**2).sum(1))
  return V+N*d[:,None],np.clip(cor,0,1)
def unha(bv,n,larg,comp):
  """placa encostada no dorso da ponta do dedo, em repouso"""
  j=n+'-phalanx-distal' ;t=J[n+'-tip'];e=t-J[j];e/=np.linalg.norm(e);do=DORSO[n+'-tip'];do=do-e*(do@e);do/=np.linalg.norm(do);la=np.cross(e,do)
  nu,nv=29,33;pts=[];
  for b in range(nv):
    for a in range(nu):
      u=a/(nu-1)*2-1;v=b/(nv-1)*2-1      # v=-1 cutícula, 1 ponta
      w=larg*(1-.10*v*v)*(1-abs(v)**7)**.35 if abs(v)<1 else 0
      if v<0: w=larg*(1-abs(v)**3.2)**.5
      base=t+e*(v*comp+PONTA[n]);ang=u*w/.0085*1.0
      r=do*math.cos(ang)+la*math.sin(ang);h=bv.ray_cast(Vector(base+r*.03),Vector(-r),.04)
      p=np.array(h[0]) if h[0] is not None else base+r*.008
      borda=max(abs(u)**6,abs(v)**8 if v<0 else 0)
      pts.append(p+r*(.00055*(1-borda)+.00005+(.0004*max(0,v)**2)))
  q=[(b*nu+a,b*nu+a+1,(b+1)*nu+a+1,(b+1)*nu+a) for b in range(nv-1) for a in range(nu-1)]
  return np.array(pts),q,[b/(nv-1) for b in range(nv) for a in range(nu)]
PONTA={k:.001 for k in list(DEDOS.values())+['thumb']}
def no(m,t,**k):
  x=m.node_tree.nodes.new(t)
  for a,b in k.items(): setattr(x,a,b)
  return x
def pele():
  m=bpy.data.materials.new('pele');m.use_nodes=True;n=m.node_tree;L=n.links.new;b=n.nodes['Principled BSDF']
  at=no(m,'ShaderNodeAttribute',attribute_name='cor');ob=no(m,'ShaderNodeTexCoord');rn=no(m,'ShaderNodeTexNoise');rn.inputs['Scale'].default_value=38;rn.inputs['Detail'].default_value=5;L(ob.outputs['Object'],rn.inputs['Vector'])
  mx=no(m,'ShaderNodeMixRGB');mx.inputs[1].default_value=TOM;mx.inputs[2].default_value=TOMV;L(at.outputs['Fac'],mx.inputs[0])
  hv=no(m,'ShaderNodeMixRGB',blend_type='MULTIPLY');hv.inputs[0].default_value=.5;rp=no(m,'ShaderNodeValToRGB');rp.color_ramp.elements[0].position=.3;rp.color_ramp.elements[0].color=(.74,.62,.58,1);rp.color_ramp.elements[1].position=.7;rp.color_ramp.elements[1].color=(1.0,1,.98,1)
  L(rn.outputs['Fac'],rp.inputs[0]);L(mx.outputs[0],hv.inputs[1]);L(rp.outputs[0],hv.inputs[2]);L(hv.outputs[0],b.inputs['Base Color'])
  b.inputs['Roughness'].default_value=.52;b.inputs['Specular IOR Level'].default_value=.4;b.inputs['Subsurface Weight'].default_value=.22;b.inputs['Subsurface Radius'].default_value=(1,.32,.16);b.inputs['Subsurface Scale'].default_value=.0045
  v=no(m,'ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=850;nn=no(m,'ShaderNodeTexNoise');nn.inputs['Scale'].default_value=420;nn.inputs['Detail'].default_value=4;L(ob.outputs['Object'],v.inputs['Vector']);L(ob.outputs['Object'],nn.inputs['Vector'])
  ad=no(m,'ShaderNodeMath',operation='ADD');L(v.outputs['Distance'],ad.inputs[0]);L(nn.outputs['Fac'],ad.inputs[1]);bp=no(m,'ShaderNodeBump');bp.inputs['Strength'].default_value=.22;bp.inputs['Distance'].default_value=.0006;L(ad.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal'])
  return m
TOM=(.52,.262,.155,1);TOMV=(.56,.20,.125,1)
def liso(nome,cor,r,sss=0,bump=None):
  m=bpy.data.materials.new(nome);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=cor;b.inputs['Roughness'].default_value=r
  if sss: b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.5,.4);b.inputs['Subsurface Scale'].default_value=.002
  if bump:
    ob=no(m,'ShaderNodeTexCoord');L=m.node_tree.links.new;e,f,dist=bump;s=[]
    for ax in('U','V'):
      w=no(m,'ShaderNodeTexWave',wave_type='BANDS',bands_direction='X' if ax=='U' else 'Y');w.inputs['Scale'].default_value=e;w.inputs['Distortion'].default_value=1.2;L(ob.outputs['UV'],w.inputs['Vector']);s.append(w)
    a=no(m,'ShaderNodeMath',operation='MAXIMUM');L(s[0].outputs['Fac'],a.inputs[0]);L(s[1].outputs['Fac'],a.inputs[1]);bp=no(m,'ShaderNodeBump');bp.inputs['Strength'].default_value=f;bp.inputs['Distance'].default_value=dist;L(a.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal'])
  return m
def manga(c,eixo,lado,frente,raios,comp,mat,rug,sem,esp=.0016,borda=True):
  """tubo de pano: raios [(s,a,b)] ao longo do eixo; rug = altura das rugas"""
  nu,nv=160,110;rs=np.array(raios);P=[];rg=np.random.default_rng(sem);fs=rg.uniform(0,6.28,9);uv=[]
  for j in range(nv):
    s=j/(nv-1)*comp;a=np.interp(s,rs[:,0],rs[:,1]);b=np.interp(s,rs[:,0],rs[:,2])
    for i in range(nu):
      t=i/nu*2*math.pi;k=ss(.004,.03,np.array(s))
      w=rug*k*(math.sin(s*210+2.2*math.sin(t+fs[0])+fs[1])*.55*(.5+.5*math.sin(t*2+fs[2]+s*30))+.5*math.sin(s*95+3*math.sin(t*1+fs[3])+t+fs[4])+.3*math.sin(t*5+s*60+fs[5]))
      if borda and s<.0035: w+=.0007*math.sin(s/.0035*math.pi)
      p=c+eixo*s+lado*(a+w)*math.cos(t)+frente*(b+w)*math.sin(t);P.append(p);uv.append((i/nu,s/comp))
  q=[(j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i) for j in range(nv-1) for i in range(nu)]
  o=malha('manga',P,q);l=o.data.uv_layers.new(name='UVMap')
  for p in o.data.polygons:
    for li,vi in zip(p.loop_indices,p.vertices): l.data[li].uv=uv[vi]
  m=o.modifiers.new('s','SOLIDIFY');m.thickness=esp;m.offset=-1;o.data.materials.append(mat);return o
def pala():
  """lã vermelha do jogo, com a guarda na beira da manga"""
  m=liso('pala',(.3,.02,.02,1),.95,0,(70,.5,.0004));n=m.node_tree;L=n.links.new;b=n.nodes['Principled BSDF'];I=IMG
  uv=no(m,'ShaderNodeTexCoord');sp=no(m,'ShaderNodeSeparateXYZ');L(uv.outputs['UV'],sp.inputs[0])
  def tex(arq,ru,v0,v1,rv=1):
    mu=no(m,'ShaderNodeMath',operation='MULTIPLY');mu.inputs[1].default_value=ru;L(sp.outputs['X'],mu.inputs[0]);mv=no(m,'ShaderNodeMapRange',clamp=False);mv.inputs[1].default_value=v0;mv.inputs[2].default_value=v1;mv.inputs[4].default_value=rv;L(sp.outputs['Y'],mv.inputs[0])
    c=no(m,'ShaderNodeCombineXYZ');L(mu.outputs[0],c.inputs[0]);L(mv.outputs[0],c.inputs[1]);t=no(m,'ShaderNodeTexImage');t.image=bpy.data.images.load(I+arq);L(c.outputs[0],t.inputs[0]);return t
  A,B=.028,.168
  f=tex('faixa.png',5,A,B);p=tex('pala.jpg',3,0,.5,1)
  g1=no(m,'ShaderNodeMath',operation='GREATER_THAN');g1.inputs[1].default_value=A;g2=no(m,'ShaderNodeMath',operation='LESS_THAN');g2.inputs[1].default_value=B;L(sp.outputs['Y'],g1.inputs[0]);L(sp.outputs['Y'],g2.inputs[0]);k=no(m,'ShaderNodeMath',operation='MULTIPLY');L(g1.outputs[0],k.inputs[0]);L(g2.outputs[0],k.inputs[1])
  x=no(m,'ShaderNodeMixRGB');L(k.outputs[0],x.inputs[0]);L(p.outputs['Color'],x.inputs[1]);L(f.outputs['Color'],x.inputs[2]);L(x.outputs[0],b.inputs['Base Color']);b.inputs['Specular IOR Level'].default_value=.15
  return m
def base(giro):
  f=Vector((-1,0,0));up=Vector((0,0,-1));up.rotate(Matrix.Rotation(math.radians(giro),3,f));return f,f.cross(up),up
def monta(fl,abre,pol,giro,braco,nivel=3):
  for o in list(bpy.data.objects): bpy.data.objects.remove(o)
  V,N,F,W=fina(nivel);bv=BVHTree.FromPolygons([tuple(v) for v in V],F);V1,cor=detalha(V,N,W);po=pose(fl,abre,pol);P,Q=posa(V1,W,G,J,po)
  # limpa as sobras do punho, que ficam dentro da manga
  o=malha('mao',P,F);at=o.data.attributes.new('cor','FLOAT','POINT');at.data.foreach_set('value',cor.astype(np.float32));o.data.materials.append(pele())
  mu=liso('unha',(.60,.33,.255,1),.3,.25)
  for n,l,c in(('thumb',.0078,.0078),('index-finger',.0055,.0058),('middle-finger',.0058,.0062),('ring-finger',.0055,.0058),('pinky-finger',.0045,.0048)):
    p,q,vv=unha(bv,n,l,c);w=np.zeros((len(p),len(G)));w[:,G.index(n+'-tip')]=1;pp,_=posa(p,w,G,J,po);malha('u',pp,q).data.materials.append(mu)
  f,r,up=base(giro);r,up,f=map(np.array,(r,up,f));a=math.radians(braco);e=-up*math.cos(a)+r*math.sin(a);lado=np.cross(e,-f);c=J['wrist']+np.array([.004,0,0])
  manga(c+e*.004,e,lado,-f,[(0,.0355,.0275),(.02,.0365,.0285),(.2,.045,.036)],.2,liso('camisa',(.80,.74,.62,1),.85,0,(55,.35,.0002)),.0004,3)
  manga(c+e*.018,e,lado,-f,[(0,.0405,.0325),(.03,.0425,.0345),(.2,.054,.044)],.2,pala(),.0017,8,.0026)
  return Q,r,up
def luzes(alvo,r,up):
  x=np.array((1,0,0));A=np.array(alvo)
  luz(A+x*.55-r*.28+up*.5,alvo,8.5,.22,(1,.93,.82));luz(A+x*.4+r*.55+up*.05,alvo,1.7,.5,(.8,.88,1));luz(A-x*.25-r*.1+up*.5,alvo,5,.25,(1,.85,.65))

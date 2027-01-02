import bpy,sys,os,math,numpy as np
AQUI=os.path.dirname(os.path.abspath(__file__));SAIDA=os.environ.get('SAIDA','/tmp/mao/');os.makedirs(SAIDA,exist_ok=True);IMG=os.path.join(AQUI,'..','..','jogo','img','')
from mathutils import Matrix,Vector
def carrega():
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.ops.import_scene.gltf(filepath=os.path.join(AQUI,'left.glb'))
  o=bpy.data.objects['l_handMeshNode'];a=bpy.data.objects['Armature'];me=o.data
  V=np.array([o.matrix_world@v.co for v in me.vertices]);F=[tuple(p.vertices) for p in me.polygons]
  J={b.name:np.array(a.matrix_world@b.head_local) for b in a.data.bones}
  G=[g.name for g in o.vertex_groups];W=np.zeros((len(V),len(G)))
  for v in me.vertices:
    for g in v.groups: W[v.index,g.group]=g.weight
  W/=W.sum(1,keepdims=True)
  # junta vértices repetidos (emendas de textura)
  k=np.round(V,6);u,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();V=V[ix];W=W[ix]
  F=[tuple(dict.fromkeys(int(inv[i]) for i in f)) for f in F];F=[f for f in F if len(f)>2]
  for x in list(bpy.data.objects): bpy.data.objects.remove(x)
  return V,F,W,G,J
DEDOS={'index':'index-finger','middle':'middle-finger','ring':'ring-finger','pinky':'pinky-finger'}
PAI={}
for d in DEDOS.values():
  PAI[d+'-metacarpal']='wrist';PAI[d+'-phalanx-proximal']=d+'-metacarpal';PAI[d+'-phalanx-intermediate']=d+'-phalanx-proximal';PAI[d+'-phalanx-distal']=d+'-phalanx-intermediate';PAI[d+'-tip']=d+'-phalanx-distal'
PAI.update({'thumb-metacarpal':'wrist','thumb-phalanx-proximal':'thumb-metacarpal','thumb-phalanx-distal':'thumb-phalanx-proximal','thumb-tip':'thumb-phalanx-distal','wrist':None})
def R(eixo,g): return np.array(Matrix.Rotation(math.radians(g),3,Vector(eixo).normalized()))
def posa(V,W,G,J,pose):
  """pose: junta -> lista de (eixo no mundo em repouso, graus)"""
  T={}
  def t(n):
    if n in T: return T[n]
    M=np.eye(4);r=np.eye(3)
    for e,g in pose.get(n,[]): r=r@R(e,g)
    M[:3,:3]=r;M[:3,3]=J[n]-r@J[n]
    T[n]=(t(PAI[n])@M) if PAI[n] else M
    return T[n]
  S=np.stack([t(g) for g in G]);H=np.c_[V,np.ones(len(V))]
  P=np.einsum('vj,jab,vb->va',W,S,H)[:,:3]
  return P,{n:(t(n)@np.r_[J[n],1])[:3] for n in J}
def malha(nome,V,F):
  m=bpy.data.meshes.new(nome);m.from_pydata([tuple(v) for v in V],[],F);m.update();o=bpy.data.objects.new(nome,m);bpy.context.scene.collection.objects.link(o)
  for p in m.polygons: p.use_smooth=True
  return o
def camera(alvo,esc,giro=0,perto=.9,persp=True,w=700,h=800):
  """olha de +x pra -x; giro (graus) roda a imagem"""
  c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o)
  f=Vector((-1,0,0));up=Vector((0,0,-1));up.rotate(Matrix.Rotation(math.radians(giro),3,f));r=f.cross(up)
  o.matrix_world=Matrix.Translation(Vector(alvo)-f*perto)@Matrix((r,up,-f)).transposed().to_4x4()
  c.sensor_fit='VERTICAL';c.sensor_height=24;c.lens=12/(esc/2/perto);c.clip_start=.01
  s=bpy.context.scene;s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h;return o
def luz(pos,alvo,e,tam,cor=(1,1,1)):
  l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=tam;l.color=cor;o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o)
  o.location=pos;o.rotation_euler=(Vector(alvo)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
def motor(am=24,transp=True):
  s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=am;s.cycles.use_denoising=True;s.render.film_transparent=transp;s.view_settings.view_transform='Standard'
  s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
  w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground');n.inputs[0].default_value=(.6,.55,.5,1);n.inputs[1].default_value=.35
def grava(p): bpy.context.scene.render.filepath=p;bpy.ops.render.render(write_still=True)

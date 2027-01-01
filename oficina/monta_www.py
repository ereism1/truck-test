"""Junta o jogo, fontes, ícones e o modo sem internet na pasta www/ (site e app usam a mesma)."""
import hashlib,json,os,re,shutil,sys
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));W=os.path.join(RAIZ,'www');J=os.path.join(RAIZ,'jogo')
FIXO=('icones','fontes','capacitor.js','privacidade.html','regras.html','apagar-conta.html')      # ficam em www/ e não são gerados aqui
def main():
  for f in os.listdir(W):
    if f not in FIXO:
      p=os.path.join(W,f);shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
  shutil.copytree(J,W,dirs_exist_ok=True)
  p=os.path.join(W,'index.html');h=open(p,encoding='utf8').read()
  def q(a,b):
    nonlocal h
    assert h.count(a)==1,('não achei no index.html:',a[:70]);h=h.replace(a,b)
  q('<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="description" content="Truco gaúcho mano a mano, em duplas ou trios, com envido, flor e provocação. Contra o computador, joga até sem internet.">\n<meta name="theme-color" content="#2c1610">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icones/favicon.png">\n<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Truco Gaúcho">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
  h,n=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>','<link rel="stylesheet" href="fontes/fontes.css">',h);assert n==1
  q('<script src="motor.js"></script>','''<dialog id="d-instala" aria-labelledby="t-instala"><h2 id="t-instala">Instalar no iPhone</h2><ol><li>Abre esta página no Safari.</li><li>Toca no botão Compartilhar, o quadrado com a seta pra cima.</li><li>Escolhe “Adicionar à Tela de Início”.</li></ol><p>Depois disso ele abre como app e joga sem internet.</p><div class="linha"><span></span><button class="canto forte" id="x-instala">Entendi</button></div></dialog>
<script src="capacitor.js"></script>
<script src="motor.js"></script>''')
  q('<script src="jogo.js"></script>','<script src="jogo.js"></script>\n<script src="nativo.js"></script>')
  assert 'https://fonts' not in h;open(p,'w',encoding='utf8').write(h)
  r=os.path.join(W,'registro.js');t=open(r,encoding='utf8').read();assert t.count("'oficina'")==1      # a versão que aparece no painel
  c=hashlib.sha256(b''.join(open(os.path.join(J,f),'rb').read() for f in sorted(os.listdir(J)) if f.endswith(('.js','.html')))).hexdigest()[:7];open(r,'w',encoding='utf8').write(t.replace("'oficina'",f"'{c}'"))
  json.dump({'id':'./','name':'Truco Gaúcho','short_name':'Truco Gaúcho','description':'Truco gaúcho mano a mano, em duplas ou trios, com envido, flor e provocação.','lang':'pt-BR','start_url':'./','scope':'./','display':'standalone','orientation':'any','background_color':'#2c1610','theme_color':'#2c1610','categories':['games','cards'],
    'icons':[{'src':f'icones/{n}-{t}.png','sizes':f'{t}x{t}','type':'image/png','purpose':u} for n,u in(('icone','any'),('mascara','maskable')) for t in(192,512)]},open(os.path.join(W,'manifest.webmanifest'),'w',encoding='utf8'),ensure_ascii=False,indent=1)
  l=sorted(os.path.relpath(os.path.join(d,f),W).replace(os.sep,'/') for d,_,fs in os.walk(W) for f in fs if f not in('sw.js','loja-512.png') and not f.endswith('.txt'))
  v=hashlib.sha256(b''.join(open(os.path.join(W,f),'rb').read() for f in l)).hexdigest()[:10]
  open(os.path.join(W,'sw.js'),'w',encoding='utf8').write('''/* Gerado por oficina/monta_www.py. Guarda o jogo inteiro pra rodar sem internet. */
const VERSAO = 'truco-%s', ARQUIVOS = %s;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('truco-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request).then(n => {
    if (n.status === 200 && /\\/sons\\/milonga\\d/.test(e.request.url)) { const copia = n.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)).catch(() => {}); }      // as outras milongas ficam guardadas depois da primeira vez
    return n;
  })));
});
'''%(v,json.dumps(['./']+[f for f in l if not re.search(r'sons/milonga\d',f)])))
  print('www pronto:',len(l),'arquivos, versão',v)
main()

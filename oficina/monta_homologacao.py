"""Monta o site de homologação em saida-homologacao/, a partir de saida-site/ (rodar npm run site antes).
É o mesmo site, com três trocas: banco de testes, faixa de aviso no topo e nada de aparecer no Google."""
import hashlib,json,os,re,shutil
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=os.path.join(RAIZ,'saida-site');H=os.path.join(RAIZ,'saida-homologacao')
SITE='https://ereism1.github.io/homologacao/'
BANCO='https://zdvagfwmrimdrrfohiua.supabase.co';CHAVE='sb_publishable_rU2glhG_MBL4e6c6Tm4Tow_81MBYz2f'      # as duas são públicas, como em jogo/config.js
OFICIAL='https://uilpuqmiupviczezkcze.supabase.co'
FAIXA='<div aria-hidden="true" style="position:fixed;inset:0 0 auto;z-index:99;height:12px;background:#f6bd3b;color:#26130d;font:800 10px/12px sans-serif;letter-spacing:.18em;text-align:center;pointer-events:none">HOMOLOGAÇÃO</div>'
le=lambda p:open(p,encoding='utf8').read()
def grava(p,t): open(p,'w',encoding='utf8').write(t)
shutil.rmtree(H,ignore_errors=True);shutil.copytree(S,H)
c=os.path.join(H,'truco','config.js');t=le(c)
t,n=re.subn(r'const REDE = \{.*?\};',lambda _:f"const REDE = {{ url: '{BANCO}', chave: '{CHAVE}', site: '{SITE}truco/', google: '' }};",t);assert n==1;grava(c,t)
for d,_,fs in os.walk(H):
  for f in fs:
    p=os.path.join(d,f)
    if f.endswith('.html'):
      t=le(p).replace(OFICIAL,BANCO);assert t.count('<title>')==1 and '</body>' in t or f!='index.html',p
      t=t.replace('<title>','<meta name="robots" content="noindex,nofollow">\n<title>[Homologação] ',1)
      i=re.search(r'<body[^>]*>',t);t=t[:i.end()]+FAIXA+t[i.end():] if i else t+FAIXA
      grava(p,t)
m=os.path.join(H,'truco','manifest.webmanifest');j=json.loads(le(m));j.update(name='Truco Homologação',short_name='Truco HML');grava(m,json.dumps(j,ensure_ascii=False,indent=1))
w=os.path.join(H,'truco');l=sorted(os.path.join(d,f) for d,_,fs in os.walk(w) for f in fs if f!='sw.js')
v=hashlib.sha256(b''.join(open(f,'rb').read() for f in l)).hexdigest()[:10]
t,n=re.subn(r"const VERSAO = 'truco-\w+'",f"const VERSAO = 'truco-hml-{v}'",le(os.path.join(w,'sw.js')));assert n==1;grava(os.path.join(w,'sw.js'),t)
grava(os.path.join(H,'.nojekyll'),'');grava(os.path.join(H,'robots.txt'),'User-agent: *\nDisallow: /\n')
grava(os.path.join(H,'README.md'),'# Homologação do Jogada de Rei\n\nCópia de teste, gerada do ramo `homologacao` de https://github.com/ereism1/truck-test. Não editar aqui: cada publicação substitui tudo.\n')
for d,_,fs in os.walk(H):      # nada da homologação pode falar com o banco de verdade
  for f in fs:
    if f.endswith(('.js','.html')): assert OFICIAL not in le(os.path.join(d,f)),('ainda aponta pro banco oficial:',f)
print('homologação pronta em saida-homologacao/, versão',v)

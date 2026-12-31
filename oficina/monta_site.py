"""Junta o site em saida-site/: a central na entrada e o truco (a pasta www/) em /truco/."""
import os,re,shutil
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=os.path.join(RAIZ,'saida-site')
shutil.rmtree(S,ignore_errors=True)
shutil.copytree(os.path.join(RAIZ,'central'),S)
shutil.copytree(os.path.join(RAIZ,'www'),os.path.join(S,'truco'))
for f in('regras.html','privacidade.html','apagar-conta.html'): shutil.copy(os.path.join(RAIZ,'www',f),S)      # valem pra casa toda; o jogo leva a cópia dele no app
h=open(os.path.join(S,'index.html'),encoding='utf8').read()
for u in set(re.findall(r'(?:src|href)="([^"#:]+)"|url\(([^)]+)\)',h)):
  u=u[0] or u[1];p=os.path.join(S,u);assert os.path.exists(os.path.join(p,'index.html') if u.endswith('/') else p),('a central aponta pra um arquivo que não existe:',u)
print('site pronto em saida-site/')

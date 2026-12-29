"""Leva as regras do jogo pro servidor do online: mesmos arquivos da tela, num módulo só."""
import os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ler=lambda a:open(f'{R}/jogo/{a}.js',encoding='utf-8').read()
# da prosa vai só o filtro de recado; as falas ficam na tela
prosa=ler('prosa');filtro=[re.search(rf'^  const {n} ?=.*?;$',prosa,re.M|re.S).group(0) for n in('limpo','BARRADO','SERIO','barra')]
partes=[ler('motor'),ler('humor'),'const Prosa = (() => {\n'+'\n'.join(filtro)+'\n  return { barra };\n})();',ler('partida')]
os.makedirs(f'{R}/supabase/functions/_shared',exist_ok=True)
open(f'{R}/supabase/functions/_shared/jogo.js','w',encoding='utf-8').write('// @ts-nocheck\n// Gerado por oficina/monta_servidor.py. Mexe em jogo/, não aqui.\n'+'\n'.join(partes)+'\nexport { Motor, Humor, Prosa, Partida };\n')
print('servidor montado')

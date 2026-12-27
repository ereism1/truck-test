"""Leva as regras do jogo pro servidor do online: mesmos arquivos da tela, num módulo só."""
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
partes=[open(f'{R}/jogo/{a}.js',encoding='utf-8').read() for a in('motor','humor','prosa','partida')]
os.makedirs(f'{R}/supabase/functions/_shared',exist_ok=True)
open(f'{R}/supabase/functions/_shared/jogo.js','w',encoding='utf-8').write('// @ts-nocheck\n// Gerado por oficina/monta_servidor.py. Mexe em jogo/, não aqui.\n'+'\n'.join(partes)+'\nexport { Motor, Humor, Prosa, Partida };\n')
print('servidor montado')

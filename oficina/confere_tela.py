"""Confere se a foto do iPhone simulado mostra o menu do jogo: pala vermelho no meio, botão dourado e madeira."""
import sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB');im.thumbnail((200,440));p=list(im.getdata());n=len(p)
verm=sum(r>110 and g<70 and b<60 for r,g,b in p)/n;ouro=sum(r>190 and 120<g<230 and b<140 for r,g,b in p)/n;branco=sum(min(x)>250 for x in p)/n
print(f'::notice::tela do iPhone {Image.open(sys.argv[1]).size}: vermelho {verm:.1%}, dourado {ouro:.1%}, branco {branco:.1%}')
sys.exit(0 if verm>.08 and ouro>.02 and branco<.3 else 1)

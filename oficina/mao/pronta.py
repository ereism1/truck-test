# junta sombra de contato do polegar e das pontas e grava em webp
from PIL import Image,ImageFilter
import numpy as np
import os;AQUI=os.path.dirname(os.path.abspath(__file__));T=os.environ.get('SAIDA','/tmp/mao/');D=os.path.join(AQUI,'..','..','jogo','img','')
f=Image.open(T+'frente2.png').convert('RGBA');L=f.width;a=f.getchannel('A')
duro=Image.open(T+'frente.png').convert('RGBA').getchannel('A')
s=Image.new('L',f.size,0);s.paste(duro,(int(L*.006),int(L*.011)));s=s.filter(ImageFilter.GaussianBlur(L*.008));S=Image.merge('RGBA',[Image.new('L',f.size,c) for c in(28,12,6)]+[s.point(lambda v:int(v*.5))])
S.alpha_composite(f);S.save(D+'mao-frente.webp',quality=86,method=6)
t=Image.open(T+'tras.png').convert('RGBA');t.save(D+'mao-tras.webp',quality=86,method=6)
import os
for n in('mao-tras','mao-frente'): print(n,os.path.getsize(D+n+'.webp'))

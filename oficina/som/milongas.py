"""Mais três milongas originais, no mesmo violão. Melodia escrita em graus da escala; cada compasso tem 8 semicolcheias."""
from faz_sons import *
import re
NN=list(NOTA); nome=lambda m: NN[m%12]+str(m//12-1)
ESC={'menor':[0,2,3,5,7,8,11],'maior':[0,2,4,5,7,9,11]}
AC={'menor':{'i':(0,3,7),'V7':(7,11,2,5),'iv':(5,8,0),'VII7':(10,2,5,8),'III':(3,7,10),'VI':(8,0,3),'I7':(0,4,7,10)},'maior':{'I':(0,4,7),'V7':(7,11,2,5),'IV':(5,9,0),'ii':(2,5,9),'vi':(9,0,4)}}
def semi(g,modo):
    nat=g.endswith('n'); d=int(g.rstrip('n'))-1; return 12*(d//7)+ESC[modo][d%7]-(1 if nat else 0)
def le(txt): return [[(int(p),g,int(d)) for g,p,d in re.findall(r'(-?\d+n?)@(\d)/(\d)',c)] for c in txt.strip().split('|')]
P={
 'milonga2':dict(modo='menor',tom=64,q=.205,ha='i i V7 V7 V7 V7 i i',hb='iv VII7 III VI iv i V7 i',arp=((1,0,.34),(2,1,.4),(4,2,.36),(5,1,.36),(7,0,.3)),
   a='5@0/5 6@5/1 5@6/2|3@0/3 2@3/1 1@4/4|2@0/3 4@3/3 6@6/2|5@0/6|4@0/3 3@3/1 2@4/2 0@6/2|2@0/3 5@3/3 4@6/2|3@0/2 2@2/1 1@3/5|1@5/1 2@6/1 3@7/1',
   b='8@0/3 6@3/3 8@6/2|9@0/3 7n@3/3 6@6/2|7n@0/3 5@3/4|6@0/3 5@3/1 6@4/1 8@5/3|8@0/2 7n@2/1 6@3/3 4@6/2|5@0/3 3@3/4|2@0/2 4@2/2 5@4/2 7@6/2|8@0/6'),
 'milonga3':dict(modo='menor',tom=62,q=.150,ha='i i V7 V7 V7 i V7 i',hb='I7 iv VII7 III VI iv V7 i',arp=((1,1,.36),(2,2,.42),(4,0,.34),(5,2,.46),(7,1,.36)),
   a='1@0/1 3@1/1 5@2/1 8@3/3 5@6/2|6@0/1 5@1/1 3@2/1 5@3/4|4@0/1 5@1/1 7@2/1 9@3/3 7@6/2|8@0/1 7@1/1 5@2/1 7@3/4|9@0/1 8@1/1 7@2/1 6@3/1 5@4/1 4@5/1 2@6/2|3@0/3 5@3/3 3@6/2|2@0/1 4@1/1 3@2/1 2@3/3 0@6/2|1@0/5',
   b='5@0/2 7n@2/1 8@3/3 8@6/2|8@0/1 9@1/1 8@2/1 6@3/3 4@6/2|4@0/2 6@2/1 7n@3/3 9@6/2|10@0/3 7n@3/4|8@0/1 10@1/1 8@2/1 6@3/3 8@6/2|6@0/3 4@3/3 6@6/2|5@0/1 7@1/1 9@2/1 7@3/1 5@4/1 4@5/1 2@6/2|1@0/6'),
 'milonga4':dict(modo='maior',tom=67,q=.168,ha='I I V7 V7 V7 V7 I I',hb='IV V7 I vi ii V7 I I',arp=((1,0,.36),(2,1,.42),(4,1,.34),(5,2,.46),(7,1,.34)),
   a='3@0/3 5@3/3 3@6/2|1@0/2 2@2/1 3@3/4|4@0/3 2@3/3 4@6/2|5@0/1 4@1/1 2@2/1 0@3/4|2@0/3 4@3/3 7@6/2|6@0/1 5@1/1 4@2/1 2@3/3 4@6/2|3@0/2 1@2/1 3@3/1 5@4/3|1@3/1 2@5/1 2@6/1 3@7/1',
   b='6@0/3 8@3/3 6@6/2|5@0/2 4@2/1 7@3/3 5@6/2|5@0/3 3@3/4|3@0/1 4@1/1 3@2/1 1@3/3 3@6/2|4@0/3 6@3/3 4@6/2|2@0/1 3@1/1 4@2/1 5@3/1 6@4/1 7@5/2|8@0/6|5@3/1 5@5/1 4@6/1 2@7/1')}
def perto(pc,lo): return lo+(pc-lo)%12
def toca(sp):
    m,tom,q=sp['modo'],sp['tom'],sp['q']; COMP=8*q; H=(sp['ha'].split()*2+sp['hb'].split()+sp['ha'].split()); A,B=le(sp['a']),le(sp['b']); fimA=A[:7]+[[]]
    M=A+fimA+B+fimA; T=32*COMP; tot=n(T)+n(3); base=np.zeros(tot); mel=np.zeros(tot); dentro=fortes=0
    for i,c in enumerate(H):
        ch=[(tom+x)%12 for x in AC[m][c]]; f=perto(ch[0],40); quinta=perto(ch[2],40); terca=perto(ch[1],45); bx=(f,quinta if quinta>f else quinta+12,terca) if i%2==0 else (quinta,terca,f)
        a=sorted(perto(x,55) for x in ch[:3]) if len(ch)==3 else sorted(perto(x,55) for x in (ch[1],ch[2],ch[3])); din=(.8 if i//8==1 else .9)+.1*np.sin(np.pi*(i%8)/7)
        for p,x,v in ((0,bx[0],.74),(3,bx[1],.6),(6,bx[2],.58)): soma(base,corda(nome(x),(3 if p<6 else 2)*q*1.02,v*din,.2,.8),i*COMP+p*q+R.uniform(0,.007),.62)
        for p,k,v in sp['arp']: soma(base,corda(nome(a[k]),q*2.2,v*din*R.uniform(.9,1.08),.18,.8),i*COMP+p*q+R.uniform(0,.009),.5)
        for p,g,d in M[i]:
            x=tom+semi(g,m); 
            if p in(0,3) and d>=2: fortes+=1; dentro+=x%12 in ch
            soma(mel,corda(nome(x),d*q*1.1,R.uniform(.6,.74)*din,.13,.95),i*COMP+p*q+R.uniform(.002,.012),.56)
            if i//8==3 and p==0 and d>=3 and x-12>=52: soma(mel,corda(nome(x-12),d*q,.4*din,.15,.8),i*COMP+p*q+.01,.35)      # na volta, a oitava embaixo
    base,mel=corpo(base),corpo(mel); y=sala(np.stack([base*.92+mel*.62,base*.62+mel*.9]),.26,1.1,3000); L=n(T); anel=y[:,:L].copy(); r=y[:,L:]
    while r.shape[1]: k=min(L,r.shape[1]); anel[:,:k]+=r[:,:k]; r=r[:,k:]
    s=n(.25); return np.concatenate([anel[:,-s:],anel,anel[:,:s]],1),T,f'{dentro}/{fortes} notas fortes no acorde'
if __name__=='__main__':
    for k,sp in P.items():
        x,T,q=toca(sp); x=x/np.abs(x).max(); al=10**(-21.1/20)/np.sqrt((x**2).mean()); grava(k,x,min(.92,al),'96k',False); print(k,'volta %.4f'%T,q)

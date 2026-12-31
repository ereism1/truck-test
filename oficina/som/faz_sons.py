"""Sons originais do Truco Gaúcho, criados do zero por cálculo (sem gravação de terceiros)."""
import numpy as np, subprocess, sys
from scipy.signal import lfilter, butter, sosfilt, fftconvolve, iirpeak
SR=44100; R=np.random.default_rng(7)
def n(s): return int(round(s*SR))
def faixa(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def grave(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def agudo(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def env(t,at,dec): e=np.exp(-t/dec); k=max(1,n(at)); e[:k]*=np.linspace(0,1,k); return e
def tempo(s): return np.arange(n(s))/SR
def soma(b,x,t,g=1.):
    i=n(t); f=min(len(b),i+len(x)); b[i:f]+=x[:f-i]*g
def modos(s,ms):               # corpo que ressoa: (freq, queda, força)
    t=tempo(s); return sum(g*np.exp(-t/d)*np.sin(2*np.pi*f*t+R.uniform(0,.6)) for f,d,g in ms)
# ---- sala: reverberação curta de galpão de madeira
def sala(x,mist=.16,s=.55,brilho=3800):
    t=tempo(s); ir=[]
    for _ in 'LR':
        h=grave(R.standard_normal(len(t))*np.exp(-t/(s/5.5)),brilho,1); h[:n(.006)]=0
        for d,g in ((.009,.5),(.017,.38),(.026,.3),(.038,.2)): h[n(d+R.uniform(0,.003))]+=g*6
        ir.append(h/np.sqrt((h**2).sum()))
    x=x if x.ndim==2 else np.stack([x,x])
    L=x.shape[1]+len(t)-1; y=np.zeros((2,L)); y[:,:x.shape[1]]+=x
    for c in (0,1): y[c]+=mist*fftconvolve(x[c],ir[c])
    return y
def madeira(forca=1.,tom=1.,s=.4):
    return forca*modos(s,[(118*tom,.055,.9),(187*tom,.045,.8),(305*tom,.03,.5),(472*tom,.02,.32),(760*tom,.012,.18),(1240*tom,.007,.1)])
# ---- cartas
def carta(tom=1.,forca=1.):
    b=np.zeros(n(.5))
    t=tempo(.05); soma(b,faixa(R.standard_normal(len(t)),1800,7000)*np.sin(np.pi*t/.05)**2,.0,.05)          # o ar antes da batida
    t=tempo(.09); soma(b,faixa(R.standard_normal(len(t)),900,6500)*env(t,.0005,.0085),.045,.62*forca)          # papel
    t=tempo(.03); soma(b,agudo(R.standard_normal(len(t)),3500)*env(t,.0003,.003),.045,.3*forca)
    soma(b,madeira(.42*forca,tom),.046)
    return sala(b,.13)
def embaralha():
    b=np.zeros(n(1.75))
    def lasca(t0,g,f):
        t=tempo(.02); soma(b,faixa(R.standard_normal(len(t)),f,f*3.2)*env(t,.0006,.0038),t0,g)
    for passe,ini in enumerate((.02,.62)):
        k=30; u=np.linspace(0,1,k)
        for i,x in enumerate(u): lasca(ini+.40*(x**.82)+R.uniform(-.004,.004),.34*(.55+.45*np.sin(np.pi*x))*R.uniform(.7,1.1),1500+900*x+R.uniform(-200,200))
        t=tempo(.13); soma(b,faixa(R.standard_normal(len(t)),900,4200)*np.sin(np.pi*t/.13)**2,ini+.43,.10)
    for t0,g in ((1.27,.5),(1.43,.75)):                                                                     # acerta o maço na mesa
        t=tempo(.05); soma(b,faixa(R.standard_normal(len(t)),700,4200)*env(t,.0005,.007),t0,.5*g); soma(b,madeira(.5*g,1.1),t0)
    return sala(b,.14)
def dar():
    b=np.zeros(n(.32)); t=tempo(.11); w=np.sin(np.pi*(t/.11)**.7)**2
    soma(b,faixa(R.standard_normal(len(t)),1600,6000)*w,.0,.16); t=tempo(.03)
    soma(b,faixa(R.standard_normal(len(t)),1200,5000)*env(t,.0005,.005),.1,.32); soma(b,madeira(.1,1.3,.15),.1)
    return sala(b,.1)
# ---- tapa na mesa: truco, retruco, vale quatro
def tapa(f=1.,rep=1):
    b=np.zeros(n(1.15+.17*(rep-1)))
    for r in range(rep):
        t0=.004+.17*r; g=f*(.72+.28*(r==rep-1))
        t=tempo(.12); soma(b,faixa(R.standard_normal(len(t)),350,3200)*env(t,.0006,.014),t0,.85*g)
        t=tempo(.5); fr=52+58*np.exp(-t/.03); soma(b,np.sin(2*np.pi*np.cumsum(fr)/SR)*env(t,.001,.085),t0,.85*g)
        soma(b,madeira(.95*g,.8,.5),t0)
        for _ in range(int(9*g)):                                                                            # os tentos e o copo pulam
            d=t0+.05+R.exponential(.09); k=R.uniform(1.6,3.4)
            soma(b,modos(.07,[(1150*k,.006,.5),(1870*k,.004,.3)])*np.exp(-(d-t0)/.22),d,.13*g)
        soma(b,modos(.5,[(2310,.11,.5),(3890,.07,.28),(5470,.04,.14)]),t0+.035,.045*g)
    return sala(np.tanh(1.25*b)*.85,.2,.7)
# ---- tentos: grão de feijão caindo na madeira
def tento(k=1):
    b=np.zeros(n(.42+.12*k))
    for i in range(k):
        t0=.005+.115*i+R.uniform(0,.012); f=R.uniform(.92,1.1)
        for j,(d,g) in enumerate(((0,1),(.062,.42),(.104,.22),(.131,.11))):
            soma(b,modos(.05,[(1480*f,.0075,.6),(2560*f,.005,.42),(690*f,.011,.4)]),t0+d*R.uniform(.92,1.08),.42*g); 
        soma(b,madeira(.09,1.5,.1),t0)
    return sala(b,.12)
def tique():
    b=np.zeros(n(.16)); soma(b,modos(.09,[(1010,.011,.7),(1720,.007,.45),(430,.014,.3)]),.002,.42); return sala(b,.07)
def vez():                                                                                                   # nó dos dedos na mesa: "é contigo"
    b=np.zeros(n(.55))
    for t0,g,tom in ((.004,.7,1.45),(.15,1.,1.6)):
        t=tempo(.03); soma(b,faixa(R.standard_normal(len(t)),500,2600)*env(t,.0005,.005),t0,.28*g); soma(b,madeira(.52*g,tom,.3),t0)
    return sala(b,.15)
# ---- violão de nylon (corda dedilhada, Karplus-Strong)
NOTA={x:i for i,x in enumerate(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'])}
def hz(s): return 440*2**((NOTA[s[:-1]]+12*(int(s[-1])+1)-69)/12)
def corda(nota,dur,vel=.7,toque=.16,brilho=1.):
    f=hz(nota); D=SR/f; b=(.09+.10*(1-vel))*min(1,(300/f)**1.3); s=n(dur+.35)
    N=int(D-1.0); fr=D-1.0-N
    base=np.convolve([b,1-2*b,b],[1-fr,fr]); g=.001**(1/(f*(3.4 if f<200 else 3 if f<400 else 3.2)))
    a=np.zeros(N+4); a[0]=1; a[N:N+4]-=g*base
    e=np.zeros(s); L=int(D)+1; x=R.uniform(-1,1,L); x=grave(np.r_[x,x],(1500+3300*vel)*brilho,2)[L:]; x-=x.mean()
    p=max(1,int(toque*L)); x=x-np.roll(x,p)*.85; e[:L]=x
    y=lfilter([1],a,e); t=np.arange(s)/SR
    y*=np.where(t<dur,1,np.exp(-(t-dur)/.07)); y/=np.abs(y).max()+1e-9
    k=n(.012); y[:k]+=faixa(R.standard_normal(k),900,3000)*np.linspace(1,0,k)**2*.05                         # a polpa do dedo
    return y*vel
def corpo(x):
    y=x*.75
    for f,q,g in ((104,6,.75),(196,8,.5),(292,9,.22),(405,9,.18)):
        bb,aa=iirpeak(f,q,fs=SR); y=y+g*lfilter(bb,aa,x)
    return grave(agudo(y,62,2),7200,1)
def rasgueio(notas,passo=.017,dur=1.4,vel=.75,sobe=False):
    b=np.zeros(n(dur+.6+passo*8)); 
    for i,x in enumerate(notas[::-1] if sobe else notas): soma(b,corda(x,dur-i*passo,vel*R.uniform(.88,1)),i*passo,.5)
    return b
def ganha():
    b=np.zeros(n(3.3)); c=[('E3',0,.6),('A3',.15,.62),('C#4',.30,.66),('E4',.45,.72),('A4',.60,.8)]
    for x,t,v in c: soma(b,corda(x,.9,v),t,.62)
    soma(b,rasgueio(['A2','E3','A3','C#4','E4','A4'],.016,1.9,.85),.80,1.)
    return sala(corpo(b),.24,.9)
def perde():
    b=np.zeros(n(3.0))
    for x,t,v in (('E4',0,.62),('D4',.24,.58),('C4',.48,.55),('B3',.76,.52)): soma(b,corda(x,.75,v,brilho=.7),t,.62)
    soma(b,rasgueio(['A2','E3','A3','C4','E4'],.045,1.6,.55),1.10,.9)
    return sala(corpo(b),.24,.9)
def mao():                                                                                                   # fim de mão: dois acordes curtos
    b=np.zeros(n(1.7)); soma(b,rasgueio(['E3','G#3','D4','E4'],.012,.24,.6),0,.8); soma(b,rasgueio(['A2','E3','A3','C4','E4'],.014,.9,.7),.27,.9)
    return sala(corpo(b),.2,.8)
# ---- milonga original em lá menor, 32 compassos
def milonga():
    q=.176; COMP=8*q; BX={'Am':(('A2','E3','F3'),('E3','C3','A2')),'E7':(('E2','B2','C3'),('B2','G#2','E2')),'Dm':(('D3','A2','A#2'),('A2','F2','D3')),
      'G7':(('G2','D3','E3'),('D3','B2','G2')),'C':(('C3','G2','A2'),('G2','E3','C3')),'A7':(('A2','E3','G3'),('E3','C#3','A2')),'F':(('F2','C3','D3'),('C3','A2','F2'))}
    AC={'Am':('A3','C4','E4'),'E7':('G#3','B3','E4'),'Dm':('A3','D4','F4'),'G7':('G3','B3','F4'),'C':('G3','C4','E4'),'A7':('G3','C#4','E4'),'F':('A3','C4','F4')}
    H=('Am Am E7 E7 E7 E7 Am Am Dm Dm Am Am E7 E7 Am A7 '
       'Dm Dm Am Am G7 G7 C C F F Am Am E7 E7 Am Am').split()
    M={0:[],1:[(3,'E4',2),(5,'A4',1),(6,'C5',2)],2:[(0,'B4',3),(3,'G#4',3),(6,'E4',2)],3:[(3,'D5',1),(4,'C5',1),(5,'B4',1),(6,'G#4',2)],
       4:[(0,'B4',5)],5:[(3,'E4',1),(4,'G#4',1),(5,'B4',1),(6,'D5',2)],6:[(0,'C5',3),(3,'B4',3),(6,'A4',2)],7:[(0,'A4',5)],
       8:[(2,'A4',1),(3,'D5',3),(6,'F5',2)],9:[(0,'E5',3),(3,'D5',3),(6,'C5',2)],10:[(0,'E5',4),(5,'C5',1),(6,'A4',2)],11:[(0,'E4',5)],
       12:[(1,'G#4',1),(2,'B4',1),(3,'E5',3),(6,'D5',2)],13:[(0,'C5',3),(3,'B4',3),(6,'G#4',2)],14:[(0,'A4',6)],15:[(3,'C#5',1),(4,'E5',1),(5,'G5',3)],
       16:[(0,'F5',3),(3,'E5',3),(6,'D5',2)],17:[(0,'A4',5)],18:[(2,'C5',1),(3,'E5',3),(6,'C5',2)],19:[(0,'A4',5)],
       20:[(0,'B4',3),(3,'D5',3),(6,'F5',2)],21:[(0,'D5',3),(3,'B4',3),(6,'G4',2)],22:[(0,'G4',2),(2,'C5',4)],23:[(3,'E5',1),(4,'D5',1),(5,'C5',3)],
       24:[(0,'A4',3),(3,'C5',3),(6,'F5',2)],25:[(0,'E5',3),(3,'C5',3),(6,'A4',2)],26:[(0,'E4',2),(2,'A4',1),(3,'C5',4)],27:[],
       28:[(0,'B4',1),(1,'C5',1),(2,'B4',1),(3,'G#4',3),(6,'E4',2)],29:[(0,'D4',3),(3,'E4',3),(6,'G#4',2)],30:[(0,'A4',7)],31:[]}
    T=32*COMP; tot=n(T)+n(3); base=np.zeros(tot); mel=np.zeros(tot)
    for i,c in enumerate(H):
        bx=BX[c][i%2]; a=AC[c]; din=.9+.1*np.sin(np.pi*(i%8)/7)
        for p,x,v in ((0,bx[0],.74),(3,bx[1],.62),(6,bx[2],.60)): soma(base,corda(x,(3 if p<6 else 2)*q*1.02,v*din,.2,.8),i*COMP+p*q+R.uniform(0,.007),.62)
        for p,k,v in ((1,0,.36),(2,1,.4),(4,1,.36),(5,2,.44),(7,1,.34)): soma(base,corda(a[k],q*2.2,v*din*R.uniform(.9,1.08),.18,.8),i*COMP+p*q+R.uniform(0,.009),.5)
        for p,x,d in M[i]:
            soma(mel,corda(x,d*q*1.1,R.uniform(.6,.74)*din,.13,.95),i*COMP+p*q+R.uniform(.002,.014),.56)
    base,mel=corpo(base),corpo(mel); x=np.stack([base*.92+mel*.62,base*.62+mel*.9])
    y=sala(x,.26,1.1,3000); L=n(T); anel=y[:,:L].copy(); r=y[:,L:]; 
    while r.shape[1]: k=min(L,r.shape[1]); anel[:,:k]+=r[:,:k]; r=r[:,k:]
    m=n(.25); return np.concatenate([anel[:,-m:],anel,anel[:,:m]],1),T           # sobra dos dois lados: a emenda da volta não aparece
def grava(nome,x,pico=.89,taxa='96k',fim=True):
    x=x/np.abs(x).max()*pico
    if fim:
        e=np.abs(x).max(0); u=np.nonzero(e>.0025)[0][-1]+1; x=x[:,:min(x.shape[1],u+n(.02))]; k=n(.02); x[:,-k:]*=np.linspace(1,0,k)
    pcm=(np.clip(x,-1,1).T*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a',taxa,f'sons/{nome}.mp3'],input=pcm,check=True)
    rms=20*np.log10(np.sqrt((x**2).mean())); print(f'{nome:10s} {x.shape[1]/SR:6.2f}s  rms {rms:6.1f} dB')
if __name__=='__main__':
    for i,(t,f) in enumerate(((1,1),(1.12,.9),(.9,1.05)),1): grava(f'carta{i}',carta(t,f),.7)
    grava('embaralha',embaralha(),.55); grava('dar',dar(),.4)
    grava('truco',tapa(.85),.86); grava('retruco',tapa(1.,2),.9); grava('vale4',tapa(1.15,3),.95)
    grava('tento',tento(1),.42); grava('tentos',tento(4),.46); grava('tique',tique(),.38); grava('vez',vez(),.5)
    grava('mao',mao(),.6); grava('ganha',ganha(),.75); grava('perde',perde(),.62)
    x,T=milonga(); grava('milonga',x,.6,'112k',False); print('volta',T)

"""O "hm" de cada um: um murmúrio de verdade da própria voz (o "mmm" de "ajá, mmm"), com outra melodia e outra força.
As pequenas variações de tom e volume são as da voz, e é isso que soa natural. Nada de zumbido montado do zero."""
src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
import pyworld as pw
from scipy.ndimage import gaussian_filter1d as suave
BASE={'nico':140,'amancio':112,'lauro':116,'bento':128,'zulmira':212,'nena':224}; P=5.
def trecho(q):
    t,sid,tom,_=E[q]; m=None
    for tx in ('Ajá, mmm.','Ah, mmm.','Ya, mmm.','Bueno, mmm.','Ajá, hmm.','Ajá, mmmm.'):
        for v in (.85,.75,.95):
            a=t.generate(tx,sid=sid,speed=v/tom); y=np.array(a.samples,float); up,dn=T*100,int(a.sample_rate*100*tom); g=gcd(up,dn); y=np.ascontiguousarray(resample_poly(y,up//g,dn//g))
            f,tt=pw.harvest(y,T,f0_floor=65,f0_ceil=450,frame_period=P); f=pw.stonemask(y,f,tt,T); s=pw.cheaptrick(y,f,tt,T); fr=np.linspace(0,T/2,s.shape[1]); e=s.sum(1)
            al=10*np.log10(s[:,(fr>700)&(fr<3500)].sum(1)/(s[:,fr<500].sum(1)+1e-15)); ok=(f>0)&(e>.02*e.max())&(al<-14); i=0
            while i<len(ok):
                if ok[i]:
                    j=i
                    while j<len(ok) and ok[j]: j+=1
                    if m is None or j-i>m[0]: m=(j-i,f[i:j].copy(),s[i:j].copy(),pw.d4c(y,f,tt,T)[i:j].copy(),tx)
                    i=j
                else: i+=1
    k=3; return (m[0],m[1][k:-k],m[2][k:-k],m[3][k:-k],m[4])
def curva(p,n): x,y=zip(*p); return np.interp(np.linspace(0,1,n),x,y)
# duração, melodia, volume, brilho (dB no agudo), sopro na entrada, sopro na saída, força (dB)
FORMA={'normal1':(.34,[(0,1.0),(.35,1.05),(1,.9)],[(0,0),(.14,1),(.55,.8),(1,0)],3,.5,.1,-20),
 'normal2':(.56,[(0,.97),(.34,.95),(.48,1.03),(.72,1.12),(1,1.04)],[(0,0),(.1,.8),(.3,.65),(.4,.12),(.48,.2),(.6,1),(.82,.7),(1,0)],3,.5,.1,-20),
 'ironia1':(.54,[(0,.98),(.35,.9),(.8,1.17),(1,1.12)],[(0,0),(.15,.75),(.45,.7),(.75,1),(1,0)],2,.6,.15,-21),
 'ironia2':(.5,[(0,1.16),(.3,1.1),(.5,.96),(1,.86)],[(0,0),(.1,1),(.5,.75),(1,0)],2,.6,.25,-21),
 'bravo1':(.32,[(0,1.03),(.3,1.0),(1,.84)],[(0,0),(.08,1),(.6,.8),(1,0)],5,.5,.4,-18.5),
 'bravo2':(.4,[(0,1.12),(.3,1.06),(1,.82)],[(0,0),(.06,1),(.65,.85),(1,0)],7,.6,.7,-17),
 'bravo3':(.5,[(0,1.22),(.25,1.16),(1,.8)],[(0,0),(.05,1),(.7,.9),(1,0)],9,.7,1.,-16)}
os.makedirs('vozes_hm',exist_ok=True)
for q in BASE:
    L,f,s,ap,tx=trecho(q); fr=np.linspace(0,T/2,s.shape[1]); micro=f/suave(f,9); en=np.sqrt(s.sum(1)); tremor=en/suave(en,12); s=s/s.sum(1)[:,None]; print('#',q,tx,f'{L*5} ms de murmúrio',flush=True)
    for k,(dur,mel,vol,bri,ent,sai,forca) in FORMA.items():
        n=int(dur*1000/P); N=len(f); ini=rng.integers(0,max(1,N-n)) if N>n else 0
        idx=(ini+np.arange(n)) if N>n else np.abs((np.arange(n)+N-1)%(2*N-2)-(N-1)) if N>2 else np.zeros(n,int)      # vai e volta no trecho em vez de esticar
        a=curva(vol,n)*tremor[idx]**.7; a=suave(a,1.2); F0=BASE[q]*curva(mel,n); F0=suave(F0,4)*micro[idx]
        tilt=10**(bri*np.clip((fr-450)/450,0,1)/10); A=ap[idx].copy(); sopro=np.interp(np.arange(n)*P,[0,70],[ent,0])+np.interp(np.arange(n)*P,[n*P-90,n*P],[0,sai]); A=np.clip(A+sopro[:,None]*np.clip((fr-200)/900,0,1),1e-4,.999)
        y=pw.synthesize(np.ascontiguousarray(F0,dtype=np.float64),np.ascontiguousarray((s[idx]*tilt)*np.maximum(a,1e-3)[:,None]**2*1e-2+1e-14),np.ascontiguousarray(A),T,P)
        y=np.concatenate([y,np.zeros(int(.12*T))]); ir=rng.standard_normal(int(.15*T))*np.exp(-np.arange(int(.15*T))/(.04*T)); ir/=np.sqrt((ir**2).sum()); y=y+.05*fftconvolve(y,ir)[:len(y)]; y[-400:]*=np.linspace(1,0,400); y[:60]*=np.linspace(0,1,60)
        at=np.abs(y)>.1*np.abs(y).max(); y*=10**(forca/20)/np.sqrt((y[at]**2).mean()); y=np.clip(y,-.98,.98)
        o=f'vozes_hm/{q}-hm-{k}'; sf.write('/tmp/h.wav',y,T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/h.wav','-ac','1','-b:a','56k',o+'.mp3'],check=True)

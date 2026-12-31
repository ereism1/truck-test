import time,sys,os,re,unicodedata,numpy as np,subprocess
from math import gcd
from scipy.signal import resample_poly,butter,sosfilt,fftconvolve
import sherpa_onnx as so, soundfile as sf
from faz_vozes import kok,piper,C,B
T=24000; rng=np.random.default_rng(7)
K=kok('es'); L=kok('es-419')
# quem: (motor, voz, tom, velocidades preferidas)
E={'amancio':(K,0,.88,(.82,.88,.76,.92)),'zulmira':(K,4,1.1,(.88,.82,.94,.76)),'nico':(K,29,1.12,(.92,.85,.98,.78)),'bento':(K,1,1.03,(.88,.82,.94,.76)),'nena':(K,5,1.16,(.84,.9,.78)),'lauro':(K,29,.95,(.88,.82,.94,.76))}
if '--ar' in sys.argv: E={'daniela':(piper('vits-piper-es_AR-daniela-high','es_AR-daniela-high.onnx'),0,1.,(.8,.86,.74,.92))}
def norm(t):
    t=re.sub(r'[^a-z]','',''.join(c for c in unicodedata.normalize('NFD',t.lower().replace('4','cuatro')) if unicodedata.category(c)!='Mn'))
    return t.replace('mb','nb').replace('nv','nb').replace('z','s')          # soam igual em espanhol
def corta(y,sr,mudo):                                                       # a última repetição, em cada vale de energia possível
    y=np.asarray(y,float); k=sr//80; e=np.sqrt(np.convolve(y**2,np.ones(k)/k,'same')); fim=np.where(e>.03*e.max())[0][-1]; y=y[:min(len(y),fim+480)]; e=e[:len(y)]
    h=sr//200; m=e[::h]; v=[i for i in range(3,len(m)-3) if m[i]==m[i-3:i+4].min() and m[i]<.3*e.max()]
    dur=[(len(y)-i*h)/sr for i in v]; c=sorted([(m[i],i*h) for i,d in zip(v,dur) if mudo[0]<d<mudo[1]])[:7]
    return [y[i:] for _,i in c]
w=B+'w/sherpa-onnx-whisper-small/'
R=so.OfflineRecognizer.from_whisper(encoder=w+'small-encoder.int8.onnx',decoder=w+'small-decoder.int8.onnx',tokens=w+'small-tokens.txt',language='es',num_threads=4)
def ouve(y):
    s=R.create_stream(); p=np.zeros(T//2,np.float32); s.accept_waveform(T,np.concatenate([p,y.astype(np.float32),p])); R.decode_stream(s); return norm(s.result.text)
def trata(y,sr,tom):
    y=np.asarray(y,float); up,dn=T*100,int(sr*100*tom); g=gcd(up,dn); y=resample_poly(y,up//g,dn//g)
    a=np.abs(y); q=np.where(a>.02*a.max())[0]; y=y[max(0,q[0]-240):q[-1]+1200]
    k=min(480,len(y)); y[-k:]*=np.linspace(1,0,k); y[:120]*=np.linspace(0,1,120)
    y=sosfilt(butter(2,95,'high',fs=T,output='sos'),y); y+=.75*sosfilt(butter(2,[1700,4200],'band',fs=T,output='sos'),y)      # grito tem mais brilho
    e=np.sqrt(sosfilt(butter(1,18,'low',fs=T,output='sos'),y**2).clip(1e-9)); y/=e.max(); e/=e.max(); y*=np.minimum(1,(np.maximum(e,.05)/.35)**-.55)
    y=np.tanh(1.5*y/np.abs(y).max())
    n=int(.32*T); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/(.07*T)); ir=sosfilt(butter(2,[250,3800],'band',fs=T,output='sos'),ir); ir/=np.sqrt((ir**2).sum())
    z=np.concatenate([y,np.zeros(n)]); h=.13*fftconvolve(y,ir); z[:len(h)]+=h; z[-600:]*=np.linspace(1,0,600); return .86*z/np.abs(z).max()
for z in sys.argv[1:]:                                                       # refazer só parte: quem=canto,canto
    if '=' in z: SO={**globals().get('SO',{}),z.split('=')[0]:z.split('=')[1].split(',')}
if 'SO' in globals(): E={k:v for k,v in E.items() if k in SO}
os.makedirs('vozes',exist_ok=True); falhas=0
for quem,(t,sid,tom,vs) in E.items():
    linha=[]
    for c,x in C.items():
        if 'SO' in globals() and SO[quem]!=['tudo'] and c not in SO[quem]: continue
        alvo=norm(x); melhor=None; ini=time.time()
        n=len(alvo); lim=(.05*n+.08,.13*n+.25); achou=[]
        for v in vs[:3]:
            for texto in (x,' '.join([x]*2),' '.join([x]*4),'Grito '+x.strip('¡!')+', '+x.strip('¡!')+', '+x,'Tengo '+x.strip('¡!')+'. '+x,'Y ahora '+x.strip('¡!')+'!'):
                a=t.generate(texto,sid=sid,speed=v/tom); sr=a.sample_rate; p=corta(a.samples,sr,lim)
                if texto is x: p=[np.array(a.samples,float)]+p
                for q in p:
                    y=trata(q,sr,tom); r=ouve(y)
                    if melhor is None: melhor=(y,r,v)
                    if r==alvo: melhor=(y,r,v); break
                if melhor[1]==alvo or time.time()-ini>70: break
            if melhor[1]==alvo or time.time()-ini>70: break
        if melhor is None: linha.append('XX '+c); falhas+=1; continue
        y,r,v=melhor; ok=r==alvo; falhas+=not ok; nome=f'vozes/{quem}-{c}'
        sf.write(nome+'.wav',y,T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',nome+'.wav','-ac','1','-b:a','56k',nome+'.mp3'],check=True); os.remove(nome+'.wav')
        linha.append(f"{'ok' if ok else '??'} {c}{'' if ok else ':'+r} {len(y)/T:.2f}")
    print('#',quem,'|',' | '.join(linha),flush=True)
print('# falhas',falhas)

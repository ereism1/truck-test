src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
import faz_vozes
from tom import f0
from scipy.signal import resample_poly as rp
d=B+'k/kokoro-multi-lang-v1_0/'; v=np.fromfile(d+'voices.bin',np.float32).reshape(-1,510,256); p=np.fromfile(d+'voices-mesa.bin',np.float32).reshape(-1,510,256)
p[10]=.25*v[28]+.75*v[31]; p[11]=.35*v[28]+.65*v[3]; p[12]=v[31]; p[13]=v[3]; p.tofile(d+'voices-mesa.bin'); K=faz_vozes.kok('es')
T0=time.time()
def puxa(y,k):
    sf.write('/tmp/a.wav',y,T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/a.wav','-af',f'rubberband=pitch={k:.4f}:formant=shifted:pitchq=quality','-ar',str(T),'/tmp/b.wav'],check=True); return sf.read('/tmp/b.wav')[0]
def acha(q,c,slots,tom,hz):
    alvo=norm(C[c]); x=C[c]; b=x.strip('¡!'); t0=time.time(); vis=[]
    for s in slots:
        for tx in (x,f'{x} {x}',f'¡Contra{b.lower()}!' if c=='flor' else f'¡Quiero {b.lower()}!',f'¡Tengo {b.lower()}!',f'{b}, {b}, {b}.'):
            for vel in (.85,.75):
                a=K.generate(tx,sid=s,speed=vel/tom); y0=np.array(a.samples,float); sr=a.sample_rate; cs=corta(y0,sr,(.28,.85))[:4]
                if tx==x: cs=[y0]+cs
                for z in cs:
                    for r0 in (0,.08,.16):
                        y=trata(z[:len(z)-int(r0*sr)] if r0 else z,sr,tom); h=np.median(f0(rp(y,2,3)) or [0])
                        if h<120: continue
                        if h<200: y=puxa(y,min(1.2,hz/h)); h=np.median(f0(rp(y,2,3)) or [0])
                        if h<195: continue
                        r=ouve(y); vis.append(r)
                        if r==alvo:
                            n=f'vozes/{q}-{c}'; sf.write('/tmp/c.wav',.86*y/np.abs(y).max(),T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/c.wav','-ac','1','-b:a','56k',n+'.mp3'],check=True); print('#',q,c,'ok',s,tx,vel,r0,'%.0f Hz'%h,round(len(y)/T,2),flush=True); sys.exit()
                        if time.time()-t0>90: print('#',q,c,'NADA',vis[-6:],flush=True); return
    print('#',q,c,'NADA',vis[-6:],flush=True)
for tm in (.96,1.0,1.12):
    acha('nena','truco',(10,12),tm,208)
    if time.time()-T0>280: break

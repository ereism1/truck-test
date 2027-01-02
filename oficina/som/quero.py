"""Jeitos de dizer quero e não quero, sempre em espanhol. As mulheres ficam acima de 195 Hz."""
src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
from tom import f0
F={'quero2':'¡Quiero mucho!','quero3':'¡Voy a querer!','quero4':'¡Claro que quiero!','quero5':'¡Cómo no voy a querer!','quero6':'¡Quiero, y con ganas!',
   'naoquero2':'¡Iba a querer, pero no quiero!','naoquero3':'¡Así no quiero!','naoquero4':'¡Hoy no quiero!','naoquero5':'¡Esta no la quiero!','naoquero6':'¡Ni gratis quiero!'}
HZ={'zulmira':215,'nena':212}
def puxa(y,k):
    sf.write('/tmp/qa.wav',y,T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/qa.wav','-af',f'rubberband=pitch={k:.4f}:formant=shifted:pitchq=quality','-ar',str(T),'/tmp/qb.wav'],check=True); return sf.read('/tmp/qb.wav')[0]
os.makedirs('vozes_quero',exist_ok=True)
if len(sys.argv)>1: E={'zulmira':E['zulmira']}; F={k:F[k] for k in('naoquero2','naoquero4')}
for q,(t,sid,tom,vs) in E.items():
    l=[]
    for c,x in F.items():
        m=None
        for v in tuple(z*1.06 for z in vs)+(.7,1.05,.74,.8,.98,1.12):
            a=t.generate(x,sid=sid,speed=v/tom); y=trata(a.samples,a.sample_rate,tom); h=np.median(f0(resample_poly(y,2,3)) or [0])
            if q in HZ and 0<h<200: y=puxa(y,min(1.24,HZ[q]/h)); h=np.median(f0(resample_poly(y,2,3)) or [0])
            r=ouve(y); ok=r.replace('v','b').lstrip('yi')==norm(x).replace('v','b').lstrip('yi')
            if m is None or ok: m=(y,r,h,ok)
            if ok: break
        y,r,h,ok=m; n=f'vozes_quero/{q}-{c}'; sf.write(n+'.wav',.86*y/np.abs(y).max(),T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',n+'.wav','-ac','1','-b:a','56k',n+'.mp3'],check=True); os.remove(n+'.wav'); l.append(f"{c}:{'ok' if ok else '??'+r} {len(y)/T:.2f}s {h:.0f}Hz")
    print('#',q,' | '.join(l),flush=True)

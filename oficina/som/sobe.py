RB=1>0
src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
import glob,shutil
from tom import f0,le
from scipy.signal import resample_poly as rp
alvo_hz={'zulmira':215,'nena':212}
for q,hz in alvo_hz.items():
    for c in C:
        p=f'vozes/{q}-{c}.mp3'; h=np.median(f0(le(p)))
        if h<195:
            k=min(1.24,hz/h); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-af',f'rubberband=pitch={k:.4f}:formant=shifted:pitchq=quality' if RB else f'asetrate={int(T*k)},aresample={T},atempo={1/k:.4f}','-ar',str(T),'-ac','1','-b:a','64k','/tmp/s.mp3'],check=True); shutil.copy('/tmp/s.mp3',p)
        y=rp(le(p),3,2); r=ouve(y); print('#',q,c,'ok' if r==norm(C[c]) else 'VER:'+r,'%.0f -> %.0f Hz'%(h,np.median(f0(le(p)))),flush=True)

import sys,glob,subprocess,numpy as np
def le(p): return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
def f0(x,sr=16000):
    r=[]; W=800
    for i in range(0,len(x)-W,160):
        f=x[i:i+W]; 
        if np.sqrt((f**2).mean())<.12: continue
        f=(f-f.mean())*np.hanning(W); a=np.fft.irfft(np.abs(np.fft.rfft(f,4096))**2)[:W]; a/=a[0]+1e-9; lo,hi=sr//450,sr//70; k=lo+a[lo:hi].argmax()
        if a[k]>.45: r.append(sr/k)
    return r
if __name__=='__main__':
    for q in sys.argv[1:]:
        r=sum((f0(le(p)) for p in glob.glob(f'vozes/{q}-*.mp3')),[]); print(q,'tom mediano %.0f Hz, faixa %.0f a %.0f'%(np.median(r),*np.percentile(r,[10,90])))

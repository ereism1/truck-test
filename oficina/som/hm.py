"""O "hm" de cada um: a consoante nasal sai do timbre da própria voz e ganha outra melodia (WORLD)."""
import sys; src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
import pyworld as pw
from scipy.ndimage import gaussian_filter1d as suave
BASE={'nico':138,'amancio':104,'lauro':112,'bento':126,'zulmira':214,'nena':232}
SR=24000; PASSO=5.; rg=np.random.default_rng(11)
def nasal(q):
    t,sid,tom,_=E[q]; melhor=None
    for tx in ('Mmm, mmm, mmm.','Hmm.','Mamá, mamá, mimo.'):
        a=t.generate(tx,sid=sid,speed=.8/tom); y=np.array(a.samples,float); up,dn=T*100,int(a.sample_rate*100*tom); g=gcd(up,dn); y=np.ascontiguousarray(resample_poly(y,up//g,dn//g))
        f,tt=pw.harvest(y,SR,f0_floor=65,f0_ceil=420,frame_period=PASSO); s=pw.cheaptrick(y,f,tt,SR); fr=np.linspace(0,SR/2,s.shape[1])
        e=s.sum(1); ok=(f>0)&(e>.02*e.max()); alto=s[:,(fr>700)&(fr<3500)].sum(1)/(s[:,fr<500].sum(1)+1e-12); alto[~ok]=1e9
        m=np.array([alto[i:i+7].mean() for i in range(len(alto)-7)]); i=m.argmin()
        if melhor is None or m[i]<melhor[0]: melhor=(m[i],np.exp(np.log(s[i:i+7]+1e-14).mean(0)),tx)
    r,env,tx=melhor; fr=np.linspace(0,SR/2,len(env)); env=env/env.max(); k={'nico':1.02,'amancio':.93,'lauro':.96,'bento':1.,'zulmira':1.14,'nena':1.19}[q]
    mod=sum(10**(g/10)/(1+((fr-f*k)/bw)**2) for f,bw,g in ((270,90,0),(980,150,-13),(2150,230,-18),(3050,300,-23)))*(1-.8*np.exp(-((fr-640*k)/130)**2)); mod=np.maximum(mod,1e-6)*np.where(fr<4200,1,np.exp(-(fr-4200)/900)); mod/=mod.max()
    env=np.exp(.35*np.log(np.maximum(env,1e-5))+.65*np.log(np.maximum(mod,1e-6)))         # o timbre dele com a ressonância de boca fechada
    alto=lambda e:e[(fr>700)&(fr<3500)].sum()/e[fr<500].sum(); alvo=.035
    for _ in range(12): env=env*np.where(fr<450,1,(alvo/alto(env))**np.clip((fr-450)/250,0,1))
    print('#',q,'nasal de',tx,'agudo/grave %.4f'%alto(env),flush=True); return env/env.max()
def curva(p,n): x,y=zip(*p); return np.interp(np.linspace(0,1,n),x,y)
# dur, melodia (vezes a base), volume, aspereza, brilho, sopro no fim, pico
FORMA={
 'normal1':(.40,[(0,.98),(.35,1.12),(1,.92)],[(0,0),(.12,1),(.6,.85),(1,0)],0,1,0,.42),
 'normal2':(.58,[(0,.95),(.33,.97),(.46,1.08),(.7,1.2),(1,1.08)],[(0,0),(.08,.85),(.30,.7),(.38,.04),(.46,.06),(.56,1),(.8,.8),(1,0)],0,1,0,.42),
 'ironia1':(.72,[(0,1.02),(.3,.86),(.75,1.36),(1,1.22)],[(0,0),(.12,.7),(.35,.6),(.72,1),(1,0)],0,.8,.05,.32),
 'ironia2':(.66,[(0,1.38),(.3,1.3),(.42,1.0),(.7,.92),(1,.84)],[(0,0),(.08,.9),(.30,.7),(.38,.05),(.46,.1),(.56,1),(.85,.6),(1,0)],0,.8,.08,.32),
 'bravo1':(.36,[(0,1.0),(.25,.98),(1,.74)],[(0,0),(.06,1),(.6,.9),(1,0)],.25,1.5,.15,.56),
 'bravo2':(.52,[(0,1.1),(.2,1.04),(1,.68)],[(0,0),(.05,1),(.7,.95),(1,0)],.5,2.1,.35,.74),
 'bravo3':(.82,[(0,1.3),(.15,1.2),(.6,.86),(1,.6)],[(0,0),(.04,1),(.75,1),(1,0)],.8,2.9,.6,.92)}
os.makedirs('vozes_hm',exist_ok=True)
for q in BASE:
    env=nasal(q); fr=np.linspace(0,SR/2,len(env))
    for k,(dur,mel,vol,asp,bri,sopro,pico) in FORMA.items():
        n=int(dur*1000/PASSO); f=BASE[q]*curva(mel,n)*(1+.006*suave(rg.standard_normal(n),3)*3+asp*.025*rg.standard_normal(n))
        a=curva(vol,n); tilt=np.where(fr<500,1,1+(bri**2-1)*np.clip((fr-500)/700,0,1))
        s=np.outer(np.maximum(a,1e-3)**2,env*tilt)*1e-2+1e-14; ap=np.clip(.03+.5*np.clip((fr-1500)/6000,0,1)+asp*.2*(fr>600),1e-3,.98); ap=np.tile(ap,(n,1))
        y=pw.synthesize(f.astype(np.float64),np.ascontiguousarray(s),np.ascontiguousarray(ap),SR,PASSO); t=np.arange(len(y))/SR
        if asp:                                                       # rosnado: cada dois pulsos um é mais fraco
            fase=np.cumsum(np.interp(t,np.arange(n)*PASSO/1000,f))/SR; y=y*(1-asp*.45*(.5+.5*np.cos(np.pi*fase*1.0*1)))
        y/=np.abs(y).max()+1e-9; z=np.concatenate([np.zeros(int(.05*SR)),y,np.zeros(int(.3*SR))]); L=len(z)
        bafo=sosfilt(butter(2,[400,3200 if q in('zulmira','nena') else 2400],'band',fs=SR,output='sos'),rg.standard_normal(L)); bafo/=np.abs(bafo).max(); tz=np.arange(L)/SR
        h=np.interp(tz,[0,.035,.09],[0,.10,0]); fim=.05+dur; h+=sopro*np.interp(tz,[fim-.06,fim,fim+.05,fim+.22],[0,.8,.45,0]); z=z+bafo*h
        if asp: z=np.tanh((1+2.2*asp)*z)
        ir=rg.standard_normal(int(.25*SR))*np.exp(-np.arange(int(.25*SR))/(.055*SR)); ir/=np.sqrt((ir**2).sum()); w=z.copy(); c=fftconvolve(z,ir)[:L]; w+=.08*c
        w[-480:]*=np.linspace(1,0,480); w*=pico/np.abs(w).max()
        nome=f'vozes_hm/{q}-hm-{k}'; sf.write('/tmp/h.wav',w,SR); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/h.wav','-ac','1','-b:a','56k',nome+'.mp3'],check=True)

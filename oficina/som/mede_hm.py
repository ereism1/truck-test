from tom import *
for q in ('nico','amancio','lauro','bento','zulmira','nena'):
    o=[]
    for k in ('normal1','normal2','ironia1','ironia2','bravo1','bravo2','bravo3'):
        x=le(f'vozes_hm/{q}-hm-{k}.mp3'); y=x/np.abs(x).max(); S=np.abs(np.fft.rfft(x))**2; fr=np.fft.rfftfreq(len(x),1/16000); r=f0(y)
        o.append(f"{k} {len(x)/16000:.2f}s {np.median(r) if r else 0:.0f}Hz {20*np.log10(np.sqrt((x**2).mean())):.0f}dB agudo{10*np.log10(S[(fr>700)&(fr<3500)].sum()/S[fr<500].sum()):.0f}")
    print(q,' | '.join(o))

src=open('vozes.py').read().split("for z in sys.argv[1:]")[0]; exec(src)
for quem in ('nena',):
    t,sid,tom,vs=E[quem]; achou=None; vis=[]
    for tx in ('¡Contraflor!','¡Tengo flor!','¡Flor y flor!','¡Contraflor, contraflor!','¡Una flor!','¡Canto flor!','¡Hay flor!','Flor, flor.'):
        for v in (.84,.78,.92,.7):
            a=t.generate(tx,sid=sid,speed=v/tom); y0=np.array(a.samples,float); sr=a.sample_rate
            for q in corta(y0,sr,(.28,.85)):
                for rabo in (.05,.1,.15,.2,.25):
                    q2=q[:len(q)-int(rabo*sr)]; y=trata(q2,sr,tom); r=ouve(y); vis.append(r)
                    if r=='flor': achou=(y,tx,v,rabo); break
                if achou: break
            if achou: break
        if achou: break
    if achou:
        n=f'vozes/{quem}-flor'; sf.write(n+'.wav',achou[0],T); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',n+'.wav','-ac','1','-b:a','56k',n+'.mp3'],check=True); os.remove(n+'.wav')
    print('#',quem,achou and (achou[1:],round(len(achou[0])/T,2)),vis[-4:],flush=True)

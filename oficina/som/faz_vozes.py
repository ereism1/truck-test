import sherpa_onnx as so, numpy as np, soundfile as sf, sys, os, re, unicodedata
B='/home/claude/vozes/x/'; S='/home/claude/rascunho-som/vozes_wav/'
def piper(n,o):
    d=f'{B}{n}/{n}/'; return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=d+o,lexicon='',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',noise_scale=.8,noise_scale_w=.9),num_threads=2),silence_scale=1.0))
d=B+'k/kokoro-multi-lang-v1_0/'
def kok(l): return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices-mesa.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',lexicon=d+'lexicon-us-en.txt',lang=l),num_threads=2),silence_scale=1.0))
C=dict(truco='¡Truco!',retruco='¡Quiero retruco!',vale4='¡Quiero vale cuatro!',envido='¡Envido!',real='¡Real envido!',falta='¡Falta envido!',flor='¡Flor!',contraflor='¡Contraflor!',resto='¡Contraflor al resto!',quero='¡Quiero!',naoquero='¡No quiero!',baralho='¡Me voy al mazo!')
if __name__=='__main__':
    k=kok('es')
    V=dict(dora=(k,28,1.),alex=(k,29,1.),santa=(k,30,1.),dave=(piper('vits-piper-es_ES-davefx-medium','es_ES-davefx-medium.onnx'),0,1.),shm=(piper('vits-piper-es_ES-sharvard-medium','es_ES-sharvard-medium.onnx'),0,1.),daniela=(piper('vits-piper-es_AR-daniela-high','es_AR-daniela-high.onnx'),0,1.))
    V['shf']=(V['shm'][0],1,1.)
    n=lambda t:re.sub(r'[^a-z0-9 ]','',''.join(c for c in unicodedata.normalize('NFD',t.lower()) if unicodedata.category(c)!='Mn')).strip()
    w=B+'w/sherpa-onnx-whisper-small/'
    R=so.OfflineRecognizer.from_whisper(encoder=w+'small-encoder.int8.onnx',decoder=w+'small-decoder.int8.onnx',tokens=w+'small-tokens.txt',language='es',num_threads=4)
    for v,(t,sid,sp) in V.items():
        out=[]
        for c,x in C.items():
            a=t.generate(x,sid=sid,speed=sp); y=np.array(a.samples,dtype=np.float32); sf.write(f'{S}{v}-{c}.wav',y,a.sample_rate)
            s=R.create_stream(); p=np.zeros(int(.4*a.sample_rate),np.float32); s.accept_waveform(a.sample_rate,np.concatenate([p,y,p])); R.decode_stream(s); r=n(s.result.text)
            out.append(f"{'ok ' if r==n(x) else '?? '}{c}:{r} {len(y)/a.sample_rate:.2f}s")
        print(v,'|',' | '.join(out),flush=True)

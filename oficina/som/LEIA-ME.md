# De onde vêm os sons

- **Efeitos e milonga** (`jogo/sons/`): sintetizados do zero por `faz_sons.py`. Música original.
- **Vozes** (`jogo/sons/vozes/`): geradas por computador com o Kokoro-82M (licença Apache 2.0), pelo sherpa-onnx 1.x. Nenhuma pessoa foi gravada.
  `vozes.py` gera os cantos e guarda a tomada que o Whisper entende; `flor.py`, `sobe.py` e `fino.py` são retoques; `tom.py` mede a altura da voz.
  Dona Zulmira e Vó Nena ficam por volta de 210 a 230 Hz, faixa de voz feminina.
- Os scripts são registro do processo: os caminhos apontam pra máquina onde rodaram.

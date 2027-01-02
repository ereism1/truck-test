# A mão que segura as cartas

Modelada em 3D no Blender (`pip install bpy`) e fotografada em duas camadas: `mao-tras.webp` vai atrás das cartas e `mao-frente.webp`, com o polegar, na frente.

    python3 camadas.py 1200 110 && python3 pronta.py     # uns 5 minutos

- `esqueleto.py`: carrega o modelo e dobra as juntas. `pose.py`: a pose. `modelo.py`: pele, dobras, unhas, manga. `camadas.py`: as duas fotos e a sombra.
- Tom de pele: `TOM` em `modelo.py`. Manga: `pala()`.
- O modelo de partida (`left.glb`) é a mão genérica de `@webxr-input-profiles/assets`, licença MIT (`LICENCA-modelo.md`).

/* Imagens do baralho e dos adversários. Os desenhos nascem em oficina/ e viram img/. */
const Arte = (() => {
  const nomeNaipe = { O: 'ouros', C: 'copas', E: 'espadas', P: 'paus' }, nomeNum = { 1: 'Ás', 10: 'Sota', 11: 'Cavalo', 12: 'Rei' };
  const nome = c => `${nomeNum[c.n] || c.n} de ${nomeNaipe[c.s]}`;
  const de = t => { const s = t.split(' ').at(-1), n = parseInt(t); return { n, s: s.at(-1) }; };          // '7C' vira carta
  const carta = (c, classe = '') => `<img class="carta ${classe}" src="img/c/${c.n}${c.s}.webp" alt="${nome(c)}" width="420" height="651" draggable="false">`;
  const retrato = k => `<img src="img/${k}.jpg" alt="" width="480" height="480" draggable="false">`;
  /* baixa tudo antes da primeira mão, avisando o progresso */
  const guarda = [];
  function carrega(passo) {
    const l = [...Motor.baralho().map(c => `img/c/${c.n}${c.s}.webp`), 'img/c/verso.webp', 'img/feijao.png', 'img/amancio.jpg', 'img/zulmira.jpg', 'img/nico.jpg'];
    let n = 0;
    return Promise.all(l.map(src => { const i = new Image(); i.src = src; guarda.push(i); return i.decode().catch(() => { }).then(() => passo(++n / l.length)); }));
  }
  return { carta, retrato, nome, de, carrega };
})();

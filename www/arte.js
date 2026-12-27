/* Imagens do baralho e dos adversários. Os desenhos nascem em oficina/ e viram img/. */
const Arte = (() => {
  const nomeNaipe = { O: 'ouros', C: 'copas', E: 'espadas', P: 'paus' }, nomeNum = { 1: 'Ás', 10: 'Sota', 11: 'Cavalo', 12: 'Rei' };
  const nome = c => `${nomeNum[c.n] || c.n} de ${nomeNaipe[c.s]}`;
  const de = t => { const s = t.split(' ').at(-1), n = parseInt(t); return { n, s: s.at(-1) }; };          // '7C' vira carta
  const carta = (c, classe = '') => `<img class="carta ${classe}" src="img/c/${c.n}${c.s}.webp" alt="${nome(c)}" width="420" height="651" draggable="false">`;
  const retrato = k => `<img src="img/${k}.jpg" alt="" width="480" height="480" draggable="false">`;
  /* foto de quem joga pela internet; sem foto, a inicial do nome numa medalha */
  const CORES = ['#7d1914', '#23693a', '#31506b', '#8a5a12', '#6a4a78', '#a85208'];
  function gente(g) {
    if (g.foto) return g.foto;
    const n = String(g.nome || '?'), c = CORES[[...n].reduce((t, x) => t + x.charCodeAt(0), 0) % CORES.length];
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${c}"/><text x="32" y="43" font-family="Georgia,serif" font-weight="700" font-size="32" text-anchor="middle" fill="#fbeed8">${n[0].toUpperCase().replace(/[^\p{L}\p{N}]/u, '?')}</text></svg>`);
  }
  /* baixa tudo antes da primeira mão, avisando o progresso */
  const guarda = [];
  function carrega(passo) {
    const l = [...Motor.baralho().map(c => `img/c/${c.n}${c.s}.webp`), 'img/c/verso.webp', 'img/feijao.png', ...['amancio', 'zulmira', 'nico', 'bento', 'nena', 'lauro'].map(k => `img/${k}.jpg`)];
    let n = 0;
    return Promise.all(l.map(src => { const i = new Image(); i.src = src; guarda.push(i); return i.decode().catch(() => { }).then(() => passo(++n / l.length)); }));
  }
  return { carta, retrato, gente, nome, de, carrega };
})();

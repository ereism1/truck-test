/* Humor do adversário: o que tu fala muda como ele joga.
   raiva sobe com ofensa, mimo com elogio, brio com provocação. Tudo esfria a cada volta. */
const Humor = (() => {
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const JEITO = {
    amancio: { pavio: .6, coracao: 1, raiva: ['Cismado', 'Fervendo'], mimo: ['De boa', 'Amolecido'], brio: 'Mordido' },
    zulmira: { pavio: .9, coracao: 1, raiva: ['Azeda', 'Gelada'], mimo: ['De boa', 'Amolecida'], brio: 'Mordida' },
    nico: { pavio: 1.35, coracao: 1.2, raiva: ['Esquentado', 'Fervendo'], mimo: ['Faceiro', 'Se achando'], brio: 'Mordido' },
    bento: { pavio: .8, coracao: 1.1, raiva: ['Desafinado', 'Possesso'], mimo: ['Faceiro', 'Derretido'], brio: 'Mordido' },
    nena: { pavio: .7, coracao: 1.3, raiva: ['Braba', 'De chinelo na mão'], mimo: ['Coruja', 'Derretida'], brio: 'Mordida' },
    lauro: { pavio: .75, coracao: .7, raiva: ['Encarando', 'Perigoso'], mimo: ['Quase riu', 'Amigável'], brio: 'Cutucado' }
  };
  const novo = () => ({ raiva: 0, mimo: 0, brio: 0, ditos: [] });

  /* tom: {v: -1 ruim, 0 neutro, 1 bom; peso: 1 leve, 2 médio, 3 pesado; brio} */
  function sente(h, rival, tom, texto = '') {
    const j = JEITO[rival], gasto = (h.ditos.includes(texto) ? .3 : 1) * (h.ditos.length >= 3 ? .5 : 1), antes = nivel(h);
    h.ditos.push(texto);
    if (tom.v < 0) { const d = [0, .16, .34, .55][tom.peso] * j.pavio * gasto; h.mimo = lim(h.mimo - d * 1.2, 0, 1); h.raiva = lim(h.raiva + d, 0, 1); }
    if (tom.v > 0) { const d = [0, .24, .42, .5][tom.peso] * j.coracao * gasto, sobra = Math.max(0, d - h.raiva); h.raiva = lim(h.raiva - d * 1.1, 0, 1); h.mimo = lim(h.mimo + sobra, 0, 1); }
    if (tom.brio) h.brio = lim(h.brio + .5 * gasto, 0, 1);
    const agora = nivel(h);
    return agora !== antes && agora.endsWith('2') ? agora.slice(0, -1) : '';      // 'raiva' ou 'mimo' quando transborda
  }
  const esfria = h => { h.raiva *= .65; h.mimo *= .65; h.brio *= .3; h.ditos = []; };
  const nivel = h => (h.raiva >= .62 ? 'raiva2' : h.mimo >= .62 ? 'mimo2' : h.raiva >= .26 && h.raiva >= h.mimo ? 'raiva1' : h.mimo >= .22 ? 'mimo1' : h.brio >= .4 ? 'brio' : '');
  function rotulo(h, rival) { const n = nivel(h); if (!n) return null; const j = JEITO[rival]; return n === 'brio' ? { cor: 'brio', nome: j.brio } : { cor: n.slice(0, -1), nome: j[n.slice(0, -1)][+n.at(-1) - 1] }; }

  /* impeto > 0 topa e pede mais; < 0 corre mais. erro = chance de largar carta sem pensar */
  function perfil(base, h, rival) {
    const { raiva: r, mimo: m, brio: b } = h, q = { ...base };
    if (rival === 'amancio') { q.impeto = .95 * r - .9 * m + .5 * b; q.blefe += .5 * r; q.prudencia -= .5 * r; q.erro = .06 * r; }
    else if (rival === 'zulmira') { q.impeto = .15 * r - .95 * m + .35 * b; q.blefe -= .1 * r + .25 * m; q.prudencia -= .35 * r; q.amostras = Math.round(base.amostras * (1 + 1.5 * r)); q.erro = 0; }
    else if (rival === 'lauro') { q.impeto = .55 * r - .6 * m + .5 * b; q.blefe += .3 * r; q.prudencia -= .4 * r; q.erro = 0; }
    else if (rival === 'nena') { q.impeto = .8 * r - .5 * m + .4 * b; q.blefe += .4 * r; q.prudencia += .2 * m - .4 * r; q.erro = .1 * r + .08 * m; }
    else { q.impeto = 1.15 * r + .45 * m + .7 * b; q.blefe += 1.1 * r + .7 * m; q.erro = .35 * r + .1 * m; }
    q.impeto = lim(q.impeto, -1, 1.4); q.blefe = Math.max(0, q.blefe); q.prudencia = lim(q.prudencia, 0, 1);
    return q;
  }
  return { novo, sente, esfria, rotulo, perfil };
})();
if (typeof module !== 'undefined') module.exports = Humor;

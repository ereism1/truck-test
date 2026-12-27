/* Humor de quem é do computador. Muda com o que tu fala e com o que acontece na mesa, e muda como ele joga.
   raiva, mimo e brio vêm da conversa; moral (-1 no chão, +1 nas nuvens) vem do jogo.
   Cada um sente, guarda e reage do seu jeito: é aqui que mora o temperamento. */
const Humor = (() => {
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  /* pavio: quanto esquenta com ofensa | coracao: quanto amolece com elogio | orgulho: quanto a provocação pega
     guarda: quanto sobra de uma mão pra outra | gosto: assunto que pega mais, ou que ele até acha graça (negativo)
     perde, ganha, pego: o que sente ao levar uma volta, ganhar uma e ser pego no blefe
     solta: chance de entregar o próprio blefe quando tá derretido | conta: chance de se gabar de um blefe que colou */
  const JEITO = {
    amancio: { pavio: .55, coracao: 1, orgulho: .5, guarda: .82, gosto: { r_mae: 1.8, r_palavrao: 1.3 }, perde: { moral: -.12 }, ganha: { moral: .14 }, pego: { moral: -.5, mimo: -.2 }, solta: .35, conta: .6,
      raiva: ['Cismado', 'Fervendo'], mimo: ['De boa', 'Amolecido'], brio: 'Mordido', moral: ['Encolhido', 'Rejuvenescido'] },
    zulmira: { pavio: .85, coracao: .9, orgulho: .5, guarda: .75, gosto: { r_ladrao: 1.9, r_sorte: 1.4 }, perde: { moral: -.16, raiva: .04 }, ganha: { moral: .15 }, pego: { raiva: .22, moral: -.15 }, solta: .15, conta: .55,
      raiva: ['Azeda', 'Gelada'], mimo: ['De boa', 'Amolecida'], brio: 'Mordida', moral: ['Recontando', 'Lucrando'] },
    nico: { pavio: 1.5, coracao: 1.25, orgulho: 1.5, guarda: .42, gosto: { r_palavrao: 1, r_medo: 1.5, r_provoca: 1.3 }, perde: { moral: -.28, raiva: .1 }, ganha: { moral: .36 }, pego: { mimo: .15, moral: -.1 }, solta: .65, conta: 1,
      raiva: ['Esquentado', 'Fervendo'], mimo: ['Faceiro', 'Se achando'], brio: 'Mordido', moral: ['Desesperado', 'Impossível'] },
    bento: { pavio: .75, coracao: 1.45, orgulho: .9, guarda: .62, gosto: { r_provoca: 1.6 }, perde: { moral: -.3 }, ganha: { moral: .27 }, pego: { moral: -.35 }, solta: .5, conta: .85,
      raiva: ['Desafinado', 'Possesso'], mimo: ['Corado', 'Derretido'], brio: 'Mordido', moral: ['Sem inspiração', 'Inspirado'] },
    nena: { pavio: .7, coracao: 1.5, orgulho: .6, guarda: .55, gosto: { r_palavrao: 1.9, r_mae: .3 }, perde: { moral: -.2, raiva: .08 }, ganha: { moral: .16, mimo: .05 }, pego: { raiva: .16 }, solta: .55, conta: .8,
      raiva: ['Braba', 'De chinelo na mão'], mimo: ['Coruja', 'Derretida'], brio: 'Mordida', moral: ['Sem pena', 'Faceira'] },
    lauro: { pavio: .4, coracao: .5, orgulho: .35, guarda: .93, gosto: { r_ladrao: 1.7, r_mae: 2.2 }, perde: { moral: -.08, raiva: .05 }, ganha: { moral: .08 }, pego: { raiva: .3, brio: .3 }, solta: .08, conta: .3,
      raiva: ['Encarando', 'Perigoso'], mimo: ['Quase riu', 'Amigável'], brio: 'Cutucado', moral: ['Conferindo', 'Tranquilo'] }
  };
  /* O que cada sentimento faz com o jogo dele.
     impeto: topa e pede mais (negativo: corre mais) | blefe | prudencia | erro: larga carta sem pensar | conta: calcula mais fundo */
  const MEXE = {
    amancio: { raiva: { impeto: 1.4, blefe: .7, prudencia: -.7, erro: .08 }, mimo: { impeto: -1.3, blefe: -.1 }, brio: { impeto: .7 }, alto: { impeto: .5, prudencia: -.4, blefe: .25 }, baixo: { impeto: -.8, prudencia: .15, blefe: -.15 } },
    zulmira: { raiva: { impeto: .15, blefe: -.2, prudencia: -.35, conta: 2.2 }, mimo: { impeto: -1.2, blefe: -.4, erro: .06 }, brio: { impeto: .4 }, alto: { impeto: .3, blefe: .4 }, baixo: { impeto: -.3, prudencia: .25, conta: 1 } },
    nico: { raiva: { impeto: 2, blefe: 1.6, erro: .35 }, mimo: { impeto: .9, blefe: .9, erro: .14 }, brio: { impeto: 1.2, blefe: .5 }, alto: { impeto: .9, blefe: .8, erro: .08 }, baixo: { impeto: .6, blefe: 1.4, erro: .1 } },
    bento: { raiva: { impeto: .9, blefe: .5, erro: .2 }, mimo: { impeto: .3, blefe: .7, erro: .14 }, brio: { impeto: .9, blefe: .5 }, alto: { impeto: .7, blefe: .8 }, baixo: { impeto: -1.1, blefe: -.6, erro: .08 } },
    nena: { raiva: { impeto: 1.2, blefe: .7, prudencia: -.5 }, mimo: { impeto: -1.1, prudencia: .3, erro: .16 }, brio: { impeto: .6 }, alto: { impeto: .3, blefe: .5 }, baixo: { impeto: .8, blefe: .3, prudencia: -.3 } },
    lauro: { raiva: { impeto: .3, blefe: .25, prudencia: -.3, conta: 1.4 }, mimo: { impeto: -.6, blefe: -.3 }, brio: { impeto: .4 }, alto: { impeto: .15 }, baixo: { prudencia: .2, conta: .8 } }
  };
  const novo = () => ({ raiva: 0, mimo: 0, brio: 0, moral: 0, ditos: [] });

  /* tom: {v: -1 ruim, 0 neutro, 1 bom; peso: 1 leve, 2 médio, 3 pesado; brio; tipo} */
  function sente(h, rival, tom, texto = '') {
    const j = JEITO[rival], gasto = (h.ditos.includes(texto) ? .3 : 1) * (h.ditos.length >= 3 ? .5 : 1), antes = nivel(h);
    h.ditos.push(texto);
    if (tom.v < 0) { const d = [0, .16, .34, .55][tom.peso] * j.pavio * (j.gosto[tom.tipo] ?? 1) * gasto; h.mimo = lim(h.mimo - d * 1.2, 0, 1); h.raiva = lim(h.raiva + d, 0, 1); }
    if (tom.v > 0) { const d = [0, .24, .42, .5][tom.peso] * j.coracao * gasto, sobra = Math.max(0, d - h.raiva); h.raiva = lim(h.raiva - d * 1.1, 0, 1); h.mimo = lim(h.mimo + sobra, 0, 1); }
    if (tom.brio) h.brio = lim(h.brio + .55 * j.orgulho * gasto, 0, 1);
    return virada(antes, nivel(h));
  }
  /* o que aconteceu na mesa: 'ganha', 'perde' ou 'pego'; peso vai com os tentos em jogo */
  function vive(h, rival, que, peso = 1) {
    const x = JEITO[rival][que], antes = nivel(h), f = Math.min(2, .6 + .4 * peso); h.moral ??= 0;
    if (x.moral) h.moral = lim(h.moral + x.moral * f * (h.moral * x.moral < 0 ? 1.5 : 1), -1, 1);
    for (const k of ['raiva', 'mimo', 'brio']) if (x[k]) h[k] = lim(h[k] + x[k] * f, 0, 1);
    return virada(antes, nivel(h));
  }
  /* avisa quando transborda: 'raiva', 'mimo', 'alto' ou 'baixo' */
  const virada = (a, b) => (a !== b && /2$|^alto$|^baixo$/.test(b) ? b.replace('2', '') : '');
  const esfria = (h, rival) => { const g = JEITO[rival].guarda; h.raiva *= g; h.mimo *= g; h.brio *= g * .45; h.moral = (h.moral || 0) * (.6 + g * .4); h.ditos = []; };
  const nivel = h => (h.raiva >= .62 ? 'raiva2' : h.mimo >= .62 ? 'mimo2' : h.raiva >= .26 && h.raiva >= h.mimo ? 'raiva1' : h.moral <= -.5 ? 'baixo' : h.moral >= .5 ? 'alto' : h.mimo >= .22 ? 'mimo1' : h.brio >= .3 ? 'brio' : '');
  function rotulo(h, rival) {
    const n = nivel(h), j = JEITO[rival]; if (!n) return null;
    return n === 'brio' ? { cor: n, nome: j.brio } : n === 'alto' || n === 'baixo' ? { cor: n, nome: j.moral[+(n === 'alto')] } : { cor: n.slice(0, -1), nome: j[n.slice(0, -1)][+n.at(-1) - 1] };
  }
  function perfil(base, h, rival) {
    const q = { ...base, impeto: 0, erro: 0 }, m = h.moral || 0, quanto = { raiva: h.raiva, mimo: h.mimo, brio: h.brio, alto: Math.max(0, m), baixo: Math.max(0, -m) }; let fundo = 1;
    for (const k in quanto) for (const [x, w] of Object.entries(MEXE[rival][k])) if (x === 'conta') fundo += w * quanto[k]; else q[x] += w * quanto[k];
    q.amostras = Math.round(base.amostras * fundo); q.impeto = lim(q.impeto, -1.6, 2.2); q.blefe = lim(q.blefe, 0, 3); q.prudencia = lim(q.prudencia, 0, 1.2); q.erro = lim(q.erro, 0, .45);
    return q;
  }
  const derretido = h => h.mimo >= .62 && h.raiva < .62;
  return { novo, sente, vive, esfria, rotulo, perfil, derretido, JEITO };
})();
if (typeof module !== 'undefined') module.exports = Humor;

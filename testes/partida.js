// Partidas inteiras com pessoas simuladas, computador, tempo esgotado e sinais; confere sigilo e JSON.
globalThis.Motor = require('../jogo/motor.js'); globalThis.Humor = require('../jogo/humor.js');
const P = require('../jogo/partida.js'), A = require('assert'), R = Object.keys(P.PERFIL);
let sinais = 0, tempos = 0, fora = 0, partidas = 0;
for (const n of [2, 4, 6]) for (let k = 0; k < 40; k++) {
  const gente = Array.from({ length: n }, (_, i) => (i === 0 || Math.random() < .4 ? { tipo: 'pessoa', id: 'u' + i, nome: 'P' + i } : { tipo: 'bot', rival: R[i % 6] }));
  let m = P.nova({ gente, testa: k % 2 === 0 }), g = 0, seq = 0;
  while (m.s.vencedor === null) {
    A(++g < 5000); m = JSON.parse(JSON.stringify(m));
    if (m.s.fim) { const x = P.proxima(m); A(x); A.strictEqual(x.seq, seq = m.seq); continue; }
    const b = P.vezDoBot(m); let x;
    if (b) x = P.botJoga(m, Math.random, 20);
    else {
      const pode = Motor.quemPode(m.s).filter(p => !P.bot(m, p)), p = pode[Math.floor(Math.random() * pode.length)];
      if (Math.random() < .06) { x = P.tempo(m); tempos++; if (m.gente[p].fora) { fora++; if (Math.random() < .5) A(P.volta(m, p)); } }
      else {
        const l = Motor.sinaisPossiveis(m.s, p); if (l.length && Math.random() < .3) { const y = P.sinal(m, p, l[0]); sinais++; for (let q = 0; q < n; q++) A.strictEqual(P.paraAssento(y, q).t, q % 2 === p % 2 ? 'sinal' : 'nada'); A(!('k' in y)); }
        const acoes = Motor.acoes(m.s, p); x = P.pessoaJoga(m, p, acoes[Math.floor(Math.random() * acoes.length)]);
      }
    }
    A(x.seq > seq); seq = m.seq;
    for (let q = 0; q < n; q++) {
      const v = P.visao(m, q), t = JSON.stringify(v), viu = new Set([...m.s.maos[q], ...m.s.mesa.flatMap(z => z.cartas.filter(Boolean)), ...(v.prova?.cartas || [])].map(c => c.n + c.s));
      for (const c of t.matchAll(/"n":(\d+),"s":"([EPOC])"/g)) A(viu.has(c[1] + c[2]), 'vazou ' + c[0]);
      for (const c of JSON.stringify(x).matchAll(/"n":(\d+),"s":"([EPOC])"/g)) A(viu.has(c[1] + c[2]), 'vazou no lance');
      v.sinais.forEach((z, w) => { if (w % 2 !== q % 2) A.strictEqual(z.length, 0); });
    }
  }
  partidas++;
}
console.log(`partidas ok: ${partidas} | sinais ${sinais} | tempos ${tempos} | assumidos pelo computador ${fora}`);

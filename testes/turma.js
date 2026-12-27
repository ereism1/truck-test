// Duplas e trios: pontuação, vez, testa, sinais, sigilo das cartas e partidas inteiras do computador.
const M = require('../jogo/motor.js'), A = require('assert');
const c = x => ({ n: +x.slice(0, -1), s: x.at(-1) }), mao = t => t.split(' ').map(c);
function mesa(maos, mano = 0, pts = [0, 0]) {
  const n = maos.length, s = M.novoJogo({ n }); s.mano = s.giro = s.vez = mano; s.pts = pts.slice(); s.par = null;
  s.ativos = Array.from({ length: n }, (_, i) => (mano + i) % n);
  s.maos = maos.map(mao); s.resta = maos.map(mao); s.mesa = [{ lider: mano, cartas: Array(n).fill(null), venc: null }]; return s;
}
const roda = (s, seq) => { const ev = []; for (const [p, t, i] of seq) ev.push(...M.aplicar(s, p, { t, i })); s.ev = ev; return s; };
const pode = (s, p) => M.acoes(s, p).map(a => a.t);
let k = 0; const ig = (a, b, m) => { A.deepStrictEqual(a, b, m); k++; };

/* D: 0 tem 27 (7E... ) 1 tem 33, 2 tem 20, 3 tem 6 */
const D = ['4E 3E 12O', '7C 6C 1P', '10P 11P 3C', '6O 4C 12E'];
ig(roda(mesa(D), [[0, 'envido'], [3, 'quero']]).pts, [0, 2], 'qualquer um do time responde e o maior da mesa leva');
{ const s = roda(mesa(D), [[0, 'envido'], [1, 'quero']]); ig(s.tento.quem, 1); ig(s.ev.filter(e => e.t === 'canta').map(e => [e.p, e.n]), [[0, 27], [1, 33]]); ig(s.ev.filter(e => e.t === 'boas').length, 1); }
ig(roda(mesa(D), [[0, 'truco'], [1, 'envido'], [2, 'naoquero']]).pend.tipo, 'truco', 'truco volta depois do envido');
{ const s = mesa(D); ig(pode(s, 1), []); M.aplicar(s, 0, { t: 'truco' }); ig(M.quemPode(s).sort(), [1, 3]); ig(pode(s, 2), []); M.aplicar(s, 3, { t: 'quero' }); ig(s.quem, 1); ig(s.vez, 0); A(!pode(s, 0).includes('truco')); A(!pode(s, 0).includes('envido')); }
/* empate de envido: quem está mais perto da mão */
ig(roda(mesa(['4C 12P 10O', '7E 6E 1C', '7O 6O 2C', '3C 3P 4O'], 2), [[2, 'envido'], [3, 'quero']]).pts, [2, 0]);
ig(roda(mesa(['4C 12P 10O', '7E 6E 1C', '7O 6O 2C', '3C 3P 4O'], 3), [[3, 'envido'], [0, 'quero']]).pts, [0, 2]);   // ordem 3,0,1,2: o 1 vem antes do 2
/* flores: 3 por flor do mesmo time; contra, soma todas */
const F = ['7E 5E 4E', '1C 2C 3C', '7O 5O 1O', '6P 4C 12E'];
{ const s = roda(mesa(F), [[0, 'flor']]); ig(s.flores, [[0, 2], [1]]); ig(M.quemPode(s), [1]); M.aplicar(s, 1, { t: 'quero' }); ig(s.pts, [9, 0]); ig(s.tento.quem, 0); }
ig(roda(mesa(F), [[0, 'flor'], [1, 'achico']]).pts, [7, 0]);
ig(roda(mesa(F), [[0, 'flor'], [1, 'contraflor'], [2, 'achico']]).pts, [0, 4]);
ig(roda(mesa(['7E 5E 4E', '1C 2P 3C', '7O 5O 1O', '6P 4C 12E']), [[0, 'flor']]).pts, [6, 0]);
/* envido em cima de quem tem flor: a palavra é dele */
{ const s = roda(mesa(['4E 3E 12O', '7C 6C 1P', '10P 11P 3C', '7O 5O 1O']), [[0, 'envido']]); ig(M.quemPode(s), [3]); A(pode(s, 3).includes('flor')); }
{ const s = roda(mesa(['4E 3E 12O', '7C 6C 1P', '10P 11P 3C', '7O 5O 1O']), [[0, 'envido']]); ig(M.visao(s, 0).vezDeles, [1, 3]); ig(M.visao(s, 0).espera, []); A(!JSON.stringify(M.visao(s, 0)).includes('"flores":[')); }
/* vaza: parceiro empatado não parda; adversário empatado parda; empate devolve a vez a quem abriu */
{ const s = roda(mesa(['3C 4E 5E', '4C 4P 5P', '3P 6E 6C', '12E 4O 5O']), [[0, 'carta', 0], [1, 'carta', 0], [2, 'carta', 0], [3, 'carta', 0]]); ig(s.mesa[0].venc, 0); ig(s.vez, 0); }
{ const s = roda(mesa(['3C 4E 5E', '3P 4P 5P', '2C 6E 6C', '12E 4O 5O'], 0), [[0, 'carta', 0], [1, 'carta', 0], [2, 'carta', 0], [3, 'carta', 0]]); ig(s.mesa[0].venc, M.PARDA); ig(s.vez, 0); }
{ const s = roda(mesa(['3C 4E 5E', '4C 4P 5P', '1E 6E 6C', '12E 4O 5O']), [[0, 'carta', 0], [1, 'carta', 0], [2, 'carta', 0], [3, 'carta', 0]]); ig(s.vez, 2, 'quem fez a vaza abre'); }
/* sinais */
{ const s = mesa(D); ig(M.sinaisPossiveis(s, 1).includes('1P'), true); A(!M.sinaisPossiveis(s, 1).includes('1E')); M.sinal(s, 1, '1P'); ig(M.visao(s, 3).sinais[1], [{ k: '1P' }]); ig(M.visao(s, 0).sinais[1], []); A.throws(() => M.sinal(s, 1, '1E')); }
/* testa: mão geral, três testas, mão geral; e nada de testa faltando 6 */
{ const s = M.novoJogo({ n: 6, testa: true }); const v = []; for (let i = 0; i < 9; i++) { v.push(s.par === null ? 'g' : s.par); if (s.par !== null) { ig(s.ativos.length, 2); A(s.ativos[0] % 2 !== s.ativos[1] % 2); ig(s.maos.filter(m => m.length).length, 2); } s.fim = { venc: 0 }; M.novaMao(s); } ig(v, ['g', 0, 1, 2, 'g', 0, 1, 2, 'g']); }
{ const s = M.novoJogo({ n: 6, testa: true }); s.pts = [9, 2]; M.novaMao(s); ig(s.par, null); }

/* sigilo: a visão de cada um nunca carrega carta que ele não viu */
function vaza(s, p) {
  const v = JSON.parse(JSON.stringify(M.visao(s, p))), viu = new Set([...s.maos[p], ...s.mesa.flatMap(x => x.cartas.filter(Boolean)), ...(v.prova?.cartas || [])].map(x => x.n + x.s)), achou = [];
  (function anda(o) { if (o && typeof o === 'object') { if ('n' in o && typeof o.s === 'string') { if (!viu.has(o.n + o.s)) achou.push(o.n + o.s); } Object.values(o).forEach(anda); } })(v); return achou;
}
const perfis = [{ blefe: .15, prudencia: .9, amostras: 40 }, { blefe: .45, prudencia: .5, amostras: 40 }, { blefe: 1, prudencia: .1, amostras: 40 }], bobo = v => v.acoes[Math.floor(Math.random() * v.acoes.length)];
function partida(n, fs, testa) {
  const s = M.novoJogo({ n, testa }); let passos = 0, maos = 1;
  while (s.vencedor === null) {
    if (++passos > 9000) throw Error('laço');
    if (s.fim) { M.novaMao(s); maos++; continue; }
    const q = M.quemPode(s); A(q.length);
    const p = q[Math.floor(Math.random() * q.length)]; A(M.acoes(s, p).length); A(s.ativos.includes(p));
    for (let x = 0; x < n; x++) { const v = vaza(s, x); A(!v.length, `assento ${x} viu ${v}`); if (!q.includes(x)) A(!M.acoes(s, x).length); }
    if (Math.random() < .2) { const l = M.sinaisPossiveis(s, p); if (l.length) M.sinal(s, p, l[0]); }
    M.aplicar(s, p, fs[p % 2](M.visao(s, p))); A(s.pts.every(x => x >= 0 && x <= 15));
    if (Math.random() < .02) A.deepStrictEqual(JSON.parse(JSON.stringify(s)), s);
  }
  return [s.vencedor, maos];
}
console.log('duplas e trios ok:', k, 'conferências');
const ia = i => v => M.pensar(v, perfis[i]);
for (const [n, nome, a, b, q, t] of [[2, 'bobo x bobo', bobo, bobo, 800], [4, 'bobo x bobo', bobo, bobo, 1500], [6, 'bobo x bobo', bobo, bobo, 1500], [6, 'bobo x bobo com testa', bobo, bobo, 1500, true], [4, 'computador x bobo', ia(1), bobo, 80], [6, 'computador x bobo', ia(1), bobo, 60, true], [4, 'amâncio x nico', ia(0), ia(2), 80], [6, 'zulmira x nico', ia(1), ia(2), 40, true]]) {
  let w = 0, m = 0; const t0 = Date.now(); for (let i = 0; i < q; i++) { const [v, x] = partida(n, [a, b], t); w += v === 0; m += x; }
  console.log(`${n} na mesa, ${nome}: ${(100 * w / q).toFixed(0)}% | ${(m / q).toFixed(1)} mãos | ${((Date.now() - t0) / q).toFixed(0)} ms/partida`);
}

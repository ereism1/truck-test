const M = require('../jogo/motor.js'), A = require('assert');
const c = x => ({ n: +x.slice(0, -1), s: x.at(-1) });
const mao = t => t.split(' ').map(c);
function mesa(a, b, mano = 0, pts = [0, 0]) {
  const s = M.novoJogo({ alvo: 24 }); s.mano = mano; s.vez = mano; s.pts = pts.slice();
  s.maos = [mao(a), mao(b)]; s.resta = [mao(a), mao(b)]; s.mesa = [{ lider: mano, cartas: [null, null], venc: null }]; s.ativos = [mano, 1 - mano]; return s;
}
const roda = (s, seq) => { for (const [p, t, i] of seq) M.aplicar(s, p, { t, i }); return s; };
const N = ['1E 6E 4C', '7P 5O 12C'], F = ['7E 6E 5E', '4C 1C 2C'];
const casos = [
  ['envido querido', N, [[0, 'envido'], [1, 'quero']], [2, 0]],
  ['envido corrido', N, [[0, 'envido'], [1, 'naoquero']], [1, 0]],
  ['real querido', N, [[0, 'real'], [1, 'quero']], [3, 0]],
  ['real corrido', N, [[0, 'real'], [1, 'naoquero']], [1, 0]],
  ['envido+real querido', N, [[0, 'envido'], [1, 'real'], [0, 'quero']], [3, 0]],
  ['envido+real corrido', N, [[0, 'envido'], [1, 'real'], [0, 'naoquero']], [0, 2]],
  ['envido+real+falta corrido = 3', N, [[0, 'envido'], [1, 'real'], [0, 'falta'], [1, 'naoquero']], [3, 0]],
  ['truco corrido', N, [[0, 'truco'], [1, 'naoquero']], [1, 0]],
  ['retruco corrido', N, [[0, 'truco'], [1, 'truco'], [0, 'naoquero']], [0, 2]],
  ['vale quatro corrido', N, [[0, 'truco'], [1, 'truco'], [0, 'truco'], [1, 'naoquero']], [3, 0]],
  ['truco, envido primeiro, depois truco corrido', N, [[0, 'truco'], [1, 'envido'], [0, 'quero'], [1, 'naoquero']], [3, 0]],
  ['flor sozinha', [F[0], N[1]], [[0, 'flor']], [3, 0]],
  ['flor anula envido', [N[1], F[0]], [[0, 'envido'], [1, 'flor']], [0, 3]],
  ['flor e flor', F, [[0, 'flor'], [1, 'quero']], [6, 0]],
  ['flor achicada', F, [[0, 'flor'], [1, 'achico']], [4, 0]],
  ['contra-flor querida', F, [[0, 'flor'], [1, 'contraflor'], [0, 'quero']], [6, 0]],
  ['contra-flor achicada', F, [[0, 'flor'], [1, 'contraflor'], [0, 'achico']], [0, 4]],
  ['contra-flor e o resto achicada', F, [[0, 'flor'], [1, 'resto'], [0, 'achico']], [0, 4]],
  ['flor, contra-flor, resto achicada', F, [[0, 'flor'], [1, 'contraflor'], [0, 'resto'], [1, 'achico']], [6, 0]],
];
for (const [nome, m, seq, esp] of casos) A.deepStrictEqual(roda(mesa(...m), seq).pts, esp, nome);
A.deepStrictEqual(roda(mesa(...N, 0, [10, 15]), [[0, 'falta'], [1, 'quero']]).pts, [19, 15], 'falta = o que falta ao da frente');
A.strictEqual(roda(mesa(...F, 0, [0, 10]), [[0, 'flor'], [1, 'resto'], [0, 'quero']]).pts[0], 20);
// empate de envido é da mão
A.deepStrictEqual(roda(mesa('7E 6E 4C', '7C 6C 4O', 1), [[1, 'envido'], [0, 'quero']]).pts, [0, 2]);
// vazas
const P = M.PARDA;
for (const [r, m, w] of [[[P, 1], 0, 1], [[0, P], 1, 0], [[0, 0], 1, 0], [[0, 1], 0, null], [[P, P], 0, null], [[P, P, 1], 0, 1], [[P, P, P], 1, 1], [[1, 0, P], 0, 1], [[0, 1, 1], 0, 1]]) A.strictEqual(M.decide(r, m), w);
// ordem
const ord = mao('1E 1P 7E 7O 3C 2C 1C 12C 11C 10C 7C 6C 5C 4C').map(M.forca);
A.deepStrictEqual(ord, ord.slice().sort((a, b) => b - a)); A.strictEqual(new Set(ord).size, 14);
A.strictEqual(M.pontosEnvido(mao('7E 6E 1C')), 33); A.strictEqual(M.pontosEnvido(mao('12E 11E 1C')), 20); A.strictEqual(M.pontosEnvido(mao('12E 6P 1C')), 6);
console.log('regras ok:', casos.length + 15, 'casos');

const perfis = { amancio: { blefe: .15, prudencia: .9, amostras: 60 }, zulmira: { blefe: .45, prudencia: .5, amostras: 60 }, nico: { blefe: 1, prudencia: .1, amostras: 60 } };
const bobo = v => v.acoes[Math.floor(Math.random() * v.acoes.length)];
function partida(f0, f1) {
  const s = M.novoJogo({}); let k = 0, maos = 1;
  while (s.vencedor === null) {
    if (++k > 5000) throw Error('laço');
    if (s.fim) { M.novaMao(s); maos++; continue; }
    const p = M.quemAge(s), l = M.acoes(s, p); A(l.length);
    M.aplicar(s, p, [f0, f1][p](M.visao(s, p))); A(s.pts.every(x => x >= 0 && x <= 15));
    if (Math.random() < .02) A.deepStrictEqual(JSON.parse(JSON.stringify(s)), s);
  }
  return [s.vencedor, maos];
}
const ia = n => v => M.pensar(v, perfis[n]);
for (const [a, b, q] of [['bobo', 'bobo', 3000], ['amancio', 'bobo', 150], ['zulmira', 'bobo', 150], ['nico', 'bobo', 150], ['amancio', 'zulmira', 300], ['zulmira', 'nico', 300], ['amancio', 'nico', 300]]) {
  let w = 0, m = 0; const t = Date.now(), f = x => x === 'bobo' ? bobo : ia(x);
  for (let i = 0; i < q; i++) { const [v, n] = partida(f(a), f(b)); w += v === 0; m += n; }
  console.log(`${a} x ${b}: ${a} vence ${(100 * w / q).toFixed(0)}% | ${(m / q).toFixed(1)} mãos/partida | ${((Date.now() - t) / q).toFixed(0)} ms/partida`);
}

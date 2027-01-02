// Humor: cada um reage do seu jeito, o blefe é contado direito e nunca vaza antes da hora.
globalThis.Motor = require('../jogo/motor.js'); globalThis.Humor = require('../jogo/humor.js');
const M = Motor, H = Humor, P = require('../jogo/prosa.js'), T = require('../jogo/partida.js'), A = require('assert'), R = Object.keys(T.PERFIL); let k = 0; const ok = (c, m) => { A(c, m); k++; };
/* toda fala existe pra todo mundo, com e sem palavrão, e ninguém repete a do outro */
const base = Object.keys(P.FALAS.amancio), vista = new Map();
for (const r of R) for (const c of base) { ok(P.FALAS[r][c]?.some(t => t[0] !== '*'), `${r} sem ${c}`); for (const t of P.FALAS[r][c]) { ok(t.length <= 95, 'comprida: ' + t); ok(!P.barra(t), 'barrada: ' + t); const d = vista.get(t); ok(!d || d === r, `repetida: ${t}`); vista.set(t, r); } }
for (const [, , l] of P.RECADOS) for (const t of l) ok(!P.barra(P.genero(t, false)), t);
/* o que se fala */
const fala = (r, ...l) => { const h = H.novo(); for (const t of l) H.sente(h, r, P.tom(t), t); return h; };
ok(fala('nico', 'Vai se foder!').raiva > 2 * fala('lauro', 'Vai se foder!').raiva, 'pavio do Nico'); ok(fala('zulmira', 'Ladrona!').raiva > fala('zulmira', 'Vai cagar!').raiva, 'ladra pega na Zulmira');
ok(fala('nena', 'Puta que pariu!').raiva > fala('amancio', 'Puta que pariu!').raiva, 'palavrão pega na Vó'); ok(fala('bento', 'Tu joga muito!').mimo > fala('lauro', 'Tu joga muito!').mimo * 2, 'aplauso pega no Bento');
for (const t of ['Me caiu os butiá do bolso!', 'Mas que barbaridade!', 'Bem capaz!', 'Não tá morto quem peleia!', 'Tô mais firme que palanque em banhado!']) A.strictEqual(P.tom(t).v, 0, t); for (const t of ['Te aquieta, guaipeca!', 'Tá mais perdido que cusco em procissão!', 'Abriu do pala!']) A.strictEqual(P.tom(t).v, -1, t);
/* quanto cada um guarda depois de três mãos */
const sobra = r => { const h = { ...H.novo(), raiva: 1 }; for (let i = 0; i < 3; i++) H.esfria(h, r); return h.raiva; }; ok(sobra('lauro') > .75 && sobra('nico') < .1, 'memória');
/* partidas inteiras: a marca do blefe é verdadeira, não sai na visão e o Humor muda sozinho */
let graças = {}, viradas = {}, escapou = 0; const n0 = Date.now();
for (let i = 0; i < 160 || (i < 1600 && !escapou); i++) {      // entregar blefe é raro: joga mais se ainda não saiu
  const n = [2, 4, 6][i % 3], gente = Array.from({ length: n }, (_, p) => (p ? { tipo: 'bot', rival: R[(p + i) % 6] } : { tipo: 'pessoa', id: 'eu', nome: 'Tu' })); let m = T.nova({ gente }); m.graca = true; for (const p in m.humor) if (i % 2) m.humor[p].mimo = .9;
  for (let g = 0; m.s.vencedor === null; g++) {
    A(g < 4000); m = JSON.parse(JSON.stringify(m)); if (m.s.fim) { T.proxima(m); A.strictEqual(m.blefes.length, 0); continue; }
    const antes = m.blefes.length; let x; if (T.vezDoBot(m)) x = T.botJoga(m, Math.random, 30); else { const l = M.acoes(m.s, 0); x = T.pessoaJoga(m, 0, l[Math.floor(Math.random() * l.length)]); }
    const v = JSON.stringify(T.visao(m, 0)); ok(!/blefe|"sem"|graca|moral/.test(v), 'vazou na visão'); if (x.escapa) { escapou++; ok(m.blefes.length > antes && x.t === 'truco', 'só entrega blefe de verdade'); }
    for (const z of x.graca) { graças[z.k] = (graças[z.k] || 0) + 1; const mano = m.s.fim; if (z.k === 'blefe_pego') ok(mano.venc !== z.p % 2, 'pego perde'); if (z.k === 'blefe_deu') ok(mano.venc === z.p % 2, 'colou ganha'); if (z.p === 0) ok(!z.calado && z.k === 'blefe_pego', 'graça da pessoa: ' + z.k); }
    for (const q in x.virou) viradas[x.virou[q]] = (viradas[x.virou[q]] || 0) + 1;
  }
}
for (const g of ['blefe_pego', 'blefe_deu', 'blefe_envido', 'susto']) ok(graças[g], 'nunca saiu ' + g); ok(viradas.alto && viradas.baixo, 'humor não virou'); ok(escapou, 'nunca entregou blefe');
/* sem P.graca (servidor do online), nada disso sai no lance */
{ let m = T.nova({ gente: [{ tipo: 'pessoa', id: 'a', nome: 'A' }, { tipo: 'bot', rival: 'nico' }] }); for (let i = 0; i < 400 && m.s.vencedor === null; i++) { if (m.s.fim) { T.proxima(m); continue; } const x = T.vezDoBot(m) ? T.botJoga(m, Math.random, 20) : T.pessoaJoga(m, 0, M.acoes(m.s, 0)[0]); ok(!('graca' in x) && !('escapa' in x) && !('virou' in x)); } }
console.log(`humor ok: ${k} conferências | graças`, graças, '| viradas', viradas, '| entregou o blefe', escapou);
/* tabela do efeito, com N partidas por linha: node testes/humor.js 400 */
const N = +process.argv[2] || 0; if (N) {
  const E = { normal: {}, brabo: { raiva: .85 }, elogiado: { mimo: .85 }, 'nas nuvens': { moral: .8 }, 'no chão': { moral: -.8 } }, eu = { blefe: .4, prudencia: .4, amostras: 50 };
  for (const r in T.PERFIL) for (const e in E) {
    const q = H.perfil({ ...T.PERFIL[r], amostras: 50 }, { ...H.novo(), ...E[e] }, r); let w = 0, tr = 0, vez = 0, cor = 0, resp = 0, bl = 0;
    for (let i = 0; i < N; i++) { const s = M.novoJogo({}); while (s.vencedor === null) { if (s.fim) { M.novaMao(s); continue; } const p = M.quemAge(s), v = M.visao(s, p), a = M.pensar(v, p ? q : eu); if (p) { if (s.pend?.tipo === 'truco') { resp++; cor += a.t === 'naoquero'; } else if (!s.pend && v.acoes.some(x => x.t === 'truco')) { vez++; tr += a.t === 'truco'; bl += a.t === 'truco' && !!a.sem; } } M.aplicar(s, p, a); } w += s.vencedor === 1; }
    console.log(r.padEnd(8), e.padEnd(11), `vence ${(100 * w / N).toFixed(0)}% | corre do truco ${(100 * cor / resp).toFixed(0)}% | pede truco ${(100 * tr / vez).toFixed(0)}%, sem carta ${(100 * bl / Math.max(1, tr)).toFixed(0)}%`);
  }
}

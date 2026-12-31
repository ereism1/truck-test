/* o "hm" certo pra cada tipo de frase */
const P = require('../jogo/prosa.js'); let n = 0; const ok = (a, m) => { n++; if (!a) { console.error('FALHOU', m); process.exit(1); } };
const e = (t, k) => ok(P.jeito(t).k === k, `${t} -> ${P.jeito(t).k}, esperado ${k}`), c = { bravo: 0, ironia: 0, normal: 0 };
for (const r in P.FALAS) for (const k in P.FALAS[r]) for (const f of P.FALAS[r][k]) { const t = P.genero(f, false).replace(/^\*/, ''), j = P.jeito(t).k; c[j]++; if (f[0] === '*') e(t, 'bravo'); else ok(j !== 'bravo', 'limpa e brabo: ' + t); }
for (const [nome, sujo, l] of P.RECADOS) for (const f of l) for (const fem of [false, true]) e(P.genero(f, fem), sujo ? 'bravo' : nome === 'Na boa' ? 'normal' : 'ironia');
for (const t of ['bem jogado', 'tu joga muito', 'valeu, parceiro', 'vou pensar', 'oi']) e(t, 'normal');
for (const t of ['puta que pariu', 'vai se foder', 'que merda']) e(t, 'bravo');
for (const t of ['mais perdido que cusco em mudança', 'mas que barbaridade', 'tá com medo?']) e(t, 'ironia');
ok(P.jeito('Filho da puta!').peso > P.jeito('Que carta de merda!').peso, 'pesado pesa mais');
console.log('hm ok:', n, 'conferências |', c);

// Ordem escrita à mão, separada do motor (regulamento MTG-RS 2024), da maior pra menor.
const M = require('../jogo/motor.js');
const ORDEM = ['1E', '1P', '7E', '7O', '3E 3P 3O 3C', '2E 2P 2O 2C', '1O 1C', '12E 12P 12O 12C', '11E 11P 11O 11C', '10E 10P 10O 10C', '7C 7P', '6E 6P 6O 6C', '5E 5P 5O 5C', '4E 4P 4O 4C'].map(l => l.split(' '));
const c = x => ({ n: +x.slice(0, -1), s: x.at(-1) }), pos = x => ORDEM.findIndex(l => l.includes(x));
const todas = ORDEM.flat(); let duelos = 0, erros = [];
for (const a of todas) for (const b of todas) if (a !== b) {
  const s = M.novoJogo({ flor: false }); s.mano = s.vez = 0; s.ativos = [0, 1]; s.maos = [[c(a)], [c(b)]]; s.resta = [[c(a)], [c(b)]]; s.mesa = [{ lider: 0, cartas: [null, null], venc: null }];
  M.aplicar(s, 0, { t: 'carta', i: 0 }); M.aplicar(s, 1, { t: 'carta', i: 0 });
  const esp = pos(a) < pos(b) ? 0 : pos(a) > pos(b) ? 1 : -1; duelos++; if (s.mesa[0].venc !== esp) erros.push(a + 'x' + b);
}
console.log(todas.length, 'cartas |', duelos, 'duelos jogados no motor | erros:', erros.length, erros.slice(0, 5));
for (const sete of ['7C', '7P']) console.log(sete, 'perde de:', todas.filter(x => M.forca(c(x)) > M.forca(c(sete))).join(' '), '\n   ganha de:', todas.filter(x => M.forca(c(x)) < M.forca(c(sete))).join(' '));

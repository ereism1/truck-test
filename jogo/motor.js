/* Motor do Truco Gaudério (truco cego), mano a mano.
   Não conhece tela nenhuma: só regras, pontuação e a cabeça dos adversários.
   Pontuação conforme o Regulamento de Esportes Campeiros do MTG-RS (2024); a partida aqui é de 15 tentos.
   Naipes: E espadas, P paus, O ouros, C copas. Jogadores: 0 (você) e 1. */
const Motor = (() => {
  const NAIPES = ['E', 'P', 'O', 'C'];
  const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const PARDA = -1;

  const baralho = () => NAIPES.flatMap(s => NUMEROS.map(n => ({ n, s })));
  const mesma = (a, b) => a.n === b.n && a.s === b.s;

  function forca({ n, s }) {
    if (n === 1 && s === 'E') return 14;
    if (n === 1 && s === 'P') return 13;
    if (n === 7 && s === 'E') return 12;
    if (n === 7 && s === 'O') return 11;
    return { 3: 10, 2: 9, 1: 8, 12: 7, 11: 6, 10: 5, 7: 4, 6: 3, 5: 2, 4: 1 }[n];
  }

  const branca = c => (c.n > 7 ? 0 : c.n);
  const ehFlor = m => m.length === 3 && m[0].s === m[1].s && m[1].s === m[2].s;
  const pontosFlor = m => 20 + m.reduce((t, c) => t + branca(c), 0);

  function pontosEnvido(m) {
    let melhor = Math.max(...m.map(branca));
    for (let i = 0; i < m.length; i++)
      for (let j = i + 1; j < m.length; j++)
        if (m[i].s === m[j].s) melhor = Math.max(melhor, 20 + branca(m[i]) + branca(m[j]));
    return melhor;
  }

  /* só as cartas que fazem os pontos: o par do mesmo naipe, ou a branca mais alta se não há par; na flor, as três */
  function cartasDosPontos(m, flor) {
    if (flor && ehFlor(m)) return m.slice();
    const n = pontosEnvido(m);
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) if (m[i].s === m[j].s && 20 + branca(m[i]) + branca(m[j]) === n) return [m[i], m[j]];
    return [m.find(c => branca(c) === n)];
  }

  /* Quem levou a volta, dado o resultado das vazas. null = ainda não decidiu. */
  function decide(r, mano) {
    if (r.length < 2) return null;
    const [a, b, c] = r;
    if (r.length === 2) {
      if (a === PARDA) return b === PARDA ? null : b;
      if (b === PARDA || a === b) return a;
      return null;
    }
    if (c !== PARDA) return c;
    return a === PARDA ? mano : a;
  }

  /* ---------- partida ---------- */
  const novoJogo = ({ alvo = 15, flor = true } = {}, rng = Math.random) => {
    const s = { alvo, flor, pts: [0, 0], mano: rng() < 0.5 ? 0 : 1, volta: 0, vencedor: null };
    novaMao(s, rng, true);
    return s;
  };

  function novaMao(s, rng = Math.random, primeira = false) {
    const b = baralho();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    if (!primeira) s.mano = 1 - s.mano;
    s.volta++;
    s.maos = [b.slice(0, 3), b.slice(3, 6)];
    s.resta = [s.maos[0].slice(), s.maos[1].slice()];
    s.mesa = [{ lider: s.mano, cartas: [null, null], venc: null }];
    s.vez = s.mano;
    s.nivel = 1;          // quanto vale o truco agora
    s.quem = null;        // quem tem o "quero" (só ele pode aumentar)
    s.pend = null;        // canto esperando resposta
    s.susp = null;        // truco parado enquanto se resolve envido/flor
    s.tento = null;       // {tipo, venc} depois que envido ou flor fechou
    s.declarou = [null, null];
    s.cantouFlor = [false, false];
    s.resumo = [];
    s.fim = null;
    return s;
  }

  const falta = s => s.alvo - Math.max(...s.pts);
  const valorEnvido = (s, cadeia) => cadeia.includes('falta')
    ? falta(s)
    : cadeia.reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
  const recusaEnvido = cadeia => cadeia.length === 1
    ? 1
    : cadeia.slice(0, -1).reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
  const recusaFlor = cadeia => (cadeia.length === 3 ? 6 : 4);

  const quemAge = s => (s.fim ? null : s.pend ? 1 - s.pend.de : s.vez);
  const naPrimeira = (s, p) => s.mesa.length === 1 && s.mesa[0].cartas[p] === null;
  const temFlor = (s, p) => s.flor && ehFlor(s.maos[p]);

  function acoes(s, p) {
    if (quemAge(s) !== p) return [];
    const sobe = ultimo => ['envido', 'real', 'falta'].slice(['envido', 'real', 'falta'].indexOf(ultimo) + 1);
    const cantos = () => {
      if (s.tento || !naPrimeira(s, p)) return [];
      if (temFlor(s, p)) return ['flor'];
      return s.nivel === 1 ? ['envido', 'real', 'falta'] : [];
    };
    let l;
    if (s.pend?.tipo === 'envido')
      l = temFlor(s, p) ? ['flor', 'naoquero'] : ['quero', 'naoquero', ...sobe(s.pend.cadeia.at(-1))];
    else if (s.pend?.tipo === 'flor') {
      const u = s.pend.cadeia.at(-1);
      l = ['quero', 'achico'];
      if (u === 'flor') l.push('contraflor');
      if (u !== 'resto') l.push('resto');
    } else if (s.pend?.tipo === 'truco') {
      l = ['quero', 'naoquero'];
      if (s.pend.para < 4) l.push('truco');
      l.push(...cantos());
    } else {
      l = cantos();
      if (s.nivel < 4 && (s.quem === null || s.quem === p)) l.push('truco');
      l.push('baralho');
      return [...s.resta[p].map((_, i) => ({ t: 'carta', i })), ...l.map(t => ({ t }))];
    }
    return l.map(t => ({ t }));
  }

  function marca(s, p, n, motivo, ev) {
    if (s.vencedor !== null) return;
    s.pts[p] = Math.min(s.alvo, s.pts[p] + n);
    s.resumo.push({ p, n, motivo });
    ev.push({ t: 'pontos', p, n, motivo });
    if (s.pts[p] >= s.alvo) { s.vencedor = p; s.fim = { venc: p }; ev.push({ t: 'fimJogo', p }); }
  }

  function fechaMao(s, p, motivo, ev) {
    marca(s, p, s.nivel, motivo, ev);
    if (!s.fim) { s.fim = { venc: p }; ev.push({ t: 'fimMao', p }); }
  }

  function fechaTento(s, tipo, venc, n, motivo, ev) {
    s.tento = { tipo, venc };
    s.pend = s.susp;
    s.susp = null;
    marca(s, venc, n, motivo, ev);
  }

  /* Mão canta primeiro; o outro só diz o número se for maior. Empate é da mão. */
  function compara(s, f, ev) {
    const m = s.mano, o = 1 - m, a = f(s.maos[m]), b = f(s.maos[o]);
    ev.push({ t: 'canta', p: m, n: a });
    s.declarou[m] = { igual: a };
    if (b > a) { ev.push({ t: 'canta', p: o, n: b }); s.declarou[o] = { igual: b }; return o; }
    ev.push({ t: 'boas', p: o });
    s.declarou[o] = { ate: a };
    return m;
  }

  function aplicar(s, p, a) {
    if (!acoes(s, p).some(x => x.t === a.t && (a.t !== 'carta' || x.i === a.i)))
      throw new Error('Jogada inválida: ' + a.t);
    const ev = [], o = 1 - p, pend = s.pend;

    if (a.t === 'carta') {
      const c = s.resta[p].splice(a.i, 1)[0], v = s.mesa.at(-1);
      v.cartas[p] = c;
      ev.push({ t: 'carta', p, c });
      if (v.cartas[o] === null) { s.vez = o; return ev; }
      const d = forca(v.cartas[0]) - forca(v.cartas[1]);
      v.venc = d > 0 ? 0 : d < 0 ? 1 : PARDA;
      ev.push({ t: 'vaza', venc: v.venc });
      const g = decide(s.mesa.map(x => x.venc), s.mano);
      if (g !== null) { fechaMao(s, g, 'truco', ev); return ev; }
      s.vez = v.venc === PARDA ? v.lider : v.venc;
      s.mesa.push({ lider: s.vez, cartas: [null, null], venc: null });
      return ev;
    }

    ev.push({ t: a.t, p, nivel: s.nivel, sobre: pend?.tipo, cadeia: pend?.cadeia });

    if (['envido', 'real', 'falta'].includes(a.t)) {
      if (pend?.tipo === 'truco') s.susp = pend;
      s.pend = { tipo: 'envido', de: p, cadeia: [...(pend?.tipo === 'envido' ? pend.cadeia : []), a.t] };
    } else if (a.t === 'flor') {
      if (pend?.tipo === 'truco') s.susp = pend;
      s.pend = null;
      s.cantouFlor[p] = true;
      if (temFlor(s, o) && naPrimeira(s, o)) s.pend = { tipo: 'flor', de: p, cadeia: ['flor'] };
      else fechaTento(s, 'flor', p, 3, 'flor', ev);
    } else if (a.t === 'contraflor' || a.t === 'resto') {
      s.cantouFlor[p] = true;
      s.pend = { tipo: 'flor', de: p, cadeia: [...pend.cadeia, a.t] };
    } else if (a.t === 'achico') {
      s.cantouFlor[p] = true;
      fechaTento(s, 'flor', o, recusaFlor(pend.cadeia), 'flor', ev);
    } else if (a.t === 'truco') {
      if (pend) s.nivel = pend.para;       // "quero" embutido no aumento
      s.pend = { tipo: 'truco', de: p, para: s.nivel + 1 };
    } else if (a.t === 'quero') {
      if (pend.tipo === 'truco') { s.nivel = pend.para; s.quem = p; s.pend = null; }
      else if (pend.tipo === 'envido') {
        const n = valorEnvido(s, pend.cadeia);
        fechaTento(s, 'envido', compara(s, pontosEnvido, ev), n, 'envido', ev);
      } else {
        s.cantouFlor[p] = true;
        const n = 6 + (pend.cadeia.includes('resto') ? falta(s) : 0);
        fechaTento(s, 'flor', compara(s, pontosFlor, ev), n, 'flor', ev);
      }
    } else if (a.t === 'naoquero') {
      if (pend.tipo === 'truco') { s.pend = null; fechaMao(s, o, 'correu', ev); }
      else fechaTento(s, 'envido', o, recusaEnvido(pend.cadeia), 'envido não querido', ev);
    } else if (a.t === 'baralho') fechaMao(s, o, 'correu', ev);
    return ev;
  }

  /* ---------- adversários ----------
     Só recebem a visão deles: as próprias cartas, a mesa e o que foi dito. */
  const visao = (s, p) => ({
    p, mao: s.resta[p].slice(), orig: s.maos[p].slice(),
    jogadasOp: s.mesa.map(v => v.cartas[1 - p]).filter(Boolean),
    nOp: s.resta[1 - p].length,
    mesa: s.mesa.map(v => ({ lider: v.lider, cartas: v.cartas.slice(), venc: v.venc })),
    pts: s.pts.slice(), alvo: s.alvo, flor: s.flor, nivel: s.nivel, quem: s.quem, mano: s.mano,
    vez: s.vez, pend: s.pend, tento: s.tento,
    declarouOp: s.declarou[1 - p], florOp: s.cantouFlor[1 - p], acoes: acoes(s, p)
  });

  function sorteios(v, qtd, rng) {
    const vistas = [...v.orig, ...v.jogadasOp];
    const resto = baralho().filter(c => !vistas.some(x => mesma(x, c)));
    const boas = [], quaisquer = [];
    for (let t = 0; t < 5000 && boas.length < qtd; t++) {
      for (let i = 0; i < v.nOp; i++) {
        const j = i + Math.floor(rng() * (resto.length - i));
        [resto[i], resto[j]] = [resto[j], resto[i]];
      }
      const m = resto.slice(0, v.nOp), toda = [...v.jogadasOp, ...m];
      if (quaisquer.length < qtd) quaisquer.push({ m, toda });
      if (v.flor && ehFlor(toda) !== v.florOp && (v.florOp || v.jogadasOp.length)) continue;
      if (v.declarouOp) {
        const n = v.florOp ? pontosFlor(toda) : pontosEnvido(toda);
        if (v.declarouOp.igual !== undefined ? n !== v.declarouOp.igual : n > v.declarouOp.ate) continue;
      }
      boas.push({ m, toda });
    }
    return boas.length > 5 ? boas : quaisquer;
  }

  /* Vencedor da volta com os dois jogando certo, de cartas abertas. */
  function simula(h, t, lead, res, mano) {
    for (let i = 0; i < h[t].length; i++) if (joga(h, t, i, lead, res, mano) === t) return t;
    return 1 - t;
  }
  function joga(h, t, i, lead, res, mano) {
    const f = h[t][i], h2 = [h[0], h[1]];
    h2[t] = h[t].filter((_, k) => k !== i);
    if (!lead) return simula(h2, 1 - t, { p: t, f }, res, mano);
    const r = f === lead.f ? PARDA : f > lead.f ? t : lead.p, res2 = [...res, r], d = decide(res2, mano);
    return d !== null ? d : simula(h2, r === PARDA ? lead.p : r, null, res2, mano);
  }

  /* perfil: blefe 0..1, prudencia 0..1, amostras; impeto e erro vêm do humor (0 = normal) */
  function pensar(v, perfil, rng = Math.random) {
    const { p } = v, o = 1 - p, pode = t => v.acoes.some(a => a.t === t), imp = perfil.impeto || 0;
    const am = sorteios(v, perfil.amostras, rng), acaso = x => rng() < x;
    const res = v.mesa.map(x => x.venc).filter(x => x !== null);
    const atual = v.mesa.at(-1), lc = atual.cartas[atual.lider];
    const lead = lc ? { p: atual.lider, f: forca(lc) } : null;
    const meu = v.mao.map(forca);
    const maos = m => (p === 0 ? [meu, m.map(forca)] : [m.map(forca), meu]);
    const faltaMeu = v.alvo - v.pts[p], faltaDele = v.alvo - v.pts[o];

    const chance = () => am.filter(x => simula(maos(x.m), v.vez, lead, res, v.mano) === p).length / am.length;
    const e = pontosEnvido(v.orig);
    const chanceEnvido = () => am.filter(x => {
      const b = pontosEnvido(x.toda); return e > b || (e === b && v.mano === p);
    }).length / am.length;

    /* flor */
    if (pode('flor')) return { t: 'flor' };
    if (v.pend?.tipo === 'flor') {
      const f = pontosFlor(v.orig) + (v.mano === p ? 1 : 0) - perfil.prudencia * 2, u = v.pend.cadeia.at(-1);
      if (recusaFlor(v.pend.cadeia) >= faltaDele) return { t: 'quero' };
      if (u === 'flor') return { t: f >= 35 ? 'resto' : f >= 31 ? 'contraflor' : f >= 25 ? 'quero' : 'achico' };
      if (u === 'contraflor') return { t: f >= 35 ? 'resto' : f >= 28 ? 'quero' : 'achico' };
      return { t: f >= 33 ? 'quero' : 'achico' };
    }

    /* resposta a envido */
    if (v.pend?.tipo === 'envido') {
      const cad = v.pend.cadeia, nega = recusaEnvido(cad);
      const vale = cad.includes('falta') ? v.alvo - Math.max(...v.pts) : cad.reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
      const q = chanceEnvido() - 0.1 - 0.1 * perfil.prudencia - 0.05 * (cad.length - 1) - (cad.at(-1) === 'falta' ? 0.08 : 0) + 0.14 * imp;
      if (nega >= faltaDele) return { t: pode('falta') ? 'falta' : 'quero' };
      if (q > 0.78 && pode('falta') && acaso(0.35)) return { t: 'falta' };
      if (q > 0.62 && pode('real') && acaso(0.7)) return { t: 'real' };
      if (pode('real') && acaso(perfil.blefe * 0.12)) return { t: 'real' };
      return { t: q > (1 - nega / vale) / 2 + 0.05 ? 'quero' : 'naoquero' };
    }

    /* cantar envido, na vez ou antes de responder o truco */
    if (pode('envido')) {
      const q = chanceEnvido();
      if (faltaDele <= 2 && q > 0.4 && acaso(0.7)) return { t: 'falta' };
      if (q > 0.93 && acaso(0.25)) return { t: 'falta' };
      if (q > 0.8 && acaso(0.45)) return { t: 'real' };
      if (q > 0.55 + 0.1 * perfil.prudencia - 0.1 * imp && acaso(0.8 + 0.3 * Math.min(0, imp))) return { t: 'envido' };
      if (acaso(perfil.blefe * 0.16)) return { t: acaso(0.25) ? 'real' : 'envido' };
    }

    /* resposta a truco */
    if (v.pend?.tipo === 'truco') {
      const L = v.nivel, c = chance(), q = c - 0.06 - 0.1 * perfil.prudencia + 0.17 * imp;
      if (L >= faltaDele) return { t: pode('truco') ? 'truco' : 'quero' };
      if (pode('truco') && v.pend.para < faltaMeu) {
        if (q > 0.72 && acaso(0.75)) return { t: 'truco' };
        if (c > 0.02 && acaso(perfil.blefe * 0.12)) return { t: 'truco' };
      }
      return { t: q > (1 - L / (L + 1)) / 2 + 0.04 ? 'quero' : 'naoquero' };
    }

    /* na vez: pedir truco, largar ou jogar carta */
    const opcoes = v.mao.map((_, i) => ({
      i, f: meu[i], q: am.filter(x => joga(maos(x.m), p, i, lead, res, v.mano) === p).length / am.length
    }));
    const topo = Math.max(...opcoes.map(x => x.q));
    if (pode('truco') && v.nivel < faltaMeu) {
      const cedo = v.mesa.length === 1 ? 0.45 : 0.85;
      if (topo > 0.64 + 0.08 * perfil.prudencia - 0.13 * imp && acaso(cedo * (1 + 0.5 * imp))) return { t: 'truco' };
      if (topo < 0.4 && acaso(perfil.blefe * (v.mesa.length === 1 ? 0.1 : 0.3))) return { t: 'truco' };
    }
    if (topo === 0 && v.mesa.length === 3 && v.nivel < faltaDele && acaso(0.6)) return { t: 'baralho' };
    if (acaso(perfil.erro || 0)) return { t: 'carta', i: Math.floor(rng() * opcoes.length) };
    const boas = opcoes.filter(x => x.q >= topo - 0.025).sort((a, b) => a.f - b.f);
    return { t: 'carta', i: boas[0].i };
  }

  /* chance de levar a volta e o envido, vista só com as próprias cartas */
  function chances(v, rng = Math.random) {
    const { p } = v, am = sorteios(v, 300, rng), at = v.mesa.at(-1), lc = at.cartas[at.lider], meu = v.mao.map(forca), e = pontosEnvido(v.orig);
    const res = v.mesa.map(x => x.venc).filter(x => x !== null), lead = lc ? { p: at.lider, f: forca(lc) } : null, conta = fn => am.filter(fn).length / am.length;
    return {
      volta: conta(x => simula(p === 0 ? [meu, x.m.map(forca)] : [x.m.map(forca), meu], v.vez, lead, res, v.mano) === p),
      envido: conta(x => { const b = pontosEnvido(x.toda); return e > b || (e === b && v.mano === p); })
    };
  }
  const posicao = c => 15 - forca(c);     // 1 = a mais forte, 14 = a mais fraca

  return { baralho, cartasDosPontos, chances, posicao, forca, ehFlor, pontosFlor, pontosEnvido, decide, novoJogo, novaMao, acoes, aplicar, quemAge, temFlor, visao, pensar, falta, valorEnvido, PARDA };
})();
if (typeof module !== 'undefined') module.exports = Motor;

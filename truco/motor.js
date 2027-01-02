/* Motor do truco gaúcho (truco cego): mano a mano, duplas e trios.
   Não conhece tela nem rede: só regras, pontuação e a cabeça dos jogadores do computador.
   O mesmo arquivo roda no celular, no navegador e no servidor do online.
   Pontuação conforme o Regulamento de Esportes Campeiros do MTG-RS (2024), menos o real envido em cima do envido, que aqui vale 3; a partida é de 15 tentos.
   Naipes: E espadas, P paus, O ouros, C copas.
   Assentos 0..n-1 em volta da mesa; pares jogam contra ímpares (time = assento % 2). */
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

  /* Quem levou a volta, dado o time que fez cada vaza. null = ainda não decidiu. */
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
  const time = p => p % 2;
  const novoJogo = ({ n = 2, alvo = 15, flor = true, testa = false } = {}, rng = Math.random) => {
    if (![2, 4, 6].includes(n)) throw new Error('Mesa de 2, 4 ou 6');
    const s = { n, alvo, flor, testa: testa && n === 6, pts: [0, 0], giro: Math.floor(rng() * n) % n, mano: 0, volta: 0, vencedor: null, par: null };
    novaMao(s, rng, true);
    return s;
  };

  /* Trios alternam mão geral com a testa (cada um contra o seu oposto, três mãos seguidas),
     até alguém ficar a 6 tentos do fim: daí em diante só mão geral. */
  function novaMao(s, rng = Math.random, primeira = false) {
    const b = baralho();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    const eraTesta = s.par !== null;
    if (eraTesta && s.par < 2) s.par++;
    else {
      if (!primeira) s.giro = (s.giro + 1) % s.n;
      s.par = s.testa && !primeira && !eraTesta && s.alvo - Math.max(...s.pts) > 6 ? 0 : null;
    }
    const base = s.par === null ? s.giro : (s.giro + s.par) % s.n;
    s.ativos = s.par === null ? Array.from({ length: s.n }, (_, i) => (base + i) % s.n) : [base, (base + 3) % s.n];
    s.mano = base;
    s.volta++;
    s.maos = Array.from({ length: s.n }, () => []);
    s.ativos.forEach((p, i) => { s.maos[p] = b.slice(i * 3, i * 3 + 3); });
    s.resta = s.maos.map(m => m.slice());
    s.mesa = [vazaNova(s, s.mano)];
    s.vez = s.mano;
    s.nivel = 1;          // quanto vale o truco agora
    s.quem = null;        // time que tem o "quero" (só ele pode aumentar)
    s.pend = null;        // canto esperando resposta
    s.susp = null;        // truco parado enquanto se resolve envido/flor
    s.tento = null;       // {tipo, venc (time), quem (assento)} depois que envido ou flor fechou
    s.flores = null;      // assentos com flor cantada, por time
    s.declarou = Array(s.n).fill(null);
    s.cantouFlor = Array(s.n).fill(false);
    s.sinais = Array.from({ length: s.n }, () => []);
    s.resumo = [];
    s.fim = null;
    return s;
  }
  const vazaNova = (s, lider) => ({ lider, cartas: Array(s.n).fill(null), venc: null });

  const falta = s => s.alvo - Math.max(...s.pts);
  /* o real envido não soma com o envido: vale 3 sozinho ou em cima dele */
  const semFalta = cadeia => cadeia.includes('real') ? 3 : 2;
  const valorEnvido = (s, cadeia) => cadeia.includes('falta') ? falta(s) : semFalta(cadeia);
  const recusaEnvido = cadeia => cadeia.length === 1 ? 1 : semFalta(cadeia.slice(0, -1));
  /* f = flores cantadas por time; w = time que leva. Uma contra uma: 6 querida, 4 ou 6 achicada. */
  const totalFlor = f => 3 * (f[0].length + f[1].length);
  const recusaFlor = (cadeia, f, w) => (cadeia.length === 3 ? totalFlor(f) : 3 * f[w].length + 1);

  const seguinte = (s, p) => s.ativos[(s.ativos.indexOf(p) + 1) % s.ativos.length];
  const naPrimeira = (s, p) => s.ativos.includes(p) && s.mesa.length === 1 && s.mesa[0].cartas[p] === null;
  const temFlor = (s, p) => s.flor && ehFlor(s.maos[p]);
  const podeFlor = (s, p) => !s.tento && temFlor(s, p) && naPrimeira(s, p);

  /* Quem pode agir agora. Num canto pendente, qualquer um do time desafiado responde, e o primeiro vale pelo time;
     se alguém ali tem flor contra um envido, a palavra é dele. */
  function quemPode(s) {
    if (s.fim) return [];
    if (!s.pend) return [s.vez];
    const adv = s.ativos.filter(p => time(p) !== time(s.pend.de));
    if (s.pend.tipo === 'flor') return adv.filter(p => s.flores[time(p)].includes(p));
    if (s.pend.tipo === 'envido') { const f = adv.filter(p => podeFlor(s, p)); if (f.length) return f; }
    return adv;
  }
  const quemAge = s => quemPode(s)[0] ?? null;

  function acoes(s, p) {
    if (!quemPode(s).includes(p)) return [];
    const ESC = ['envido', 'real', 'falta'], sobe = ultimo => ESC.slice(ESC.indexOf(ultimo) + 1);
    const cantos = () => {
      if (s.tento || !naPrimeira(s, p)) return [];
      if (temFlor(s, p)) return ['flor'];
      return s.nivel === 1 ? ESC : [];
    };
    let l;
    if (s.pend?.tipo === 'envido')
      l = podeFlor(s, p) ? ['flor', 'naoquero'] : ['quero', 'naoquero', ...sobe(s.pend.cadeia.at(-1))];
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
      l = [...cantos()];
      if (s.nivel < 4 && (s.quem === null || s.quem === time(p))) l.push('truco');
      if (s.ativos.length === 2) l.push('baralho');      // em time ninguém larga a mão pelos outros
      return [...s.resta[p].map((_, i) => ({ t: 'carta', i })), ...l.map(t => ({ t }))];
    }
    return l.map(t => ({ t }));
  }

  function marca(s, w, n, motivo, ev) {
    if (s.vencedor !== null) return;
    s.pts[w] = Math.min(s.alvo, s.pts[w] + n);
    s.resumo.push({ p: w, n, motivo });
    ev.push({ t: 'pontos', p: w, n, motivo });
    if (s.pts[w] >= s.alvo) { s.vencedor = w; s.fim = { venc: w }; ev.push({ t: 'fimJogo', p: w }); }
  }

  function fechaMao(s, w, motivo, ev) {
    marca(s, w, s.nivel, motivo, ev);
    if (!s.fim) { s.fim = { venc: w }; ev.push({ t: 'fimMao', p: w }); }
  }

  function fechaTento(s, tipo, quem, n, motivo, ev) {
    s.tento = { tipo, venc: time(quem), quem };
    s.pend = s.susp;
    s.susp = null;
    marca(s, time(quem), n, motivo, ev);
  }

  /* A mão canta primeiro. Do time que está perdendo, fala o próximo que ganha do ponto na mesa;
     se ninguém ganha, "são boas". Empate é de quem está mais perto da mão. */
  function compara(s, f, quais, ev) {
    const diz = p => { ev.push({ t: 'canta', p, n: f(s.maos[p]) }); s.declarou[p] = { igual: f(s.maos[p]) }; };
    let b = 0; diz(quais[0]);
    for (;;) {
      const n = f(s.maos[quais[b]]), rivais = quais.map((_, i) => i).filter(i => time(quais[i]) !== time(quais[b]));
      const i = rivais.find(k => !s.declarou[quais[k]] && (f(s.maos[quais[k]]) > n || (f(s.maos[quais[k]]) === n && k < b)));
      if (i !== undefined) { b = i; diz(quais[i]); continue; }
      const calados = rivais.map(k => quais[k]).filter(p => !s.declarou[p]);
      for (const p of calados) s.declarou[p] = { ate: n };
      if (calados.length) ev.push({ t: 'boas', p: calados[0] });
      return quais[b];
    }
  }
  /* vencedor sem conversa: maior ponto, empate pela ordem da mão */
  const maior = (s, f, quais) => quais.reduce((b, p) => (f(s.maos[p]) > f(s.maos[b]) ? p : b));

  function aplicar(s, p, a) {
    if (!acoes(s, p).some(x => x.t === a.t && (a.t !== 'carta' || x.i === a.i)))
      throw new Error('Jogada inválida: ' + a.t);
    const ev = [], eu = time(p), pend = s.pend;

    if (a.t === 'carta') {
      const c = s.resta[p].splice(a.i, 1)[0], v = s.mesa.at(-1);
      v.cartas[p] = c;
      ev.push({ t: 'carta', p, c });
      if (s.ativos.some(q => v.cartas[q] === null)) { s.vez = seguinte(s, p); return ev; }
      const topo = Math.max(...s.ativos.map(q => forca(v.cartas[q])));
      let q = v.lider; const donos = [];
      for (let k = 0; k < s.ativos.length; k++, q = seguinte(s, q)) if (forca(v.cartas[q]) === topo) donos.push(q);
      v.venc = donos.some(x => time(x) !== time(donos[0])) ? PARDA : donos[0];
      ev.push({ t: 'vaza', venc: v.venc });
      const g = decide(s.mesa.map(x => (x.venc === PARDA ? PARDA : time(x.venc))), time(s.mano));
      if (g !== null) { fechaMao(s, g, 'truco', ev); return ev; }
      s.vez = v.venc === PARDA ? v.lider : v.venc;
      s.mesa.push(vazaNova(s, s.vez));
      return ev;
    }

    ev.push({ t: a.t, p, nivel: s.nivel, sobre: pend?.tipo, cadeia: pend?.cadeia });

    if (['envido', 'real', 'falta'].includes(a.t)) {
      if (pend?.tipo === 'truco') s.susp = pend;
      s.pend = { tipo: 'envido', de: p, cadeia: [...(pend?.tipo === 'envido' ? pend.cadeia : []), a.t] };
    } else if (a.t === 'flor') {
      if (pend?.tipo === 'truco') s.susp = pend;
      s.pend = null;
      const com = s.ativos.filter(q => podeFlor(s, q));
      s.flores = [0, 1].map(w => com.filter(q => time(q) === w));
      for (const q of s.flores[eu]) { s.cantouFlor[q] = true; if (q !== p) ev.push({ t: 'florjunto', p: q }); }
      if (s.flores[1 - eu].length) s.pend = { tipo: 'flor', de: p, cadeia: ['flor'] };
      else fechaTento(s, 'flor', maior(s, pontosFlor, s.flores[eu]), 3 * s.flores[eu].length, 'flor', ev);
    } else if (['contraflor', 'resto', 'achico'].includes(a.t) || (a.t === 'quero' && pend.tipo === 'flor')) {
      for (const q of s.flores[eu]) s.cantouFlor[q] = true;
      if (a.t === 'achico') fechaTento(s, 'flor', maior(s, pontosFlor, s.flores[1 - eu]), recusaFlor(pend.cadeia, s.flores, 1 - eu), 'flor', ev);
      else if (a.t === 'quero') {
        const n = totalFlor(s.flores) + (pend.cadeia.includes('resto') ? falta(s) : 0);
        fechaTento(s, 'flor', compara(s, pontosFlor, s.ativos.filter(q => s.flores[time(q)].includes(q)), ev), n, 'flor', ev);
      } else s.pend = { tipo: 'flor', de: p, cadeia: [...pend.cadeia, a.t] };
    } else if (a.t === 'truco') {
      if (pend) s.nivel = pend.para;       // "quero" embutido no aumento
      s.pend = { tipo: 'truco', de: p, para: s.nivel + 1 };
    } else if (a.t === 'quero') {
      if (pend.tipo === 'truco') { s.nivel = pend.para; s.quem = eu; s.pend = null; }
      else { const n = valorEnvido(s, pend.cadeia); fechaTento(s, 'envido', compara(s, pontosEnvido, s.ativos, ev), n, 'envido', ev); }
    } else if (a.t === 'naoquero') {
      if (pend.tipo === 'truco') { s.pend = null; fechaMao(s, 1 - eu, 'correu', ev); }
      else fechaTento(s, 'envido', pend.de, recusaEnvido(pend.cadeia), 'envido não querido', ev);
    } else if (a.t === 'baralho') fechaMao(s, 1 - eu, 'correu', ev);
    return ev;
  }

  /* ---------- sinais entre parceiros ----------
     Só contam o que a pessoa tem de verdade, só o time vê, e na testa não vale (regulamento). */
  function sinaisPossiveis(s, p) {
    if (s.fim || s.ativos.length < 4 || !s.ativos.includes(p)) return [];
    const m = s.resta[p], tem = (n, x) => m.some(c => c.n === n && (!x || c.s === x)), l = [];
    for (const [n, x] of [[1, 'E'], [1, 'P'], [7, 'E'], [7, 'O']]) if (tem(n, x)) l.push(n + x);
    if (tem(3)) l.push('3');
    if (tem(2)) l.push('2');
    if (!l.length && m.length) l.push('nada');
    if (!s.tento && naPrimeira(s, p)) l.push(temFlor(s, p) ? 'flor' : 'envido');
    return l.filter(k => !s.sinais[p].some(x => x.k === k));
  }
  function sinal(s, p, k) {
    if (!sinaisPossiveis(s, p).includes(k)) throw new Error('Sinal inválido');
    const x = { k }; if (k === 'envido') x.n = pontosEnvido(s.maos[p]); if (k === 'flor') x.n = pontosFlor(s.maos[p]);
    s.sinais[p].push(x); return x;
  }

  /* ---------- o que cada um enxerga ----------
     É só isto que sai do servidor e só isto que o computador usa pra pensar. */
  function visao(s, p) {
    const eu = time(p), pode = quemPode(s), t = s.tento;
    const prova = s.fim && t && (t.tipo === 'flor' || s.declarou[t.quem]?.igual !== undefined)
      ? { p: t.quem, tipo: t.tipo, n: (t.tipo === 'flor' ? pontosFlor : pontosEnvido)(s.maos[t.quem]), cartas: cartasDosPontos(s.maos[t.quem], t.tipo === 'flor') } : null;
    return {
      p, n: s.n, ativos: s.ativos.slice(), par: s.par, testa: s.testa, mao: s.resta[p].slice(), orig: s.maos[p].slice(), nResta: s.resta.map(m => m.length),
      mesa: s.mesa.map(v => ({ lider: v.lider, cartas: v.cartas.slice(), venc: v.venc })),
      pts: s.pts.slice(), alvo: s.alvo, flor: s.flor, volta: s.volta, nivel: s.nivel, quem: s.quem, mano: s.mano,
      vez: s.vez, pend: s.pend && { ...s.pend }, tento: t && { ...t }, flores: s.flores && s.flores.map((f, w) => f.filter(q => w === eu || s.cantouFlor[q]).length),
      declarou: s.declarou.slice(), cantouFlor: s.cantouFlor.slice(),
      sinais: s.sinais.map((x, q) => (time(q) === eu ? x.slice() : [])),
      /* com canto pendente, só se sabe qual time responde: dizer quem entregaria flor escondida */
      espera: pode.includes(p) ? [p] : [],
      vezDeles: s.fim ? [] : (s.pend ? s.ativos.filter(q => time(q) !== time(s.pend.de)) : [s.vez]).filter(q => q !== p),
      resumo: s.resumo.slice(), fim: s.fim, vencedor: s.vencedor, prova,
      acoes: acoes(s, p), sinaisMeus: sinaisPossiveis(s, p)
    };
  }

  /* ---------- como o computador pensa ---------- */
  const jogadas = (v, q) => v.mesa.map(x => x.cartas[q]).filter(Boolean);

  /* sorteia mãos possíveis pros outros, respeitando o que já se viu, se cantou e os sinais do parceiro */
  function sorteios(v, qtd, rng) {
    const outros = v.ativos.filter(q => q !== v.p), vistas = [...v.orig, ...outros.flatMap(q => jogadas(v, q))];
    const resto = baralho().filter(c => !vistas.some(x => mesma(x, c)));
    const dados = outros.map(q => {
      const jog = jogadas(v, q), d = v.declarou[q], sinais = v.sinais[q] || [], sung = v.cantouFlor[q], env = sinais.find(x => x.k === 'envido');
      const checaFlor = v.flor && (sung || jog.length > 0);
      const ok = toda => {
        if (checaFlor && ehFlor(toda) !== sung) return false;
        if (env && pontosEnvido(toda) !== env.n) return false;
        if (d) { const n = sung ? pontosFlor(toda) : pontosEnvido(toda); if (d.igual !== undefined ? n !== d.igual : n > d.ate) return false; }
        return true;
      };
      const forte = sinais.filter(x => !['envido', 'flor', 'nada'].includes(x.k)).map(x => x.k);
      return { q, jog, n: v.nResta[q], ok, forte, presa: (d ? 2 : 0) + (env ? 2 : 0) + (sung ? 3 : 0) + forte.length };
    }).sort((a, b) => b.presa - a.presa);
    const l = [];
    for (let t = 0; t < qtd; t++) {
      let pool = resto.slice(); const mao = {}, toda = {};
      for (const d of dados) {
        const certas = [];
        for (const k of d.forte) {
          const c = pool.find(x => (k.length > 1 ? `${x.n}${x.s}` === k : String(x.n) === k) && !certas.includes(x));
          if (c && certas.length < d.n && !d.jog.some(x => (k.length > 1 ? `${x.n}${x.s}` === k : String(x.n) === k))) certas.push(c);
        }
        const livre = pool.filter(x => !certas.includes(x)), pega = d.n - certas.length; let m;
        for (let k = 0, lim = d.presa ? 120 : 25; k < lim; k++) {
          for (let i = 0; i < pega; i++) { const j = i + Math.floor(rng() * (livre.length - i)); [livre[i], livre[j]] = [livre[j], livre[i]]; }
          m = [...certas, ...livre.slice(0, pega)];
          if (d.ok([...d.jog, ...m])) break;
        }
        mao[d.q] = m; toda[d.q] = [...d.jog, ...m]; pool = pool.filter(x => !m.includes(x));
      }
      l.push({ mao, toda });
    }
    return l;
  }

  /* dois jogadores, cartas abertas, os dois jogando certo */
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

  /* em time: joga até o fim com um bom senso simples (mata com a menor que dá, poupa quando o parceiro já ganha) */
  function escolhe(m, meu, topo, dono, res) {
    const o = m.map((f, i) => [f, i]).sort((a, b) => a[0] - b[0]);
    if (dono === null) return (res.length === 0 ? o.findLast(x => x[0] < 11 && x[0] > 7) || o.at(-1) : o.at(-1))[1];
    if (dono === meu) return o[0][1];
    const mata = o.find(x => x[0] > topo); if (mata) return mata[1];
    if (dono !== PARDA && res[0] === meu) { const iguala = o.find(x => x[0] === topo); if (iguala) return iguala[1]; }
    return o[0][1];
  }
  function termina(ordem, h, atual, lider, vez, res, mano, primeira) {
    h = h.map(x => x && x.slice()); atual = atual.slice(); res = res.slice(); const n = ordem.length, i0 = ordem.indexOf(vez); let k = i0;
    for (let guarda = 0; guarda < 20; guarda++) {
      const p = ordem[k % n], meu = time(p); let topo = -1, dono = null;
      for (const x of atual) if (x.f > topo) { topo = x.f; dono = time(x.p); } else if (x.f === topo && time(x.p) !== dono) dono = PARDA;
      const i = primeira !== undefined && guarda === 0 ? primeira : escolhe(h[p], meu, topo, dono, res);
      atual.push({ p, f: h[p].splice(i, 1)[0] }); k++;
      if (atual.length < n) continue;
      topo = Math.max(...atual.map(x => x.f)); const d = atual.filter(x => x.f === topo), parda = d.some(x => time(x.p) !== time(d[0].p));
      res.push(parda ? PARDA : time(d[0].p)); const g = decide(res, mano); if (g !== null) return g;
      if (!parda) lider = d[0].p; atual = []; k = ordem.indexOf(lider);
    }
    return mano;
  }

  /* prepara as contas de chance pra uma visão */
  function contas(v, amostras, rng) {
    const { p } = v, eu = time(p), am = sorteios(v, amostras, rng), at = v.mesa.at(-1), dupla = v.ativos.length > 2;
    const res = v.mesa.filter(x => x.venc !== null).map(x => (x.venc === PARDA ? PARDA : time(x.venc))), meu = v.mao.map(forca), mano = time(v.mano);
    let atual = []; if (at.venc === null) for (let q = at.lider, k = 0; k < v.ativos.length; k++, q = v.ativos[(v.ativos.indexOf(q) + 1) % v.ativos.length]) if (at.cartas[q]) atual.push({ p: q, f: forca(at.cartas[q]) });
    const lead = atual[0] ? { p: time(atual[0].p), f: atual[0].f } : null;
    const abre = x => { if (dupla) { const h = Array(v.n).fill(null); h[p] = meu; for (const q in x.mao) h[q] = x.mao[q].map(forca); return h; } const h = [null, null]; h[eu] = meu; for (const q in x.mao) h[time(+q)] = x.mao[q].map(forca); return h; };
    const roda = (x, i) => (dupla ? termina(v.ativos, abre(x), atual, at.lider, i === undefined ? v.vez : p, res, mano, i) : i === undefined ? simula(abre(x), time(v.vez), lead, res, mano) : joga(abre(x), eu, i, lead, res, mano));
    const parte = fn => am.filter(fn).length / am.length, meus = pontosEnvido(v.orig);
    return {
      volta: () => parte(x => roda(x) === eu),
      carta: i => parte(x => roda(x, i) === eu),
      envido: () => parte(x => { let b = null, n = -1; for (const q of v.ativos) { const y = q === p ? meus : pontosEnvido(x.toda[q]); if (y > n) { n = y; b = q; } } return time(b) === eu; })
    };
  }

  /* sem = true quando o canto saiu sem carta pra bancar; só quem pensou sabe disso */
  const canta = (t, chance) => ({ t, sem: chance < .4 });
  /* perfil: blefe 0..1, prudencia 0..1, amostras; impeto e erro vêm do humor (0 = normal) */
  function pensar(v, perfil, rng = Math.random) {
    const { p } = v, eu = time(p), pode = t => v.acoes.some(a => a.t === t), imp = perfil.impeto || 0;
    const ct = contas(v, perfil.amostras, rng), acaso = x => rng() < x;
    const faltaMeu = v.alvo - v.pts[eu], faltaDele = v.alvo - v.pts[1 - eu], turma = v.ativos.length / 2;

    /* flor */
    if (pode('flor')) return { t: 'flor' };
    if (v.pend?.tipo === 'flor') {
      const f = pontosFlor(v.orig) + (v.mano === p ? 1 : 0) - perfil.prudencia * 2, cad = v.pend.cadeia, u = cad.at(-1), fl = v.flores;
      if ((cad.length === 3 ? 3 * (fl[0] + fl[1]) : 3 * fl[1 - eu] + 1) >= faltaDele) return { t: 'quero' };
      if (u === 'flor') return { t: f >= 35 ? 'resto' : f >= 31 ? 'contraflor' : f >= 25 ? 'quero' : 'achico' };
      if (u === 'contraflor') return { t: f >= 35 ? 'resto' : f >= 28 ? 'quero' : 'achico' };
      return { t: f >= 33 ? 'quero' : 'achico' };
    }

    /* resposta a envido */
    if (v.pend?.tipo === 'envido') {
      const cad = v.pend.cadeia, nega = recusaEnvido(cad);
      const vale = cad.includes('falta') ? v.alvo - Math.max(...v.pts) : semFalta(cad);
      const q = ct.envido() - 0.1 - 0.1 * perfil.prudencia - 0.05 * (cad.length - 1) - (cad.at(-1) === 'falta' ? 0.08 : 0) + 0.14 * imp;
      if (nega >= faltaDele) return { t: pode('falta') ? 'falta' : 'quero' };
      if (q > 0.78 && pode('falta') && acaso(0.35)) return { t: 'falta' };
      if (q > 0.62 && pode('real') && acaso(0.7)) return { t: 'real' };
      if (pode('real') && acaso(perfil.blefe * 0.12)) return canta('real', q);
      return { t: q > (1 - nega / vale) / 2 + 0.05 ? 'quero' : 'naoquero' };
    }

    /* cantar envido, na vez ou antes de responder o truco */
    if (pode('envido')) {
      const q = ct.envido();
      if (faltaDele <= 2 && q > 0.4 && acaso(0.7)) return { t: 'falta' };
      if (q > 0.93 && acaso(0.25)) return { t: 'falta' };
      if (q > 0.8 && acaso(0.45)) return { t: 'real' };
      if (q > 0.55 + 0.1 * perfil.prudencia - 0.1 * imp && acaso(Math.max(0.3, 0.8 + 0.3 * Math.min(0, imp)))) return canta('envido', q);
      if (acaso(perfil.blefe * 0.16 / turma)) return canta(acaso(0.25) ? 'real' : 'envido', q);
    }

    /* resposta a truco */
    if (v.pend?.tipo === 'truco') {
      const L = v.nivel, c = ct.volta(), q = c - 0.06 - 0.1 * perfil.prudencia + 0.17 * imp;
      if (L >= faltaDele) return { t: pode('truco') ? 'truco' : 'quero' };
      if (pode('truco') && v.pend.para < faltaMeu) {
        if (q > 0.72 && acaso(0.75)) return canta('truco', c);
        if (c > 0.02 && acaso(perfil.blefe * 0.12)) return canta('truco', c);
      }
      return { t: q > (1 - L / (L + 1)) / 2 + 0.04 ? 'quero' : 'naoquero' };
    }

    /* na vez: pedir truco, largar ou jogar carta */
    const opcoes = v.mao.map((c, i) => ({ i, f: forca(c), q: ct.carta(i) }));
    const topo = Math.max(...opcoes.map(x => x.q));
    if (pode('truco') && v.nivel < faltaMeu) {
      const cedo = (v.mesa.length === 1 ? 0.45 : 0.85) / Math.sqrt(turma);
      if (topo > 0.64 + 0.08 * perfil.prudencia - 0.13 * imp && acaso(cedo * Math.max(0.3, 1 + 0.5 * imp))) return canta('truco', topo);
      if (topo < 0.4 && acaso(perfil.blefe * (v.mesa.length === 1 ? 0.1 : 0.3) / turma)) return canta('truco', topo);
    }
    if (pode('baralho') && topo === 0 && v.mesa.length === 3 && v.nivel < faltaDele && acaso(0.6)) return { t: 'baralho' };
    if (acaso(perfil.erro || 0)) return { t: 'carta', i: Math.floor(rng() * opcoes.length) };
    const boas = opcoes.filter(x => x.q >= topo - (turma > 1 ? 0.04 : 0.025)).sort((a, b) => a.f - b.f);
    return { t: 'carta', i: boas[0].i };
  }

  /* chance do teu time levar a volta e o envido, vista só com o que tu enxerga */
  const chances = (v, rng = Math.random) => { const c = contas(v, 300, rng); return { volta: c.volta(), envido: c.envido() }; };

  /* acabou o tempo: corre do canto pendente ou larga a carta mais fraca */
  function noTempo(s, p) {
    const l = acoes(s, p), corre = l.find(a => a.t === 'naoquero' || a.t === 'achico');
    return corre || { t: 'carta', i: s.resta[p].reduce((m, c, i, r) => (forca(c) < forca(r[m]) ? i : m), 0) };
  }
  const posicao = c => 15 - forca(c);     // 1 = a mais forte, 14 = a mais fraca

  return { baralho, time, cartasDosPontos, chances, posicao, forca, ehFlor, pontosFlor, pontosEnvido, decide, novoJogo, novaMao, acoes, aplicar, quemAge, quemPode, temFlor, sinal, sinaisPossiveis, visao, pensar, noTempo, falta, valorEnvido, recusaEnvido, PARDA };
})();
if (typeof module !== 'undefined') module.exports = Motor;

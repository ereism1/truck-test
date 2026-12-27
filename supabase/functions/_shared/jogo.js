// @ts-nocheck
// Gerado por oficina/monta_servidor.py. Mexe em jogo/, não aqui.
/* Motor do Truco Gaudério (truco cego): mano a mano, duplas e trios.
   Não conhece tela nem rede: só regras, pontuação e a cabeça dos jogadores do computador.
   O mesmo arquivo roda no celular, no navegador e no servidor do online.
   Pontuação conforme o Regulamento de Esportes Campeiros do MTG-RS (2024); a partida aqui é de 15 tentos.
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
  const valorEnvido = (s, cadeia) => cadeia.includes('falta')
    ? falta(s)
    : cadeia.reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
  const recusaEnvido = cadeia => cadeia.length === 1
    ? 1
    : cadeia.slice(0, -1).reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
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
      const vale = cad.includes('falta') ? v.alvo - Math.max(...v.pts) : cad.reduce((t, x) => t + (x === 'real' ? 3 : 2), 0);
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

/* Prosa da mesa: provocações dos adversários, recados do jogador e respostas.
   Frase com * na frente tem palavrão e só entra se "Palavrões na mesa" estiver ligado.
   Em [a|b], a é pro masculino e b pro feminino. */
const Prosa = (() => {
  const FALAS = {
    amancio: {
      inicio: ['Buenas. Te senta, que a surra é de graça.', 'Trouxe feijão? Vai faltar pra ti.', 'Joguei com teu avô. Ele também perdia.', 'Já vou avisando: tô velho, não tô mole.'],
      envido: ['Tenho uns pontinhos.', 'Bem devagarinho.', 'Te envido um abraço e a conta.', 'Tô a ponto de cantar. Cantei.'],
      real: ['Real, que dólar tá caro.', 'E não é de brincadeira.', 'Esse envido tem sangue azul.'],
      falta: ['Falta envido e falta juízo em ti.', 'Tudo, que a noite é curta.', 'Não falta nada. Só falta envido.'],
      flor: ['Floresceu, tchê.', 'Flor do campo. Pode cheirar.', 'Nem é setembro e já deu flor.'],
      truco: ['Com todo o respeito.', 'Vim de longe pra isso.', 'Truco, com T de tunda.', 'O joelho avisou: vem chuva e vem truco.'],
      retruco: ['Respondão eu sou desde piá.', 'Tu gritou. Eu falo baixo e cobro mais.'],
      vale4: ['Chama teu pai pra assinar.', 'Quatro, igual pata de cavalo na testa.'],
      quero: ['Pode vir.', 'Tô sentado, não tô morto.', 'Na minha idade não se nega nada.', '*Quero, porra. Achou que eu ia dormir?'],
      correu_truco: ['Não é medo, é o ciático.', 'Vou recuar pra pegar embalo.', 'Cavalo velho não pula cerca à toa.', '*Vai à merda com esse truco. É teu.', '*Com essa mão de bosta, nem benzendo.'],
      correu_envido: ['Tô sem ponto. Nem de ônibus.', 'Esse envido errou de endereço.', 'Guarda teu ponto, que eu guardo o meu.', '*Não tenho nem a porra de um par.'],
      ganhou_envido: ['Ponto final, guri.', 'Somei de cabeça. Escola antiga.', 'Vai anotando, que eu já perdi a conta.', '*Vinte e tantos motivos pra tu calar a boca, porra.'],
      perdeu_envido: ['Perdi o ponto e o ônibus.', 'Boa. Até relógio parado acerta.', 'Minha conta tava certa. As cartas é que não.', '*Puta merda, me faltou um naipe.'],
      tu_correu_truco: ['Correu bonito. Já pensou em maratona?', 'Deixa a porteira aberta, que tu volta.', 'Será que eu tinha? Vai dormir com essa.', '*Se cagou todo, o vivente.'],
      tu_correu_envido: ['Nem me deixou contar até vinte.', 'De feijão em feijão eu faço a feijoada.', 'Fugiu da conta? A professora chora.', '*Arregou por um pontinho de merda.'],
      tu_baralho: ['Foi ao baralho? Manda lembrança.', 'Largou as cartas. Tavam quentes?'],
      ganhou_vaza: ['Uma no laço.', 'Essa já tá no curral.', 'Devagar se vai ao truco.', 'Carta velha é que faz sopa boa.'],
      perdeu_vaza: ['Te emprestei essa.', 'Leva. O bom fica pro fim.', 'Vazou essa vaza.', '*Ô bosta de carta.'],
      parda: ['Parda, que nem minha égua.', 'Empatou. Ninguém se ofende.'],
      ganhou_volta: ['Volta e meia eu ganho. Mais volta que meia.', 'Cabelo branco não é enfeite.', 'Mais um feijão na minha panela.', '*Toma, guri. Com casca e tudo, caralho.'],
      perdeu_volta: ['Volta tua. A outra eu busco a cavalo.', 'Me distraí cevando o mate.', '*Puta que pariu, essa tava na mão.', 'Aproveita, que geada também acaba.'],
      ganhou_flor: ['Flor de estufa perde pra flor do campo.', 'A minha tem raiz.'],
      perdeu_flor: ['Me podaram.', 'Tua flor tem cheiro de sorte.', '*Enfia essa flor num vaso, porra.'],
      demora: ['Quer que eu traga um travesseiro?', 'Já vi poste pensar mais ligeiro.', 'Joga, guri. Eu não tenho tanto tempo assim.', '*Anda, porra, que o mate esfriou.'],
      estourou: ['Um minuto, guri. Eu já cevei dois mates.', 'O relógio jogou melhor que tu.', '*Dormiu na mesa, porra?'],
      h_raiva: ['Agora tu me acordou, guri.', 'Chega. Vou jogar que nem em 74.', '*Agora fodeu. Tu cutucou o velho errado.'],
      h_mimo: ['Assim tu me amolece, guri.', 'Vou até pegar leve. Não conta pra ninguém.'],
      r_desculpa: ['Tá perdoado. O tento eu não devolvo.', 'Passou, passou. Dá carta.'],
      ganhou: ['Experiência é isso aí. Boa noite.', 'Leva um mate pro caminho, que é longo.', '*Perdeu pra um velho, caralho. Conta isso em casa.'],
      perdeu: ['Bem jogado, guri. Dói, mas é verdade.', '*Puta que pariu. Me passa a bengala.', 'Hoje foi teu dia. O meu foi em 1974.'],
      r_palavrao: ['Tua boca é suja, mas tuas cartas são piores.', 'Isso é jeito de falar com quem tá te ganhando?', '*Vai tu, que eu já fui e não gostei.', '*Xinga mais alto, porra, que esse ouvido não presta.', '*Vai te foder, guri. Com todo o respeito.'],
      r_provoca: ['Cusco que late não segura carta.', 'Fala menos e joga mais.', 'Já ouvi pior de gente melhor.'],
      r_ladrao: ['Roubar de ti? Tu nem tem o que levar.', 'As cartas são limpas. Já tu, não sei.', '*Ladrão é o cacete. Isso é experiência.'],
      r_medo: ['Medo eu tenho de escada.', 'Enfrentei minuano de camiseta. Tu é brisa.', '*Medo, eu? Vai cagar, guri.'],
      r_mae: ['Mãe não se bota no jogo. Bota tento.', 'A minha jogava melhor que nós dois.'],
      r_sorte: ['Sorte é o nome que tu dá pros meus 50 anos de mesa.', 'Quanto mais eu jogo, mais sorte me dá.'],
      r_oi: ['Buenas, vivente.', 'Buenas. Mate?'],
      r_elogio: ['Obrigado. Não vou aliviar por isso.', 'Ficou [educado|educada] agora que tá perdendo?', 'Gentileza não vale tento.'],
      r_riso: ['Ri, que o choro vem depois.', 'Rindo de nervoso, guri?'],
      r_pergunta: ['Paga pra ver.', 'A resposta tá nas cartas. Nas minhas.', 'Pergunta pro baralho.'],
      r_geral: ['Hã? Fala no ouvido bom.', 'Anotei na areia. Já ventou.', 'Muita prosa e pouco tento.', 'Meu cavalo conversa melhor.']
    },
    zulmira: {
      inicio: ['Entra, vivente. Fiado, só amanhã.', 'Senta. O couvert artístico é a tua derrota.', 'Consumação mínima: 15 tentos.', 'Limpei a mesa. Agora vou limpar tu.'],
      envido: ['Vamos ver o que tu tem aí.', 'Abre o jogo, vivente.', 'Envido, com nota fiscal.', 'Ponto aqui é que nem salame: eu fatio.'],
      real: ['Faço questão.', 'Real, que aqui não aceito cheque.', 'Pago em real e à vista.'],
      falta: ['Põe na conta. Tudo.', 'Falta envido. Troco também falta.', 'Fecha a conta, que eu tô generosa.'],
      flor: ['Colhida agorinha.', 'Flor. O vaso tu traz.', 'Essa eu mesma reguei.'],
      truco: ['Paga pra ver?', 'E sem fiado.', 'Truco. O troco vem em tapa.', 'Subiu o preço, meu bem.'],
      retruco: ['Retruco, com dez por cento.', 'Reajuste de última hora.'],
      vale4: ['Vale quatro. Aceito Pix.', 'Quatro! Passa o cartão ou lava a louça.'],
      quero: ['Anota aí.', 'Quero, e com juro.', 'Quero. Embrulha pra viagem.', '*Quero, caralho. Serve logo.'],
      correu_truco: ['Hoje não, obrigada.', 'Tá caro. Vou pesquisar em outro bolicho.', 'Fechado pra balanço.', '*Nem fodendo que eu pago isso.', '*Leva essa merda, tá no brinde.'],
      correu_envido: ['Esse ponto tá em falta no estoque.', 'Não quero nem de amostra.', 'Meus pontos venceram ontem.', '*Com esses pontos de bosta? Passo.'],
      ganhou_envido: ['Ponto pra mim. Ponto comercial.', 'Conferi duas vezes. Perdeu nas duas.', 'Assina aqui o recibo.', '*Conta de somar, porra. É de graça.'],
      perdeu_envido: ['Deu diferença no caixa.', 'Vou descontar no teu salame.', 'Tá, essa o contador explica.', '*Merda, errei na tabuada.'],
      tu_correu_truco: ['Saiu sem pagar? Anotei teu nome.', 'Achou caro, freguês?', 'A porta é ali, já que tu sabe correr.', '*Cag[ão|ona] desse jeito, só vendo fralda.'],
      tu_correu_envido: ['Nem perguntou o preço.', 'Um tentinho de gorjeta. Agradeço.', 'Fugiu do caixa, é?', '*Arregou bonito, puta merda.'],
      tu_baralho: ['Devolução só com a etiqueta.', 'Largou no balcão? Agora é meu.'],
      ganhou_vaza: ['Vaza, vivente. Literalmente.', 'Uma no caderno.', 'Essa tava em promoção.', 'Próximo da fila!'],
      perdeu_vaza: ['Amostra grátis. Aproveita.', 'Tá, essa eu deixo no fiado.', 'Produto com defeito, essa carta.', '*Carta vagabunda do caralho.'],
      parda: ['Empatou. Racha a conta.', 'Parda. Ninguém paga, ninguém leva.'],
      ganhou_volta: ['Fechou a conta. Volte sempre.', 'Lucro líquido e certo.', 'Teu feijão tá engordando minha panela.', '*Paga e não chora, porra.'],
      perdeu_volta: ['Prejuízo pequeno. Cubro no salame.', 'Guarda o troco.', 'Vou chamar isso de investimento.', '*Que bosta. Vou fechar mais cedo.'],
      ganhou_flor: ['Minha flor tem procedência.', 'A tua era de plástico, vivente.'],
      perdeu_flor: ['Murchou a minha.', 'Flor importada não vale.', '*Flor do caralho, essa tua.'],
      demora: ['Tá cobrando por hora?', 'Vou passar um pano enquanto tu pensa.', 'Mesa parada paga aluguel.', '*Joga logo, porra, que eu fecho às dez.'],
      estourou: ['Expediente encerrado, vivente.', 'Passou do prazo de validade.', '*Tempo é dinheiro, caralho. Perdeu os dois.'],
      h_raiva: ['Muito bem. Acabou a simpatia.', 'Sabe o que eu faço com freguês assim? Conto carta.', '*Tá bom, porra. Agora é pessoal, e eu sou boa em conta.'],
      h_mimo: ['Ai, que amor. Hoje até faço fiado.', 'Falando assim, eu abro mão do lucro.'],
      r_desculpa: ['Desculpa aceita. Em até três vezes.', 'Tá, mas a taxa de grosseria fica.'],
      ganhou: ['Passa no balcão e acerta.', 'Deu tanto. Crédito ou lágrima?', '*Perdeu, caralho. A louça é tua.'],
      perdeu: ['Tá, essa foi por conta da casa.', 'Vou descontar no próximo café.', '*Puta merda. Hoje não abro mais.'],
      r_palavrao: ['Palavrão aqui custa um tento.', 'Com essa boca tu come o meu pastel?', '*Já fui xingada por gente mais criativa, porra.', '*Vai tomar no cu tu, e leva a comanda junto.', '*Caralho, que vocabulário. E as cartas, nada?'],
      r_provoca: ['Cliente bravo eu atendo todo dia.', 'Fala isso olhando pro placar.', 'Reclamação, só por escrito.'],
      r_ladrao: ['Aqui o único roubo é o preço do salame.', 'Tem câmera, vivente. Pode conferir.', '*Ladra é o cacete. Confere a nota.'],
      r_medo: ['Medo? Eu fecho o caixa sozinha à meia-noite.', 'Medo eu tenho é de fiado.', '*Medo do quê, porra? De ti?'],
      r_mae: ['A mãe tá devendo dois cafés aqui.', 'Deixa a mãe quieta, que ela paga em dia.'],
      r_sorte: ['Sorte não tem em prateleira. Competência tem.', 'Sorte vendi toda ontem.'],
      r_oi: ['Oi, vivente. Vai querer o quê?', 'Buenas. Mesa pra um derrotado?'],
      r_elogio: ['Elogio não abate da conta.', 'Obrigada. Dez por cento de desconto na surra.', 'Que querid[o|a]. Desconfiei.'],
      r_riso: ['Ri, que o riso é cortesia.', 'Quem ri por último fecha o caixa.'],
      r_pergunta: ['Informação é cobrada à parte.', 'Tá no cardápio. Página do truco.', 'Paga e descobre.'],
      r_geral: ['Anotei. No caderno que eu não leio.', 'Aham. E vai jogar quando?', 'Isso é pedido ou desabafo?', 'Próximo!']
    },
    nico: {
      inicio: ['Cheguei! Pode começar a chorar!', 'Nunca perdi! Só hoje cedo. E ontem.', 'Senta aí que eu tô impossível!', 'Avisa em casa que tu vai demorar pra se recuperar!'],
      envido: ['Tô carregado!', 'Nem olhei as cartas!', 'Envido, enviado e entregue!', 'Tenho tanto ponto que virei crochê!'],
      real: ['Agora ficou bom!', 'Real! Tão real que parece mentira!', 'Caiu na real? Então cai!'],
      falta: ['Vai ou racha!', 'Falta envido! Vergonha também falta!', 'Tudo ou nada! Eu tenho nada! Ou tudo!'],
      flor: ['Olha o jardim!', 'Flor! E sem um espinho!', 'Virei floricultura, tchê!'],
      truco: ['Cai fora enquanto dá!', 'Que o mate tá esfriando!', 'E nem tremi!', 'TRUCO! Acordei o vizinho!', '*Truco, porra! Vem se for louco!'],
      retruco: ['Retruco! Eu truco até o eco!', 'Aumenta que é bom!', '*Retruco, caralho! Tá suando?'],
      vale4: ['VALE QUATRO! Segura o chapéu!', '*Quatro, porra! Liga pra tua família!'],
      quero: ['Mas é claro!', 'Quero até sem carta!', 'Quero dois! Tem pra viagem?', '*Quero, caralho! Tá achando o quê?'],
      correu_truco: ['Tava só te testando.', 'Vai, leva a esmola.', 'Não corri! Fui buscar gelo!', '*Puta que pariu, justo agora que eu blefei.', '*Tá bom, porra, tá bom. Leva.'],
      correu_envido: ['Meus pontos caíram na lavagem!', 'Deixei os pontos no outro casaco.', 'Não corri, dei ré!', '*Tenho ponto pra caralho. Só não aqui.'],
      ganhou_envido: ['Eu disse! Pela primeira vez era verdade!', 'Ponto, vírgula e exclamação!', 'Aprendeu a contar agora?', '*Chupa essa conta, caralho!'],
      perdeu_envido: ['Contei os pontos do outro lado!', 'Tava roubando pra mim e deu errado!', 'Minha calculadora é a lenha!', '*Porra, matemática nunca foi meu forte.'],
      tu_correu_truco: ['CORREU! E eu tinha um quatro! Ou não!', 'Olha a poeira que tu levantou!', 'Blefe? Que blefe? Que isso?', '*Cag[ão|ona]! Eu não tinha porra nenhuma! Será?'],
      tu_correu_envido: ['Obrigado pela preferência!', 'Eu tinha sete pontos! Ou trinta e três!', 'Medo de conta, é?', '*Arregou, caralho! Aqui é gritaria!'],
      tu_baralho: ['Fugiu pelo mato!', 'Volta aqui! Eu nem gritei ainda!'],
      ganhou_vaza: ['PÁ! Ouviu o estouro?', 'Vaza! É ordem!', 'Essa foi de olho fechado!', '*Toma, porra!'],
      perdeu_vaza: ['Foi de propósito! Estratégia!', 'Escorregou da mão!', 'Tá, mas a próxima é trovoada!', '*Ah, vai se catar, carta de merda!'],
      parda: ['Parda! Que nem a mentira que eu contei!', 'Empate é vitória de quem grita mais!'],
      ganhou_volta: ['Eu sou uma máquina! De mentir, mas máquina!', 'Trovoada chegou, molhou todo mundo!', 'Mais um feijão! Hoje tem carreteiro!', '*Aqui é o Nico, caralho!'],
      perdeu_volta: ['O sol bateu no meu olho! De noite!', 'Cadê o VAR dessa mesa?', 'Foi aquecimento! Agora vale!', '*Mas que caralho de azar!'],
      ganhou_flor: ['A tua flor levou uma geada!', 'Meu canteiro é maior!'],
      perdeu_flor: ['Pisaram na minha horta!', '*Porra, e eu tinha até adubado!'],
      demora: ['Dormiu? Morreu? Respira!', 'Eu já menti três vezes e tu não jogou!', 'Quer que eu jogue por ti? Eu jogo!', '*Joga, porra, tô criando raiz!'],
      estourou: ['PÉÉÉ! Tempo! Eu sou o cronômetro!', 'Ganhei do relógio e de ti!', '*Um minuto, porra! Dava pra casar e separar!'],
      h_raiva: ['AH É? Agora eu quero TUDO!', '*AGORA EU NÃO CORRO MAIS DE PORRA NENHUMA!', 'Trovoada armou! Sai de baixo!'],
      h_mimo: ['Eu sou bom mesmo! Olha esse perfil!', 'Continua! Fala do meu bigode!'],
      r_desculpa: ['Desculpo! Já nem lembro do quê!', 'Tá! Abraço! Truco! Brincadeira! Ou não!'],
      ganhou: ['Eu avisei, eu gritei, tu ficou!', 'Conta pra todo mundo! Se não contar, eu conto!', '*CAMPEÃO, PORRA! Cadê minha estátua?'],
      perdeu: ['Me distraí com um mosquito.', 'Perdi, mas perdi gritando!', '*Puta que pariu! Melhor de três!'],
      r_palavrao: ['Opa! Agora a conversa ficou boa!', 'Mais alto! O fundo do bolicho não ouviu!', '*Vai tu, porra! E leva teu baralho junto!', '*Me xingou bonito, caralho! Emoldura!', '*Vai se foder tu, em dobro! Vale quatro!'],
      r_provoca: ['Olha só! Acordou!', 'Grita direito, que isso foi um miado!', 'Eu provoco melhor até dormindo!'],
      r_ladrao: ['Ladrão não! Mentiroso! Respeita a categoria!', 'Se eu roubasse, eu ganhava mais!', '*Roubo o cacete! É talento!'],
      r_medo: ['Medo? Eu durmo de luz apagada! Quase sempre!', 'Trovoada não tem medo de chuvisco!', '*Medo é o caralho! Vem!'],
      r_mae: ['Minha mãe tá te ouvindo, hein!', 'Mãe não! Mãe é flor, vale três!'],
      r_sorte: ['Sorte não! Gritaria com método!', 'É sorte sim, e tá sobrando!'],
      r_oi: ['BUENAS! Tá surdo ou tá com medo?', 'Oi! Já tô ganhando? Ainda não? Já já!'],
      r_elogio: ['Fala de novo, que eu quero gravar!', 'Eu sei! Obrigado! Eu sei!', 'Ih, tá me amaciando!'],
      r_riso: ['HAHAHA! Do que a gente tá rindo?', 'Ri mais alto que eu, quero ver!'],
      r_pergunta: ['Tenho tudo! Ou nada! Próxima pergunta!', 'Só respondo na presença do meu mate!', 'Sim! Não! Talvez! Truco!'],
      r_geral: ['Não entendi nada e concordo!', 'Fala, fala, que eu tô inventando uma resposta!', 'Isso é código? Tá sinalizando pra quem?', 'Bah, profundo. Joga!']
    },
    bento: {
      inicio: ['Cheguei cantando e vou sair contando tento.', 'Rimo, bailo e jogo. Escolhe onde quer perder.', 'Puxa o banco, que a payada é longa.'],
      envido: ['Meu ponto vem no compasso.', 'Canto baixo, que é romântico.', 'Um versinho de envido pra ti.'],
      real: ['Agora com refrão!', 'Subi meio tom.', 'Esse é de encher salão.'],
      falta: ['Falta o último verso, e é teu.', 'Tudo ou nada, que a gaita não espera.'],
      flor: ['Três do mesmo naipe, trio afinado.', 'Trouxe flor. Onde tá a moça?'],
      truco: ['Truco no dois por quatro!', 'Rimou com muito, rimou com tunda.', 'Quero ver tu dançar essa.'],
      retruco: ['Bis! Bis!', 'Contracanto, tchê.'],
      vale4: ['Final apoteótico!', 'Quatro, que nem as patas do baile.'],
      quero: ['Aceito o convite pra dança.', 'Bora, que eu sei a letra.', '*Quero, caralho, e quero bis!'],
      correu_truco: ['Perdi o compasso.', 'Vou tomar um ar lá fora.', '*Que merda de carta desafinada.'],
      correu_envido: ['Fiquei sem rima.', 'Hoje só vim de acompanhamento.', '*Nem uma porra de um parzinho.'],
      ganhou_envido: ['Aplausos, por favor.', 'Contado e cantado.', '*Chupa essa, que é de mel, porra!'],
      perdeu_envido: ['Desafinei na conta.', 'Bonito, esse teu. Quem compôs?', '*Puta que pariu, por um ponto!'],
      tu_correu_truco: ['Saiu do baile antes da valsa!', 'Correu sem pagar a copa!', '*Cagou no salão e saiu de fininho.'],
      tu_correu_envido: ['Nem ouviu a segunda estrofe!', 'Tímido na conta, é?'],
      tu_baralho: ['Fim de show pra ti.', 'Apagou a luz do salão?'],
      ganhou_vaza: ['Essa foi no contrapé.', 'Primeira fila, por gentileza.', 'Olha o floreio!'],
      perdeu_vaza: ['Deixei tu solar um pouco.', 'Tropecei na espora.', '*Ô carta de bosta.'],
      parda: ['Dueto!', 'Empatou que nem par de botas.'],
      ganhou_volta: ['E o povo pede mais!', 'Rima rica, tento no bolso.', '*É disso que o povo gosta, porra!'],
      perdeu_volta: ['Verso manco. Acontece.', 'O gaiteiro me distraiu.', '*Caralho, que nota errada!'],
      ganhou_flor: ['Meu buquê é maior.'], perdeu_flor: ['Meu buquê virou palha.', '*Leva a flor e a porra do vaso.'],
      demora: ['Dá tempo de eu compor um disco?', 'A gaita já cansou de esperar.', '*Joga, caralho, que o baile acaba!'],
      estourou: ['Acabou a música!', 'Perdeu a entrada!'],
      h_raiva: ['Agora a payada é séria.', '*Tu mexeu com o cantor errado, porra.'], h_mimo: ['Assim eu gravo um disco pra ti.', 'Continua, que eu faço a segunda voz.'],
      r_desculpa: ['Desculpado. Mas vira verso.', 'Passou. Que nem moda ruim.'],
      ganhou: ['Autógrafo só depois do carreteiro!', 'Essa vai virar milonga.'], perdeu: ['Perdi, mas com métrica.', '*Puta merda, me venceram no meu baile.'],
      r_palavrao: ['Isso não rima com nada!', 'Boca suja e mão vazia.', '*Vai tomar no cu em dó maior!', '*Palavrão com melodia, caralho! Assim ó!'],
      r_provoca: ['Bonito o verso. Copiou de quem?', 'Provocação boa tem rima.'], r_ladrao: ['Ladrão de corações, só.', '*Ladrão é o cacete, isso é ensaio!'],
      r_medo: ['Medo eu tenho é de microfonia.', 'Correr? De bota nova? Nunca.'], r_mae: ['Mãe é verso sagrado.'], r_sorte: ['Sorte é ensaio que ninguém viu.'],
      r_oi: ['Buenas e me espalho!', 'Oi! Já pediu a música?'], r_elogio: ['Assim eu coro. E eu corando ninguém vê.', 'Bondade tua. Continua.'],
      r_riso: ['Ri no tempo certo, pelo menos.', 'Hahaha! Essa vai pro repertório.'], r_pergunta: ['Respondo cantando, e tu não vai gostar.', 'Pergunta pro gaiteiro.'],
      r_geral: ['Isso dá uma milonga.', 'Fala mais, tô anotando a letra.', 'Bah. Profundo que nem poço.']
    },
    nena: {
      inicio: ['Senta, meu filho. Já comeu? Já vai apanhar.', 'Trouxe bolinho. E um facão pra cortar.', 'Joga direitinho, que a vó tá de olho.'],
      envido: ['Um pontinho de tricô.', 'A vó tem uns docinhos aqui.', 'Envido, meu anjo.'],
      real: ['Agora com cobertura.', 'Real, que nem a coroa que me deve respeito.'],
      falta: ['A vó vai limpar o prato.', 'Tudo, que eu durmo cedo.'],
      flor: ['Do meu jardim, meu bem.', 'Colhi hoje cedinho.'],
      truco: ['Olha o chinelo!', 'A vó tá pedindo com carinho. Por enquanto.', 'Truco, meu amor.'],
      retruco: ['Não responde pra mais velha.', 'Agora de cinta.'],
      vale4: ['Reza, meu filho.', 'Quatro netos, quatro tentos.'],
      quero: ['Claro que a vó quer.', 'Vem cá, me dá esse truco.', '*Quero, seu merdinha. Com todo o amor.'],
      correu_truco: ['Deixei a panela no fogo.', 'A vó tá sem os óculos.', '*Ai, que carta de merda, Deus me perdoe.'],
      correu_envido: ['Hoje a vó só tem farelo.', 'Fica pra ti, tu tá magrinho.'],
      ganhou_envido: ['Come tudinho.', 'A vó conta desde antes de ter número.', '*Toma, seu bostinha. Deus te abençoe.'],
      perdeu_envido: ['Que bonitinho, sabe somar.', 'Vou contar pra tua mãe.', '*Puta que pariu. Desculpa, Nossa Senhora.'],
      tu_correu_truco: ['Isso, foge que tá esfriando. Pega um casaco.', 'Medroso, mas educado.', '*Cagou nas fraldas, foi?'],
      tu_correu_envido: ['Nem quis ver o que a vó fez?', 'Come antes de correr!'],
      tu_baralho: ['Já vai? Leva um bolinho.', 'Cansou, meu anjo?'],
      ganhou_vaza: ['Essa a vó guarda no avental.', 'Mais um pontinho no crochê.'],
      perdeu_vaza: ['Pega, tu tá em fase de crescimento.', 'A vó deixou.', '*Merda. Digo, mel.'],
      parda: ['Dividam direitinho.', 'Empate. Que coisa fofa.'],
      ganhou_volta: ['Lavou, passou, ganhou.', 'Vai chorar? Tem lenço na gaveta.', '*A velha aqui é foda, meu filho.'],
      perdeu_volta: ['Tá de castigo.', 'Vou lembrar disso no Natal.', '*Filho duma égua de carta!'],
      ganhou_flor: ['A minha é regada todo dia.'], perdeu_flor: ['Pisou no meu canteiro.'],
      demora: ['Meu filho, a vó tem oitenta e seis.', 'Já fiz meia manga de blusão.', '*Joga, cacete, que a novela começou!'],
      estourou: ['Dormiu? Deixa que a vó cobre.', 'Tempo! Que nem bolo queimado.'],
      h_raiva: ['Cadê meu chinelo?', '*Agora tu vai ver a velha puta da cara.'], h_mimo: ['Ai, que amor. Quer mais um bolinho?', 'Tu é o meu preferido. Não conta pros outros.'],
      r_desculpa: ['A vó perdoa. O chinelo, não sei.', 'Dá um beijo aqui e joga.'],
      ganhou: ['Quem lava a louça é quem perde!', 'A vó avisou. Agora come.'], perdeu: ['Tá fora do testamento.', '*Que merda! E eu ainda fiz bolinho.'],
      r_palavrao: ['Vou lavar essa boca com sabão!', 'Olha a boca, que a vó ainda alcança a orelha.', '*Vai tomar no cu tu, meu anjo. E põe um casaco.', '*Aprendi essa em 1957, caralho. Inventa outra.'],
      r_provoca: ['Que abusado! Puxou o avô.', 'Fala isso perto do chinelo.'], r_ladrao: ['Ladrona? A vó? Só de coração.', '*Eu roubo é tua orelha, seu bosta.'],
      r_medo: ['Eu criei sete. Medo de quê?', 'Medo eu tenho é de corrente de ar.'], r_mae: ['Tua mãe merece ligação. Já ligou hoje?'], r_sorte: ['Sorte não, novena.'],
      r_oi: ['Oi, meu amor! Tá magrinho!', 'Buenas! Limpou os pés?'], r_elogio: ['Ai, para. Fala mais.', 'Que guri bem criado!'],
      r_riso: ['Ri, ri, que faz bem pra digestão.'], r_pergunta: ['Pergunta depois de comer.', 'A vó não ouviu. A vó nunca ouve essas.'],
      r_geral: ['Que bom, meu anjo. Joga.', 'Fala mais alto, tô sem o aparelho.', 'Aham. E a namorada?']
    },
    lauro: {
      inicio: ['Senta.', 'Atravessei a fronteira pra isso. Capricha.', 'Falo pouco. Ganho bastante.'],
      envido: ['Declaro uns pontos.', 'Sem nota.', 'Passa ou não passa?'],
      real: ['Mercadoria boa.', 'O preço subiu.'], falta: ['A carga inteira.', 'Tudo. Sem troco.'],
      flor: ['Importada.', 'Essa veio de Rivera.'],
      truco: ['Truco. Sem recibo.', 'Paga ou some.', 'Truco. Pensa bem.'],
      retruco: ['Mais caro agora.', 'Tu que pediu.'], vale4: ['Última oferta.', 'Quatro. Tranca a porteira.'],
      quero: ['Fechado.', 'Quero.', '*Quero, porra. Anda.'],
      correu_truco: ['Hoje não compensa.', 'Mudou o turno da guarda.', '*Mercadoria de merda. Passo.'], correu_envido: ['Carga vazia.', 'Fica com o troco.'],
      ganhou_envido: ['Conferido.', 'Entregue. Assina aqui.', '*Paga, caralho.'], perdeu_envido: ['Me passaram a perna.', '*Merda de balança viciada.'],
      tu_correu_truco: ['Bom negócio pra mim.', 'Correu na alfândega.', '*Se borrou na barreira.'], tu_correu_envido: ['Nem abriu a caixa.', 'Assustou com o preço?'],
      tu_baralho: ['Abandono de carga.', 'Boa viagem.'],
      ganhou_vaza: ['Passou.', 'Uma do lado de cá.'], perdeu_vaza: ['Perda calculada.', '*Bosta.'], parda: ['Fronteira seca.', 'Metade pra cada lado.'],
      ganhou_volta: ['Lucro.', 'Prazer em negociar.', '*É assim que se faz, porra.'], perdeu_volta: ['Anotado. Eu cobro depois.', '*Puta merda. Apreenderam tudo.'],
      ganhou_flor: ['A tua não passa na inspeção.'], perdeu_flor: ['Falsificaram a minha.'],
      demora: ['O caminhão tá ligado.', 'Tempo é mercadoria.', '*Anda logo, caralho.'], estourou: ['Prazo vencido.', 'Fechou a fronteira.'],
      h_raiva: ['Tu não devia ter dito isso.', '*Agora a conta vem em dobro, porra.'], h_mimo: ['Te faço um desconto.', 'Gostei de ti. Problema teu.'],
      r_desculpa: ['Aceito. Com juros.', 'Tá. Uma vez.'],
      ganhou: ['Negócio encerrado.', 'Se perguntarem, tu nunca me viu.'], perdeu: ['Isso não aconteceu.', '*Puta que pariu. Fui assaltado.'],
      r_palavrao: ['Guarda essa pra guarda.', 'Já ouvi pior em dois idiomas.', '*Vai à merda. Carajo.', '*Vai se foder. Sem nota fiscal.'],
      r_provoca: ['Hm.', 'Late, late.'], r_ladrao: ['Comerciante.', '*Ladrão é o imposto, porra.'],
      r_medo: ['Cruzei rio de noite. Joga.', 'Não trabalho com isso.'], r_mae: ['Não mete família no negócio.'], r_sorte: ['Logística.'],
      r_oi: ['Buenas.', 'Ninguém te seguiu, né?'], r_elogio: ['Obrigado. Não espalha.', 'Hm. Bom.'],
      r_riso: ['Não vi graça. Mas anotei.'], r_pergunta: ['Quem quer saber?', 'Sem comentários.'], r_geral: ['Hm.', 'Entendi. Não vi nada.', 'Fala menos. Joga mais.']
    }
  };

  /* Ditados do Rio Grande e as graças do blefe, cada um no seu jeito. Entram junto com as frases de cima.
     susto: levou um revés grande | blefe_pego: blefou e apanhou | blefe_deu: blefou e colou | blefe_envido: cantou sem ponto e quiseram
     pegou_blefe: o outro lado blefou e apanhou | escapa: tá tão faceiro que entrega o próprio blefe | h_alto e h_baixo: moral lá em cima ou no chão */
  const MAIS = {
    amancio: {
      inicio: ['Te aprochega, vivente. O mate tá pronto e a surra também.', 'Não tá morto quem peleia. Mas tu vai cansar.'],
      truco: ['Tô mais firme que palanque em banhado.', 'Agora a cobra vai fumar palheiro.'], quero: ['Mais firme que prego em polenta, mas quero.', 'Quero. Não tá morto quem peleia.'],
      correu_truco: ['Vou sair de fininho, que nem guri que quebrou o vaso.', 'Isso aí é mais difícil que nadar de poncho.'], correu_envido: ['Minha mão tá mais curta que coice de porco.'],
      ganhou_volta: ['Quietinho que nem água de poço, e levei.', 'Boi lerdo bebe água suja, guri.'], perdeu_volta: ['Me fui a la cria.', 'Mais sofrido que joelho de freira em Semana Santa.'],
      demora: ['Tu é mais devagar que enterro de viúva rica.', 'Te decide, que o minuano não espera.'], tu_correu_truco: ['Te assustou que nem véia em canoa.'],
      perdeu: ['Me caiu os butiá do bolso. E eram os últimos.'], r_geral: ['Bobagem é espirrar na farofa. Joga.', 'Capaz!'], r_provoca: ['Tu é mais grosso que dedo destroncado.', 'Te aquieta, guaipeca.'],
      susto: ['Bah, me caiu os butiá do bolso!', 'Mas que barbaridade, tchê!', 'Essa foi de renguear cusco.', '*Puta merda, me caiu os butiá e a guaiaca junto.'],
      blefe_pego: ['Viu? Por isso que eu não minto. Não tenho prática.', 'Uma mentira por ano, e tu me pega.', 'Fui mentir depois de velho. Bem feito.', 'Mentira tem perna curta, e a minha ainda manca.', '*Fui blefar e me caguei nas bombachas.'],
      blefe_deu: ['Eu não tinha nada. Setenta anos de cara séria servem pra isso.', 'Tu acreditou no velho? Que guri educado.', 'Cara de santo, mão de chinelo.'],
      blefe_envido: ['Cantei de teimoso. Ponto que é bom, nada.', 'O ouvido ruim é meu, mas a conta era pior.'],
      pegou_blefe: ['Blefe na minha frente? Eu inventei isso, guri.', 'Tua cara te entregou antes da carta.', 'Gambá cheira gambá, guri.', '*Quis me enrolar com essa mão de merda?'],
      escapa: ['Tu é tão educado que eu fico sem jeito: não tenho nada.', 'Pra ti eu não minto, guri. Isso aí é só barulho.'],
      h_alto: ['Hoje eu tô mais faceiro que guri de bombacha nova.', 'Tô rejuvenescendo, guri. Uns quarenta anos.'], h_baixo: ['Tô mais encolhido que tripa na brasa.', 'Não é meu dia. Vou jogar só com carta.']
    },
    zulmira: {
      inicio: ['Aqui é bolicho de respeito. Deixa a faca na porta e o feijão na mesa.'],
      truco: ['Truco. Tô mais ligada que rádio de preso.'], quero: ['Quero. E põe mais uma rodada.'], correu_truco: ['Tá mais caro que cavalo de corrida. Passo.', 'Minha mão tá mais vazia que bolicho em segunda-feira.'],
      correu_envido: ['Mais por fora que cotovelo de caminhoneiro, esses meus pontos.'], ganhou_volta: ['Tô mais contente que mosca em tampa de xarope.', 'De grão em grão a Zulmira enche o papo.'],
      perdeu_volta: ['Que dia. Mais azedo que mate de ontem.', 'Bah. Até o salame chorou.'], demora: ['Tu tá mais enrolado que namoro de cobra.', 'Desempaca, vivente!'],
      tu_correu_truco: ['Saiu mais ligeiro que cavalo de carteiro.', 'Ficou mais quieto que guri cagado. Que houve?'], r_geral: ['Tu tá mais perdido que cebola em salada de frutas.', 'Bem capaz!'], r_provoca: ['Tu é mais chato que mosca em bolicho. E disso eu entendo.'],
      susto: ['Me caiu os butiá do bolso, e olha que eu uso avental!', 'Mas bah! Quem deixou esse vivente entrar?', 'Que trago amargo, esse.', '*Puta que pariu, me caiu os butiá e o caixa.'],
      blefe_pego: ['Vendi gato por lebre e tu pediu a nota.', 'Propaganda enganosa. Me processa.', 'Era vitrine. Estoque, nada.', '*Tentei te empurrar uma merda e tu conferiu.'],
      blefe_deu: ['Vendi vento e tu pagou à vista.', 'Prateleira vazia, vivente. Tu comprou a embalagem.', 'Não tinha nada no balcão. Volte sempre!'],
      blefe_envido: ['Cobrei sem ter o produto. Acontece.', 'O preço era de picanha, e a carne era de pescoço.'],
      pegou_blefe: ['Cheque sem fundo eu conheço de longe.', 'Nota falsa, vivente? No meu balcão?', 'Quis pagar com botão. Aqui não.', '*Me vendeu merda embrulhada em papel de presente.'],
      escapa: ['Pra freguês bom eu conto: não tem nada na prateleira.', 'Fica entre nós: esse truco é só vitrine.'],
      h_alto: ['Caixa cheio, sorriso largo. Hoje eu tô impossível.', 'Movimento bom! Vou até abrir filial.'], h_baixo: ['O caixa tá negativo. Agora eu só vendo com garantia.', 'Vou recontar o estoque. E tuas cartas junto.']
    },
    nico: {
      inicio: ['Tô mais faceiro que lambari de sanga! Coitado de ti!', 'Te prepara, que hoje vai dar cusco com sono!'],
      truco: ['TRUCO! Segura o tranco, vivente!', 'Truco! E tô mais nervoso que potro com mosca no ouvido!'], quero: ['Quero! Se é pra se lascar, que seja de espora!', 'Quero! Me larga! Ninguém me segura!'],
      correu_truco: ['Me fui! Mais ligeiro que cavalo de carteiro!', 'Tô fora! Mais liso que sabão em sanga!'], ganhou_volta: ['Ah, eu sou mais eu! Oigalê!', 'Mais faceiro que ganso novo em taipa de açude!'],
      perdeu_volta: ['Mais perdido que cusco em procissão!', 'Mais feio que briga de foice no escuro!', '*Tô mais fodido que cusco em dia de foguete!'], demora: ['Tu tá mais parado que água de poço!', 'Desembucha, criatura de Deus!'],
      tu_correu_truco: ['Correu que nem gato de água fria!', 'Abriu do pala! ABRIU DO PALA!'], r_geral: ['Oigalê! Não entendi, mas oigalê!', 'Tu tá mais por fora que surdo em bingo!'],
      susto: ['ME CAIU OS BUTIÁ DO BOLSO! Todos! Tem um rolando ali!', 'BAH! BAH! Mas BAH!', 'Mas que tal? Mas QUE TAL?', '*PUTA QUE PARIU! Me caiu os butiá, o bolso e as calça!'],
      blefe_pego: ['Tá, eu menti! Mas menti com convicção!', 'Eu grito desse tamanho pra tapar o buraco das cartas!', 'Era blefe! Sempre é blefe! Como é que tu descobriu?', 'Me pelei! Fui buscar lã e voltei tosquiado!', '*Me fodi, mas me fodi gritando!'],
      blefe_deu: ['ERA MENTIRA! Era tudo mentira! Hahaha!', 'Eu tinha NADA! Nada! Um nada bem bonito!', 'Tu correu de um grito! De um GRITO!', '*Te ganhei com porra nenhuma na mão!'],
      blefe_envido: ['Pontos? Que pontos? Eu tinha era garganta!', 'Cantei sem saber a música!'],
      pegou_blefe: ['MENTIROSO! Adorei! Me ensina!', 'Olha só, um colega de profissão!', 'Blefe mais furado que bota de peão! E olha que eu sou do ramo!', '*Mentiu mal pra caralho! Vem pra minha escola!'],
      escapa: ['Tu é tão gente boa que vou te contar: não tenho NADA!', 'Truco! É blefe! Ops. Esquece! Não esquece? Bah.'],
      h_alto: ['Ninguém me segura! Nem eu!', 'Tô mais metido que piolho em costura!'], h_baixo: ['Perdido por um, perdido por mil! Agora eu grito dobrado!', 'Tô no fundo do poço! E vou cavar!']
    },
    bento: {
      inicio: ['Abram cancha, que chegou o cantor!'], truco: ['Truco! Esse eu trouxe na garupa do verso.'], quero: ['Quero! Que baile sem peleia não tem graça.'],
      correu_truco: ['Vou dançar noutra bailanta.', 'Sem par eu não danço, e aqui não tem nem par.'], ganhou_volta: ['Mais faceiro que gaiteiro em casamento!', 'Essa foi de tapar o salão de poeira!'],
      perdeu_volta: ['Mais desafinado que bêbado tocando gaita.', 'Mais sem graça que dançar com a irmã em bailanta.'], demora: ['Tu tá mais comprido que milonga de bêbado.'],
      tu_correu_truco: ['Pediu água no meio da chula!'], r_geral: ['Mas bah, tchê, que verso xucro.', 'Trilegal. Agora joga.'],
      susto: ['Me caiu os butiá do bolso, e no meio do refrão!', 'Barbaridade! Rebentou a corda da viola!', 'Que tombo! Nem na chula eu caio assim.', '*Bah, caralho! Me caiu os butiá e o tom!'],
      blefe_pego: ['Dublei. Fui pego no playback.', 'Era só introdução. Música, não tinha.', 'Rimei truco com maluco. Foi isso.', 'Fiz pose de solista e era coro.', '*Cantei de galo e saí de pinto, porra.'],
      blefe_deu: ['Era tudo gogó. Obrigado, obrigado!', 'Te ganhei no gogó, sem uma nota na mão!', 'Improviso puro. Tu dançou.'],
      blefe_envido: ['Prometi trinta e entreguei um verso.', 'Minha conta rima, mas não soma.'],
      pegou_blefe: ['Desafinou no blefe! Eu ouvi daqui.', 'Playback! Esse truco era playback!', 'Bonita a pose. Faltou a música.', '*Blefe de merda, mas a interpretação foi linda.'],
      escapa: ['Pra fã eu canto a verdade: tô sem nada.', 'Essa é dedicada a ti: é tudo gogó, meu bem.'],
      h_alto: ['Tô afinado, tô bonito e tô ganhando!', 'Hoje até a gaita me aplaude!'], h_baixo: ['Acabou a inspiração. Vou tocar baixinho.', 'Coração partido, viola no saco.']
    },
    nena: {
      inicio: ['Entra, meu filho, que tá um frio de renguear cusco.'], truco: ['Truco, meu guri. Bota um casaquinho antes.'], quero: ['A vó quer, meu anjo. Não tá morto quem peleia.'],
      correu_truco: ['A vó vai ver se a cuca já assou.', 'Isso não é pra minha pressão.'], ganhou_volta: ['Quem não ouve a vó, ouve coitado.', 'Mais fácil que tirar cusco de cima do sofá.'],
      perdeu_volta: ['Ai, que me deu até uma tontura.', 'Mais sem graça que sopa de hospital.'], demora: ['Tu tá mais atrapalhado que guri em dia de primeira comunhão.'],
      tu_correu_truco: ['Ficou mais branco que coalhada, coitadinho.'], r_geral: ['Bem capaz, meu filho.', 'Te aquieta e come.'], r_provoca: ['Tu tá mais respondão que papagaio de bolicho.'],
      susto: ['Ai, meu Deus, me caiu os butiá do bolso do avental!', 'Mas bah, guri! Quase que a vó vai a la cria!', 'Me acode, que me subiu a pressão!', '*Puta merda! A vó disse merda? Disse. Puta merda!'],
      blefe_pego: ['A vó mentiu. Vou me confessar no domingo.', 'Tava sem os óculos, jurava que era um três.', 'Era só pra ver se tu tava prestando atenção.', 'Mentira de vó não conta, viu?', '*Fui mentir e me lasquei, puta merda. Dez ave-marias.'],
      blefe_deu: ['A vó não tinha nada, bobinho. Come um bolinho.', 'Caiu na conversa da vó! Que nem teu avô.', 'Tinha nada, meu amor. Só carinho.'],
      blefe_envido: ['A vó somou o número da casa junto.', 'Contei os netos em vez dos pontos.'],
      pegou_blefe: ['Mentindo pra vó? O nariz já cresceu.', 'Eu criei sete. Conheço cara de mentira.', 'Que feio! Vai pro cantinho pensar.', '*Mentindo pra velha com essa mão de bosta? Que vergonha.'],
      escapa: ['Vem cá, que a vó te conta: não tenho nadinha.', 'A vó não consegue mentir pra ti. Isso é blefe, meu amor.'],
      h_alto: ['A vó tá mais faceira que pinto no lixo!', 'Hoje tem cuca pra todo mundo!'], h_baixo: ['Vocês não têm pena de uma velha? Pois agora eu também não.', 'Chega de ser boazinha.']
    },
    lauro: {
      inicio: ['Buenas. Luz baixa. Voz também.'], truco: ['Truco. Bem capaz que tu queira.'], quero: ['Quero. Lo que venga.'], correu_truco: ['Me fui.', 'Guincho na estrada. Volto outra hora.'],
      ganhou_volta: ['Mais quieto que água de poço. E mais fundo.'], perdeu_volta: ['Barbaridade.', 'Furou o pneu. Só isso.'], demora: ['Mais devagar que fila da aduana.'],
      tu_correu_truco: ['Largou a carga e fugiu a pé.'], r_geral: ['Bah.', 'Capaz.'],
      susto: ['Me caiu os butiá.', 'Bah.', 'Não estava no manifesto.', '*Carajo. Me caiu os butiá do bolso falso.'],
      blefe_pego: ['Fundo falso. Tu achou.', 'Documento frio. Admito.', 'Caixa vazia. Acontece.', '*Me pegaram, porra. Quero meu advogado.'],
      blefe_deu: ['A caixa tava vazia.', 'Nunca teve carga.', 'Passei nada, e tu pagou frete.'],
      blefe_envido: ['Declarei o que não tinha.', 'Peso errado na nota.'],
      pegou_blefe: ['Amador.', 'Conheço documento falso. Eu faço.', 'Tua mão tremeu na barreira.', '*Blefe de merda. Sem ofensa.'],
      escapa: ['Vou te dever essa: a caixa tá vazia.', 'Só pra ti. Não tem nada.'],
      h_alto: ['Hoje a fronteira tá aberta.', 'Bons ventos.'], h_baixo: ['Tô perdendo dinheiro. Não gosto.', 'Vou conferir tudo duas vezes.']
    }
  };
  for (const r in MAIS) for (const k in MAIS[r]) FALAS[r][k] = [...(FALAS[r][k] || []), ...MAIS[r][k]];

  /* o que o parceiro solta, qualquer um deles */
  const PARCERIA = {
    p_boa: ['Isso, parceir[o|a]!', 'Bah, que mão!', 'Assim eu até descanso.', 'Tu e eu contra o mundo!', '*Boa, caralho!', '*Que jogada do cacete!'],
    p_ruim: ['Deixa comigo a próxima.', 'Calma, que eu tenho plano.', 'Tu viu o meu sinal?', 'A gente busca.', '*Puta merda, parceir[o|a]!'],
    p_volta: ['Dá cá um abraço!', 'Feijão nosso!', 'Essa dupla vai longe.', '*Chupa, que é nossa, porra!'],
    /* tu blefou e te pegaram | ele blefou e pegaram ele | o blefe dele colou */
    p_blefe: ['Valeu a intenção, parceir[o|a].', 'Eu quase acreditei em ti!', 'Blefou bonito. Pena as cartas.', 'Me avisa antes, que eu faço cara de rico!', '*Que blefe do caralho! Deu errado, mas que blefe!'],
    p_pego: ['Foi mal, parceir[o|a]. Me empolguei.', 'Desculpa! Me caiu os butiá do bolso.', 'Era pra assustar. Assustou só a nós.', 'Não me olha assim, que eu sei.', '*Fiz merda, parceir[o|a]. Eu sei.'],
    p_deu: ['Viu? Eu não tinha nada!', 'Aprende comigo: cara feia vale carta.', 'Shhh. Finge que eu tinha.', '*Não tinha porra nenhuma, parceir[o|a]!'],
    p_xinga: ['Tô do teu lado, criatura!', 'Xinga pra lá, não pra cá!', '*Mira nos outros, porra!'],
    p_elogio: ['Fala isso pros de lá ouvirem.', 'Só jogo bem contigo.'],
    p_geral: ['Fala baixo, que eles escutam.', 'Disfarça e joga.', 'Entendi. Acho.']
  };

  const RECADOS = [
    ['Palavrão', 1, ['Puta que pariu!', 'Vai tomar no cu!', 'Joga logo, caralho!', 'Filh[o|a] da puta!', 'Vai se foder!', 'Que carta de merda!', 'Tu é cag[ão|ona], porra!', 'Baralho do caralho!', 'Engole essa, arrombad[o|a]!', 'Larg[o|a] pra caralho!', 'Guampud[o|a]!', 'Vai à merda!']],
    ['Bem gaudério', 0, ['Me caiu os butiá do bolso!', 'Mas que barbaridade!', 'Te aquieta, guaipeca!', 'Tá mais perdido que cusco em procissão!', 'Não tá morto quem peleia!', 'Bem capaz!', 'Tô mais firme que palanque em banhado!', 'Abriu do pala!', 'Tu é mais grosso que dedo destroncado!']],
    ['Provocar', 0, ['Isso aí é blefe!', 'Corre, que é teu esporte!', 'Tá com medo, tchê?', 'Paga pra ver!', 'Meu cusco joga melhor.', 'Tô com as duas mais altas.', 'Pede água!', 'Vai chorar no mate?']],
    ['Reclamar', 0, ['Que sorte é essa?', 'Só vem carta podre!', 'Essas cartas tão marcadas!', 'Ladr[ão|a]!', 'Embaralha direito isso!']],
    ['Na boa', 0, ['Buenas!', 'Bem jogado!', 'Tu joga muito!', 'Bah, essa doeu.', 'Te respeito, tchê.', 'Desculpa, foi mal.', 'kkkkkk']]
  ];

  const genero = (t, fem) => t.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m, f) => (fem ? f : m));
  /* saco de frases: só repete depois de usar todas */
  const sacos = {}, ultima = {};
  function pega(rival, k, boca) {
    const todas = (PARCERIA[k] || FALAS[rival][k] || []).filter(t => boca || t[0] !== '*'); if (!todas.length) return '';
    const id = rival + k + boca; let l = sacos[id];
    if (!l?.length) {
      l = sacos[id] = todas.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      if (l.length > 1 && l.at(-1) === ultima[id]) l.unshift(l.pop());
    }
    return genero(ultima[id] = l.pop(), false).replace(/^\*/, '');
  }

  /* entende por alto o que o jogador escreveu */
  const TIPOS = [
    ['r_ladrao', /ladr|roub|trapac|marcad|embaralh/], ['r_mae', /\bmae\b/],
    ['r_palavrao', /puta|\bput[ao]s?\b|caralh|porra|merda|\bcus?\b|\bcuz|fod[ae]|\bfude|foder|fdp|\bvsf\b|\bvtnc\b|\bpqp\b|bosta|arrombad|cacete|desgrac|cuza|corn[oa]|guampud|cagao|cagona|otari|babaca|idiota|imbecil|burr[oa]/],
    ['r_medo', /medo|corre|froux|arreg|cagao|cagona|pede agua|chorar/], ['r_sorte', /sorte|\blarg[oa]\b|carta podre|podre/],
    ['r_riso', /k{3,}|(ha){2,}|(he){2,}|(rs){2,}/], ['r_elogio', /bem jogad|boa jogad|parabens|joga muito|mandou bem|obrigad|valeu|essa doeu|gostei/],
    ['r_oi', /^(oi|ola|opa|buenas|bom dia|boa tarde|boa noite|e ai|fala)\b/], ['r_provoca', /blefe|blefa|mentir|paga|cusco|ganhar|perde|surra|duas mais altas|truco/], ['r_pergunta', /\?/]
  ];
  const limpo = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* xingar a jogada pode; atacar o que a pessoa é, ou mandar se matar, não entra na mesa */
  const BARRADO = /macac[oa]|criou?l[oa]|\bviad|\bveado|\bbich(a|ona)\b|baitol|sapatao|travec|retardad|mongol(oid|\b)|(se|te) mat[ae]\b/;
  const SERIO = /me matar|suicid|(quero|queria|vou) morrer|tirar a minha vida|acabar com a minha vida/;
  /* mede o recado: bom ou ruim, leve ou pesado, e se mexe com o brio */
  const PESADO = /filh[oa] da puta|\bfdp\b|toma\w* (no|na|nesse)( teu| seu| meio do)? ?cu|\bvtnc\b|\bvsf\b|(vai|va|pode) (se|te) fod|\b(se|te) fode|te foder|que te pariu|arrombad|desgrac|\btua mae\b|\bsua mae\b|lixo|verme/;
  const MEDIO = /ladr|trapac|roub|corn[oa]|guampud|cagao|cagona|otari|babaca|imbecil|idiota|burr[oa]|merda (pra|para) (ti|tu|voce)|vai a merda|a merda|vai cagar|nao (joga|sabe|presta|vale)|joga (mal|nada)|ruim|velh[oa] (chat|gaga|burr)/;
  const LEVE = /guaipeca|dedo destroncado|mais perdid|puta|caralh|porra|merda|bosta|cacete|\bcu\b|fod|sorte|podre|marcad|blefe|blefa|mentir|surra|cusco|chor/;
  const BRIO = /medo|corre|froux|arreg|pede agua|duvido|paga pra ver|cagao|cagona|cusco|chorar|tem coragem|abriu do pala|te aquieta/;
  const OTIMO = /craque|\bfera\b|genio|mestre|admir|respeito|ador|\bamo\b|querid|lind[oa]|maravilh|\b(o|a) melhor\b|joga muito|gente boa|gente fina/, BOM = /bem jogad|boa jogad|\bboa\b|parabens|mandou bem|obrigad|valeu|essa doeu|gostei|abraco|\bmate\b.*\?|^(oi|ola|opa|buenas|bom dia|boa tarde|boa noite)\b/, PERDAO = /desculp|perdao|foi mal|me perdoa/;
  /* tipo: do que se trata; cada um tem o seu ponto fraco (humor.js) */
  function tom(texto) { const m = mede(texto), t = limpo(texto); return { ...m, tipo: m.v < 0 ? (TIPOS.find(([, r]) => r.test(t)) || ['r_provoca'])[0] : '' }; }
  function mede(texto) {
    const t = limpo(texto), brio = BRIO.test(t);
    if (PESADO.test(t)) return { v: -1, peso: 3, brio };
    if (MEDIO.test(t)) return { v: -1, peso: 2, brio };
    if (PERDAO.test(t)) return { v: 1, peso: 2, brio: false, perdao: true };
    if (OTIMO.test(t)) return { v: 1, peso: 2, brio: false };
    if (BOM.test(t) && !brio) return { v: 1, peso: 1, brio: false };
    if (LEVE.test(t) || brio) return { v: -1, peso: 1, brio };
    return { v: 0, peso: 0, brio: false };
  }
  function responde(rival, texto, boca) {
    const t = limpo(texto);
    if (SERIO.test(t)) return { serio: 'Pausa no jogo. Se isso é sério, não fica só com isso: liga 188 (CVV), de graça, a qualquer hora, ou chama alguém de confiança agora.' };
    if (BARRADO.test(t)) return { barrado: 'Xingar a jogada pode. Esse tipo de coisa, na minha mesa, não.' };
    const m = tom(texto), tipo = m.perdao ? 'r_desculpa' : m.v > 0 && !/^(oi|ola|opa|buenas|bom dia|boa (tarde|noite))\b/.test(t) ? 'r_elogio' : (TIPOS.find(([, r]) => r.test(t)) || [m.v < 0 ? 'r_provoca' : 'r_geral'])[0];
    return { tom: m, fala: () => pega(rival, tipo, boca) };
  }
    /* no online: o que não entra na mesa, e a versão com asterisco pra quem não quer ver palavrão */
  const barra = texto => (SERIO.test(limpo(texto)) ? 'serio' : BARRADO.test(limpo(texto)) ? 'barrado' : '');
  const SUJO = /\bput[ao]s?\b|caralh|porra|merda|bosta|cacete|\bcu\b|\bcuz|fod[aei]|\bfude|\bfdp\b|\bvsf\b|\bvtnc\b|\bpqp\b|arrombad|cag(ao|ou|ona)|desgrac/;
  const limpa = texto => texto.split(/(\s+)/).map(p => (SUJO.test(limpo(p)) ? p[0] + '*'.repeat(Math.max(2, p.length - 1)) : p)).join('');
  return { pega, responde, tom, barra, limpa, RECADOS, genero, FALAS };
})();
if (typeof module !== 'undefined') module.exports = Prosa;

/* A partida com gente sentada: quem é pessoa, quem é computador, humor, sinais, tempo e próxima volta.
   Funções puras sobre um objeto que vira JSON. O jogo no celular e o servidor do online usam as mesmas. */
const Partida = (() => {
  const LIMITE = 60000, PERFIL = {
    amancio: { nome: 'Seu Amâncio', curto: 'Amâncio', blefe: .2, prudencia: .9, amostras: 160 },
    zulmira: { nome: 'Dona Zulmira', curto: 'Zulmira', fem: true, blefe: .8, prudencia: .5, amostras: 160 },
    nico: { nome: 'Nico Trovoada', curto: 'Nico', blefe: 1.5, prudencia: .1, amostras: 160 },
    bento: { nome: 'Bento Payador', curto: 'Bento', blefe: 1.2, prudencia: .35, amostras: 160 },
    nena: { nome: 'Vó Nena', curto: 'Vó Nena', fem: true, blefe: .55, prudencia: .65, amostras: 160 },
    lauro: { nome: 'Lauro Fronteira', curto: 'Lauro', blefe: .95, prudencia: .45, amostras: 220 }
  };
  const time = p => p % 2;
  const bot = (P, p) => P.gente[p].tipo === 'bot' || !!P.gente[p].fora;
  const cara = (P, p) => P.gente[p].rival || 'zulmira';      // quem joga por uma pessoa que sumiu

  /* gente: [{tipo:'pessoa', id, nome}, {tipo:'bot', rival}], na ordem dos assentos */
  function nova({ gente, flor = true, testa = false }, rng = Math.random, agora = 0) {
    const n = gente.length, P = { gente: gente.map(x => ({ ...x })), s: Motor.novoJogo({ n, flor, testa }, rng), humor: {}, seq: 0, prazo: 0, faltas: Array(n).fill(0), prontos: [], blefes: [], conta: gente.map(() => ({ envidos: 0, flores: 0 })) };
    gente.forEach((x, p) => { if (x.tipo === 'bot') P.humor[p] = Humor.novo(); });
    sinaliza(P); marcaPrazo(P, agora);
    return P;
  }

  /* o parceiro do computador mostra o que tem de bom logo que recebe as cartas */
  function sinaliza(P) {
    for (const p of P.s.ativos) {
      if (!bot(P, p)) continue;
      const l = Motor.sinaisPossiveis(P.s, p), k = l.find(x => /^[17]/.test(x)) || l.find(x => x === '3') || l.find(x => x === 'nada');
      if (k) Motor.sinal(P.s, p, k);
      if (l.includes('flor')) Motor.sinal(P.s, p, 'flor');
      else if (l.includes('envido') && Motor.pontosEnvido(P.s.maos[p]) >= 25) Motor.sinal(P.s, p, 'envido');
    }
  }
  /* o relógio corre pra quem tem a palavra; lances do computador dão folga pra tela mostrar */
  function marcaPrazo(P, agora, folga = 0) { P.prazo = agora + LIMITE + folga; }

  const contaFeita = (P, ev) => { for (const e of ev) if (e.t === 'pontos' && P.s.tento) { const c = P.conta[P.s.tento.quem]; if (e.motivo === 'envido') c.envidos++; if (e.motivo === 'flor') c.flores++; } };
  /* ---------- o que a mesa faz com cada um ----------
     Quem é do computador comemora, sofre e se envergonha. Os blefes ficam guardados aqui dentro:
     nunca saem na visão nem no lance, só viram graça (P.graca, no jogo sem internet) depois de resolvidos. */
  const ENVIDOS = ['envido', 'real', 'falta'];
  function sentimentos(P, p, a, ev) {
    const s = P.s, G = [], virou = {}, robos = w => s.ativos.filter(q => P.humor[q] && !P.gente[q].fora && time(q) === w);
    const vive = (q, que, peso) => { const v = P.humor[q] && Humor.vive(P.humor[q], P.gente[q].rival, que, peso); if (v) virou[q] = v; };
    P.blefes ??= [];
    const ultimo = (w, tipo) => P.blefes.findLast(b => time(b.p) === w && b.tipo === tipo), risca = b => { P.blefes = P.blefes.filter(x => x !== b); };
    for (const e of ev) {
      if (e.t !== 'pontos') continue;
      const L = 1 - e.p, truco = e.motivo === 'truco' || e.motivo === 'correu', peso = truco ? e.n : e.n / 2;
      for (const q of robos(e.p)) vive(q, 'ganha', peso);
      for (const q of robos(L)) vive(q, 'perde', peso);
      if (e.motivo === 'envido') { const b = ultimo(L, 'envido'); if (b) { risca(b); vive(b.p, 'pego', 1); if (P.humor[b.p]) G.push({ k: 'blefe_envido', p: b.p }); } }
      if (e.motivo === 'truco' && s.nivel > 1) {
        const b = ultimo(L, 'truco');
        if (b) { vive(b.p, 'pego', e.n); G.push({ k: 'blefe_pego', p: b.p }); } else if (e.n >= 3) for (const q of robos(L).slice(0, 1)) G.push({ k: 'susto', p: q });
      }
      if (e.motivo === 'correu') {
        const c = ultimo(e.p, 'truco'), b = ultimo(L, 'truco');      // o blefe de quem ficou colou; o de quem correu depois do aumento, não
        if (b) { vive(b.p, 'pego', e.n); if (P.humor[b.p]) G.push({ k: 'blefe_pego', p: b.p, calado: true }); }
        else if (c && P.humor[c.p] && Math.random() < Humor.JEITO[P.gente[c.p].rival].conta) G.push({ k: 'blefe_deu', p: c.p });
      }
    }
    return { graca: G, virou };
  }
  const ato = (P, p, a, ev, extra) => { contaFeita(P, ev); const x = sentimentos(P, p, a, ev); if (P.graca) extra = { ...extra, ...x }; P.seq++; if (P.s.fim) P.prontos = []; return { seq: P.seq, p, t: a.t, ev, ...extra }; };

  function joga(P, p, a) { const ev = Motor.aplicar(P.s, p, a.t === 'carta' ? { t: 'carta', i: a.i } : { t: a.t }); return ato(P, p, a, ev); }
  function pessoaJoga(P, p, a) {
    /* blefe da pessoa: só no jogo sem internet, medido com o que ela mesma enxerga */
    const sem = P.graca && a.t === 'truco' && Motor.chances(Motor.visao(P.s, p)).volta < .35; if (sem) (P.blefes ??= []).push({ p, tipo: 'truco' });
    const x = joga(P, p, a); P.faltas[p] = 0; return x;
  }

  /* Quem é do computador e tem a palavra. Se tem pessoa no time que pode responder, a palavra é dela. */
  function vezDoBot(P) {
    const pode = Motor.quemPode(P.s); if (!pode.length || pode.some(p => !bot(P, p))) return null;
    return pode;
  }
  function botJoga(P, rng = Math.random, amostras) {
    const pode = vezDoBot(P); if (!pode) return null;
    const p = pode[Math.floor(rng() * pode.length)], r = cara(P, p), base = { ...PERFIL[r] }; if (amostras) base.amostras = amostras;
    const h = P.gente[p].fora ? null : P.humor[p], perfil = h ? Humor.perfil(base, h, r) : base; if (amostras) perfil.amostras = Math.min(perfil.amostras, amostras * 1.6);
    const a = Motor.pensar(Motor.visao(P.s, p), perfil, rng);
    if (a.sem) (P.blefes ??= []).push({ p, tipo: ENVIDOS.includes(a.t) ? 'envido' : 'truco' });
    const x = joga(P, p, a);
    if (P.graca && a.sem && a.t === 'truco' && h && Humor.derretido(h) && rng() < Humor.JEITO[r].solta) x.escapa = true;      // derreteu tanto que entregou
    return x;
  }

  /* tempo esgotado: joga pela pessoa. Quem falha duas vezes seguidas fica de fora e o computador assume até voltar. */
  function tempo(P) {
    const pode = Motor.quemPode(P.s); if (!pode.length) return null;
    for (const p of pode) if (!bot(P, p) && ++P.faltas[p] >= 2) P.gente[p].fora = true;
    const p = pode[0], a = Motor.noTempo(P.s, p);
    const x = joga(P, p, a); x.tempo = true; return x;
  }
  function volta(P, p) { if (P.gente[p].saiu || !P.gente[p].fora) return false; delete P.gente[p].fora; P.faltas[p] = 0; return true; }

  function proxima(P, rng = Math.random, agora = 0) {
    if (!P.s.fim || P.s.vencedor !== null) return null;
    P.blefes = [];
    for (const p in P.humor) Humor.esfria(P.humor[p], P.gente[p].rival);
    Motor.novaMao(P.s, rng); sinaliza(P); P.prontos = []; marcaPrazo(P, agora);
    P.seq++; return { seq: P.seq, p: null, t: 'mao', ev: [] };
  }
  function sinal(P, p, k) { Motor.sinal(P.s, p, k); P.seq++; return { seq: P.seq, p, t: 'sinal', ev: [], so: time(p) }; }

  /* o que a pessoa fala mexe com o computador do outro lado (e agrada ou irrita o do lado dela) */
  function ouve(P, de, texto, tom) {
    const virou = {};
    for (const p in P.humor) if (time(+p) !== time(de)) { const v = Humor.sente(P.humor[p], P.gente[p].rival, tom, texto.toLowerCase()); if (v) virou[p] = v; }
    return virou;
  }

  /* o que sai pra cada assento: nunca o objeto P inteiro */
  function visao(P, p) {
    const v = Motor.visao(P.s, p);
    v.seq = P.seq; v.prazo = P.prazo;
    v.gente = P.gente.map((x, q) => ({ tipo: x.tipo, id: x.id, nome: x.tipo === 'bot' ? PERFIL[x.rival].nome : x.nome, rival: x.rival, foto: x.foto, fora: !!x.fora, saiu: !!x.saiu, humor: P.humor[q] ? Humor.rotulo(P.humor[q], x.rival) : null }));
    v.prontos = P.prontos.length;
    return v;
  }
  /* ato como a pessoa do assento p vê (sinal é só do time) */
  const paraAssento = (x, p) => (x.so !== undefined && x.so !== time(p) ? { seq: x.seq, p: null, t: 'nada', ev: [] } : x);

  return { LIMITE, PERFIL, nova, bot, pessoaJoga, vezDoBot, botJoga, tempo, volta, proxima, sinal, ouve, visao, paraAssento, marcaPrazo };
})();
if (typeof module !== 'undefined') module.exports = Partida;

export { Motor, Humor, Prosa, Partida };

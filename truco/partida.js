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

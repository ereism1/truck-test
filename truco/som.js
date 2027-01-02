/* O som da mesa: efeitos, milonga e as vozes dos cantos. Tudo gravado em sons/, feito por oficina/som/.
   O navegador só libera áudio depois do primeiro toque na tela, então nada carrega antes dele. */
const Som = (() => {
  const TRILHAS = [['milonga', 45.056], ['milonga2', 52.48], ['milonga3', 38.4], ['milonga4', 43.008]], MARGEM = .15;                              // nome e duração da volta; tem sobra nas pontas pra emendar sem estalo
  const NIVEL = { musica: .18, baixa: .065, voz: 1, efeito: .8, carta: .9, tique: .7, hm: .14 };      // o hm fica abaixo da milonga e bem abaixo dos cantos
  const VOZES = ['nico', 'amancio', 'lauro', 'bento', 'zulmira', 'nena'], CANTOS = ['truco', 'retruco', 'vale4', 'envido', 'real', 'falta', 'flor', 'contraflor', 'resto', 'quero', 'naoquero', 'baralho', ...[2, 3, 4, 5, 6].flatMap(i => ['quero' + i, 'naoquero' + i])];
  const EFEITOS = ['carta1', 'carta2', 'carta3', 'embaralha', 'dar', 'truco', 'retruco', 'vale4', 'tento', 'tentos', 'tique', 'vez', 'mao', 'ganha', 'perde'];
  const HMS = ['normal1', 'normal2', 'ironia1', 'ironia2', 'bravo1', 'bravo2', 'bravo3'].map(x => 'hm-' + x); let vezHm = false;
  const quer = { efeitos: true, musica: true, vozes: true };
  let ctx, saida, trilha, laco = null, solto = false, batida = 0, ate = 0, ligando = 0, falando = null, resmungo = null, faixa = 0, trocou = 0;
  const guardado = new Map(), vivos = new Set();

  function abre() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    saida = ctx.createDynamicsCompressor(); saida.threshold.value = -8; saida.ratio.value = 5; saida.connect(ctx.destination);
    trilha = ctx.createGain(); trilha.gain.value = 0; trilha.connect(saida);
  }
  const pega = nome => {
    if (!guardado.has(nome)) {
      const p = fetch(`sons/${nome}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, ruim) => ctx.decodeAudioData(b, ok, ruim)));
      p.catch(() => guardado.delete(nome)); guardado.set(nome, p);
    }
    return guardado.get(nome);
  };
  const pronto = () => solto && ctx?.state === 'running' && !document.hidden;

  /* atraso em segundos; som que demorou demais pra carregar não toca fora de hora */
  async function solta(nome, vol, atraso = 0, tolera = .6) {
    if (!pronto()) return;
    const pedido = ctx.currentTime;
    try {
      const b = await pega(nome); if (!pronto() || ctx.currentTime - pedido > tolera) return;
      const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; g.gain.value = vol; n.connect(g).connect(saida);
      vivos.add(n); n.onended = () => vivos.delete(n);
      let quando = Math.max(ctx.currentTime, pedido + atraso);
      if (nome.includes('-hm-')) { cala(true); resmungo = { n, g }; }
      else if (nome.startsWith('vozes/')) { cala(); falando = { n, g }; } n.start(quando); return b.duration + atraso;
    } catch { }
  }
  /* um grito por vez: quem canta depois atropela o anterior sem estalo */
  function cala(hm) { const quem = hm ? resmungo : falando; if (!quem) return; const { n, g } = quem, t = ctx.currentTime; if (hm) resmungo = null; else falando = null; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .09); try { n.stop(t + .1); } catch { } }
  /* a milonga se encolhe enquanto alguém canta */
  function abaixa(s) {
    if (!laco) return;
    const g = trilha.gain, t = ctx.currentTime; ate = Math.max(ate, t + s);
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(NIVEL.baixa, t + .05); g.setValueAtTime(NIVEL.baixa, ate); g.linearRampToValueAtTime(NIVEL.musica, ate + .8);
  }
  async function musica() {
    const vez = ++ligando;
    if (quer.musica && pronto()) {
      if (laco) return;
      let b; try { b = await pega(TRILHAS[faixa][0]); } catch { if (faixa && vez === ligando) { faixa = 0; musica(); } return; }
      if (vez !== ligando || laco || !quer.musica || !pronto()) return;
      laco = ctx.createBufferSource(); laco.buffer = b; laco.loop = true; laco.loopStart = MARGEM; laco.loopEnd = MARGEM + TRILHAS[faixa][1]; laco.connect(trilha);
      const g = trilha.gain, t = ctx.currentTime; ate = 0; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(NIVEL.musica, t + 1.2); laco.start(0, .25);
    } else if (!quer.musica && laco) {
      const l = laco, g = trilha.gain, t = ctx.currentTime; laco = null; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .3); l.stop(t + .35);
    }
  }

  /* saiu da partida: a milonga da vez se apaga e entra a próxima */
  function troca() {
    if (Date.now() - trocou < 1500) return; trocou = Date.now();
    const velha = TRILHAS[faixa][0]; faixa = (faixa + 1) % TRILHAS.length;
    if (laco) {
      const l = laco, g = trilha.gain, t = ctx.currentTime, sai = trilha; laco = null; trilha = ctx.createGain(); trilha.gain.value = 0; trilha.connect(saida);
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .9); l.onended = () => sai.disconnect(); l.stop(t + 1);
    }
    guardado.delete(velha); musica();                              // solta a memória da que saiu
  }

  function toca(tipo) {
    if (!quer.efeitos) return;
    if (tipo === 'carta') return solta('carta' + (batida = batida % 3 + 1), NIVEL.carta);
    if (tipo === 'ganha' || tipo === 'perde') abaixa(2.4);
    if (EFEITOS.includes(tipo)) solta(tipo, NIVEL[tipo] || NIVEL.efeito);
  }
  function reparte(n) { if (quer.efeitos) { solta('embaralha', .45); for (let i = 0; i < n; i++) solta('dar', NIVEL.efeito, i * .08); } }
  /* o tapa na mesa e o grito logo em cima dele */
  function canta(quem, canto) {
    const tapa = quer.efeitos && ['truco', 'retruco', 'vale4'].includes(canto);
    if (tapa) solta(canto, NIVEL.efeito);
    if (tapa || quer.vozes) abaixa(1.6);
    if (quer.vozes && VOZES.includes(quem) && CANTOS.includes(canto)) solta(`vozes/${quem}-${canto}`, NIVEL.voz, tapa ? .12 : 0, 1);
  }
  /* o "hm" de quem comenta: normal no elogio, irônico no ditado, brabo de 1 a 3 no palavrão. Sai na mesma hora do comentário. */
  function hm(quem, jeito, nivel = 1) {
    if (!quer.vozes || !VOZES.includes(quem)) return;
    solta(`vozes/${quem}-hm-${jeito}${jeito === 'bravo' ? nivel : 1 + (vezHm = !vezHm)}`, NIVEL.hm, 0, .35);
  }
  /* deixa na mão as vozes de quem sentou na mesa */
  function chama(quem) { if (solto && quer.vozes) for (const q of quem) for (const c of [...CANTOS, ...HMS]) pega(`vozes/${q}-${c}`).catch(() => { }); }

  async function acorda() {
    if (!quer.efeitos && !quer.musica && !quer.vozes) return;
    try {
      abre(); if (ctx.state !== 'running') await ctx.resume();
      if (!solto) { solto = true; for (const e of EFEITOS) pega(e).catch(() => { }); dispatchEvent(new Event('truco:som')); }
      musica();
    } catch { }
  }
  const gesto = () => { if (!solto || ctx.state !== 'running' || (quer.musica && !laco)) acorda(); };
  for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, gesto, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx || !solto) return; if (document.hidden) ctx.suspend().catch(() => { }); else ctx.resume().then(musica, () => { }); });

  return {
    toca, canta, hm, troca, chama, reparte, VOZES, CANTOS, EFEITOS,
    ajusta(p) { Object.assign(quer, p); if (!quer.efeitos && !quer.musica && !quer.vozes) { musica(); return; } if (solto) musica(); },
    get estado() { return { solto, ctx: ctx?.state, tocando: !!laco, faixa: TRILHAS[faixa][0], volume: trilha?.gain.value, prontos: [...guardado.keys()], vivos: vivos.size }; }
  };
})();

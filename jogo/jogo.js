/* Tela e andamento da partida. As regras moram no motor.js. */
{
  const $ = id => document.getElementById(id);
  const CHAVE = 'truco-gauderio-v1';
  const RIVAIS = {
    amancio: {
      nome: 'Seu Amâncio', jeito: 'Só canta quando tem carta. Quase sempre.', curto: 'Peão velho, joga firme e blefa pouco.', blefe: .15, prudencia: .9, amostras: 160
    },
    zulmira: {
      nome: 'Dona Zulmira', jeito: 'Bolicheira. Conta as cartas e o troco.', curto: 'Bolicheira, lê o jogo e mistura blefe.', blefe: .45, prudencia: .5, amostras: 160
    },
    nico: {
      nome: 'Nico Trovoada', jeito: 'Grita truco até pra pedir o sal.', curto: 'Blefador. Metade é mentira, descobre qual.', blefe: 1, prudencia: .1, amostras: 160
    }
  };
  const ALVO = 15, LIMITE = 60000;      // tentos da partida e tempo de cada jogada
  const NOMES = ['', '', 'Truco', 'Retruco', 'Vale quatro'];
  /* toda pausa passa por aqui: respeita o ritmo e pode ser pulada com um toque na mesa */
  let pula = null;
  const espera = ms => new Promise(r => { const t = setTimeout(r, ms * prefs.ritmo); pula = () => { clearTimeout(t); r(); }; });
  const parado = matchMedia('(prefers-reduced-motion:reduce)'), largo = matchMedia('(min-width:860px) and (min-height:561px)');
  let s, rival = 'zulmira', ocupado = false, vistos = [0, 0], voltas = [], geracao = 0, audio, nota = '', prosa = [], humor = Humor.novo(), dando = false;
  const le = (c, padrao) => { try { return { ...padrao, ...JSON.parse(localStorage.getItem(c)) }; } catch { return padrao; } }, grava = (c, v) => { try { localStorage.setItem(c, JSON.stringify(v)); } catch { } };
  const prefs = le('truco-gauderio-prefs', { ritmo: 1, boca: true, som: false, vibra: true }), retros = le('truco-gauderio-retros', {});

  /* ---------- guardar ---------- */
  const estado = () => ({ s, rival, voltas, prosa, humor, tela: $('jogo').hidden ? 'menu' : 'jogo' });
  function guarda() { grava(CHAVE, estado()); }
  function guardado() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } }

  /* ---------- som ---------- */
  function toca(tipo) {
    if (prefs.vibra) dispatchEvent(new CustomEvent('truco:lance', { detail: tipo }));     // o app nativo escuta e vibra
    if (!prefs.som) return;
    try {
      audio ??= new AudioContext();
      const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination);
      if (tipo === 'carta') {
        const b = audio.createBuffer(1, audio.sampleRate * .07, audio.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
        const n = audio.createBufferSource(); n.buffer = b; g.gain.value = .5; n.connect(g); n.start();
      } else (tipo === 'truco' ? [196, 262, 330] : tipo === 'ganha' ? [330, 392, 523] : tipo === 'tique' ? [880] : [294, 247]).forEach((f, i) => {
        const o = audio.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(t + i * .1); o.stop(t + i * .1 + .16);
        g.gain.setValueAtTime(.16, t); g.gain.linearRampToValueAtTime(0, t + .5);
      });
    } catch { }
  }

  /* ---------- falas ---------- */
  function texto(e) {
    const q = k => (e.p === 1 ? Prosa.pega(rival, k, prefs.boca) : ''), sobe = e.nivel + (e.sobre === 'truco' ? 2 : 1);
    switch (e.t) {
      case 'envido': return ['Envido!', q('envido')];
      case 'real': return ['Real envido!', q('real')];
      case 'falta': return ['Falta envido!', q('falta')];
      case 'flor': return ['Flor!', q('flor')];
      case 'contraflor': return ['Contra-flor!', q('real')];
      case 'resto': return ['Contra-flor e o resto!', q('falta')];
      case 'achico': return ['Com flor me achico.', ''];
      case 'truco': return [e.sobre === 'truco' ? `Quero ${NOMES[e.nivel + 2].toLowerCase()}!` : NOMES[e.nivel + 1] + '!', q(['truco', 'retruco', 'vale4'][sobe - 2])];
      case 'quero': return [e.sobre === 'flor' ? (e.cadeia.length === 1 ? 'Flor também!' : 'Com flor, quero!') : 'Quero!', q('quero')];
      case 'naoquero': return ['Não quero.', q(e.sobre === 'truco' ? 'correu_truco' : 'correu_envido')];
      case 'canta': return [String(e.n), ''];
      case 'boas': return ['São boas.', ''];
      case 'baralho': return ['Me vou ao baralho.', ''];
    }
  }
  /* balão: título grande opcional e a frase; sempre como texto, nunca como marcação */
  function balao(p, titulo, frase) {
    const el = $(p === 1 ? 'fala' : 'minha'); el.textContent = '';
    if (titulo) { const b = document.createElement('b'); b.textContent = titulo; el.append(b); }
    el.append(frase || ''); el.hidden = false;
    if (p === 1) $('quemsou').style.visibility = largo.matches ? '' : 'hidden';
    el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra');
  }
  async function fala(e) {
    const t = texto(e); if (!t) return;
    balao(e.p, ...t); toca(e.t === 'truco' ? 'truco' : 'fala');
    await espera(e.p === 1 ? 900 + t[1].length * 14 : 550);
  }
  function cala(p) { $(p === 1 ? 'fala' : 'minha').hidden = true; if (p === 1) $('quemsou').style.visibility = ''; }
  /* comentário solto do adversário sobre o que acabou de acontecer */
  async function comenta(k, chance = 1, segura = 1) {
    if (Math.random() > chance) return;
    const t = Prosa.pega(rival, k, prefs.boca); if (!t) return;
    balao(1, '', t); if (segura) await espera((700 + t.length * 20) * segura);
  }
  /* relógio da jogada: só corre na tua vez; para no menu, na tabela de cartas e com o jogo em segundo plano */
  let restam = LIMITE, zera = true, tique = null, ultimo = 0;
  function desliga() { clearInterval(tique); tique = null; $('relogio').hidden = true; }
  function liga() {
    if (zera) { restam = LIMITE; zera = false; }
    clearInterval(tique); ultimo = Date.now(); tique = setInterval(bate, 200); pintaRelogio();
  }
  function pintaRelogio() {
    const n = Math.max(0, Math.ceil(restam / 1000)), el = $('relogio');
    el.hidden = false; el.style.setProperty('--p', Math.max(0, restam / LIMITE)); el.classList.toggle('apuro', n <= 10);
    if (el.firstChild.textContent !== String(n)) { el.firstChild.textContent = n; el.setAttribute('aria-label', `${n} segundos pra jogar`); if (n <= 10 && n > 0) toca('tique'); }
  }
  function bate() {
    const agora = Date.now(), passou = Math.min(1000, agora - ultimo), antes = restam; ultimo = agora;
    if (document.hidden || $('d-aprende').open || $('d-serio').open) return;
    restam -= passou; pintaRelogio();
    if (antes > 30000 && restam <= 30000 && !document.querySelector('dialog[open]')) comenta('demora', 1, 0);
    if (restam <= 0) estoura();
  }
  /* acabou o tempo: corre do que tá pendente ou joga a carta mais fraca */
  async function estoura() {
    desliga(); if (ocupado || Motor.quemAge(s) !== 0) return;
    const g = geracao, l = Motor.acoes(s, 0), corre = l.find(a => a.t === 'naoquero' || a.t === 'achico');
    const a = corre || { t: 'carta', i: s.resta[0].reduce((m, c, i, r) => (Motor.forca(c) < Motor.forca(r[m]) ? i : m), 0) };
    ocupado = true; comandos(); balao(0, 'Acabou o tempo!', corre ? 'Correu por ti.' : 'Foi a carta mais fraca.'); comenta('estourou', 1, 0);
    await espera(1700); if (g === geracao) faz(0, a);
  }

  /* plaquinha de humor no retrato */
  function pintaHumor() {
    const r = Humor.rotulo(humor, rival), el = $('humor'); el.hidden = !r; $('retrato').dataset.h = el.dataset.h = r ? r.cor : '';
    if (r && el.textContent !== r.nome) { el.textContent = r.nome; el.setAttribute('aria-label', `Humor: ${r.nome}`); el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); }
  }

  /* recados do jogador */
  let conversa = 0, leitura = 0;
  function registra(p, t) { prosa.push({ p, t }); if (prosa.length > 40) prosa.shift(); guarda(); }
  async function manda(txt) {
    txt = txt.trim().slice(0, 80); if (!txt || !s) return;
    const c = ++conversa, r = Prosa.responde(rival, txt, prefs.boca), el = $('recado'), solta = ms => new Promise(f => setTimeout(f, ms));
    if (r.serio) { registra(1, r.serio); el.hidden = true; $('serio').textContent = r.serio; $('d-serio').showModal(); return; }
    if (!r.barrado) { registra(0, txt); el.textContent = txt; el.hidden = false; el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); toca('fala'); }
    const virou = r.barrado ? '' : Humor.sente(humor, rival, r.tom, txt.toLowerCase()); guarda();
    leitura = Date.now() + 2600;
    await solta(r.barrado ? 200 : 1000); if (c !== conversa || $('jogo').hidden) return;
    const resp = r.barrado || (virou && Prosa.pega(rival, 'h_' + virou, prefs.boca)) || r.fala(); pintaHumor(); registra(1, resp); balao(1, '', resp);
    await solta(2600); if (c === conversa) el.hidden = true;
  }

  /* ---------- desenho ---------- */
  const lado = (p, rotulo) => {
    const n = s.pts[p];
    const f = Array.from({ length: s.alvo }, (_, i) => `<i class="${i < n ? 'on' : ''}${i < n && i >= vistos[p] ? ' novo' : ''}" style="animation-delay:${Math.max(0, i - vistos[p]) * 60}ms"></i>`).join('');
    return `<div class="lado"><strong>${n}</strong><div><h3><b>${rotulo}${s.mano === p ? '<em>mão</em>' : ''}</b><span>de ${s.alvo}</span></h3><div class="feijoes" aria-hidden="true">${f}</div></div></div>`;
  };
  function placar() {
    $('tentos').innerHTML = lado(0, 'Tu') + lado(1, RIVAIS[rival].nome.split(' ').at(-1));
    vistos = s.pts.slice();
    $('voltas').innerHTML = voltas.slice(-6).reverse().map(v => `<li>${v}</li>`).join('') || '<li>A partida recém começou.</li>';
  }
  function mesa(nova) {
    $('vazas').innerHTML = [0, 1, 2].map(i => {
      const v = s.mesa[i], tem = v && (v.cartas[0] || v.cartas[1]);
      const c = p => v?.cartas[p] ? Arte.carta(v.cartas[p], `p${p}${v.venc === p ? ' ganha' : v.venc === 1 - p ? ' perde' : ''}${nova && nova.i === i && nova.p === p ? ' chega' : ''}`) : '';
      const quem = !v || v.venc === null ? '' : v.venc === Motor.PARDA ? 'Parda' : v.venc === 0 ? 'Tua' : 'Dele'.replace('Dele', rival === 'zulmira' ? 'Dela' : 'Dele');
      return `<div class="vaza"><div class="pilha${tem ? ' tem' : ''}">${c(1)}${c(0)}</div><p>${quem}</p></div>`;
    }).join('');
    $('vale').textContent = nota ? `${nota} · vale ${s.nivel}` : s.nivel === 1 ? 'Volta simples, vale 1 tento' : `${NOMES[s.nivel]} querido, vale ${s.nivel} tentos`;
    $('verso').innerHTML = '<i></i>'.repeat(s.resta[1].length);
  }
  /* diz com todas as letras qual carta ganhou */
  function explica(v) {
    const [a, b] = v.cartas;
    return v.venc === Motor.PARDA ? `Parda: ${Arte.nome(a).toLowerCase()} e ${Arte.nome(b).toLowerCase()} têm a mesma força` : `${Arte.nome(v.cartas[v.venc])} ganha de ${Arte.nome(v.cartas[1 - v.venc]).toLowerCase()}`;
  }
  /* a carta sai de onde estava e pousa na mesa */
  function voa(el, de, atraso = 0) {
    if (!el || !de || parado.matches) return;
    const p = el.getBoundingClientRect(), x = de.left + de.width / 2 - p.left - p.width / 2, y = de.top + de.height / 2 - p.top - p.height / 2;
    el.animate({ translate: [`${x}px ${y}px`, '0 0'], scale: [de.width / p.width || 1, 1] }, { duration: 240, delay: atraso, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
  }
  const ROTULO = a => {
    const pe = s.pend, soma = x => Motor.valorEnvido(s, [...(pe?.tipo === 'envido' ? pe.cadeia : []), x]);
    const vale = n => `vale ${n}`;
    switch (a.t) {
      case 'envido': return ['Envido', vale(soma('envido')), 'E'];
      case 'real': return ['Real envido', vale(soma('real')), 'R'];
      case 'falta': return ['Falta envido', vale(Motor.falta(s)), 'A'];
      case 'flor': return ['Flor', 'vale 3', 'F', 'forte'];
      case 'contraflor': return ['Contra-flor', vale(6), 'C'];
      case 'resto': return ['Contra-flor e o resto', vale(6 + Motor.falta(s)), 'A'];
      case 'achico': return ['Me achico', 'dá 4 tentos', 'N', 'fraco'];
      case 'truco': return pe?.tipo === 'truco' ? ['Quero ' + NOMES[pe.para + 1].toLowerCase(), vale(pe.para + 1), 'T'] : [NOMES[s.nivel + 1], vale(s.nivel + 1), 'T', 'forte'];
      case 'quero': return [pe.tipo === 'flor' && pe.cadeia.length === 1 ? 'Flor também' : 'Quero', pe.tipo === 'truco' ? vale(pe.para) : pe.tipo === 'envido' ? vale(Motor.valorEnvido(s, pe.cadeia)) : vale(6 + (pe.cadeia.includes('resto') ? Motor.falta(s) : 0)), 'Q', 'forte'];
      case 'naoquero': return ['Não quero', `dá ${pe.tipo === 'truco' ? s.nivel : pe.cadeia.length === 1 ? 1 : Motor.valorEnvido(s, pe.cadeia.slice(0, -1))}`, 'N', 'fraco'];
      case 'baralho': return ['Ir ao baralho', `dá ${s.nivel}`, 'B', 'fraco'];
    }
  };
  let teclas = {};
  function comandos() {
    const l = ocupado ? [] : Motor.acoes(s, 0), jogaveis = l.some(a => a.t === 'carta');
    $('cartas').innerHTML = s.resta[0].map((c, i) => `<button data-i="${i}" ${jogaveis ? '' : 'disabled'} aria-label="Jogar ${Arte.nome(c)}">${Arte.carta(c)}</button>`).join('');
    teclas = {};
    const cantos = l.filter(a => a.t !== 'carta');
    const ordem = ['quero', 'truco', 'flor', 'contraflor', 'resto', 'envido', 'real', 'falta', 'naoquero', 'achico', 'baralho'];
    cantos.sort((a, b) => ordem.indexOf(a.t) - ordem.indexOf(b.t));
    $('botoes').innerHTML = cantos.map(a => { const [n, v, k, c = ''] = ROTULO(a); teclas[k] = a; return `<button class="canto ${c}" data-t="${a.t}">${n}<kbd>${k}</kbd><small>${v}</small></button>`; }).join('');
    if (jogaveis) s.resta[0].forEach((_, i) => { teclas[i + 1] = { t: 'carta', i }; });
    const meus = Motor.temFlor(s, 0) ? `flor de ${Motor.pontosFlor(s.maos[0])}` : `${Motor.pontosEnvido(s.maos[0])} de envido`;
    const quem = RIVAIS[rival].nome;
    $('b-conselho').disabled = !l.length;
    $('aviso').textContent = s.fim ? '' : ocupado || !l.length ? `${quem} tá pensando`
      : s.pend ? `${{ truco: `${quem} pediu ${NOMES[s.pend.para]?.toLowerCase()}`, envido: `${quem} cantou envido`, flor: `${quem} cantou flor` }[s.pend.tipo]}. E tu, com ${meus}?`
        : cantos.some(a => ['envido', 'flor'].includes(a.t)) ? `Tua vez${s.mano === 0 ? ', tu é mão' : ''}. Tu tem ${meus}.` : 'Tua vez. Joga uma carta.';
  }
  const MOTIVO = { truco: 'nas cartas', correu: 'na corrida', envido: 'no envido', 'envido não querido': 'no envido corrido', flor: 'na flor' };
  const deitado = matchMedia('(orientation:landscape) and (max-height:560px)');
  function fim() {
    $('fim').hidden = !s.fim; $('mao').style.visibility = $('acoes').style.visibility = s.fim && !deitado.matches ? 'hidden' : ''; if (deitado.matches) $('acoes').style.visibility = s.fim ? 'hidden' : '';
    if (!s.fim) return;
    const acabou = s.vencedor !== null, r = RIVAIS[rival], w = s.fim.venc;
    const curto = p => p === 0 ? 'Tu' : r.nome;
    $('f-tit').textContent = acabou ? (w === 0 ? 'Tu ganhou a partida!' : `${r.nome} levou a partida`) : w === 0 ? 'A volta é tua' : `Volta ${rival === 'zulmira' ? 'da' : 'do'} ${r.nome}`;
    const linhas = [0, 1].map(p => { const l = s.resumo.filter(x => x.p === p); return l.length ? `${curto(p)}: ${l.map(x => `${x.n} ${MOTIVO[x.motivo]}`).join(' e ')}` : ''; }).filter(Boolean);
    $('f-txt').textContent = linhas.join(' · ') + (acabou ? `. ${s.pts[0]} a ${s.pts[1]}.` : '');
    /* quem ganhou envido querido ou flor prova os pontos, e só com as cartas que contam; envido corrido não mostra nada */
    const t = s.tento, flor = t?.tipo === 'flor', prova = t && (flor || s.declarou[t.venc]?.igual !== undefined);
    $('mostra').innerHTML = prova ? Motor.cartasDosPontos(s.maos[t.venc], flor).map(c => Arte.carta(c)).join('') : '';
    $('f-prova').hidden = !prova;
    if (prova) $('f-prova').textContent = `${curto(t.venc)} mostra ${flor ? `a flor de ${Motor.pontosFlor(s.maos[t.venc])}` : `${s.declarou[t.venc].igual} de envido`}`;
    $('b-prox').textContent = acabou ? 'Jogar de novo' : 'Próxima volta';
  }
  function tudo() {
    placar(); mesa(); comandos(); fim();
    if (dando) { dando = false; const de = $('retrato').getBoundingClientRect(); [...$('cartas').children].forEach((b, i) => voa(b, de, i * 80)); toca('carta'); }
  }

  /* ---------- andamento ---------- */
  async function faz(p, a) {
    const g = geracao; ocupado = true; cala(p); limpaDica(); desliga(); zera = true;
    const de = (p === 0 ? $('cartas').children[a.i] : $('verso').lastElementChild)?.getBoundingClientRect();
    const ev = Motor.aplicar(s, p, a); guarda();
    comandos();
    for (const e of ev) {
      if (g !== geracao) return;
      if (e.t === 'carta') {
        const i = s.mesa.findLastIndex(v => v.cartas[p] === e.c), v = s.mesa[i], fechou = v.venc !== null;
        nota = fechou ? explica(v) : ''; toca('carta'); mesa({ p, i });
        voa($('vazas').querySelector('.chega'), p === 1 && !de?.width ? $('retrato').getBoundingClientRect() : de);
        await espera(fechou ? 260 : 240);
      } else if (e.t === 'vaza') {
        if (!s.fim) comenta(e.venc === 1 ? 'ganhou_vaza' : e.venc === 0 ? 'perdeu_vaza' : 'parda', .45, 0);
        await espera(!s.fim && !$('fala').hidden ? 1300 : 900);
      } else if (e.t === 'pontos') {
        placar(); await espera(250);
        if (s.vencedor === null) {
          if (e.motivo === 'envido') await comenta(e.p === 1 ? 'ganhou_envido' : 'perdeu_envido');
          else if (e.motivo === 'envido não querido' && e.p === 1) await comenta('tu_correu_envido');
          else if (e.motivo === 'flor' && (e.p === 0 || s.cantouFlor[0])) await comenta(e.p === 1 ? 'ganhou_flor' : 'perdeu_flor');
        }
      }
      else if (e.t === 'fimMao' || e.t === 'fimJogo') {
        voltas.push(s.resumo.map(x => `${x.p === 0 ? 'Tu' : RIVAIS[rival].nome} +${x.n} ${MOTIVO[x.motivo]}`).join(', ')); guarda();
        if (e.t === 'fimJogo') { const q = retros[rival] ??= [0, 0]; q[e.p]++; grava('truco-gauderio-retros', retros); toca('ganha'); comenta(e.p === 1 ? 'ganhou' : 'perdeu', 1, 0); }
        else if (a.t === 'baralho' || a.t === 'naoquero') { if (p === 0) comenta(a.t === 'baralho' ? 'tu_baralho' : 'tu_correu_truco', 1, 0); }
        else comenta(e.p === 1 ? 'ganhou_volta' : 'perdeu_volta', .85, 0);
      } else await fala(e);
    }
    if (g !== geracao) return;
    ocupado = false; segue();
  }
  async function segue() {
    const g = geracao;
    if (Motor.quemAge(s) !== 1) { cala(0); tudo(); if (s.fim) $('b-prox').focus({ preventScroll: true });
      else liga();
      return; }
    ocupado = true; tudo();
    await espera(Math.max(380 + Math.random() * 480, leitura - Date.now()));
    if (g !== geracao) return;
    faz(1, Motor.pensar(Motor.visao(s, 1), Humor.perfil(RIVAIS[rival], humor, rival)));
  }
  function meu(a) { if (!ocupado && Motor.quemAge(s) === 0) faz(0, a); }
  function proxima() {
    if (!s.fim) return;
    if (s.vencedor !== null) return comeca({ flor: s.flor });
    geracao++; ocupado = false; cala(0); cala(1); nota = ''; dando = true; zera = true; Humor.esfria(humor); pintaHumor(); Motor.novaMao(s); guarda(); segue();
  }
  function comeca(cfg) { geracao++; ocupado = false; vistos = [0, 0]; voltas = []; nota = ''; dando = true; zera = true; desliga(); cala(0); cala(1); s = Motor.novoJogo({ ...cfg, alvo: ALVO }); prosa = []; humor = Humor.novo(); senta(); mostra('jogo'); guarda(); comenta('inicio', 1, 0); leitura = Date.now() + 1500; segue(); }
  function senta() { const r = RIVAIS[rival]; $('retrato').innerHTML = Arte.retrato(rival); $('nome').textContent = r.nome; $('jeito').textContent = r.jeito; pintaHumor(); }

  /* ---------- controles ---------- */
  $('cartas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) meu({ t: 'carta', i: +b.dataset.i }); });
  $('botoes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) meu({ t: b.dataset.t }); });
  $('b-prox').addEventListener('click', proxima);
  /* menu */
  function mostra(tela) { $('menu').hidden = tela !== 'menu'; $('jogo').hidden = tela !== 'jogo'; scrollTo(0, 0); }
  function menu() {
    geracao++; ocupado = false; conversa++; $('recado').hidden = true; desliga(); pula?.(); mostra('menu'); guarda();
    const viva = s && s.vencedor === null && (voltas.length || s.pts[0] + s.pts[1] || s.mesa.length > 1 || s.volta > 1 || s.resta[0].length < 3 || s.resta[1].length < 3 || s.pend || s.tento || s.nivel > 1);
    $('m-segue').hidden = !viva; $('m-joga').textContent = viva ? 'Nova partida' : 'Jogar'; $('m-joga').classList.toggle('forte', !viva);
    if (viva) $('m-onde').textContent = `${s.pts[0]} a ${s.pts[1]} contra ${RIVAIS[rival].nome}`;
    const [g, p] = Object.values(retros).reduce((t, x) => [t[0] + x[0], t[1] + x[1]], [0, 0]), pl = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`;
    $('retros').textContent = g + p ? `${pl(g, 'vitória')} e ${pl(p, 'derrota')} até aqui` : `Mano a mano, até ${ALVO} tentos`;
  }
  $('b-menu').addEventListener('click', menu);
  $('m-segue').addEventListener('click', () => { mostra('jogo'); cala(0); cala(1); vistos = s.pts.slice(); guarda(); segue(); });
  $('m-aprende').addEventListener('click', () => Aprende.abre('passos'));
  $('b-ordem').addEventListener('click', () => Aprende.abre('ordem'));
  $('m-ajusta').addEventListener('click', () => { $('c-som').checked = prefs.som; $('c-boca').checked = prefs.boca; $('c-vibra').checked = prefs.vibra; document.querySelectorAll('[name=ritmo]').forEach(x => { x.checked = +x.value === prefs.ritmo; }); $('d-ajuste').showModal(); });
  $('d-ajuste').addEventListener('change', () => { prefs.som = $('c-som').checked; prefs.boca = $('c-boca').checked; prefs.vibra = $('c-vibra').checked; prefs.ritmo = +document.querySelector('[name=ritmo]:checked').value; grava('truco-gauderio-prefs', prefs); toca('carta'); });
  $('b-pronto').addEventListener('click', () => $('d-ajuste').close());
  $('b-zera').addEventListener('click', () => { for (const x in retros) delete retros[x]; grava('truco-gauderio-retros', retros); menu(); });
  for (const x of ['mesa', 'rival']) $(x).addEventListener('pointerdown', () => { if (ocupado) pula?.(); });

  /* folha de recados */
  function abreProsa() {
    const fem = rival === 'zulmira';
    $('frases').innerHTML = Prosa.RECADOS.filter(([, sujo]) => prefs.boca || !sujo).map(([n, , l]) => `<h3>${n}</h3><div>${l.map(t => `<button type="button" class="canto">${Prosa.genero(t, fem)}</button>`).join('')}</div>`).join('');
    $('t-prosa').textContent = `Recado pr${fem ? 'a' : 'o'} ${RIVAIS[rival].nome}`;
    const h = $('historia'); h.textContent = ''; h.hidden = !prosa.length;
    for (const m of prosa.slice(-8)) { const li = document.createElement('li'); li.className = m.p ? 'dele' : 'meu'; li.textContent = m.t; h.append(li); }
    $('d-prosa').showModal(); h.scrollTop = h.scrollHeight; if (matchMedia('(pointer:fine)').matches) $('i-recado').focus(); else $('t-prosa').focus();
  }
  const enviado = t => { $('d-prosa').close(); $('i-recado').value = ''; document.activeElement?.blur(); manda(t); };
  $('b-recado').addEventListener('click', abreProsa); $('b-recado2').addEventListener('click', abreProsa);
  $('x-prosa').addEventListener('click', () => $('d-prosa').close()); $('x-serio').addEventListener('click', () => $('d-serio').close());
  $('d-prosa').addEventListener('click', e => { if (e.target === $('d-prosa')) $('d-prosa').close(); });
  $('frases').addEventListener('click', e => { const b = e.target.closest('button'); if (b) enviado(b.textContent); });
  $('f-recado').addEventListener('submit', e => { e.preventDefault(); if ($('i-recado').value.trim()) enviado($('i-recado').value); });

  /* conselho: o mesmo raciocínio dos adversários, sem blefe e só com o que tu vê */
  function limpaDica() { document.querySelectorAll('.dica').forEach(x => x.classList.remove('dica')); }
  $('b-conselho').addEventListener('click', () => {
    if (ocupado || Motor.quemAge(s) !== 0) return;
    limpaDica();
    const v = Motor.visao(s, 0), a = Motor.pensar(v, { blefe: 0, prudencia: .45, amostras: 300 }), ch = Motor.chances(v), pc = x => `${Math.round(x * 20) * 5}%`;
    const el = a.t === 'carta' ? $('cartas').children[a.i] : $('botoes').querySelector(`[data-t=${a.t}]`); el?.classList.add('dica');
    const envido = ['envido', 'real', 'falta'].includes(a.t) || s.pend?.tipo === 'envido';
    const faz = a.t === 'carta' ? `Joga ${Arte.nome(v.mao[a.i]).toLowerCase()}` : ROTULO(a)[0];
    $('aviso').textContent = `Conselho: ${faz}. ` + (s.pend?.tipo === 'flor' || a.t === 'flor' ? `Tua flor é de ${Motor.pontosFlor(s.maos[0])}.` : (envido ? ch.envido : ch.volta) < .025 ? (envido ? 'Teu envido é fraco.' : 'Nas cartas, essa volta tá quase perdida.') : `Tua chance ${envido ? 'no envido' : 'de levar a volta'} é de uns ${pc(envido ? ch.envido : ch.volta)}.`);
  });

  $('m-joga').addEventListener('click', () => { document.querySelector(`[name=rival][value=${rival}]`).checked = true; $('d-novo').returnValue = ''; $('d-novo').showModal(); $('r-' + rival).focus(); });
  $('b-volta').addEventListener('click', () => $('d-novo').close());
  $('form-novo').addEventListener('submit', e => {
    e.preventDefault(); $('d-novo').close();
    rival = document.querySelector('[name=rival]:checked').value;
    comeca({ flor: $('c-flor').checked });
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter' && s.fim && !ocupado && document.activeElement === document.body) return proxima();
    if (e.key.toUpperCase() === 'M' && !$('jogo').hidden) { e.preventDefault(); return abreProsa(); }
    const a = teclas[e.key.toUpperCase()]; if (a) meu(a);
  });

  $('gente').innerHTML = Object.entries(RIVAIS).map(([k, r]) => `<label><input type="radio" name="rival" id="r-${k}" value="${k}">${Arte.retrato(k)}<span><b>${r.nome}</b>${r.curto}</span></label>`).join('');
  $('leque').innerHTML = ['7O', '1P', '1E', '7E'].map(x => Arte.carta(Arte.de(x))).join('');

  const abre = d => {
    const v = d?.s ? d : guardado();
    if (v?.s?.maos && RIVAIS[v.rival]) { ({ s, rival, voltas } = v); prosa = v.prosa || []; humor = v.humor || Humor.novo();
      /* partida guardada do tempo dos 24: encurta, ou descarta se já passou de 15 */
      if (s.alvo !== ALVO) { if (Math.max(...s.pts) >= ALVO || s.vencedor !== null) { s = Motor.novoJogo({ flor: s.flor, alvo: ALVO }); voltas = []; prosa = []; } else s.alvo = ALVO; }
      vistos = s.pts.slice(); senta(); }
    const botoes = document.querySelectorAll('#opcoes button'); botoes.forEach(x => { x.disabled = true; });
    Arte.carrega(f => { $('retros').textContent = `Embaralhando… ${Math.round(f * 100)}%`; }).then(() => {
      botoes.forEach(x => { x.disabled = false; });
      if (d?.s && d.tela === 'jogo') { mostra('jogo'); segue(); } else menu();
    });
  };
  const quente = window.claude?.hot;
  quente?.snapshot?.(estado);
  quente?.ready ? quente.ready(abre) : abre(quente?.data);
}

/* A mesa na tela: desenha o que chega, manda o que a pessoa faz. Regras no motor.js, assentos no partida.js.
   Quem alimenta a mesa é uma "fonte": aqui embaixo a do computador (sem internet); a do online mora no online.js. */
const Jogo = (() => {
  const $ = id => document.getElementById(id);
  const CHAVE = 'truco-gauderio-v2', LIMITE = Partida.LIMITE, ALVO = 15;
  const JEITO = {
    amancio: ['Só canta quando tem carta. Quase sempre.', 'Joga firme e blefa pouco. Pavio longo, memória também.'],
    zulmira: ['Bolicheira. Conta as cartas e o troco.', 'Lê o jogo. Braba, ela não grita: faz conta.'],
    nico: ['Grita truco até pra pedir o sal.', 'Blefador de pavio curto. Explode e esquece.'],
    bento: ['Payador. Rima até quando perde.', 'Vai no embalo. Aplauso derrete, derrota murcha.'],
    nena: ['Oitenta e seis anos e um chinelo.', 'Doce, até ouvir palavrão. Aí vem o chinelo.'],
    lauro: ['Fala pouco. Traz de Rivera.', 'Quase nada abala. O que abala, ele não esquece.']
  };
  const NOMES = ['', '', 'Truco', 'Retruco', 'Vale quatro'], MODOS = { 2: 'Mano a mano', 4: 'Duplas', 6: 'Trios' };
  const parado = matchMedia('(prefers-reduced-motion:reduce)'), largo = matchMedia('(min-width:860px) and (min-height:561px)'), deitado = matchMedia('(orientation:landscape) and (max-height:560px)');
  const le = (c, padrao) => { try { return { ...padrao, ...JSON.parse(localStorage.getItem(c)) }; } catch { return padrao; } }, grava = (c, x) => { try { localStorage.setItem(c, JSON.stringify(x)); } catch { } };
  const prefs = le('truco-gauderio-prefs', { ritmo: 1, boca: true, efeitos: true, musica: true, vozes: true, vibra: true }), retros = le('truco-gauderio-retros', {});
  const sorteia = l => l[Math.floor(Math.random() * l.length)];

  /* v = o que eu enxergo da partida; fonte = de onde vêm os lances */
  let v = null, fonte = null, ocupado = false, enviando = false, vistos = [0, 0], voltas = [], prosa = [], geracao = 0, nota = '', dando = false, fila = [], andando = false;
  const emTime = () => v.n > 2, nosso = p => p % 2 === v.p % 2, eu = () => v.p % 2, rel = p => (p - v.p + v.n) % v.n;
  const G = p => v.gente[p], nomeDe = p => (p === v.p ? 'Tu' : G(p).nome), outro = () => 1 - v.p, minhaVez = () => v.espera.includes(v.p) && v.acoes.length > 0;
  /* toda pausa passa por aqui: respeita o ritmo e pode ser pulada com um toque na mesa */
  let pula = null;
  const espera = ms => new Promise(r => { const t = setTimeout(r, ms * prefs.ritmo * (fila.length > 3 ? .4 : 1)); pula = () => { clearTimeout(t); r(); }; });

  /* ---------- som ---------- */
  const vibra = tipo => { if (prefs.vibra) dispatchEvent(new CustomEvent('truco:lance', { detail: tipo })); };     // o app nativo escuta e vibra
  function toca(tipo) {
    vibra(tipo);
    Som.toca(tipo);
  }
  const ajustaSom = () => Som.ajusta({ efeitos: prefs.efeitos, musica: prefs.musica, vozes: prefs.vozes });
  /* cada um com a sua voz: os do bolicho têm a própria; tu e a gente do online pegam uma que esteja livre na mesa */
  function vozDe(p) {
    if (G(p).rival) return G(p).rival;
    const livres = Som.VOZES.filter(x => !v.gente.some(g => g.rival === x)), minha = ['lauro', 'nico', 'bento', 'amancio'].find(x => livres.includes(x)) || 'lauro';
    if (p === v.p) return minha;
    const gente = v.gente.map((_, q) => q).filter(q => q !== v.p && !G(q).rival), resto = livres.filter(x => x !== minha);
    return resto[gente.indexOf(p) % resto.length] || 'nico';
  }
  /* todo comentário sai com um "hm". Palavrão atrás de palavrão da mesma pessoa vai ficando mais brabo; frase limpa acalma */
  let braveza = {};
  function resmunga(p, txt) {
    if (!txt) return; const j = Prosa.jeito(txt), b = braveza[p] || 0;
    braveza[p] = j.k === 'bravo' ? Math.min(3, b + j.peso) : Math.max(0, b - 1);
    Som.hm(vozDe(p), j.k, braveza[p]);
  }
  const vozes = () => [...new Set(v.gente.map((_, p) => vozDe(p)))];
  /* seis jeitos de querer e de não querer: o balão em português, a voz sempre em espanhol, na mesma ordem de sons/vozes/quero2..6.
     Sai do estado da partida, e não de sorteio, pra todo mundo no online ver e ouvir a mesma coisa */
  const QUER = { quero: ['Quero!', 'Quero muito!', 'Vou querer!', 'Claro que quero!', 'Como é que não vou querer!', 'Quero, e com gosto!'], naoquero: ['Não quero.', 'Ia querer, mas não quero!', 'Assim não quero!', 'Hoje não quero!', 'Essa eu não quero!', 'Nem de graça eu quero!'] };
  const jeitoDeQuerer = e => (v.pts[0] * 5 + v.pts[1] * 7 + e.p * 11 + v.mesa.length * 3 + v.mano + { envido: 0, truco: 4, flor: 1 }[e.sobre || 'envido'] + (e.cadeia?.length || 0)) % 6;
  const CANTO = e => (e.t === 'truco' ? ['truco', 'retruco', 'vale4'][e.nivel + (e.sobre === 'truco' ? 2 : 1) - 2] : e.t === 'quero' && e.sobre === 'flor' ? (e.cadeia.length === 1 ? 'flor' : 'quero') : QUER[e.t] ? e.t + (jeitoDeQuerer(e) ? jeitoDeQuerer(e) + 1 : '') : { florjunto: 'flor', achico: 'naoquero' }[e.t] || e.t);

  /* ---------- falas ---------- */
  const SINAL = { '1E': ['o espadão', 'Espadão'], '1P': ['o bastião', 'Bastião'], '7E': ['o 7 de espadas', '7 espada'], '7O': ['o 7 de ouros', '7 ouro'], 3: ['um três', 'Um 3'], 2: ['um dois', 'Um 2'] };
  const dizSinal = x => (x.k === 'nada' ? 'Tô mal de carta.' : x.k === 'flor' ? `Tenho flor de ${x.n}.` : x.k === 'envido' ? `Tenho ${x.n} de envido.` : `Tô com ${SINAL[x.k][0]}.`);
  const curtoSinal = x => (x.k === 'nada' ? 'Tá mal' : x.k === 'flor' ? `Flor ${x.n}` : x.k === 'envido' ? `Envido ${x.n}` : SINAL[x.k][1]);
  function texto(e) {
    const r = !fonte.online && e.p !== v.p && G(e.p).rival, q = k => (r ? Prosa.pega(r, k, prefs.boca) : ''), sobe = e.nivel + (e.sobre === 'truco' ? 2 : 1);
    switch (e.t) {
      case 'envido': return ['Envido!', q('envido')];
      case 'real': return ['Real envido!', q('real')];
      case 'falta': return ['Falta envido!', q('falta')];
      case 'flor': return ['Flor!', q('flor')];
      case 'florjunto': return ['Flor também!', ''];
      case 'contraflor': return ['Contra-flor!', q('real')];
      case 'resto': return ['Contra-flor e o resto!', q('falta')];
      case 'achico': return ['Com flor me achico.', ''];
      case 'truco': return [e.sobre === 'truco' ? `Quero ${NOMES[e.nivel + 2].toLowerCase()}!` : NOMES[e.nivel + 1] + '!', q(e.escapa ? 'escapa' : ['truco', 'retruco', 'vale4'][sobe - 2])];
      case 'quero': return [e.sobre === 'flor' ? (e.cadeia.length === 1 ? 'Flor também!' : 'Com flor, quero!') : QUER.quero[jeitoDeQuerer(e)], q('quero')];
      case 'naoquero': return [QUER.naoquero[jeitoDeQuerer(e)], q(e.sobre === 'truco' ? 'correu_truco' : 'correu_envido')];
      case 'canta': return [String(e.n), ''];
      case 'boas': return ['São boas.', ''];
      case 'baralho': return ['Me vou ao baralho.', ''];
    }
  }
  /* balão de cada um: o meu perto da mão, o do rival no retrato, os da roda embaixo da foto */
  const elBalao = p => (p === v.p ? $('minha') : emTime() ? $('roda').querySelector(`[data-p="${p}"] .fala`) : $('fala'));
  function balao(p, titulo, frase) {
    const el = elBalao(p); if (!el) return; el.textContent = '';
    if (titulo) { const b = document.createElement('b'); b.textContent = titulo; el.append(b); }
    el.append(frase || ''); el.hidden = false;
    if (p !== v.p && !emTime()) $('quemsou').style.visibility = largo.matches ? '' : 'hidden';
    if (emTime() && p !== v.p) { $('roda').querySelectorAll('.fala').forEach(x => { if (x !== el) x.hidden = true; }); encaixa(el); }
    el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra');
  }
  /* na roda o balão fica preso à foto sem sair da tela */
  function encaixa(el) {
    el.style.left = '0px'; const pai = el.parentElement.getBoundingClientRect(), w = el.offsetWidth, tela = $('jogo').getBoundingClientRect();
    const x = Math.max(tela.left + 6, Math.min(tela.right - w - 6, pai.left + pai.width / 2 - w / 2));
    el.style.left = `${x - pai.left}px`; el.style.setProperty('--bico', `${pai.left + pai.width / 2 - x}px`);
  }
  async function fala(e) {
    const t = texto(e); if (!t) return;
    balao(e.p, ...t); if (e.t === 'truco') vibra('truco'); Som.canta(vozDe(e.p), CANTO(e)); if (t[1]) resmunga(e.p, t[1]);
    await espera(e.p !== v.p ? 900 + t[1].length * 14 + Math.max(0, t[0].length - 10) * 25 : 550);
  }
  function cala(p) { const el = elBalao(p); if (el) el.hidden = true; if (p !== v.p && !emTime()) $('quemsou').style.visibility = ''; }
  const calaTodos = () => { $('minha').hidden = $('fala').hidden = true; $('quemsou').style.visibility = ''; $('roda').querySelectorAll('.fala').forEach(x => { x.hidden = true; }); };
  /* comentário solto de alguém do computador sobre o que acabou de acontecer */
  const robos = deles => v.ativos.filter(p => p !== v.p && G(p).rival && nosso(p) !== deles);
  async function comenta(k, chance = 1, segura = 1, quem) {
    if (fonte.online || Math.random() > chance) return;
    const p = quem ?? sorteia(robos(!k.startsWith('p_'))); if (p === undefined) return;
    const t = Prosa.pega(G(p).rival, k, prefs.boca); if (!t) return;
    balao(p, '', t); resmunga(p, t); if (segura) await espera((700 + t.length * 20) * segura);
  }

  /* blefe resolvido: quem blefou ri de si, e alguém do outro lado não perdoa */
  async function graceja({ k, p, calado }) {
    if (fonte.online) return; const g = geracao, meuParceiro = p !== v.p && nosso(p);
    const outroLado = sorteia(v.ativos.filter(q => q !== v.p && G(q).rival && q % 2 !== p % 2)), parceiro = sorteia(robos(false).filter(q => q !== p));
    if (p === v.p) { await comenta('pegou_blefe', .9, 1.3, outroLado); if (g === geracao && parceiro !== undefined) await comenta('p_blefe', .75, 1.2, parceiro); return; }
    await comenta(meuParceiro && k === 'blefe_pego' && Math.random() < .5 ? 'p_pego' : meuParceiro && k === 'blefe_deu' && Math.random() < .5 ? 'p_deu' : k, 1, 1.5, p);
    if (g === geracao && k === 'blefe_pego' && !calado && outroLado !== undefined) await comenta('pegou_blefe', .65, 1.3, outroLado);
  }
  /* espadão ou bastião engolindo carta grande dói mais */
  const matou = x => x && Motor.forca(x.cartas[x.venc]) >= 13 && x.cartas.some((c, q) => c && q % 2 !== x.venc % 2 && Motor.forca(c) >= 10);

  /* ---------- relógio ----------
     Contra o computador ele para no menu, na tabela de cartas e com o jogo em segundo plano. No online corre sempre. */
  let restam = LIMITE, zera = true, tique = null, ultimo = 0, ate = 0;
  function desliga() { clearInterval(tique); tique = null; $('relogio').hidden = true; $('roda').querySelectorAll('.foto').forEach(x => x.style.removeProperty('--p')); $('retrato').style.removeProperty('--p'); }
  function liga() {
    if (fonte.online) ate = v.prazoAqui; else if (zera) { restam = LIMITE; zera = false; }
    clearInterval(tique); ultimo = Date.now(); tique = setInterval(bate, 200); bate();
  }
  function pintaRelogio() {
    const n = Math.max(0, Math.ceil(Math.min(LIMITE, restam) / 1000)), el = $('relogio'), meu = minhaVez(), f = Math.min(1, Math.max(0, restam / LIMITE));
    el.hidden = !meu;
    if (!meu) { for (const p of v.vezDeles) { const alvo = emTime() ? $('roda').querySelector(`[data-p="${p}"] .foto`) : $('retrato'); alvo?.style.setProperty('--p', f); } return; }
    el.style.setProperty('--p', f); el.classList.toggle('apuro', n <= 10);
    if (el.firstChild.textContent !== String(n)) { el.firstChild.textContent = n; el.setAttribute('aria-label', `${n} segundos pra jogar`); if (n <= 10 && n > 0) toca('tique'); }
  }
  function bate() {
    const agora = Date.now(), passou = Math.min(1000, agora - ultimo), antes = restam; ultimo = agora;
    if (fonte.online) { restam = ate - agora; pintaRelogio(); if (restam <= -900) { desliga(); fonte.tempo(); } return; }
    if (document.hidden || $('d-aprende').open || $('d-serio').open) return;
    restam -= passou; pintaRelogio();
    if (antes > 30000 && restam <= 30000 && !document.querySelector('dialog[open]')) comenta('demora', 1, 0);
    if (restam <= 0) estoura();
  }
  /* acabou o tempo contra o computador: corre do que tá pendente ou joga a carta mais fraca */
  async function estoura() {
    desliga(); if (ocupado || !minhaVez()) return;
    const g = geracao, corre = v.pend; ocupado = true; comandos(); balao(v.p, 'Acabou o tempo!', corre ? 'Correu por ti.' : 'Foi a carta mais fraca.'); comenta('estourou', 1, 0);
    await espera(1700); if (g === geracao) { ocupado = false; fonte.tempo(); }
  }

  /* plaquinha de humor no retrato (mano a mano) */
  function pintaHumor() {
    if (emTime()) return roda();
    const r = G(outro()).humor, el = $('humor'); el.hidden = !r; $('retrato').dataset.h = el.dataset.h = r ? r.cor : '';
    if (r && el.textContent !== r.nome) { el.textContent = r.nome; el.setAttribute('aria-label', `Humor: ${r.nome}`); el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); }
  }

  /* ---------- recados ---------- */
  let conversa = 0, leitura = 0, somem;
  function registra(quem, t, meu) { prosa.push({ quem, t, meu }); if (prosa.length > 40) prosa.shift(); guarda(); }
  /* recado grande no meio da mesa */
  function estampa(txt, quem, ms = 3600) {
    const el = $('recado'); el.textContent = ''; if (quem) { const b = document.createElement('small'); b.textContent = quem; el.append(b); } el.append(txt);
    el.hidden = false; el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); toca('fala'); clearTimeout(somem); if (ms) somem = setTimeout(() => { el.hidden = true; }, ms);
  }
  const barrado = () => 'Xingar a jogada pode. Esse tipo de coisa, na mesa, não.';
  async function manda(txt) {
    txt = txt.trim().slice(0, 80); if (!txt || !v) return;
    const b = Prosa.barra(txt);
    if (b === 'serio') { $('serio').textContent = Prosa.responde('amancio', txt, false).serio; $('d-serio').showModal(); return; }
    if (fonte.online) { if (b) return estampa(barrado(), 'Aviso'); registra('Tu', txt, true); estampa(txt, 'Tu'); resmunga(v.p, txt); return fonte.manda(txt); }
    const c = ++conversa, solta = ms => new Promise(f => setTimeout(f, ms)), deles = robos(true), amigos = robos(false); if (!deles.length) return;
    const quem = sorteia(deles), rv = G(quem).rival, r = Prosa.responde(rv, txt, prefs.boca);
    if (!b) { registra('Tu', txt, true); estampa(txt, '', 0); resmunga(v.p, txt); }
    const virou = b ? {} : fonte.ouve(txt, r.tom); v.gente = fonte.visao().gente; guarda();
    leitura = Date.now() + 2600;
    await solta(b ? 200 : 1000); if (c !== conversa || $('jogo').hidden) return;
    const cheio = Object.keys(virou).find(q => virou[q] === 'raiva' || virou[q] === 'mimo'), palpite = !b && !cheio && amigos.length && r.tom.v && Math.random() < .25;
    const p = cheio ?? (palpite ? sorteia(amigos) : quem), qr = G(p).rival;
    const resp = b ? r.barrado : palpite ? Prosa.pega(qr, r.tom.v < 0 ? 'p_xinga' : 'p_elogio', prefs.boca) : (cheio && Prosa.pega(qr, 'h_' + virou[p], prefs.boca)) || r.fala(); pintaHumor(); registra(G(p).nome, resp); balao(+p, '', resp); resmunga(+p, resp);
    await solta(2600); if (c === conversa) $('recado').hidden = true;
  }
  /* recado que chegou de outra pessoa pela internet */
  function chegou(p, txt) { if (!v || $('jogo').hidden) return; resmunga(p, txt); if (!prefs.boca) txt = Prosa.limpa(txt); registra(G(p).nome, txt); balao(p, '', txt); toca('fala'); const el = elBalao(p); clearTimeout(el.some); el.some = setTimeout(() => { if (el.textContent === txt) cala(p); }, 5000); }

  /* ---------- desenho ---------- */
  const foto = (g, classe = '') => (g.rival ? Arte.retrato(g.rival) : `<img class="${classe}" src="${Arte.gente(g)}" alt="" width="256" height="256" draggable="false">`);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const lado = (w, rotulo) => {
    const n = v.pts[w], ant = vistos[w];
    const f = Array.from({ length: v.alvo }, (_, i) => `<i class="${i < n ? 'on' : ''}${i < n && i >= ant ? ' novo' : ''}" style="animation-delay:${Math.max(0, i - ant) * 60}ms"></i>`).join('');
    return `<div class="lado"><strong>${n}</strong><div><h3><b><i>${esc(rotulo)}</i>${v.mano % 2 === w ? '<em>mão</em>' : ''}</b>${rotulo.length > 8 ? '' : `<span>de ${v.alvo}</span>`}</h3><div class="feijoes" aria-hidden="true">${f}</div></div></div>`;
  };
  const apelido = g => Partida.PERFIL[g.rival]?.curto || g.nome;
  const eles = () => (emTime() ? 'Eles' : apelido(G(outro())));
  function placar() {
    $('tentos').innerHTML = lado(eu(), emTime() ? 'Nós' : 'Tu') + lado(1 - eu(), eles());
    vistos = v.pts.slice();
  }
  /* roda de duplas e trios: da esquerda pra direita, na ordem de quem senta à minha volta */
  function roda() {
    const el = $('roda'); if (!emTime()) return;
    const ordem = Array.from({ length: v.n - 1 }, (_, i) => (v.p + v.n - 1 - i) % v.n);
    if (el.children.length !== ordem.length || +el.firstChild?.dataset.p !== ordem[0]) {
      el.innerHTML = ordem.map(p => `<div class="gente${nosso(p) ? ' nosso' : ''}" data-p="${p}"><button class="foto" aria-label="${esc(G(p).nome)}"></button><em>mão</em><b class="hm" hidden></b><h3></h3><p class="diz"></p><div class="fala" hidden aria-live="polite"></div></div>`).join('');
    }
    for (const d of el.children) {
      const p = +d.dataset.p, g = G(p), f = d.querySelector('.foto'), quem = (g.rival || '') + (g.foto || '') + g.nome; if (f.dataset.q !== quem) { f.dataset.q = quem; f.innerHTML = foto(g); }
      d.classList.toggle('mao', v.mano === p && !v.fim); d.classList.toggle('vez', !v.fim && v.vezDeles.includes(p) && !minhaVez()); d.classList.toggle('longe', !v.ativos.includes(p)); d.classList.toggle('fora', g.fora);
      d.querySelector('h3').textContent = apelido(g);
      const h = d.querySelector('.hm'); h.hidden = !g.humor; if (g.humor) { h.textContent = g.humor.nome; h.dataset.h = g.humor.cor; }
      const s = v.sinais[p] || []; d.querySelector('.diz').textContent = g.saiu ? 'Saiu' : g.fora ? 'Ausente' : !v.ativos.includes(p) ? 'Espera' : s.length ? s.map(curtoSinal).join(', ') : nosso(p) ? (v.n === 4 && g.rival ? 'Parceir' + (Partida.PERFIL[g.rival]?.fem ? 'a' : 'o') : 'Do teu time') : '';
    }
  }
  const quemLevou = w => (w === Motor.PARDA ? 'Parda' : emTime() ? (nosso(w) ? 'Nossa' : 'Deles') : w === v.p ? 'Tua' : fonte.online ? apelido(G(w)) : Partida.PERFIL[G(w).rival]?.fem ? 'Dela' : 'Dele');
  /* quem fez a 1ª, a 2ª e a 3ª: cor do time, de quem foi e, em dupla e trio, o nome de quem ganhou */
  let fechadas = 0;
  function maos() {
    const l = [0, 1, 2].map(i => v.mesa[i]?.venc ?? null), n = l.filter(x => x !== null).length;
    $('maos').innerHTML = l.map((w, i) => {
      const quem = w === null ? '' : quemLevou(w), nome = w !== null && w !== Motor.PARDA && emTime() ? (w === v.p ? 'Tu' : apelido(G(w))) : '';
      return `<li class="${w === null ? (i === n && !v.fim ? 'agora' : '') : w === Motor.PARDA ? 'parda' : nosso(w) ? 'nos' : 'eles'}${i === n - 1 && n > fechadas ? ' novo' : ''}"><b>${i + 1}ª</b><span>${w === null ? '<i class="so-leitor">ainda não saiu</i>' : esc(quem)}${nome ? `<small>${esc(nome)}</small>` : ''}</span></li>`;
    }).join(''); fechadas = n;
  }
  function mesa(nova) {
    maos();
    if (emTime()) return mesaDeTime(nova);
    const o = outro();
    $('vazas').className = '';
    $('vazas').innerHTML = [0, 1, 2].map(i => {
      const x = v.mesa[i], tem = x && (x.cartas[0] || x.cartas[1]);
      const c = p => x?.cartas[p] ? Arte.carta(x.cartas[p], `p${p === v.p ? 0 : 1}${x.venc === p ? ' ganha' : x.venc === 1 - p ? ' perde' : ''}${nova && nova.i === i && nova.p === p ? ' chega' : ''}`) : '';
      return `<div class="vaza"><div class="pilha${tem ? ' tem' : ''}">${c(o)}${c(v.p)}</div></div>`;
    }).join('');
    vale(); $('verso').innerHTML = '<i></i>'.repeat(v.nResta[o]);
  }
  /* em time: a vaza do momento no centro, cada carta do lado de quem jogou; as fechadas ficam miúdas em cima */
  function mesaDeTime(nova) {
    let i = v.mesa.length - 1; if (i && !v.mesa[i].cartas.some(Boolean)) i--;
    const at = v.mesa[i], mini = v.mesa.slice(0, i).map(x => { const c = x.cartas.map((k, p) => k && Arte.carta(k, x.venc === p ? 'ganha' : 'perde')).filter(Boolean); return `<div><span>${c.join('')}</span></div>`; }).join('');
    const topo = at.venc === null && at.cartas.some(Boolean) ? Math.max(...at.cartas.filter(Boolean).map(Motor.forca)) : -1;
    $('vazas').className = `turma t${v.n}`;
    $('vazas').innerHTML = `<div id="feitas">${mini}</div><div class="centro">${Array.from({ length: v.n }, (_, k) => { const p = (v.p + k) % v.n, c = at.cartas[p]; return `<div class="s${k}${c ? '' : ' vago'}${v.ativos.includes(p) ? '' : ' longe'}">${c ? Arte.carta(c, `${at.venc !== null ? (at.venc === p ? 'ganha' : 'perde') : Motor.forca(c) === topo ? 'ganha' : ''}${nova && nova.p === p && nova.i === i ? ' chega' : ''}`) : ''}</div>`; }).join('')}</div>`;
    vale();
  }
  function vale() {
    const t = v.par !== null ? 'Testa: ' : '';
    $('vale').textContent = nota ? `${nota} · vale ${v.nivel}` : t + (v.nivel === 1 ? (t ? 'volta simples, vale 1 tento' : 'Volta simples, vale 1 tento') : `${NOMES[v.nivel]} querido, vale ${v.nivel} tentos`);
  }
  /* diz com todas as letras qual carta ganhou */
  function explica(x) {
    const l = x.cartas.map((c, p) => c && { c, p }).filter(Boolean).sort((a, b) => Motor.forca(b.c) - Motor.forca(a.c)), n = c => Arte.nome(c);
    if (x.venc === Motor.PARDA) return `Parda: ${n(l[0].c).toLowerCase()} e ${n(l.find(y => y.p % 2 !== l[0].p % 2).c).toLowerCase()} têm a mesma força`;
    const g = x.cartas[x.venc], perde = l.find(y => y.p % 2 !== x.venc % 2);
    return emTime() ? `${n(g)}, de ${x.venc === v.p ? 'ti' : apelido(G(x.venc))}, ganha` : `${n(g)} ganha de ${n(perde.c).toLowerCase()}`;
  }
  /* a carta sai de onde estava e pousa na mesa */
  function voa(el, de, atraso = 0) {
    if (!el || !de || !de.width || parado.matches) return;
    const p = el.getBoundingClientRect(), x = de.left + de.width / 2 - p.left - p.width / 2, y = de.top + de.height / 2 - p.top - p.height / 2;
    el.animate({ translate: [`${x}px ${y}px`, '0 0'], scale: [Math.min(1.3, de.width / p.width) || 1, 1] }, { duration: 240, delay: atraso, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
  }
  const ROTULO = a => {
    const pe = v.pend, falta = Motor.falta(v), soma = x => Motor.valorEnvido(v, [...(pe?.tipo === 'envido' ? pe.cadeia : []), x]), vl = n => `vale ${n}`;
    const flores = v.flores ? 3 * (v.flores[0] + v.flores[1]) : 6;
    switch (a.t) {
      case 'envido': return ['Envido', vl(soma('envido')), 'E'];
      case 'real': return ['Real envido', vl(soma('real')), 'R'];
      case 'falta': return ['Falta envido', vl(falta), 'A'];
      case 'flor': return ['Flor', 'vale 3', 'F', 'forte'];
      case 'contraflor': return ['Contra-flor', vl(flores), 'C'];
      case 'resto': return ['Contra-flor e o resto', vl(flores + falta), 'A'];
      case 'achico': return ['Me achico', `dá ${pe.cadeia.length === 3 ? flores : 3 * (v.flores?.[1 - eu()] || 1) + 1} tentos`, 'N', 'fraco'];
      case 'truco': return pe?.tipo === 'truco' ? ['Quero ' + NOMES[pe.para + 1].toLowerCase(), vl(pe.para + 1), 'T'] : [NOMES[v.nivel + 1], vl(v.nivel + 1), 'T', 'forte'];
      case 'quero': return [pe.tipo === 'flor' && pe.cadeia.length === 1 ? 'Flor também' : 'Quero', pe.tipo === 'truco' ? vl(pe.para) : pe.tipo === 'envido' ? vl(Motor.valorEnvido(v, pe.cadeia)) : vl(flores + (pe.cadeia.includes('resto') ? falta : 0)), 'Q', 'forte'];
      case 'naoquero': return ['Não quero', `dá ${pe.tipo === 'truco' ? v.nivel : Motor.recusaEnvido(pe.cadeia)}`, 'N', 'fraco'];
      case 'baralho': return ['Ir ao baralho', `dá ${v.nivel}`, 'B', 'fraco'];
    }
  };
  let teclas = {};
  function comandos() {
    const l = ocupado || enviando || !minhaVez() ? [] : v.acoes, jogaveis = l.some(a => a.t === 'carta');
    $('cartas').innerHTML = v.mao.map((c, i) => `<button data-i="${i}" ${jogaveis ? '' : 'disabled'} aria-label="Jogar ${Arte.nome(c)}">${Arte.carta(c)}</button>`).join('');
    teclas = {};
    const cantos = l.filter(a => a.t !== 'carta');
    const ordem = ['quero', 'truco', 'flor', 'contraflor', 'resto', 'envido', 'real', 'falta', 'naoquero', 'achico', 'baralho'];
    cantos.sort((a, b) => ordem.indexOf(a.t) - ordem.indexOf(b.t));
    $('botoes').innerHTML = cantos.map(a => { const [n, vl, k, c = ''] = ROTULO(a); teclas[k] = a; return `<button class="canto ${c}" data-t="${a.t}">${n}<kbd>${k}</kbd><small>${vl}</small></button>`; }).join('');
    if (jogaveis) v.mao.forEach((_, i) => { teclas[i + 1] = { t: 'carta', i }; });
    $('b-conselho').disabled = !l.length; $('b-sinal').hidden = !v.sinaisMeus.length || ocupado;
    $('aviso').textContent = aviso(l, cantos);
  }
  function aviso(l, cantos) {
    if (v.fim || !v.ativos.length) return '';
    const deFora = !v.ativos.includes(v.p), [a, b] = v.ativos;
    if (!l.length) {
      if (deFora) return `Testa: ${apelido(G(a))} contra ${apelido(G(b))}. Tu espera a tua.`;
      if (enviando) return 'Mandando…';
      const q = v.vezDeles[0]; return q === undefined ? '' : v.pend && v.vezDeles.length > 1 ? 'Eles tão se olhando' : `${emTime() ? apelido(G(q)) : G(q).nome} tá pensando`;
    }
    const meus = v.flor && Motor.ehFlor(v.orig) ? `flor de ${Motor.pontosFlor(v.orig)}` : `${Motor.pontosEnvido(v.orig)} de envido`;
    if (v.pend) { const q = emTime() ? apelido(G(v.pend.de)) : G(v.pend.de).nome; return `${{ truco: `${q} pediu ${NOMES[v.pend.para]?.toLowerCase()}`, envido: `${q} cantou envido`, flor: `${q} cantou flor` }[v.pend.tipo]}. E tu, com ${meus}?`; }
    return cantos.some(x => ['envido', 'flor'].includes(x.t)) ? `Tua vez${v.mano === v.p ? ', tu é mão' : ''}. Tu tem ${meus}.` : 'Tua vez. Joga uma carta.';
  }
  const MOTIVO = { truco: 'nas cartas', correu: 'na corrida', envido: 'no envido', 'envido não querido': 'no envido corrido', flor: 'na flor', wo: 'por abandono' };
  let conta = null;
  function fim() {
    clearInterval(conta);
    $('fim').hidden = !v.fim; $('mao').style.visibility = $('acoes').style.visibility = v.fim && !deitado.matches ? 'hidden' : ''; if (deitado.matches) $('acoes').style.visibility = v.fim ? 'hidden' : '';
    if (!v.fim) return;
    const acabou = v.vencedor !== null, w = v.fim.venc, nos = w === eu(), quem = p => (p === eu() ? (emTime() ? 'Nós' : 'Tu') : emTime() ? 'Eles' : G(outro()).nome);
    $('f-tit').textContent = acabou ? (nos ? (emTime() ? 'Nós ganhamos a partida!' : 'Tu ganhou a partida!') : `${emTime() ? 'Eles levaram' : G(outro()).nome + ' levou'} a partida`)
      : nos ? (emTime() ? 'A volta é nossa' : 'A volta é tua') : emTime() ? 'A volta é deles' : `Volta ${fonte.online ? 'de' : Partida.PERFIL[G(outro()).rival].fem ? 'da' : 'do'} ${G(outro()).nome}`;
    const linhas = [eu(), 1 - eu()].map(p => { const l = v.resumo.filter(x => x.p === p && x.n); return l.length ? `${quem(p)}: ${l.map(x => `${x.n} ${MOTIVO[x.motivo]}`).join(' e ')}` : ''; }).filter(Boolean);
    const largou = v.resumo.some(x => x.motivo === 'wo') && v.gente.find((g, p) => g.saiu && p !== v.p); if (largou) linhas.push(`${largou.nome} saiu da mesa`);
    $('f-txt').textContent = linhas.join(' · ') + (acabou ? `${linhas.length ? '. ' : ''}${v.pts[eu()]} a ${v.pts[1 - eu()]}.` : '');
    /* quem ganhou envido querido ou flor prova os pontos, e só com as cartas que contam; envido corrido não mostra nada */
    const t = v.prova;
    $('mostra').innerHTML = t ? t.cartas.map(c => Arte.carta(c)).join('') : ''; $('f-prova').hidden = !t;
    if (t) $('f-prova').textContent = `${nomeDe(t.p)} mostra ${t.tipo === 'flor' ? `a flor de ${t.n}` : `${t.n} de envido`}`;
    $('b-recado2').hidden = acabou && !!fonte.online;
    const b = $('b-prox'); b.disabled = false; b.textContent = acabou ? (fonte.online ? 'Voltar pro salão' : 'Jogar de novo') : 'Próxima volta';
    if (fonte.online && !acabou) { let n = 9; const anda = () => { if (!b.disabled) b.textContent = `Próxima volta (${n})`; if (n-- <= 0) { clearInterval(conta); fonte.proxima(); } }; anda(); conta = setInterval(anda, 1000); }
  }
  function tudo() {
    $('jogo').classList.toggle('turma', emTime()); $('jogo').classList.toggle('seis', v.n === 6);
    placar(); roda(); mesa(); comandos(); fim(); pintaHumor();
    if (dando) { dando = false; const de = (emTime() ? $('roda').querySelector('.foto') : $('retrato')).getBoundingClientRect(); [...$('cartas').children].forEach((b, i) => voa(b, de, i * 80)); vibra('carta'); Som.reparte($('cartas').children.length); Som.chama(vozes()); }
  }

  /* ---------- andamento ---------- */
  let clicada = null;
  async function mostraAto(x) {
    const g = geracao, p = x.p; limpaDica(); desliga(); if (!fonte.online) zera = true;
    if (x.t === 'mao') { calaTodos(); nota = ''; dando = true; v = x.v; guarda(); return; }
    if (x.t === 'sinal') { v = x.v; roda(); if (p === v.p) { const s = v.sinais[p].at(-1); balao(p, '', `(sinal) ${dizSinal(s)}`); setTimeout(() => cala(p), 1500); } else { balao(p, '', dizSinal(v.sinais[p].at(-1))); await espera(900); cala(p); } return; }
    if (x.t === 'nada') { v = x.v; return; }
    if (x.t === 'saiu') { const n = G(p).nome; v = x.v; roda(); estampa(`${n} saiu da mesa`, 'Aviso'); return; }
    if (p !== null && p !== undefined) cala(p);
    const deMim = p === v.p, de = deMim ? clicada : emTime() ? $('roda').querySelector(`[data-p="${p}"] .foto`)?.getBoundingClientRect() : ($('verso').lastElementChild?.getBoundingClientRect().width ? $('verso').lastElementChild : $('retrato')).getBoundingClientRect();
    v = x.v; guarda(); comandos(); clicada = null;
    if (x.tempo && fonte.online) { balao(p, '', 'Acabou o tempo!'); await espera(600); }
    for (const e of x.ev) {
      if (g !== geracao) return;
      if (e.t === 'carta') {
        const i = v.mesa.findLastIndex(y => y.cartas[p] && y.cartas[p].n === e.c.n && y.cartas[p].s === e.c.s), y = v.mesa[i], fechou = y.venc !== null;
        nota = fechou ? explica(y) : ''; toca('carta'); mesa({ p, i }); roda();
        voa($('vazas').querySelector('.chega'), de);
        await espera(fechou ? 260 : 240);
      } else if (e.t === 'vaza') {
        if (!v.fim) {
          if (e.venc === Motor.PARDA) comenta('parda', .35, 0);
          else if (nosso(e.venc) && matou(v.mesa.findLast(y => y.venc !== null)) && Math.random() < .6) comenta('susto', 1, 0);
          else if (!nosso(e.venc)) comenta('ganhou_vaza', .4, 0, G(e.venc).rival ? e.venc : undefined);
          else if (e.venc === v.p && emTime() && Math.random() < .5) comenta('p_boa', .6, 0);
          else comenta('perdeu_vaza', .4, 0);
        }
        await espera(!v.fim && document.querySelector('#jogo .fala:not([hidden])') ? 1300 : 900);
      } else if (e.t === 'pontos') {
        placar(); Som.toca(e.n > 1 ? 'tentos' : 'tento'); await espera(250);
        if (v.vencedor === null) {
          const nos = e.p === eu(), q = v.tento?.quem;
          const furo = x.graca?.find(z => z.k === 'blefe_envido');
          if (furo) await graceja(furo);
          else if (e.motivo === 'envido' && nos && e.n >= 3 && Math.random() < .6) await comenta('susto');
          else if (e.motivo === 'envido') await comenta(nos ? 'perdeu_envido' : 'ganhou_envido', 1, 1, !nos && G(q).rival ? q : undefined);
          else if (e.motivo === 'envido não querido' && !nos) await comenta('tu_correu_envido');
          else if (e.motivo === 'flor' && (nos || v.cantouFlor.some((f, k) => f && nosso(k)))) await comenta(nos ? 'perdeu_flor' : 'ganhou_flor');
        }
      }
      else if (e.t === 'fimMao' || e.t === 'fimJogo') {
        const nos = e.p === eu();
        voltas.push(v.resumo.filter(y => y.n).map(y => `${y.p === eu() ? (emTime() ? 'Nós' : 'Tu') : eles()} +${y.n} ${MOTIVO[y.motivo]}`).join(', ')); guarda();
        const gr = x.graca?.find(z => z.k !== 'blefe_envido'), vira = Object.entries(x.virou || {}).find(([, m]) => m === 'alto' || m === 'baixo');
        if (gr) { await graceja(gr); if (g !== geracao) return; }
        if (e.t === 'fimMao') Som.toca('mao');
        if (e.t === 'fimJogo') { if (!fonte.online) { Registro.partida.acabou(); const q = retros[fonte.placar] ??= [0, 0]; q[nos ? 0 : 1]++; grava('truco-gauderio-retros', retros); } vibra('ganha'); Som.toca(nos ? 'ganha' : 'perde'); comenta(nos ? 'perdeu' : 'ganhou', 1, 0); }
        else if (gr) { /* a graça do blefe já disse tudo */ }
        else if (vira && Math.random() < .75) comenta('h_' + vira[1], 1, 0, +vira[0]);
        else if (x.t === 'baralho' || x.t === 'naoquero') { if (nosso(p)) comenta(x.t === 'baralho' ? 'tu_baralho' : 'tu_correu_truco', 1, 0); }
        else if (emTime() && Math.random() < .4) comenta(nos ? 'p_volta' : 'p_ruim', 1, 0);
        else comenta(nos ? 'perdeu_volta' : 'ganhou_volta', .85, 0);
      } else await fala(x.escapa ? { ...e, escapa: true } : e);
    }
  }
  /* os lances chegam em fila; a tela mostra um por vez */
  async function recebe(atos) {
    fila.push(...atos); if (andando) return;
    andando = true; ocupado = true; const g = geracao;
    try {
      if (document.hidden && fonte.online) { v = fila.at(-1).v; fila = []; calaTodos(); nota = ''; }
      while (fila.length && g === geracao) await mostraAto(fila.shift());
    } finally { andando = false; }
    if (g !== geracao) return;
    ocupado = false; enviando = false; segue();
  }
  async function segue() {
    const g = geracao, minha = minhaVez();
    if (minha || v.fim) cala(v.p);
    if (!fonte.online && fonte.robo()) {
      ocupado = true; tudo();
      await espera(Math.max((380 + Math.random() * 480) * ({ raiva: .6, alto: .85, baixo: 1.5 }[G(v.vezDeles[0] ?? 0)?.humor?.cor] || 1), leitura - Date.now()));
      if (g === geracao) { ocupado = false; recebe([fonte.pensa()]); }
      return;
    }
    tudo();
    if (v.fim) { desliga(); $('b-prox').focus({ preventScroll: true }); }
    else if (fonte.online || minha) { liga(); if (minha && fonte.online) toca('vez'); }
  }
  function meu(a) {
    if (ocupado || enviando || !minhaVez() || !v.acoes.some(x => x.t === a.t)) return;
    clicada = a.t === 'carta' ? $('cartas').children[a.i]?.getBoundingClientRect() : null;
    if (fonte.online) { enviando = true; comandos(); }
    fonte.age(a);
  }
  function proxima() {
    if (!v?.fim || ocupado) return;
    if (v.vencedor !== null) return fonte.denovo();
    if (fonte.online) { $('b-prox').disabled = true; $('b-prox').textContent = 'Esperando os outros…'; }
    fonte.proxima();
  }
  /* mesa e toalha da partida: sorteio sem repetir o da anterior. No online sai do código da sala, pra ser o mesmo pra todo mundo */
  let cena = 1;
  function sorteiaCena(chave) {
    if (chave) return 1 + [...String(chave)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7) % 3;
    const n = sorteia([1, 2, 3].filter(x => x !== le('truco-gauderio-cena', {}).n)); grava('truco-gauderio-cena', { n }); return n;
  }
  /* abre a mesa com uma fonte nova (ou retomada) */
  function entra(f, d = {}) {
    geracao++; ocupado = enviando = andando = false; fila = []; fonte = f; v = f.visao(); vistos = d.voltas ? v.pts.slice() : [0, 0]; voltas = d.voltas || []; prosa = d.prosa || []; nota = ''; zera = true; dando = !d.voltas; braveza = {}; cena = [1, 2, 3].includes(d.cena) ? d.cena : sorteiaCena(f.sala);
    conversa++; $('recado').hidden = true; desliga(); $('roda').innerHTML = ''; calaTodos();
    if (!emTime()) { const g = G(outro()); $('retrato').innerHTML = foto(g); $('nome').textContent = g.nome; $('jeito').textContent = g.rival ? JEITO[g.rival][0] : g.saiu ? 'Saiu da mesa' : ''; }
    mostra('jogo'); guarda(); if (!fonte.online && v.vencedor === null) Registro.partida.abre(v.gente.length, emTime() ? '' : G(outro()).rival, !d.voltas);
    if (!d.voltas) { comenta('inicio', 1, 0); leitura = Date.now() + 1500; }
    segue();
  }

  /* ---------- fonte sem internet: eu no assento 0 e o computador nos outros ---------- */
  function Local(P, placarDe) {
    P.graca = true;
    const vis = () => Partida.visao(P, 0), com = x => ({ ...x, v: vis() });
    return {
      online: false, P, placar: placarDe, visao: vis,
      robo: () => Partida.vezDoBot(P), pensa: () => com(Partida.botJoga(P)),
      age: a => recebe([com(Partida.pessoaJoga(P, 0, a))]),
      tempo: () => { const x = Partida.tempo(P); if (x) { P.faltas[0] = 0; delete P.gente[0].fora; recebe([com(x)]); } },
      sinal: k => recebe([com(Partida.sinal(P, 0, k))]),
      ouve: (t, tom) => Partida.ouve(P, 0, t, tom),
      proxima: () => { const x = Partida.proxima(P); if (x) recebe([com(x)]); },
      denovo: () => nova(P.gente, P.s.flor, P.s.testa, placarDe)
    };
  }
  function nova(gente, flor, testa, placarDe) { entra(Local(Partida.nova({ gente, flor, testa }), placarDe)); }
  const guarda = () => { if (fonte && !fonte.online) grava(CHAVE, estado()); };
  const estado = () => (fonte && !fonte.online ? { P: fonte.P, placar: fonte.placar, voltas, prosa, cena, tela: $('jogo').hidden ? 'menu' : 'jogo' } : guardado());
  function guardado() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } }
  let salvo = null;

  /* ---------- menu ---------- */
  function mostra(tela) { for (const t of ['menu', 'jogo', 'online']) $(t).hidden = t !== tela; document.documentElement.dataset.cena = tela === 'jogo' ? cena : 1; scrollTo(0, 0); }
  function para() { Registro.partida.fecha(); if (fonte && !$('jogo').hidden) Som.troca(); geracao++; ocupado = andando = enviando = false; fila = []; conversa++; $('recado').hidden = true; desliga(); clearInterval(conta); pula?.(); }
  function menu() {
    if (fonte?.online && !$('jogo').hidden) return fonte.sair();
    para(); mostra('menu'); guarda();
    if (fonte && !fonte.online) salvo = estado();
    const P = salvo?.P, s = P?.s, viva = s && s.vencedor === null && (salvo.voltas.length || s.pts[0] + s.pts[1] || s.mesa.length > 1 || s.volta > 1 || s.resta[0].length < 3 || s.mesa[0].cartas.some(Boolean) || s.pend || s.tento || s.nivel > 1);
    $('m-segue').hidden = !viva; $('m-joga').textContent = viva ? 'Nova partida' : 'Jogar'; $('m-joga').classList.toggle('forte', !viva);
    if (viva) $('m-onde').textContent = `${s.pts[0]} a ${s.pts[1]} ${s.n === 2 ? 'contra ' + Partida.PERFIL[P.gente[1].rival].nome : 'em ' + MODOS[s.n].toLowerCase()}`;
    const [g, p] = Object.values(retros).reduce((t, x) => [t[0] + x[0], t[1] + x[1]], [0, 0]), pl = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`;
    $('retros').textContent = g + p ? `${pl(g, 'vitória')} e ${pl(p, 'derrota')} contra o computador` : `Mano a mano, duplas e trios, até ${ALVO} tentos`;
  }
  const retoma = d => entra(Local(d.P, d.placar), d);

  ajustaSom();
  addEventListener('truco:som', () => { if (v && !$('jogo').hidden) Som.chama(vozes()); });

  /* ---------- controles ---------- */
  $('cartas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) meu({ t: 'carta', i: +b.dataset.i }); });
  $('botoes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) meu({ t: b.dataset.t }); });
  $('b-prox').addEventListener('click', proxima);
  $('b-menu').addEventListener('click', menu);
  $('m-segue').addEventListener('click', () => retoma(salvo));
  $('m-aprende').addEventListener('click', () => Aprende.abre('passos'));
  $('b-ordem').addEventListener('click', () => Aprende.abre('ordem'));
  $('m-ajusta').addEventListener('click', () => { for (const x of ['efeitos', 'musica', 'vozes']) $('c-' + x).checked = prefs[x]; $('c-boca').checked = prefs.boca; $('c-vibra').checked = prefs.vibra; document.querySelectorAll('[name=ritmo]').forEach(x => { x.checked = +x.value === prefs.ritmo; }); $('d-ajuste').showModal(); });
  $('d-ajuste').addEventListener('change', () => { for (const x of ['efeitos', 'musica', 'vozes']) prefs[x] = $('c-' + x).checked; delete prefs.som; ajustaSom(); prefs.boca = $('c-boca').checked; prefs.vibra = $('c-vibra').checked; prefs.ritmo = +document.querySelector('[name=ritmo]:checked').value; grava('truco-gauderio-prefs', prefs); toca('carta'); });
  $('b-pronto').addEventListener('click', () => $('d-ajuste').close());
  $('b-zera').addEventListener('click', () => { for (const x in retros) delete retros[x]; grava('truco-gauderio-retros', retros); menu(); });
  for (const x of ['mesa', 'rival']) $(x).addEventListener('pointerdown', () => { if (ocupado) pula?.(); });
  $('roda').addEventListener('click', e => { const p = e.target.closest('.gente')?.dataset.p; if (p === undefined) return; if (ocupado) pula?.(); if (fonte.online && G(+p).id) fonte.ficha(G(+p).id); });
  $('retrato').addEventListener('click', () => { if (fonte?.online && v && !emTime() && G(outro()).id) fonte.ficha(G(outro()).id); });

  /* regras, privacidade e afins abrem por cima do jogo: no app não existe outra aba */
  document.addEventListener('click', async e => {
    const a = e.target.closest('a[href$=".html"]'); if (!a || new URL(a.href).origin !== location.origin) return; e.preventDefault();
    try { const d = new DOMParser().parseFromString(await (await fetch(a.href)).text(), 'text/html'); $('pagina').replaceChildren(...d.body.childNodes); if (!$('d-pagina').open) $('d-pagina').showModal(); $('d-pagina').scrollTop = 0; } catch { }
  });
  $('x-pagina').addEventListener('click', () => $('d-pagina').close());

  /* folha de recados */
  function abreProsa() {
    const um = !emTime() && G(outro()), fem = !!(um && Partida.PERFIL[um.rival]?.fem);
    $('frases').innerHTML = Prosa.RECADOS.filter(([, sujo]) => prefs.boca || !sujo).map(([n, , l]) => `<h3>${n}</h3><div>${l.map(t => `<button type="button" class="canto">${Prosa.genero(t, fem)}</button>`).join('')}</div>`).join('');
    $('t-prosa').textContent = um ? `Recado pr${fem ? 'a' : 'o'} ${um.nome}` : 'Recado pra mesa';
    const h = $('historia'); h.textContent = ''; h.hidden = !prosa.length;
    for (const m of prosa.slice(-8)) { const li = document.createElement('li'); li.className = m.meu ? 'meu' : 'dele'; if (!m.meu && emTime()) { const b = document.createElement('b'); b.textContent = m.quem + ': '; li.append(b); } li.append(m.t); h.append(li); }
    $('d-prosa').showModal(); h.scrollTop = h.scrollHeight; if (matchMedia('(pointer:fine)').matches) $('i-recado').focus(); else $('t-prosa').focus();
  }
  const enviado = t => { $('d-prosa').close(); $('i-recado').value = ''; document.activeElement?.blur(); manda(t); };
  $('b-recado').addEventListener('click', abreProsa); $('b-recado2').addEventListener('click', abreProsa);
  $('x-prosa').addEventListener('click', () => $('d-prosa').close()); $('x-serio').addEventListener('click', () => $('d-serio').close());
  for (const d of ['d-prosa', 'd-sinal']) $(d).addEventListener('click', e => { if (e.target === $(d)) $(d).close(); });
  $('frases').addEventListener('click', e => { const b = e.target.closest('button'); if (b) enviado(b.textContent); });
  $('f-recado').addEventListener('submit', e => { e.preventDefault(); if ($('i-recado').value.trim()) enviado($('i-recado').value); });

  /* sinais pro parceiro: só dá pra mostrar o que tem de verdade */
  $('b-sinal').addEventListener('click', () => {
    const nome = k => (k === 'nada' ? 'Tô mal de carta' : k === 'flor' ? `Flor de ${Motor.pontosFlor(v.orig)}` : k === 'envido' ? `${Motor.pontosEnvido(v.orig)} de envido` : SINAL[k][0].replace(/^./, c => c.toUpperCase()));
    $('sinais').innerHTML = v.sinaisMeus.map(k => `<button type="button" class="canto" data-k="${k}">${nome(k)}</button>`).join(''); $('d-sinal').showModal();
  });
  $('sinais').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('d-sinal').close(); if (v.sinaisMeus.includes(b.dataset.k)) fonte.sinal(b.dataset.k); });
  $('x-sinal').addEventListener('click', () => $('d-sinal').close());

  /* conselho: o mesmo raciocínio dos adversários, sem blefe e só com o que tu vê */
  function limpaDica() { document.querySelectorAll('.dica').forEach(x => x.classList.remove('dica')); }
  $('b-conselho').addEventListener('click', () => {
    if (ocupado || !minhaVez()) return;
    limpaDica();
    const a = Motor.pensar(v, { blefe: 0, prudencia: .45, amostras: 300 }), ch = Motor.chances(v), pc = x => `${Math.round(x * 20) * 5}%`;
    const el = a.t === 'carta' ? $('cartas').children[a.i] : $('botoes').querySelector(`[data-t=${a.t}]`); el?.classList.add('dica');
    const envido = ['envido', 'real', 'falta'].includes(a.t) || v.pend?.tipo === 'envido', tua = emTime() ? 'A chance de vocês' : 'Tua chance';
    const faz = a.t === 'carta' ? `Joga ${Arte.nome(v.mao[a.i]).toLowerCase()}` : ROTULO(a)[0];
    $('aviso').textContent = `Conselho: ${faz}. ` + (v.pend?.tipo === 'flor' || a.t === 'flor' ? `Tua flor é de ${Motor.pontosFlor(v.orig)}.` : (envido ? ch.envido : ch.volta) < .025 ? (envido ? 'Teu envido é fraco.' : 'Nas cartas, essa volta tá quase perdida.') : `${tua} ${envido ? 'no envido' : 'de levar a volta'} é de uns ${pc(envido ? ch.envido : ch.volta)}.`);
  });

  /* nova partida */
  let ultimoRival = le('truco-gauderio-ultimo', { rival: 'zulmira', modo: 2 });
  const modoNovo = () => +document.querySelector('[name=modo]:checked').value;
  function ajeitaNovo() {
    const m = modoNovo(); $('t-novo').textContent = m === 2 ? 'Quem senta na tua frente?' : 'Quem joga contigo?'; $('l-testa').hidden = m !== 6;
    $('p-novo').textContent = m === 2 ? 'Partida de 15 tentos, com 1 minuto por jogada.' : m === 4 ? 'Dois contra dois. Teu parceiro senta na tua frente e te faz sinal; os outros dois são sorteados.' : 'Três contra três. Escolhe um do teu time; os outros quatro são sorteados.';
  }
  $('form-novo').addEventListener('change', ajeitaNovo);
  $('m-joga').addEventListener('click', () => { document.querySelector(`[name=rival][value=${ultimoRival.rival}]`).checked = true; document.querySelector(`[name=modo][value="${ultimoRival.modo}"]`).checked = true; ajeitaNovo(); $('d-novo').returnValue = ''; $('d-novo').showModal(); });
  $('b-volta').addEventListener('click', () => $('d-novo').close());
  $('form-novo').addEventListener('submit', e => {
    e.preventDefault(); $('d-novo').close();
    const r = document.querySelector('[name=rival]:checked').value, n = modoNovo(); ultimoRival = { rival: r, modo: n }; grava('truco-gauderio-ultimo', ultimoRival);
    const resto = Object.keys(Partida.PERFIL).filter(x => x !== r).sort(() => Math.random() - .5), gente = Array.from({ length: n }, (_, p) => (p === 0 ? { tipo: 'pessoa', id: 'eu', nome: 'Tu' } : { tipo: 'bot', rival: (n === 2 ? p === 1 : p === 2) ? r : resto.pop() }));
    nova(gente, $('c-flor').checked, $('c-testa').checked, n === 2 ? r : n === 4 ? 'duplas' : 'trios');
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('jogo').hidden || !v || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter' && v.fim && !ocupado && document.activeElement === document.body) return proxima();
    if (e.key.toUpperCase() === 'M') { e.preventDefault(); return abreProsa(); }
    const a = teclas[e.key.toUpperCase()]; if (a) meu(a);
  });
  addEventListener('resize', () => { if (v && !$('jogo').hidden && emTime()) $('roda').querySelectorAll('.fala:not([hidden])').forEach(encaixa); });

  $('gente').innerHTML = Object.entries(Partida.PERFIL).map(([k, r]) => `<label><input type="radio" name="rival" id="r-${k}" value="${k}">${Arte.retrato(k)}<span><b>${r.nome}</b>${JEITO[k][1]}</span></label>`).join('');
  $('leque').innerHTML = ['7O', '1P', '1E', '7E'].map(x => Arte.carta(Arte.de(x))).join('');

  const abre = d => {
    const x = d?.P ? d : guardado(); if (x?.P?.s && x.P.s.alvo === ALVO) salvo = { voltas: [], prosa: [], ...x };
    try { localStorage.removeItem('truco-gauderio-v1'); } catch { }
    const botoes = document.querySelectorAll('#opcoes button'); botoes.forEach(b => { b.disabled = true; });
    Arte.carrega(f => { $('retros').textContent = `Embaralhando… ${Math.round(f * 100)}%`; }).then(() => {
      botoes.forEach(b => { b.disabled = false; });
      if (d?.P && d.tela === 'jogo') retoma(salvo); else menu();
      dispatchEvent(new Event('truco:pronto'));
      for (const x of ['madeira2.jpg', 'pano2.jpg', 'faixa2.png', 'franja2.png', 'madeira3.jpg', 'pano3.jpg', 'faixa3.png', 'franja3.png']) new Image().src = 'img/' + x;      // os outros cenários já ficam na mão
    });
  };
  const quente = window.claude?.hot;
  quente?.snapshot?.(estado);
  quente?.ready ? quente.ready(abre) : setTimeout(() => abre(quente?.data));
  return { entra, recebe, menu, mostra, para, chegou, toca, prefs, esc, foto, MODOS, retoque: () => { if (v) { roda(); comandos(); } }, solta: () => { enviando = false; if (v) comandos(); }, get v() { return v; }, get fonte() { return fonte; } };
})();

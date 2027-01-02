/* Online: conta, perfil, salas, ranking e a partida pela internet.
   Aqui não tem regra de jogo: tudo é pedido ao servidor e só se desenha o que ele devolve. */
const Online = (() => {
  const $ = id => document.getElementById(id), T = $('online'), esc = Jogo.esc, dorme = ms => new Promise(r => setTimeout(r, ms));
  const ligado = !!(REDE.url && REDE.chave);
  let sb = null, eu = null, canal = null, sala = null, tela = '', emailAtual = '', convite = '', bate = null, partida = null;

  const NOME = 'truco-gauderio-nome', quem = () => { try { return localStorage.getItem('truco-gauderio-conta') ? localStorage.getItem(NOME) || '' : ''; } catch { return ''; } };
  function lembra(n) { try { n ? localStorage.setItem(NOME, n) : localStorage.removeItem(NOME); } catch { } $('m-rede').textContent = !ligado ? 'Em breve' : n ? `Conectado como ${n}` : 'Contra gente de verdade'; }

  /* ---------- pedidos ---------- */
  const ERROS = { invalid_credentials: 'E-mail ou senha não batem.', email_not_confirmed: 'Falta confirmar o e-mail.', otp_expired: 'Código errado ou vencido.', weak_password: 'Senha fraca: usa 8 letras e números ou mais.', over_email_send_rate_limit: 'Muitos e-mails em pouco tempo. Espera um pouco.', over_request_rate_limit: 'Muitas tentativas. Espera um pouco.', user_already_exists: 'Já existe conta com esse e-mail.', same_password: 'Essa já é a tua senha.', email_address_invalid: 'Esse e-mail não parece certo.', validation_failed: 'Confere o e-mail e a senha.', email_address_not_authorized: 'O envio de e-mail do jogo ainda não tá ligado.' };
  class Aviso extends Error { }
  function explode(e) { throw new Aviso(ERROS[e.code] || (e.code === 'P0001' ? e.message.replace(/^./, c => c.toUpperCase()) + '.' : /fetch|network|load failed/i.test(e.message) ? 'Sem internet, ou o servidor não respondeu.' : 'Não deu certo. Tenta de novo.')); }
  async function rpc(f, a) { const { data, error } = await sb.rpc(f, a); if (error) explode(error); return data; }
  async function auth(f, ...a) { const { data, error } = await sb.auth[f](...a); if (error) explode(error); return data; }
  async function pede(acao, x = {}) {
    const { data: { session } } = await sb.auth.getSession(); if (!session) { entra(); throw new Aviso('Tua sessão acabou. Entra de novo.'); }
    let r, j; try { r = await fetch(`${REDE.url}/functions/v1/truco`, { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, apikey: REDE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, ...x }) }); j = await r.json(); } catch { throw new Aviso('Sem internet, ou o servidor não respondeu.'); }
    if (!r.ok) throw Object.assign(new Aviso((j.erro || 'Não deu certo') + '.'), { status: r.status });
    return j;
  }
  async function carrega() {
    if (sb) return;
    if (!window.supabase) await new Promise((sim, nao) => { const s = document.createElement('script'); s.src = 'supabase.js'; s.onload = sim; s.onerror = () => { s.remove(); nao(new Aviso('Não consegui carregar o online. Confere a internet.')); }; document.head.append(s); });
    sb = window.supabase.createClient(REDE.url, REDE.chave, { auth: { storageKey: 'truco-gauderio-conta', detectSessionInUrl: false } });
  }

  /* ---------- desenho ---------- */
  const fotoDe = p => (p.foto ? `${REDE.url}/storage/v1/object/public/fotos/${p.id}/foto.jpg?v=${p.foto}` : '');
  const cara = (p, c = '') => `<img class="cara ${c}" src="${esc(Arte.gente({ nome: p.usuario, foto: fotoDe(p) }))}" alt="" width="128" height="128">`;
  function mostra(nome, titulo, corpo, volta) {
    tela = nome; Jogo.mostra('online');
    T.innerHTML = `<header><button class="volta">${volta ? 'Voltar' : 'Menu'}</button><h2 tabindex="-1">${titulo}</h2><span></span></header><p class="recado-erro" role="alert" hidden></p><div class="corpo">${corpo}</div>`;
    T.querySelector('.volta').onclick = volta || (() => Jogo.menu()); T.querySelector('h2').focus({ preventScroll: true });
  }
  function reclama(e) { const m = e instanceof Aviso ? e.message : (console.error(e), 'Não deu certo. Tenta de novo.'); const p = !T.hidden && T.querySelector('.recado-erro'); if (p) { p.textContent = m; p.hidden = !m; p.scrollIntoView({ block: 'nearest' }); } else avisa(m); }
  /* liga botão ou formulário a um pedido: trava enquanto espera e mostra o erro na tela */
  function aperta(sel, fn, raiz = T) {
    const el = raiz.querySelector(sel); if (!el) return;
    el.addEventListener(el.tagName === 'FORM' ? 'submit' : 'click', async ev => {
      ev.preventDefault(); const b = el.tagName === 'FORM' ? el.querySelector('[type=submit]') : el; if (b.disabled) return;
      b.disabled = true; const x = T.querySelector('.recado-erro'); if (x) x.hidden = true;
      try { await fn(el.tagName === 'FORM' ? Object.fromEntries(new FormData(el)) : el); } catch (e) { reclama(e); } finally { b.disabled = false; }
    });
  }
  let sumindo; function avisa(m) { const a = $('aviso-rede'); a.textContent = m; a.hidden = false; clearTimeout(sumindo); sumindo = setTimeout(() => { a.hidden = true; }, 4200); }
  function pergunta(texto, sim, nao = 'Voltar') {
    return new Promise(r => { const d = $('d-pergunta'); d.returnValue = ''; d.querySelector('p').textContent = texto; d.querySelector('[value=sim]').textContent = sim; d.querySelector('[value=""]').textContent = nao; d.onclose = () => r(d.returnValue === 'sim'); d.showModal(); });
  }
  const campo = (n, rot, tipo, x = '') => `<label class="campo">${rot}<input name="${n}" type="${tipo}" required ${x}></label>`;

  /* ---------- entrar ---------- */
  const ACEITE = '<label class="marca"><input type="checkbox" required><span>Tenho 18 anos ou mais e aceito as <a href="regras.html" target="_blank" rel="noopener">regras da mesa</a> e a <a href="privacidade.html" target="_blank" rel="noopener">política de privacidade</a>.</span></label>';
  function entra(nova = false) {
    solta(); eu = null; lembra('');
    mostra('entra', 'Jogar online', `${google ? '<div id="google"></div><p class="ou"><span>ou com e-mail</span></p>' : ''}<div class="abas3 duas"><label><input type="radio" name="qual" ${nova ? '' : 'checked'}><span>Entrar</span></label><label><input type="radio" name="qual" ${nova ? 'checked' : ''}><span>Criar conta</span></label></div>
      <form class="papel">${campo('email', 'E-mail', 'email', 'autocomplete="username" inputmode="email"')}${campo('senha', nova ? 'Senha (8 ou mais)' : 'Senha', 'password', `minlength="${nova ? 8 : 1}" autocomplete="${nova ? 'new' : 'current'}-password"`)}
      ${nova ? '<p>Confere bem o e-mail: é por ele que tu troca a senha se esquecer.</p>' : ''}${nova ? ACEITE : ''}
      <button type="submit" class="canto forte">${nova ? 'Criar conta' : 'Entrar'}</button>${nova ? '' : '<button type="button" class="texto" id="esqueci">Esqueci a senha</button>'}</form>`);
    const [a, b] = T.querySelectorAll('[name=qual]'); a.onchange = () => entra(false); b.onchange = () => entra(true); if (emailAtual) T.querySelector('[name=email]').value = emailAtual;
    if (google) botaoGoogle($('google')).catch(reclama);
    aperta('form', async f => {
      emailAtual = f.email.trim();
      if (nova) { const d = await auth('signUp', { email: emailAtual, password: f.senha }); if (d.session) return salao(); return codigo('email'); }
      try { await auth('signInWithPassword', { email: emailAtual, password: f.senha }); } catch (e) { if (e.message === ERROS.email_not_confirmed) { await auth('resend', { type: 'signup', email: emailAtual }).catch(() => { }); return codigo('email'); } throw e; }
      await salao();
    });
    aperta('#esqueci', async () => { const m = T.querySelector('[name=email]'); if (!m.reportValidity()) return; emailAtual = m.value.trim(); await auth('resetPasswordForEmail', emailAtual); codigo('recovery'); });
  }
  /* Botão do próprio Google. Ele devolve um comprovante assinado, e o Supabase confere se é nosso e se foi feito pra este pedido (o "sorteio"). */
  const google = REDE.google && !window.Capacitor?.isNativePlatform?.() ? REDE.google : '';
  let sorteio = '';
  async function botaoGoogle(onde) {
    if (!window.google?.accounts?.id) await new Promise((sim, nao) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = sim; s.onerror = () => { s.remove(); nao(new Aviso('O botão do Google não carregou. Dá pra entrar com e-mail.')); }; document.head.append(s); });
    const hexa = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
    sorteio = hexa(crypto.getRandomValues(new Uint8Array(24)));
    const nonce = hexa(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sorteio))); if (!onde.isConnected) return;
    window.google.accounts.id.initialize({ client_id: google, nonce, callback: r => comGoogle(r.credential).catch(reclama) });
    window.google.accounts.id.renderButton(onde, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: 'pt-BR', width: Math.min(400, onde.clientWidth) });
  }
  async function comGoogle(token) {
    const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token, nonce: sorteio });
    if (error) { console.error(error.code, error.message); const o = $('google'); if (o) { o.replaceChildren(); botaoGoogle(o).catch(() => { }); } throw new Aviso(/fetch|network|load failed/i.test(error.message) ? 'Sem internet, ou o servidor não respondeu.' : 'O Google não conseguiu te identificar aqui. Tenta de novo ou entra com e-mail.'); }
    await salao();
  }
  function codigo(tipo) {
    mostra('codigo', 'Confere teu e-mail', `<form class="papel"><p>Mandamos um código pra <b>${esc(emailAtual)}</b>. Se não chegar em um minuto, olha no spam${tipo === 'email' ? ' ou tenta entrar: talvez tu já tenha conta' : ''}.</p>${campo('codigo', 'Código', 'text', 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,10}" maxlength="10"')}${tipo === 'recovery' ? campo('senha', 'Senha nova (8 ou mais)', 'password', 'minlength="8" autocomplete="new-password"') : ''}
      <button type="submit" class="canto forte">${tipo === 'recovery' ? 'Trocar a senha' : 'Confirmar'}</button><button type="button" class="texto" id="denovo">Mandar outro código</button></form>`, () => entra());
    let passou = false;
    aperta('form', async f => { if (!passou) { await auth('verifyOtp', { email: emailAtual, token: f.codigo.replace(/\s/g, ''), type: tipo }); passou = true; } if (tipo === 'recovery') await auth('updateUser', { password: f.senha }); await salao(); });
    aperta('#denovo', async () => { if (tipo === 'recovery') await auth('resetPasswordForEmail', emailAtual); else await auth('resend', { type: 'signup', email: emailAtual }); avisa('Mandamos outro código.'); });
  }
  function nome(troca, aceite) {
    mostra('nome', troca ? 'Trocar de nome' : 'Como te chamam?', `<form class="papel"><p>É o nome que aparece na mesa e no ranking. De 3 a 16 letras, números ou _.</p>${campo('usuario', 'Nome de usuário', 'text', 'minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" autocomplete="username" autocapitalize="off" spellcheck="false"')}${aceite ? ACEITE : ''}<button type="submit" class="canto forte">Salvar</button></form>`, troca ? conta : undefined);
    if (eu) T.querySelector('[name=usuario]').value = eu.usuario;
    aperta('form', async f => { eu = await rpc('salva_usuario', { p_usuario: f.usuario }); lembra(eu.usuario); troca ? conta() : salao(); });
  }

  /* ---------- salão ---------- */
  const total = n => (n || []).reduce((t, x) => { for (const k in x) t[k] = (t[k] || 0) + x[k]; return t; }, { jogos: 0, vitorias: 0 });
  async function salao() {
    await carrega(); const { data: { session } } = await sb.auth.getSession(); if (!session) return entra();
    if (tela !== 'salao' || T.hidden) mostra('espera', 'Jogar online', '<p class="miolo">Abrindo o salão…</p>');
    eu = await rpc('meu_perfil'); if (!eu) return nome(false, session.user.app_metadata?.provider === 'google'); lembra(eu.usuario);
    Registro.online.entra(async () => (await sb.auth.getSession()).data.session?.access_token, () => eu && (!T.hidden || !!partida)); await escuta();
    if (eu.sala?.situacao === 'jogo') return retoma();
    if (convite) { const c = convite; convite = ''; try { return abreSala(await rpc('entrar_sala', { p_codigo: c })); } catch (e) { avisa(e.message); } }
    if (eu.sala?.situacao === 'espera') return abreSala(eu.sala);
    const n = total(eu.numeros);
    mostra('salao', 'Salão', `<button class="papel ficha" id="eu">${cara(eu)}<span><b>${esc(eu.usuario)}</b>${eu.pontos} pontos · ${n.vitorias} vitória${n.vitorias === 1 ? '' : 's'} em ${n.jogos} partida${n.jogos === 1 ? '' : 's'}</span><small>Minha conta</small></button>
      <h3>Achar partida</h3><div class="tres">${[2, 4, 6].map(m => `<button class="canto forte" data-m="${m}">${Jogo.MODOS[m]}<small>${m === 2 ? '1 contra 1' : m === 4 ? '2 contra 2' : '3 contra 3'}</small></button>`).join('')}</div>
      <h3>Com os amigos</h3><div class="tres dois"><button class="canto" id="cria">Criar sala</button><button class="canto" id="codigo">Entrar com código</button></div>
      <button class="canto fraco" id="ranking">Ranking</button>`);
    T.querySelectorAll('[data-m]').forEach(b => aperta(`[data-m="${b.dataset.m}"]`, async () => abreSala(await rpc('partida_rapida', { p_modo: +b.dataset.m }))));
    aperta('#eu', async () => conta()); aperta('#ranking', ranking); aperta('#cria', async () => novaSala()); aperta('#codigo', async () => pedeCodigo());
  }
  function novaSala() {
    mostra('nova', 'Criar sala', `<form class="papel"><fieldset class="abas3"><legend class="so-leitor">Tamanho da mesa</legend>${[2, 4, 6].map(m => `<label><input type="radio" name="modo" value="${m}" ${m === 4 ? 'checked' : ''}><span>${Jogo.MODOS[m]}</span></label>`).join('')}</fieldset>
      <label class="marca"><input type="checkbox" name="flor" checked>Jogar com flor</label><label class="marca" id="t"><input type="checkbox" name="testa" checked>Trios alternando com testa (um contra um)</label><button type="submit" class="canto forte">Criar e convidar</button></form>`, salao);
    const ve = () => { $('t').hidden = T.querySelector('[name=modo]:checked').value !== '6'; }; T.querySelector('form').onchange = ve; ve();
    aperta('form', async f => abreSala(await rpc('criar_sala', { p_modo: +f.modo, p_flor: !!f.flor, p_testa: !!f.testa })));
  }
  function pedeCodigo() {
    mostra('entrar-codigo', 'Entrar com código', `<form class="papel">${campo('codigo', 'Código da sala', 'text', 'maxlength="5" minlength="5" autocapitalize="characters" autocomplete="off" class="grande"')}<button type="submit" class="canto forte">Entrar</button></form>`, salao);
    aperta('form', async f => abreSala(await rpc('entrar_sala', { p_codigo: f.codigo })));
  }

  /* ---------- sala de espera ---------- */
  function abreSala(s) { sala = s; if (s.situacao === 'jogo') return retoma(); desenhaSala(); clearInterval(bate); bate = setInterval(async () => { try { const x = await rpc('minha_sala'); if (!x) { if (tela === 'sala') { sala = null; clearInterval(bate); avisa('A sala fechou.'); salao(); } return; } chegaSala(x); } catch { } }, 8000); }
  function chegaSala(s) {
    if (tela !== 'sala' || T.hidden) return;
    const antes = sala?.lugares.length || 0; sala = s; if (s.situacao === 'jogo') return retoma();
    if (s.lugares.length > antes) Jogo.toca('vez'); desenhaSala();
  }
  let comecando = false;
  async function comeca(completa) { if (comecando) return; comecando = true; try { recebe(await pede('comecar', { completa })); } catch (e) { if (!/falta gente|Espera mais/.test(e.message)) throw e; } finally { comecando = false; } }
  async function sai() { clearInterval(bate); sala = null; try { await rpc('sair_sala'); } catch { } await salao(); }
  let relogioSala;
  function desenhaSala() {
    const s = sala, falta = s.modo - s.lugares.length, dono = s.dono === eu.id, lugar = a => { const l = s.lugares.find(x => x.assento === a); return l ? `<li class="${l.id === eu.id ? 'tu' : ''}">${cara(l)}<b>${esc(l.usuario)}</b></li>` : `<li class="vago">${s.publica ? '<span></span><b>Procurando…</b>' : `<button data-a="${a}"><span></span><b>Sentar aqui</b></button>`}</li>`; };
    const lado = w => `<div><h3>${w ? 'Time de lá' : 'Time de cá'}</h3><ul>${Array.from({ length: s.modo / 2 }, (_, i) => lugar(i * 2 + w)).join('')}</ul></div>`;
    mostra('sala', s.publica ? `${Jogo.MODOS[s.modo]}: achando gente` : `Sala de ${Jogo.MODOS[s.modo].toLowerCase()}`, `${s.publica ? `<p class="miolo">${falta ? `Falta${falta > 1 ? 'm' : ''} ${falta}. Pode deixar o celular na mão, a gente avisa.` : 'Fechou! Dando as cartas…'}</p>` : `<div class="papel codigo"><span>Código</span><strong>${esc(s.codigo)}</strong><button class="canto" id="convida">Convidar</button></div>`}
      <div class="times">${lado(0)}${lado(1)}</div>
      ${s.publica ? `<button class="canto" id="completa" hidden>Completar com o computador</button>` : dono ? `<button class="canto forte" id="comeca">${falta ? 'Começar com o computador nos lugares vagos' : 'Começar'}</button>` : '<p class="miolo">O dono da sala começa a partida.</p>'}<button class="canto fraco" id="sai">Sair da sala</button>`, sai);
    aperta('#sai', sai); aperta('#comeca', () => comeca(true)); aperta('#completa', () => comeca(true));
    aperta('#convida', async () => { const url = `${REDE.site}#sala=${s.codigo}`, text = `Bora jogar Truco Gaúcho? Código da sala: ${s.codigo}`; try { const nativo = window.Capacitor?.isNativePlatform?.() && window.capacitorExports?.registerPlugin('Share'); if (nativo) await nativo.share({ title: 'Truco Gaúcho', text, url }).catch(() => { }); else if (navigator.share) await navigator.share({ title: 'Truco Gaúcho', text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); avisa('Convite copiado. Cola no grupo.'); } } catch (e) { if (e.name !== 'AbortError') avisa(`Passa o código: ${s.codigo}`); } });
    T.querySelectorAll('[data-a]').forEach(b => aperta(`[data-a="${b.dataset.a}"]`, async () => chegaSala(await rpc('sentar', { p_assento: +b.dataset.a }))));
    clearTimeout(relogioSala);
    if (s.publica && !falta) comeca(false).catch(reclama);
    else if (s.publica) relogioSala = setTimeout(() => { const b = $('completa'); if (b) b.hidden = false; }, Math.max(0, 21 - (s.espera || 0)) * 1000);
  }

  /* ---------- tempo real ---------- */
  async function escuta() {
    if (canal) return; await sb.realtime.setAuth();
    /* espera a conexão abrir: é o primeiro aparelho do dia que cria a caixa de avisos no servidor. Sem resposta em 5 s, segue e a tela consulta de tempo em tempo */
    let abriu; const pronto = new Promise(r => { abriu = r; setTimeout(r, 5000); });
    canal = sb.channel(`jogador:${eu.id}`, { config: { private: true } })
      .on('broadcast', { event: 'sala' }, m => chegaSala(m.payload))
      .on('broadcast', { event: 'lance' }, m => recebe(m.payload))
      .on('broadcast', { event: 'recado' }, m => { if (partida && m.payload.sala === partida.id) Jogo.chegou(m.payload.p, m.payload.texto); })
      .subscribe(s => { if (s === 'SUBSCRIBED' && partida) sincroniza(); if (s !== 'CLOSED') abriu(); });
    await pronto;
  }
  function solta() { Registro.online.sai(); clearInterval(bate); clearInterval(partida?.vigia); partida = null; sala = null; if (canal) { sb.removeChannel(canal); canal = null; } }

  /* ---------- partida ---------- */
  const veste = (v, ate) => { v.prazoAqui = ate; v.gente = v.gente.map(g => (g.id ? { ...g, foto: g.foto ? fotoDe({ id: g.id, foto: g.foto }) : '' } : g)); return v; };
  function recebe(p) {
    if (!p?.atos) return; const ate = Date.now() + p.restam, atos = p.atos.filter(x => x.v).map(x => ({ ...x, v: veste(x.v, ate) })); if (!atos.length) return;
    if (!partida || partida.id !== p.sala) {
      if (atos.at(-1).v.vencedor !== null && !p.abre) return;
      clearInterval(bate); clearInterval(partida?.vigia); partida = { id: p.sala, seq: atos[0].seq, ouvi: Date.now(), v: atos[0].v }; const f = fonte(partida); partida.vigia = setInterval(vigia, 4000);
      if (p.abre) Jogo.toca('vez'); Jogo.entra(f); atos.shift();
    }
    partida.ouvi = Date.now();
    const novos = atos.filter(x => x.seq > partida.seq); if (!novos.length) return Jogo.solta();
    if (novos[0].seq > partida.seq + 1 && novos[0].t !== 'nada') { partida.seq = novos.at(-1).seq; Jogo.recebe([{ seq: partida.seq, p: null, t: 'nada', ev: [], v: novos.at(-1).v }]); }      // perdi lances: pula pro estado atual
    else { partida.seq = novos.at(-1).seq; Jogo.recebe(novos); }
    const g = novos.at(-1).v; if (g.gente[g.p].fora && !$('d-fora').open && g.vencedor === null) $('d-fora').showModal();
  }
  async function manda(acao, x) {
    const minha = partida; try { recebe(await pede(acao, x)); } catch (e) {
      Jogo.solta(); if (partida !== minha) return;
      if (e.status === 404) return acabou(); if (e.status !== 409) avisa(e.message); setTimeout(sincroniza, 400);
    }
  }
  function acabou() { if (!partida || Jogo.v?.vencedor !== null) return; avisa('Essa partida foi encerrada.'); fecha(); salao().catch(reclama); }
  async function sincroniza() { if (!partida || Jogo.v?.vencedor !== null && Jogo.v) return; const id = partida.id; try { recebe(await pede('estado')); } catch (e) { if (e.status === 404 && partida?.id === id) acabou(); } }
  function vigia() { if (partida && !document.hidden && Date.now() - partida.ouvi > 11000) { partida.ouvi = Date.now(); sincroniza(); } }
  async function retoma() { const p = await pede('estado').catch(() => null); if (p?.atos?.some(x => x.v && x.v.vencedor === null)) return recebe({ ...p, atos: p.atos.slice(-1) }); sala = null; eu.sala = null; if (tela !== 'salao') { tela = ''; const e = eu; mostra('espera', 'Jogar online', '<p class="miolo">Fechando a partida anterior…</p>'); await dorme(600); if (e === eu) return salao(); } }
  function fecha() { clearInterval(partida?.vigia); partida = null; sala = null; Jogo.para(); if ($('d-fora').open) $('d-fora').close(); }
  const fonte = p => ({
    online: true, sala: p.id, visao: () => p.v, robo: () => null,
    age: a => manda('jogar', { a: a.t === 'carta' ? { t: 'carta', i: a.i } : { t: a.t } }), sinal: k => manda('sinal', { k }), tempo: () => manda('tempo'), proxima: () => manda('proxima'),
    manda: texto => pede('recado', { texto }).catch(e => avisa(e.message)), ficha: id => ficha(id).catch(reclama),
    denovo: () => { fecha(); salao().catch(reclama); },
    async sair() {
      if (Jogo.v?.vencedor === null) { if (!await pergunta('Se tu sair agora, conta como derrota e abandono, e o computador joga no teu lugar.', 'Abandonar', 'Ficar')) return; try { await pede('sair'); } catch { } }
      fecha(); salao().catch(reclama);
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (partida) sincroniza(); else if (tela === 'sala' && !T.hidden) rpc('minha_sala').then(s => s && chegaSala(s)).catch(() => { }); } });
  addEventListener('online', () => partida && sincroniza());

  /* ---------- ranking, conta e ficha ---------- */
  async function ranking() {
    const r = await rpc('ranking');
    mostra('ranking', 'Ranking', `<p class="miolo">Vale ponto quem joga em “Achar partida” com a mesa cheia de gente.${r.eu ? ` Tu tá em ${r.eu}º.` : ''}</p>${r.lista.length ? `<ol class="papel lista">${r.lista.map(p => `<li class="${p.id === eu.id ? 'tu' : ''}"><button data-id="${p.id}"><i>${p.lugar}</i>${cara(p)}<b>${esc(p.usuario)}</b><span>${p.pontos}</span></button></li>`).join('')}</ol>` : '<p class="miolo">Ninguém pontuou ainda. Vai ser tu?</p>'}`, salao);
    T.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => (b.dataset.id === eu.id ? conta() : ficha(b.dataset.id).catch(reclama)); });
  }
  const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '0%');
  function tabela(ns) {
    const l = [2, 4, 6].map(m => ns.find(n => n.modo === m)), t = total(ns);
    return `<div class="numeros"><div><strong>${t.jogos}</strong>partida${t.jogos === 1 ? '' : 's'}</div><div><strong>${pct(t.vitorias, t.jogos)}</strong>de vitórias</div><div><strong>${Math.max(0, ...ns.map(n => n.melhor))}</strong>melhor sequência</div></div>
      <table><thead><tr><th></th>${[2, 4, 6].map(m => `<th>${Jogo.MODOS[m]}</th>`).join('')}</tr></thead><tbody>${[['Vitórias', 'vitorias'], ['Derrotas', 'derrotas'], ['Abandonos', 'abandonos'], ['Tentos feitos', 'tentos_feitos'], ['Tentos tomados', 'tentos_tomados'], ['Envidos ganhos', 'envidos'], ['Flores ganhas', 'flores']].map(([r, k]) => `<tr><th>${r}</th>${l.map(n => `<td>${n?.[k] ?? 0}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  async function conta() {
    eu = await rpc('meu_perfil');
    mostra('conta', 'Minha conta', `<div class="papel perfil"><button id="foto" aria-label="Trocar a foto">${cara(eu, 'gd')}<small>Trocar foto</small></button><input type="file" id="arquivo" accept="image/*" hidden><div><h3>${esc(eu.usuario)}</h3><p>${eu.pontos} pontos no ranking</p><button class="texto" id="nome">Trocar o nome</button>${eu.foto ? '<button class="texto" id="semfoto">Tirar a foto</button>' : ''}</div></div>
      <div class="papel">${tabela(eu.numeros)}</div>
      ${eu.bloqueados.length ? `<div class="papel"><h3>Bloqueados</h3><ul class="bloq">${eu.bloqueados.map(b => `<li>${esc(b.usuario)}<button class="texto" data-id="${b.id}">Desbloquear</button></li>`).join('')}</ul></div>` : ''}
      <button class="canto fraco" id="sair">Sair da conta</button><p class="miolo"><a href="regras.html" target="_blank" rel="noopener">Regras da mesa</a> · <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></p><button class="texto perigo" id="apaga">Apagar minha conta</button>`, salao);
    aperta('#nome', async () => nome(true)); aperta('#sair', async () => { solta(); await sb.auth.signOut({ scope: 'local' }); lembra(''); window.google?.accounts?.id?.disableAutoSelect(); eu = null; entra(); });
    $('foto').onclick = () => $('arquivo').click(); $('arquivo').onchange = async e => { const f = e.target.files[0]; if (f) try { avisa('Mandando a foto…'); await poeFoto(f); avisa('Foto trocada.'); conta(); } catch (x) { reclama(x); } };
    aperta('#semfoto', async () => { await sb.storage.from('fotos').remove([`${eu.id}/foto.jpg`]); await rpc('marca_foto', { p_tem: false }); await conta(); });
    T.querySelectorAll('.bloq [data-id]').forEach(b => aperta(`.bloq [data-id="${b.dataset.id}"]`, async () => { await rpc('bloqueia', { p_id: b.dataset.id, p_sim: false }); await conta(); }));
    aperta('#apaga', async () => { if (!await pergunta('Apagar a conta tira teu nome, foto, pontos e estatísticas pra sempre. Não tem volta.', 'Apagar pra sempre')) return; await pede('apagar_conta'); solta(); await sb.auth.signOut({ scope: 'local' }).catch(() => { }); lembra(''); eu = null; emailAtual = ''; entra(); avisa('Conta apagada.'); });
  }
  /* corta no quadrado, encolhe pra 256 e regrava: some com localização e outros dados escondidos na foto */
  async function poeFoto(arq) {
    let im; try { im = await createImageBitmap(arq); } catch { throw new Aviso('Não consegui abrir essa imagem.'); }
    const c = document.createElement('canvas'), l = Math.min(im.width, im.height); c.width = c.height = 256; c.getContext('2d').drawImage(im, (im.width - l) / 2, (im.height - l) / 2, l, l, 0, 0, 256, 256);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)), { error } = await sb.storage.from('fotos').upload(`${eu.id}/foto.jpg`, b, { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' }); if (error) throw new Aviso('A foto não subiu. Tenta outra.');
    await rpc('marca_foto', { p_tem: true });
  }
  async function ficha(id) {
    const p = await rpc('ver_perfil', { p_id: id }), d = $('d-ficha'); if (!p) return avisa('Essa conta não existe mais.');
    d.innerHTML = `<div class="perfil">${cara(p, 'gd')}<div><h2>${esc(p.usuario)}</h2><p>${p.pontos} pontos no ranking</p></div></div>${tabela(p.numeros)}${id === eu.id ? '' : `<div class="linha"><button class="canto" id="fb">${p.bloqueado ? 'Desbloquear' : 'Bloquear'}</button><button class="canto" id="fd">Denunciar</button><button class="canto forte" id="fx">Fechar</button></div>
      <form id="ff" hidden><fieldset class="opcao"><legend>O que houve?</legend>${[['ofensa', 'Ofensa pesada'], ['racismo', 'Racismo ou preconceito'], ['nome', 'Nome impróprio'], ['foto', 'Foto imprópria'], ['trapaça', 'Trapaça'], ['outro', 'Outra coisa']].map(([k, n], i) => `<label><input type="radio" name="motivo" value="${k}" ${i ? '' : 'checked'}>${n}</label>`).join('')}</fieldset><label class="campo">Conta mais, se quiser<input name="texto" maxlength="300"></label><button type="submit" class="canto forte">Mandar denúncia</button></form>`}`;
    d.showModal(); if (id === eu.id) return;
    const tenta = async f => { try { await f(); } catch (e) { d.close(); reclama(e); } };
    $('fx').onclick = () => d.close(); $('fd').onclick = () => { $('ff').hidden = false; $('ff').scrollIntoView({ block: 'nearest' }); };
    $('fb').onclick = () => tenta(async () => { await rpc('bloqueia', { p_id: id, p_sim: !p.bloqueado }); d.close(); avisa(p.bloqueado ? 'Desbloqueado.' : 'Bloqueado. Vocês não caem mais juntos e os recados não chegam.'); });
    $('ff').onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); tenta(async () => { await rpc('denuncia', { p_id: id, p_motivo: f.motivo, p_texto: f.texto }); d.close(); avisa('Denúncia enviada. Valeu por avisar.'); }); };
  }

  /* ---------- botão do menu ---------- */
  $('m-online').hidden = false; lembra(quem());
  /* quem já entrou neste aparelho segue dentro: renova a sessão ao abrir, sem segurar o jogo */
  if (ligado && quem()) addEventListener('truco:pronto', () => setTimeout(async () => { try { await carrega(); const { data, error } = await sb.auth.getSession(); if (!data.session && !error) lembra(''); } catch { } }, 800), { once: true });
  $('m-online').addEventListener('click', () => { if (!ligado) return $('d-embreve').showModal(); mostra('espera', 'Jogar online', '<p class="miolo">Abrindo o salão…</p>'); salao().catch(reclama); });
  $('x-embreve').addEventListener('click', () => $('d-embreve').close());
  $('b-voltei').addEventListener('click', () => { $('d-fora').close(); manda('voltar'); });
  const m = location.hash.match(/^#sala=([A-Za-z0-9]{5})$/); if (m && ligado) { convite = m[1].toUpperCase(); history.replaceState(null, '', location.pathname + location.search); addEventListener('truco:pronto', () => $('m-online').click(), { once: true }); }
  return { ligado };
})();

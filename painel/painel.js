/* Painel de quem cuida do jogo. A página é pública, mas vazia: quem decide se mostra alguma coisa é o banco,
   que confere a conta e o código do autenticador a cada pedido. Nada daqui fica guardado depois de fechar a aba. */
(() => {
  const $ = id => document.getElementById(id), C = $('corpo'), esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const sb = window.supabase.createClient(REDE.url, REDE.chave, { auth: { storage: sessionStorage, storageKey: 'painel-conta', detectSessionInUrl: false } });
  let vez = 0, dias = 30;
  const MESA = { 2: 'Mano a mano', 4: 'Duplas', 6: 'Trios' }, RIVAL = { amancio: 'Seu Amâncio', zulmira: 'Dona Zulmira', nico: 'Nico', bento: 'Bento', nena: 'Vó Nena', lauro: 'Lauro' }, ONDE = { site: 'Site', android: 'App Android', iphone: 'App iPhone' };
  const nomes = new Intl.DisplayNames('pt-BR', { type: 'region' }), pais = p => { try { return p ? nomes.of(p) : 'Não informado'; } catch { return p; } };
  const lugar = a => [a.pais && pais(a.pais), a.fuso && a.fuso.split('/').pop().replace(/_/g, ' ')].filter(Boolean).join(' · ') || 'Não informado';
  const quando = d => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Nunca');
  const dura = s => { s = Math.round(s); return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`; };
  const n = x => Number(x || 0).toLocaleString('pt-BR');

  function erro(m = '') { $('erro').textContent = m; $('erro').hidden = !m; }
  function desenha(h, dentro) { C.innerHTML = h; $('abas').hidden = $('sair').hidden = !dentro; }
  async function pede(f, a) { const { data, error } = await sb.rpc(f, a); if (error) throw Object.assign(new Error(error.code === 'P0001' ? error.message : 'O servidor não respondeu. Tenta de novo.'), { casa: error.code === 'P0001' }); return data; }
  const liga = (sel, ev, fn) => C.querySelectorAll(sel).forEach(el => el.addEventListener(ev, async e => { e.preventDefault(); const b = el.querySelector?.('[type=submit]') || el; b.disabled = true; erro(); try { await fn(el); } catch (x) { erro(x.message); } finally { b.disabled = false; } }));

  /* ---------- porta ---------- */
  function entrar() {
    desenha(`<div class="porta"><h2>Entrar</h2><div id="google"></div><form class="porta" style="margin:0"><label>E-mail<input name="email" type="email" autocomplete="username" required></label><label>Senha<input name="senha" type="password" autocomplete="current-password" required></label><button type="submit" class="forte">Entrar</button></form><p>É a mesma conta do jogo. Só a conta de quem cuida do Truco abre o painel.</p></div>`);
    liga('form', 'submit', async f => { const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.senha.value }); if (error) throw new Error('E-mail ou senha não batem.'); await abre(); });
    google().catch(() => { });
  }
  async function google() {
    if (!REDE.google) return;
    if (!window.google?.accounts?.id) await new Promise((s, x) => { const e = document.createElement('script'); e.src = 'https://accounts.google.com/gsi/client'; e.onload = s; e.onerror = x; document.head.append(e); });
    const hexa = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''), sorteio = hexa(crypto.getRandomValues(new Uint8Array(24))), nonce = hexa(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sorteio))), onde = $('google'); if (!onde) return;
    window.google.accounts.id.initialize({ client_id: REDE.google, nonce, callback: async r => { const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce: sorteio }); if (error) return erro('O Google não conseguiu te identificar aqui.'); abre().catch(x => erro(x.message)); } });
    window.google.accounts.id.renderButton(onde, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'pt-BR', width: Math.min(400, onde.clientWidth) });
  }
  async function abre() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return entrar();
    try { await pede('painel_resumo', { p_dias: 1 }); } catch (e) {
      if (/falta o código/.test(e.message)) return autenticador();
      if (e.casa) { await sb.auth.signOut({ scope: 'local' }); entrar(); return erro(e.message.replace(/^./, c => c.toUpperCase()) + '.'); }
      desenha('<button id="denovo">Tentar de novo</button>'); liga('#denovo', 'click', abre); throw e;
    }
    ve('resumo');
  }
  /* a primeira vez cadastra o autenticador; depois só pede o código */
  async function autenticador() {
    const { data, error } = await sb.auth.mfa.listFactors(); if (error) throw new Error('Não consegui ver o teu autenticador. Tenta de novo.');
    let id = data.totp[0]?.id, novo = null;
    if (!id) {
      for (const f of data.all.filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
      const r = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Jogada de Rei', friendlyName: 'Painel ' + Date.now().toString(36) }); if (r.error) throw new Error('Não consegui criar o código do autenticador. Tenta de novo.');
      novo = r.data.totp; id = r.data.id;
    }
    desenha(`<div class="porta"><h2>${novo ? 'Liga a segunda etapa' : 'Código do autenticador'}</h2>${novo ? `<p>Abre um app autenticador no celular (Google Authenticator, por exemplo) e lê este código:</p><img src="${esc(novo.qr_code)}" alt="Código QR pra ler no app autenticador"><p>Se não der pra ler, digita no app:</p><code>${esc(novo.secret)}</code><p>Guarda bem esse app: sem ele o painel não abre.</p>` : ''}
      <form class="porta" style="margin:0"><label>Número de 6 dígitos que aparece no app<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required></label><button type="submit" class="forte">Abrir o painel</button></form></div>`); $('sair').hidden = false;
    C.querySelector('input').focus();
    liga('form', 'submit', async f => { const r = await sb.auth.mfa.challengeAndVerify({ factorId: id, code: f.codigo.value.replace(/\s/g, '') }); if (r.error) { f.codigo.value = ''; throw new Error('Esse código não bateu. Espera o próximo e tenta de novo.'); } await abre(); });
  }

  /* ---------- telas ---------- */
  const TELAS = {
    async resumo() {
      const r = await pede('painel_resumo', { p_dias: dias }), c = r.computador, q = r.quebra || {};
      const graf = (k, cl) => { const m = Math.max(1, ...r.dias.map(d => d[k])), dia = d => d.slice(8) + '/' + d.slice(5, 7); return `<div class="graf ${cl}" role="img" aria-label="Por dia, de ${dia(r.dias[0].dia)} a ${dia(r.dias.at(-1).dia)}. O maior dia teve ${m}.">${r.dias.map(d => `<i style="height:${100 * d[k] / m}%" title="${dia(d.dia)}: ${d[k]}"></i>`).join('')}</div><div class="pes"><span>${dia(r.dias[0].dia)}</span><span>maior dia: ${Math.max(0, ...r.dias.map(d => d[k]))}</span><span>${dia(r.dias.at(-1).dia)}</span></div>`; };
      const lista = (t, k, f = x => x || 'Não informado') => { const l = q[k] || [], m = l[0]?.n || 1; return `<section><h3>${t}</h3>${l.length ? `<ul class="lista">${l.map(x => `<li><span>${esc(f(x.nome))}</span><b>${n(x.n)}</b><u style="width:${100 * x.n / m}%"></u></li>`).join('')}</ul>` : '<p class="nada">Nada ainda.</p>'}</section>`; };
      return `<div class="barra"><h2>Resumo</h2>${[7, 30, 90].map(d => `<button data-d="${d}" aria-current="${d === dias}">${d} dias</button>`).join('')}<button id="renova">Atualizar</button></div>
        <div class="nums">${[[r.agora, 'no online agora'], [r.contas, 'contas criadas'], [r.novas, 'contas novas'], [r.ativos, 'jogadores ativos'], [dura(r.media), 'tempo médio no online'], [r.online, 'partidas online'], [r.abandonadas, 'com abandono'], [r.aberturas, 'vezes que abriram o jogo'], [c.n, 'partidas contra o computador'], [c.n ? dura(c.segundos / c.n) : '0 s', 'duração média'], [r.erros, 'erros diferentes']].map(([v, t]) => `<div><b>${typeof v === 'number' ? n(v) : v}</b><span>${t}</span></div>`).join('')}</div>
        <div class="duas"><section><h3>Partidas online por dia</h3>${graf('online', '')}</section><section><h3>Partidas contra o computador por dia</h3>${graf('computador', 'b')}</section></div>
        <div class="duas">${lista('País', 'pais', pais)}${lista('Aparelho', 'aparelho')}${lista('Sistema', 'sistema')}${lista('Navegador', 'navegador')}${lista('Por onde jogam', 'onde', x => ONDE[x] || 'Não informado')}${lista('Adversário escolhido', 'rival', x => RIVAL[x] || 'Duplas e trios')}${lista('Tamanho da mesa', 'modo', x => MESA[x])}${lista('Versão do jogo', 'versao')}</div>`;
    },
    async jogadores(busca = '', pula = 0) {
      const l = await pede('painel_jogadores', { p_busca: busca, p_pula: pula });
      return `<div class="barra"><h2>Jogadores</h2><form id="busca"><input name="b" type="search" placeholder="Procurar pelo nome" aria-label="Procurar pelo nome" value="${esc(busca)}"></form></div>
        ${l.length ? `<div class="rola"><table><thead><tr><th>Nome</th><th>Último acesso</th><th>De onde</th><th>Aparelho</th><th>Acessos</th><th>Tempo total</th><th>Partidas online</th><th>Abandonos</th></tr></thead><tbody>${l.map(j => `<tr><td><button class="nome" data-j="${j.id}">${esc(j.usuario)}</button></td><td>${j.agora ? '<span class="ao">No online agora</span>' : quando(j.visto)}</td><td>${esc(j.visto ? lugar(j) : '')}</td><td>${esc([j.aparelho, j.sistema, j.navegador].filter(Boolean).join(' · '))}</td><td>${n(j.acessos)}</td><td>${dura(j.segundos)}</td><td>${n(j.partidas)}</td><td>${n(j.abandonos)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nada">Ninguém com esse nome.</p>'}
        <div class="barra sec">${pula ? `<button data-pula="${pula - 50}">Anteriores</button>` : ''}${l.length === 50 ? `<button data-pula="${pula + 50}">Próximos</button>` : ''}</div>`;
    },
    async jogador(id) {
      const j = await pede('painel_jogador', { p_id: id }); if (!j) return '<p class="nada">Essa conta foi apagada.</p>';
      const fim = m => { if (m.como === 'andando') return 'Em andamento'; if (m.como === 'parada') return 'Parou no meio'; const meu = m.assento % 2; return `${m.venc === meu && !m.abandonou ? 'Venceu' : 'Perdeu'} ${m.pts[meu]} a ${m.pts[1 - meu]}`; };
      const contra = m => { const o = m.outros || [], de = w => o.filter(x => x.assento % 2 === w).map(x => x.usuario + (x.abandonou ? ' (abandonou)' : '')); const meu = m.assento % 2, junto = de(meu); return `${de(1 - meu).join(', ') || 'Computador'}${junto.length ? ` · junto com ${junto.join(', ')}` : ''}${m.robos ? ` · ${m.robos} do computador na mesa` : ''}`; };
      return `<div class="barra"><h2>${esc(j.usuario)}</h2><button data-ips="${j.id}">Ver endereços IP</button><button data-v="jogadores">Voltar</button></div><p>Conta criada em ${quando(j.criado)} · ${n(j.pontos)} pontos no ranking</p><div id="ips"></div>
        <section class="sec"><h3>Últimos acessos</h3>${j.acessos.length ? `<div class="rola"><table><thead><tr><th>Entrou</th><th>Ficou</th><th>De onde</th><th>Aparelho</th><th>Por onde</th><th>Versão</th></tr></thead><tbody>${j.acessos.map(a => `<tr><td>${quando(a.inicio)}</td><td>${dura((new Date(a.visto) - new Date(a.inicio)) / 1000)}</td><td>${esc(lugar(a))}</td><td>${esc([a.aparelho, a.sistema, a.navegador].filter(Boolean).join(' · '))}</td><td>${esc(ONDE[a.onde] || '')}</td><td>${esc(a.versao)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nada">Nenhum acesso registrado.</p>'}</section>
        <section class="sec"><h3>Últimas partidas online</h3>${j.partidas.length ? `<div class="rola"><table><thead><tr><th>Quando</th><th>Mesa</th><th>Contra quem</th><th>Resultado</th><th>Durou</th></tr></thead><tbody>${j.partidas.map(m => `<tr><td>${quando(m.inicio)}</td><td>${MESA[m.modo]}</td><td class="q">${esc(contra(m))}</td><td>${esc(fim(m))}${m.abandonou ? ' · abandonou' : ''}</td><td>${m.fim ? dura((new Date(m.fim) - new Date(m.inicio)) / 1000) : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nada">Nenhuma partida online ainda.</p>'}</section>`;
    },
    async erros() {
      const l = await pede('painel_erros');
      return `<div class="barra"><h2>Erros do jogo</h2><button id="renova">Atualizar</button></div>${l.length ? `<div class="rola"><table><thead><tr><th>Mensagem</th><th>Onde no código</th><th>Vezes</th><th>Última vez</th><th>Aparelho</th><th>Versão</th></tr></thead><tbody>${l.map(e => `<tr><td class="q">${esc(e.mensagem)}</td><td>${esc(e.lugar)}</td><td>${n(e.n)}</td><td>${quando(e.ultima)}</td><td>${esc([ONDE[e.onde], e.sistema, e.navegador].filter(Boolean).join(' · '))}</td><td>${esc(e.versao)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nada">Nenhum erro registrado.</p>'}`;
    }
  };
  async function ve(tela, ...a) {
    const eu = ++vez; erro(); let h;
    try { h = await TELAS[tela](...a); } catch (e) { if (eu !== vez) return; if (/falta o código|essa conta/.test(e.message)) return abre(); return erro(e.message); }
    if (eu !== vez) return; desenha(h, true); scrollTo(0, 0);
    document.querySelectorAll('#abas button').forEach(b => b.setAttribute('aria-current', b.dataset.v === (tela === 'jogador' ? 'jogadores' : tela)));
    liga('[data-d]', 'click', b => { dias = +b.dataset.d; return ve('resumo'); }); liga('#renova', 'click', () => ve(tela)); liga('[data-v]', 'click', b => ve(b.dataset.v)); liga('[data-j]', 'click', b => ve('jogador', b.dataset.j));
    liga('#busca', 'submit', f => ve('jogadores', f.b.value.trim())); liga('[data-pula]', 'click', b => ve('jogadores', C.querySelector('#busca input').value.trim(), +b.dataset.pula));
    liga('[data-ips]', 'click', async b => { const l = await pede('painel_ips', { p_id: b.dataset.ips }); $('ips').innerHTML = `<section class="sec"><h3>Endereços IP</h3><p>Essa consulta fica anotada. O IP some depois de seis meses.</p>${l.length ? `<div class="rola"><table><thead><tr><th>IP</th><th>Acessos</th><th>Primeira vez</th><th>Última vez</th><th>Outras contas no mesmo IP</th></tr></thead><tbody>${l.map(x => `<tr><td>${esc(x.ip)}</td><td>${n(x.acessos)}</td><td>${quando(x.primeiro)}</td><td>${quando(x.ultimo)}</td><td>${n(x.outras_contas)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nada">Nenhum IP guardado.</p>'}</section>`; });
  }
  async function sai() { vez++; await sb.auth.signOut({ scope: 'local' }); erro(); entrar(); }
  document.querySelectorAll('#abas button').forEach(b => { b.onclick = () => ve(b.dataset.v); }); $('sair').onclick = sai;
  /* parado meia hora, fecha sozinho */
  let mexeu = Date.now(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { mexeu = Date.now(); }, { passive: true });
  setInterval(() => { if (!$('sair').hidden && Date.now() - mexeu > 1800000) sai(); }, 60000);
  abre().catch(e => erro(e.message));
})();

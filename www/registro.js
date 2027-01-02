/* Registro de uso, pra segurança e manutenção. O que sai daqui está escrito em privacidade.html.
   Com conta: hora de entrada e saída do online. Contra o computador: só contagem, sem nada que diga quem é. */
const Registro = (() => {
  const VERSAO = '1aa7930', nativo = window.Capacitor?.isNativePlatform?.(), onde = nativo ? (window.Capacitor.getPlatform?.() === 'ios' ? 'iphone' : 'android') : 'site';
  let fuso = ''; try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { }
  const ligado = !!REDE.url && (nativo || location.origin === new URL(REDE.site).origin || window.REGISTRA === true);      // em teste na máquina de alguém, não conta nada
  const fala = (corpo, token) => fetch(`${REDE.url}/functions/v1/registro`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: REDE.chave, ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify({ ...corpo, fuso, onde, versao: VERSAO }) });
  const manda = (...a) => { if (ligado) fala(...a).catch(() => { }); };

  /* ---------- contra o computador ---------- */
  let p = null, ligou = 0;
  const roda = () => { if (p && !ligou && !document.hidden) ligou = Date.now(); }, para = () => { if (p && ligou) { p.ms += Date.now() - ligou; ligou = 0; } };
  function despacha() { if (!p) return; para(); if (p.nova || p.terminou || p.ms > 5000) manda({ acao: 'conta', tipo: 'computador', modo: p.modo, rival: p.rival, nova: p.nova, terminou: p.terminou, segundos: Math.round(p.ms / 1000) }); Object.assign(p, { nova: false, terminou: false, ms: 0 }); }
  const partida = { abre(modo, rival, nova) { partida.fecha(); p = { modo, rival, nova, terminou: false, ms: 0 }; roda(); }, acabou() { if (p) { p.terminou = true; despacha(); p = null; ligou = 0; } }, fecha() { despacha(); p = null; ligou = 0; } };

  /* ---------- online ---------- */
  let acesso = null, pega = null, presente = null, bate = 0, token = '', indo = false;
  async function bateu() {
    if (!ligado || !pega || document.hidden || !presente() || indo) return; indo = true;
    try { token = await pega(); if (token) { const r = await fala({ acao: 'presenca', acesso }, token); if (r.ok) acesso = (await r.json()).acesso; } } catch { } finally { indo = false; }
  }
  const online = {
    entra(pegaToken, estaNoOnline) { pega = pegaToken; presente = estaNoOnline; clearInterval(bate); bate = setInterval(bateu, 120000); bateu(); },
    sai() { clearInterval(bate); if (acesso && token) manda({ acao: 'presenca', acesso, fim: true }, token); acesso = pega = null; token = ''; }
  };
  addEventListener('visibilitychange', () => { if (document.hidden) { despacha(); if (acesso && token && presente?.()) manda({ acao: 'presenca', acesso, fim: true }, token); } else { roda(); bateu(); } });

  /* ---------- erro do programa ---------- */
  const vistos = new Set();
  function erro(mensagem, lugar = '') { const k = mensagem + lugar; if (!mensagem || /^Script error/.test(mensagem) || vistos.has(k) || vistos.size >= 5) return; vistos.add(k); manda({ acao: 'erro', mensagem, lugar }); }
  const nosso = a => !a || a.startsWith(location.origin) || nativo;
  addEventListener('error', e => { if (e.message && nosso(e.filename)) erro(e.message, e.filename ? `${e.filename.split(/[?#]/)[0].split('/').pop() || 'index.html'}:${e.lineno || 0}` : ''); });
  addEventListener('unhandledrejection', e => { const r = e.reason; if (r instanceof Error && !/fetch|network|load failed|abort/i.test(r.message)) { const m = (r.stack || '').match(/\/([\w.-]+\.js):(\d+)/); erro(r.message, m ? `${m[1]}:${m[2]}` : ''); } });
  addEventListener('truco:pronto', () => manda({ acao: 'conta', tipo: 'abertura' }), { once: true });
  return { partida, online, versao: VERSAO, get estado() { return { ligado, p, acesso }; } };
})();

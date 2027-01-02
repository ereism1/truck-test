// Teste do online por dentro: contas, salas, partidas inteiras, sigilo e tentativas de trapaça.
// Roda contra a imitação local ou contra um Supabase de verdade (variáveis URL, CHAVE e CORREIO).
import { createClient } from '@supabase/supabase-js';
import A from 'node:assert';
const URL_ = process.env.URL_SB || 'http://127.0.0.1:54321', CORREIO = process.env.CORREIO;
const CHAVE = process.env.CHAVE || (await (await fetch(URL_ + '/teste/chaves')).json()).anon;
const espera = ms => new Promise(r => setTimeout(r, ms)), lote = Date.now().toString(36).slice(-5);
let feitos = 0; const ok = (c, m) => { A(c, m); feitos++; }, etapa = m => console.log('·', m);
async function codigo(email) {
  if (!CORREIO) return (await (await fetch(`${URL_}/teste/codigo?email=${email}`)).json()).codigo;
  for (let i = 0; i < 240; i++) { const l = await (await fetch(`${CORREIO}/api/v1/search?query=${encodeURIComponent('to:' + email)}`)).json(); if (l.messages?.length) { const m = await (await fetch(`${CORREIO}/api/v1/message/${l.messages[0].ID}`)).json(); const c = (m.Text + m.HTML).match(/\b\d{6,8}\b/); if (c) return c[0]; } await espera(250); }
  const l = await (await fetch(`${CORREIO}/api/v1/messages?limit=20`)).json(), achou = await (await fetch(`${CORREIO}/api/v1/search?query=${encodeURIComponent('to:' + email)}`)).json();
  const m = achou.messages?.[0] && await (await fetch(`${CORREIO}/api/v1/message/${achou.messages[0].ID}`)).json();
  throw Error(`sem código pra ${email}: ${l.messages?.map(x => x.To[0].Address + ' [' + x.Subject + ']').join(', ')} | dele: ${m ? m.Text.replace(/\s+/g, ' ').slice(0, 200) : 'nada'}`);
}
class Jogador {
  constructor(nome) { this.nome = nome; this.email = `${nome}@teste.exemplo.com`.toLowerCase(); this.sb = createClient(URL_, CHAVE, { auth: { persistSession: false } }); this.lances = []; this.recados = []; this.vistas = []; }
  async cria() {
    const { data, error } = await this.sb.auth.signUp({ email: this.email, password: 'senha-boa-123' }); A(!error, error?.message); A(data.session, 'entra direto, sem código'); this.id = data.user.id; this.token = data.session.access_token;
    await this.sb.realtime.setAuth(this.token); await this.rpc('salva_usuario', { p_usuario: this.nome });
    await new Promise((sim, nao) => { this.canal = this.sb.channel('jogador:' + this.id, { config: { private: true } }).on('broadcast', { event: 'lance' }, m => this.chega(m.payload)).on('broadcast', { event: 'recado' }, m => this.recados.push(m.payload)).on('broadcast', { event: 'sala' }, m => { this.sala = m.payload; }).subscribe((s, e) => (s === 'SUBSCRIBED' ? sim() : s === 'CHANNEL_ERROR' ? nao(e || Error(s)) : 0)); });
    return this;
  }
  async rpc(f, a) { const { data, error } = await this.sb.rpc(f, a); if (error) throw Error(error.message); return data; }
  async pede(acao, x = {}) { const r = await fetch(URL_ + '/functions/v1/truco', { method: 'POST', headers: { Authorization: 'Bearer ' + this.token, apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, ...x }) }); const j = await r.json(); if (!r.ok) throw Error(j.erro || j.message || r.status); if (j.atos) this.chega(j); return j; }
  chega(p) { this.lances.push(p); for (const x of p.atos) if (x.v) { this.vistas.push(x.v); if (!this.v || x.v.seq >= this.v.seq) this.v = x.v; } }
}
const recusa = async (p, re) => { let e; try { await p; } catch (x) { e = x; } A(e, 'devia ter recusado ' + re); if (re) A(re.test(e.message), e.message); feitos++; };
/* cada um só pode ter visto as próprias cartas, as da mesa e as provadas */
function confereSigilo(js) {
  for (const j of js) {
    const maos = {}; for (const v of j.vistas) { const s = maos[v.volta] ??= new Set(); [...v.orig, ...v.mesa.flatMap(m => m.cartas.filter(Boolean)), ...(v.prova?.cartas || [])].forEach(c => s.add(c.n + c.s)); }
    for (const v of j.vistas) { for (const c of JSON.stringify(v).matchAll(/"[ns]":"?(\d+|[EPOC])"?,"[ns]":"?(\d+|[EPOC])"?/g)) { const k = /\d/.test(c[1]) ? c[1] + c[2] : c[2] + c[1]; ok(maos[v.volta].has(k), `${j.nome} viu ${k}`); } v.sinais.forEach((s, p) => p % 2 !== v.p % 2 && ok(!s.length, 'sinal do outro time')); ok(!('maos' in v) && !('resta' in v)); }
  }
}
async function jogaAteOFim(js, limite = 900, extra) {
  for (let i = 0; i < limite; i++) {
    const viva = js.filter(j => j.v), topo = Math.max(...viva.map(j => j.v.seq)), at = viva.filter(j => j.v.seq === topo);
    if (at[0].v.vencedor !== null) return at[0].v;
    if (at[0].v.fim) { await Promise.all(js.map(j => j.pede('proxima').catch(e => { if (!/nenhuma|Muita/.test(e.message)) throw e; }))); continue; }
    if (extra) await extra(at);
    const q = at.filter(j => j.v.acoes.length); if (!q.length) { await espera(60); if (i % 20 === 19) await Promise.all(js.map(j => j.pede('estado'))); continue; }
    /* às vezes dois do mesmo time respondem juntos: só um pode valer */
    const quem = q.length > 1 && Math.random() < .5 ? q : [q[0]];
    const r = await Promise.allSettled(quem.map(j => { const l = j.v.acoes; return j.pede('jogar', { a: l[Math.floor(Math.random() * l.length)] }); })); for (const x of r) if (x.status === 'rejected' && !/não vale agora|Muita gente|Não entendi|nenhuma/.test(x.reason.message)) throw x.reason;
  }
  throw Error('partida não acabou');
}

etapa('contas'); const T = await Promise.all(['Ana', 'Beto', 'Caio', 'Duda', 'Eva', 'Fabio'].map(n => new Jogador(n + '_' + lote).cria())), [a, b, c, d, e, f] = T;
await recusa(b.rpc('salva_usuario', { p_usuario: a.nome.toUpperCase() }), /já tem dono/); await recusa(b.rpc('salva_usuario', { p_usuario: 'x' }), /3 a 16/); await recusa(b.rpc('salva_usuario', { p_usuario: 'admin_oi' }), /não dá/);
{ const s = createClient(URL_, CHAVE, { auth: { persistSession: false } }); ok((await s.auth.signInWithPassword({ email: a.email, password: 'errada-123' })).error); ok((await s.auth.signInWithPassword({ email: a.email, password: 'senha-boa-123' })).data.session); ok((await s.auth.verifyOtp({ email: a.email, token: '000000', type: 'recovery' })).error);
  ok((await s.auth.signUp({ email: a.email, password: 'outra-senha-123' })).error?.code === 'user_already_exists', 'e-mail repetido');
  const g = await new Jogador('Gabi_' + lote).cria(); ok(!(await s.auth.resetPasswordForEmail(g.email)).error); const r = await s.auth.verifyOtp({ email: g.email, token: await codigo(g.email), type: 'recovery' }); ok(r.data.session, r.error?.message); ok(!(await s.auth.updateUser({ password: 'senha-nova-456' })).error);
  ok((await s.auth.signInWithPassword({ email: g.email, password: 'senha-boa-123' })).error, 'senha velha'); ok((await s.auth.signInWithPassword({ email: g.email, password: 'senha-nova-456' })).data.session, 'senha nova'); await recusa(g.pede('estado'), /precisa entrar/); await g.sb.removeAllChannels(); }

etapa('trapaças'); {
  const anon = createClient(URL_, CHAVE, { auth: { persistSession: false } });
  ok((await anon.rpc('meu_perfil')).error, 'sem login não lê'); ok((await anon.rpc('ranking')).error);
  for (const [n, g] of [['sv_partida', { p_quem: b.id }], ['sv_sala', { p_quem: b.id }], ['sv_solta', { p_quem: b.id }], ['sv_recado', { p_sala: b.id, p_autor: b.id, p_texto: 'x', p_envios: [] }], ['sv_grava', { p_sala: b.id, p_versao: 1, p_estado: {}, p_envios: [], p_resultado: null, p_sairam: null, p_fim: false }]]) { ok((await a.sb.rpc(n, g)).error, n); ok((await anon.rpc(n, g)).error, n + ' anon'); }
  for (const t of ['partidas', 'perfis', 'salas']) { ok((await a.sb.from(t).select('*')).error, t); ok((await a.sb.schema('privado').from(t).select('*')).error, 'privado.' + t); }
  const espia = await new Promise(r => a.sb.channel('jogador:' + b.id, { config: { private: true } }).subscribe(s => s !== 'CLOSED' && r(s))); ok(espia !== 'SUBSCRIBED', 'escutou o canal do outro'); await a.sb.removeChannel(a.sb.getChannels().find(x => x.topic.endsWith(b.id)));
  const jpg = new Blob([Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex')], { type: 'image/jpeg' });
  ok(!(await a.sb.storage.from('fotos').upload(a.id + '/foto.jpg', jpg, { upsert: true, contentType: 'image/jpeg' })).error, 'foto própria'); ok(!(await a.sb.storage.from('fotos').upload(a.id + '/foto.jpg', jpg, { upsert: true, contentType: 'image/jpeg' })).error, 'troca de foto');
  ok((await a.sb.storage.from('fotos').upload(b.id + '/foto.jpg', jpg, { upsert: true, contentType: 'image/jpeg' })).error, 'foto do outro'); ok((await a.sb.storage.from('fotos').upload(a.id + '/x.html', jpg)).error, 'outro arquivo');
  ok(await a.rpc('marca_foto', { p_tem: true })); ok((await fetch(a.sb.storage.from('fotos').getPublicUrl(a.id + '/foto.jpg').data.publicUrl)).ok);
  const r = await fetch(URL_ + '/functions/v1/truco', { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: '{"acao":"estado"}' }); ok(r.status === 401); await recusa(a.pede('constructor'), /Não entendi/); await recusa(a.pede('jogar', { a: { t: 'truco' } }), /nenhuma partida/);
}

etapa('mano a mano rápido, até o fim'); {
  const [x, y] = [await a.rpc('partida_rapida', { p_modo: 2 }), await b.rpc('partida_rapida', { p_modo: 2 })]; A.strictEqual(x.id, y.id); await recusa(Promise.resolve().then(() => c.pede('comecar')), /nenhuma sala/);
  const r = await Promise.all([a.pede('comecar'), b.pede('comecar')]); A.strictEqual(r[0].sala, r[1].sala); await espera(200);
  await recusa(a.rpc('partida_rapida', { p_modo: 2 }), /numa partida/);
  const vez = [a, b].find(j => j.v.acoes.length), outro = vez === a ? b : a; await recusa(outro.pede('jogar', { a: { t: 'carta', i: 0 } }), /não vale/); await recusa(vez.pede('jogar', { a: { t: 'carta', i: 9 } }), /não vale/); await recusa(vez.pede('jogar', { a: { t: 'quero' } }), /não vale/); await recusa(vez.pede('sinal', { k: '1E' }), /sinal/);
  const antes = vez.v.seq; await outro.pede('tempo'); ok(vez.v.seq === antes, 'tempo antes da hora não vale');
  await a.pede('recado', { texto: 'Joga logo, caralho!' }); await recusa(a.pede('recado', { texto: 'oi' }), /Devagar/); await recusa(a.pede('recado', { texto: 'seu macaco' }), /não entra/); await espera(300); A.strictEqual(b.recados.at(-1)?.texto, 'Joga logo, caralho!');
  const v = await jogaAteOFim([a, b]); await espera(300); confereSigilo([a, b]);
  const [pa, pb] = [await a.rpc('meu_perfil'), await b.rpc('meu_perfil')], na = pa.numeros[0], nb = pb.numeros[0]; A.strictEqual(na.jogos, 1); A.strictEqual(na.vitorias + nb.vitorias, 1); A.strictEqual(na.tentos_feitos, nb.tentos_tomados); ok((pa.pontos > 1000) === (na.vitorias === 1) && pa.pontos + pb.pontos === 2000); A.strictEqual(pa.sala, null); ok(Math.max(...v.pts) === 15);
  const k = await a.rpc('ranking'); ok(k.lista.some(z => z.id === a.id) && k.eu);
}

etapa('dupla em sala fechada, com sinal e um do computador'); {
  const s = await a.rpc('criar_sala', { p_modo: 4, p_flor: true, p_testa: true }); await recusa(b.rpc('entrar_sala', { p_codigo: 'ZZZZZ' }), /não achei/); await b.rpc('entrar_sala', { p_codigo: s.codigo.toLowerCase() }); await c.rpc('entrar_sala', { p_codigo: s.codigo });
  await b.rpc('sentar', { p_assento: 3 }); await recusa(c.rpc('sentar', { p_assento: 0 }), /ocupado/); await recusa(b.pede('comecar', { completa: true }), /dono/); await recusa(a.pede('comecar'), /falta gente/);
  for (const j of [a, b, c]) { j.v = null; j.vistas = []; } await a.pede('comecar', { completa: true }); await espera(400); ok(b.v && c.v, 'aviso de começo chegou'); A.strictEqual(a.v.gente.filter(g => g.tipo === 'bot').length, 1);
  let sinais = 0; await jogaAteOFim([a, b, c], 900, async at => { const j = at.find(z => z.v.sinaisMeus.length); if (j && sinais < 6 && (!sinais || Math.random() < .3)) { await j.pede('sinal', { k: j.v.sinaisMeus[0] }).then(() => sinais++, () => { }); await espera(80); } }); await espera(300); confereSigilo([a, b, c]); ok(sinais > 0, 'nenhum sinal passou');
}

etapa('trios com seis pessoas'); {
  const s = await a.rpc('criar_sala', { p_modo: 6, p_flor: true, p_testa: true }); for (const j of T.slice(1)) await j.rpc('entrar_sala', { p_codigo: s.codigo }); for (const j of T) { j.v = null; j.vistas = []; } await a.pede('comecar'); await espera(500); ok(T.every(j => j.v)); await jogaAteOFim(T, 2000); await espera(400); confereSigilo(T);
}

etapa('abandono e bloqueio'); {
  await d.rpc('partida_rapida', { p_modo: 2 }); await e.rpc('partida_rapida', { p_modo: 2 }); for (const j of [d, e]) j.v = null; await d.pede('comecar'); await espera(300); await d.pede('sair'); await espera(400); A.strictEqual(e.v.vencedor, e.v.p % 2); A.strictEqual(e.v.resumo[0].motivo, 'wo');
  const n = (await d.rpc('meu_perfil')).numeros.find(z => z.modo === 2), m = (await e.rpc('meu_perfil')).numeros.find(z => z.modo === 2); ok(n.abandonos === 1 && n.derrotas === 1 && m.vitorias === 1);
  await e.rpc('bloqueia', { p_id: d.id, p_sim: true }); const s1 = await d.rpc('partida_rapida', { p_modo: 2 }), s2 = await e.rpc('partida_rapida', { p_modo: 2 }); ok(s1.id !== s2.id, 'bloqueado não cai junto'); await recusa(d.rpc('entrar_sala', { p_codigo: s2.codigo }), /não achei/); await d.rpc('sair_sala'); await e.rpc('sair_sala');
  await e.rpc('denuncia', { p_id: d.id, p_motivo: 'ofensa', p_texto: 'teste' }); await recusa(e.rpc('denuncia', { p_id: e.id, p_motivo: 'ofensa', p_texto: '' }), /não encontrado/); ok((await e.rpc('ver_perfil', { p_id: d.id })).bloqueado);
}

if (!process.env.LIGEIRO) { etapa('um minuto sem jogar (espera de verdade)');
  await a.rpc('partida_rapida', { p_modo: 2 }); await b.rpc('partida_rapida', { p_modo: 2 }); for (const j of [a, b]) j.v = null; const p = await a.pede('comecar'); await espera(300); const seq = a.v.seq; ok(p.restam > 59000 && p.restam < 70000, String(p.restam)); await espera(p.restam + 300);
  await Promise.all([a.pede('tempo'), b.pede('tempo')]); await espera(300); const ev = [...a.lances.at(-1).atos, ...b.lances.at(-1).atos].filter(x => x.tempo); ok(ev.length && a.v.seq === seq + 1, 'só uma jogada por tempo'); await a.pede('sair');
}

if (CORREIO) { etapa('registro de uso');      // só no Supabase de verdade: a imitação não tem essa função
  const reg = async (c, t, h = {}) => { const r = await fetch(URL_ + '/functions/v1/registro', { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json', ...(t && { Authorization: 'Bearer ' + t }), ...h }, body: JSON.stringify(c) }); return [r.status, await r.json()]; };
  const [s1, r1] = await reg({ acao: 'presenca', fuso: 'America/Sao_Paulo', onde: 'site', versao: 'teste' }, a.token), [, r2] = await reg({ acao: 'presenca', acesso: r1.acesso }, a.token), [, r3] = await reg({ acao: 'presenca', acesso: r1.acesso }, b.token);
  ok(s1 === 200 && r1.acesso && r2.acesso === r1.acesso && r3.acesso !== r1.acesso, 'presença'); ok((await reg({ acao: 'presenca' }))[0] === 401); ok((await reg({ acao: 'conta', tipo: 'computador', modo: 2, rival: 'nico', nova: true, fuso: 'America/Montevideo' }))[0] === 200); ok((await reg({ acao: 'conta', tipo: 'x' }))[0] === 400); ok((await reg({ acao: 'erro', mensagem: 'teste' }))[0] === 200);
  for (const f of ['painel_resumo', 'painel_jogadores', 'painel_erros']) await recusa(a.rpc(f, f === 'painel_resumo' ? { p_dias: 7 } : f === 'painel_jogadores' ? { p_busca: '', p_pula: 0 } : {}), /não abre o painel/); await recusa(a.rpc('painel_ips', { p_id: b.id }), /não abre o painel/); await recusa(a.rpc('sv_presenca', { p_quem: a.id, p_acesso: null, p_ip: null, p_d: {}, p_fim: false }), /permission|denied/);
}

etapa('apagar a conta'); { await f.pede('apagar_conta'); ok((await a.rpc('ver_perfil', { p_id: f.id })) === null); ok((await f.sb.auth.signInWithPassword({ email: f.email, password: 'senha-boa-123' })).error); await recusa(f.pede('estado'), /entrar/); }
console.log(`online ok: ${feitos} conferências`); process.exit(0);

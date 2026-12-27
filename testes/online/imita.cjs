/* Supabase de faz de conta: login por e-mail com código, rpc, função, fotos e tempo real. Só pra teste local. */
const http = require('http'), crypto = require('crypto'), { WebSocketServer } = require('ws'), pg = require('pg');
const URLBD = process.env.BD, FUNCAO = process.env.FUNCAO || 'http://127.0.0.1:54400', PORTA = +(process.env.PORTA || 54321), SEGREDO = 'segredo-de-teste';
const bd = new pg.Pool({ connectionString: URLBD, max: 10 });
const b64 = x => Buffer.from(x).toString('base64url'), assina = p => { const t = b64('{"alg":"HS256","typ":"JWT"}') + '.' + b64(JSON.stringify(p)); return t + '.' + crypto.createHmac('sha256', SEGREDO).update(t).digest('base64url'); };
const abre = t => { try { const [a, b, c] = t.split('.'); if (crypto.createHmac('sha256', SEGREDO).update(a + '.' + b).digest('base64url') !== c) return null; const p = JSON.parse(Buffer.from(b, 'base64url')); return p.exp && p.exp < Date.now() / 1000 ? null : p; } catch { return null; } };
const CHAVES = { anon: assina({ role: 'anon' }), serv: assina({ role: 'service_role' }) };
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': '*' };
const usuario = u => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmado ? u.criado : null, app_metadata: {}, user_metadata: {}, identities: [{ id: u.id }], created_at: u.criado });
const refresca = new Map(), sessao = u => { const r = crypto.randomUUID(); refresca.set(r, u.id); return { access_token: assina({ sub: u.id, role: 'authenticated', aud: 'authenticated', email: u.email, exp: Math.floor(Date.now() / 1000) + 3600, session_id: crypto.randomUUID() }), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: r, user: usuario(u) }; };
const passa = s => crypto.createHash('sha256').update('sal' + s).digest('hex'), codigo = () => String(crypto.randomInt(1e6)).padStart(6, '0'), um = async (q, ...a) => (await bd.query(q, a)).rows[0];
async function como(claims, fn) { const c = await bd.connect(); try { await c.query('begin'); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]); await c.query(`set local role ${claims.role}`); const r = await fn(c); await c.query('commit'); return r; } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); } }

http.createServer(async (q, r) => {
  const diz = (s, x, h = {}) => { r.writeHead(s, { ...H, 'Content-Type': 'application/json', ...h }); r.end(Buffer.isBuffer(x) ? x : JSON.stringify(x)); }, erro = (s, code, msg) => diz(s, { code: s, error_code: code, msg, message: msg });
  if (q.method === 'OPTIONS') return diz(200, {});
  const ps = []; for await (const p of q) ps.push(p); const cru = Buffer.concat(ps), u = new URL(q.url, 'http://x'), via = u.pathname; let j = {}; try { j = JSON.parse(cru); } catch { }
  const tk = (q.headers.authorization || '').slice(7) || q.headers.apikey, cl = abre(tk || '');
  try {
    if (via === '/teste/codigo') return diz(200, await um('select codigo from auth.users where email=$1', u.searchParams.get('email')));
    if (via === '/teste/chaves') return diz(200, CHAVES);
    if (via === '/auth/v1/signup') { const e = j.email.toLowerCase(), x = await um('select * from auth.users where email=$1', e); if (x?.confirmado) return diz(200, { ...usuario(x), identities: [], id: crypto.randomUUID() }); if (j.password.length < 8) return erro(422, 'weak_password', 'Password should be at least 8 characters'); const n = await um('insert into auth.users(email,senha,codigo) values($1,$2,$3) on conflict(email) do update set senha=excluded.senha,codigo=excluded.codigo returning *', e, passa(j.password), codigo()); return diz(200, usuario(n)); }
    if (via === '/auth/v1/verify') { const x = await um('update auth.users set confirmado=true,codigo=null where email=$1 and codigo=$2 returning *', j.email.toLowerCase(), j.token); return x ? diz(200, sessao(x)) : erro(403, 'otp_expired', 'Token has expired or is invalid'); }
    if (via === '/auth/v1/resend' || via === '/auth/v1/recover') { await um('update auth.users set codigo=$2 where email=$1 returning id', j.email.toLowerCase(), codigo()); return diz(200, {}); }
    if (via === '/auth/v1/token') {
      if (u.searchParams.get('grant_type') === 'refresh_token') { const id = refresca.get(j.refresh_token); refresca.delete(j.refresh_token); const x = id && await um('select * from auth.users where id=$1', id); return x ? diz(200, sessao(x)) : erro(400, 'refresh_token_not_found', 'Invalid Refresh Token'); }
      const x = await um('select * from auth.users where email=$1 and senha=$2', j.email.toLowerCase(), passa(j.password)); if (!x) return erro(400, 'invalid_credentials', 'Invalid login credentials'); return x.confirmado ? diz(200, sessao(x)) : erro(400, 'email_not_confirmed', 'Email not confirmed');
    }
    if (via === '/auth/v1/logout') return diz(200, {});
    if (via === '/auth/v1/user') { const x = cl?.sub && await um('select * from auth.users where id=$1', cl.sub); if (!x) return erro(403, 'user_not_found', 'User not found'); if (q.method === 'PUT' && j.password) await um('update auth.users set senha=$2 where id=$1 returning id', x.id, passa(j.password)); return diz(200, usuario(x)); }
    if (via.startsWith('/auth/v1/admin/users/') && q.method === 'GET') { const x = cl?.role === 'service_role' && await um('select * from auth.users where id=$1', via.split('/').at(-1)); return x ? diz(200, usuario(x)) : erro(404, 'user_not_found', 'x'); }
    if (via.startsWith('/auth/v1/admin/users/') && q.method === 'DELETE') { if (cl?.role !== 'service_role') return erro(403, 'not_admin', 'no'); await um('delete from auth.users where id=$1 returning id', via.split('/').at(-1)); return diz(200, {}); }
    if (via.startsWith('/rest/v1/rpc/')) {
      if (!cl) return erro(401, 'x', 'sem chave'); const f = via.split('/').at(-1); if (!/^\w+$/.test(f)) return erro(404, 'x', 'x');
      const k = Object.keys(j), v = await como(cl, async c => { const tipos = Object.fromEntries((await c.query("select unnest(proargnames) n, format_type(unnest(proargtypes::oid[]),null) t from pg_proc where pronamespace='public'::regnamespace and proname=$1", [f])).rows.map(x => [x.n, x.t])); if (k.some(x => !tipos[x])) throw Object.assign(new Error('função não existe'), { code: 'PGRST202' }); return (await c.query(`select public.${f}(${k.map((x, i) => `${x} => $${i + 1}::${tipos[x]}`).join(',')}) as v`, k.map(x => (tipos[x] === 'jsonb' && j[x] !== null ? JSON.stringify(j[x]) : j[x])))).rows[0].v; });
      return diz(200, v === undefined ? null : v);
    }
    if (via.startsWith('/rest/v1/')) return erro(404, 'PGRST205', 'tabela não exposta');
    if (via.startsWith('/functions/v1/truco')) { const x = await fetch(FUNCAO, { method: q.method, headers: { authorization: q.headers.authorization || '', 'content-type': 'application/json' }, body: cru }); return diz(x.status, Buffer.from(await x.arrayBuffer())); }
    let m;
    if ((m = via.match(/^\/storage\/v1\/object\/public\/fotos\/(.+)$/))) { const o = await um('select dado from storage.objects where name=$1', decodeURIComponent(m[1])); return o ? diz(200, o.dado, { 'Content-Type': 'image/jpeg' }) : erro(404, 'x', 'x'); }
    if (via === '/storage/v1/object/fotos' && q.method === 'DELETE') { await como(cl, c => c.query('delete from storage.objects where bucket_id=$1 and name=any($2)', ['fotos', j.prefixes])); return diz(200, []); }
    if ((m = via.match(/^\/storage\/v1\/object\/fotos\/(.+)$/))) { const i = cru.indexOf(Buffer.from([0xff, 0xd8])); await como(cl, c => c.query("insert into storage.objects(bucket_id,name,owner_id,dado) values('fotos',$1,$2,$3) on conflict(bucket_id,name) do update set dado=excluded.dado", [decodeURIComponent(m[1]), cl.sub, cru.subarray(i)])); return diz(200, { Key: m[1], path: m[1] }); }
    erro(404, 'x', 'rota ' + via);
  } catch (e) { erro(e.code === '42501' ? 403 : 400, e.code, e.message); }
}).on('upgrade', (q, s, h) => soquetes.handleUpgrade(q, s, h, w => soquetes.emit('connection', w, q))).listen(PORTA, () => console.log('imitação no ar', PORTA));

const soquetes = new WebSocketServer({ noServer: true }), ouvintes = new Map();
soquetes.on('connection', (w, q) => {
  const v2 = new URL(q.url, 'http://x').searchParams.get('vsn') !== '1.0.0', chave = new URL(q.url, 'http://x').searchParams.get('apikey'), meus = new Map();
  const vai = (jr, ref, topic, event, payload) => w.send(JSON.stringify(v2 ? [jr, ref, topic, event, payload] : { join_ref: jr, ref, topic, event, payload }));
  w.on('message', async d => {
    let jr, ref, topic, event, payload; const x = JSON.parse(d); v2 ? [jr, ref, topic, event, payload] = x : { join_ref: jr, ref, topic, event, payload } = x;
    if (event === 'phx_join') {
      const t = topic.replace(/^realtime:/, ''), cl = abre(payload.access_token || chave); let ok = !payload.config?.private;
      if (!ok && cl?.sub) ok = await como({ ...cl }, async c => { await c.query("select set_config('realtime.topic',$1,true)", [t]); await c.query("insert into realtime.messages(topic,extension) values('x','x')").catch(() => { }); return true; }).catch(() => false);
      if (payload.config?.private) { const c = await bd.connect(); try { await c.query('begin'); await c.query("insert into realtime.messages(topic,extension,event) values('sonda','broadcast','sonda')"); await c.query("select set_config('request.jwt.claims',$1,true), set_config('realtime.topic',$2,true)", [JSON.stringify(cl || {}), t]); await c.query('set local role authenticated'); ok = (await c.query("select 1 from realtime.messages where event='sonda'")).rowCount > 0; } catch { ok = false; } finally { await c.query('rollback'); c.release(); } }
      if (ok) { meus.set(t, jr); if (!ouvintes.has(t)) ouvintes.set(t, new Set()); ouvintes.get(t).add(vai); vai.jr = jr; }
      return vai(jr, ref, topic, 'phx_reply', ok ? { status: 'ok', response: { postgres_changes: [] } } : { status: 'error', response: { reason: 'Unauthorized: You do not have permissions to read from this Channel topic: ' + t } });
    }
    if (event === 'phx_leave') { const t = topic.replace(/^realtime:/, ''); ouvintes.get(t)?.delete(vai); }
    vai(jr, ref, topic, 'phx_reply', { status: 'ok', response: {} });
  });
  w.on('close', () => { for (const t of meus.keys()) ouvintes.get(t)?.delete(vai); });
});
(async () => { const c = new pg.Client({ connectionString: URLBD }); await c.connect(); await c.query('listen rt'); c.on('notification', async n => { const m = (await bd.query('select * from realtime.messages where id=$1', [n.payload])).rows[0]; if (m) for (const vai of ouvintes.get(m.topic) || []) vai(vai.jr, null, 'realtime:' + m.topic, 'broadcast', { type: 'broadcast', event: m.event, payload: m.payload, meta: { id: m.id } }); }); })();

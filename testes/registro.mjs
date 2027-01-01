/* o que o servidor aceita guardar */
import A from 'node:assert'; import { aparelho, freio, limpaConta, limpaErro, limpaPresenca, paisDoFuso } from '../supabase/functions/registro/limpa.js';
const U = { 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1': 'Celular iPhone Safari', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36': 'Celular Android Chrome', 'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 Chrome/130 Safari/537.36': 'Tablet Android Chrome', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0': 'Computador Windows Edge', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18 Safari/605.1.15': 'Computador Mac Safari', '': 'Outro Outro Outro' };
for (const u in U) { const a = aparelho(u); A.equal(`${a.aparelho} ${a.sistema} ${a.navegador}`, U[u]); }
const d = aparelho('');
A.equal(limpaConta({ tipo: 'outra' }, d), null); A.equal(limpaConta({ tipo: 'computador', modo: 3 }, d), null);
const c = limpaConta({ tipo: 'computador', modo: 2, rival: '<b>', versao: "x'; drop", onde: 'lua', nova: true, segundos: 9e9, uid: 'eu' }, d); A.equal(c.rival + c.versao + c.onde, ''); A.equal(c.segundos, 14400); A.ok(!('uid' in c));
A.equal(limpaErro({ mensagem: 'falhou pra ana@x.com em https://a.b/c?d=1 telefone 51999998888' }, d).mensagem, 'falhou pra (e-mail) em (endereço) telefone (número)'); A.equal(limpaErro({}, d), null);
const p = limpaPresenca({ acesso: 'abc', fuso: 'America/Sao_Paulo', versao: '123abcd' }, d); A.equal(p.acesso, null); A.equal(p.dados.fuso, 'America/Sao_Paulo'); A.equal(limpaPresenca({ fuso: 'a b' }, d).dados.fuso, '');
const Z = { 'America/Sao_Paulo': 'BR', 'America/Porto_Alegre': '', 'America/Manaus': 'BR', 'America/Noronha': 'BR', 'America/Montevideo': 'UY', 'America/Argentina/Buenos_Aires': 'AR', 'America/Buenos_Aires': 'AR', 'Europe/Lisbon': 'PT', 'Europe/Dublin': 'IE', 'America/New_York': 'US', 'Asia/Kolkata': 'IN', UTC: '', 'Etc/UTC': '', 'x/<b>': '' };
for (const z in Z) A.equal(paisDoFuso(z), Z[z], z); A.equal(paisDoFuso(undefined), '');
let t = 0; const f = freio(2, 100, () => t); A.deepEqual([f('a'), f('a'), f('a'), f('b')], [false, false, true, false]); t = 101; A.equal(f('a'), false);
console.log('registro ok');

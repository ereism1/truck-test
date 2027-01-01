// @ts-nocheck
/* O que vira registro. Nada do que o visitante manda entra sem passar por uma lista do que vale. */
const RIVAIS = ['amancio', 'zulmira', 'nico', 'bento', 'nena', 'lauro'], ONDE = ['site', 'android', 'iphone'];
const VERSAO = /^[a-z0-9.]{1,12}$/, FUSO = /^[A-Za-z_]+(\/[A-Za-z_+\-0-9]+){0,2}$/, UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const um = (x, l) => (l.includes(x) ? x : ''), casa = (x, r) => (typeof x === 'string' && r.test(x) ? x : ''), inteiro = (x, max) => (Number.isFinite(+x) ? Math.min(max, Math.max(0, Math.round(+x))) : 0);

/* só o grosso: tipo de aparelho, sistema e navegador. Modelo e versão não interessam */
export function aparelho(ua) {
  const sistema = /android/i.test(ua) ? 'Android' : /iphone|ipod/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) ? 'iPad' : /windows/i.test(ua) ? 'Windows' : /cros/i.test(ua) ? 'ChromeOS' : /mac os|macintosh/i.test(ua) ? 'Mac' : /linux/i.test(ua) ? 'Linux' : 'Outro';
  const navegador = /edg(e|a|ios)?\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung' : /firefox|fxios/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari|applewebkit/i.test(ua) ? 'Safari' : 'Outro';
  return { aparelho: sistema === 'iPad' || (sistema === 'Android' && !/mobile/i.test(ua)) ? 'Tablet' : sistema === 'Android' || sistema === 'iPhone' ? 'Celular' : sistema === 'Outro' ? 'Outro' : 'Computador', sistema, navegador };
}
/* país pelo fuso horário do aparelho: a tabela vem do próprio Intl */
let fusos = null;
const oficial = f => { try { return new Intl.DateTimeFormat('en', { timeZone: f }).resolvedOptions().timeZone; } catch { return ''; } };
export function paisDoFuso(f) {
  if (!casa(f, FUSO) || !f.includes('/')) return '';
  if (!fusos) {
    fusos = new Map(); const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', nome = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
    for (const a of L) for (const b of L) { const p = a + b; if (!nome.of(p)) continue; const l = new Intl.Locale('und-' + p); for (const z of (l.getTimeZones?.() ?? l.timeZones ?? [])) { const k = oficial(z); if (k && !fusos.has(k)) fusos.set(k, p); } }
  }
  return fusos.get(oficial(f)) ?? '';
}
export const limpaPresenca = (c, d) => ({ acesso: casa(c.acesso, UUID) || null, fim: c.fim === true, dados: { ...d, onde: um(c.onde, ONDE), versao: casa(c.versao, VERSAO), fuso: casa(c.fuso, FUSO).slice(0, 40) } });
export function limpaConta(c, d) {
  const base = { ...d, onde: um(c.onde, ONDE), versao: casa(c.versao, VERSAO) };
  if (c.tipo === 'abertura') return { ...base, tipo: 'abertura', n: 1 };
  if (c.tipo === 'computador' && [2, 4, 6].includes(c.modo)) return { ...base, tipo: 'computador', modo: c.modo, rival: c.modo === 2 ? um(c.rival, RIVAIS) : '', n: c.nova === true ? 1 : 0, terminadas: c.terminou === true ? 1 : 0, segundos: inteiro(c.segundos, 14400) };
  return null;
}
/* erro do programa: tira endereço, e-mail e número comprido, que podem ser de alguém */
export function limpaErro(c, d) {
  const mensagem = String(c.mensagem ?? '').replace(/[\w.+-]+@[\w.-]+/g, '(e-mail)').replace(/https?:\/\/\S+/g, '(endereço)').replace(/[\w-]{24,}/g, '(código)').replace(/\d{6,}/g, '(número)').trim().slice(0, 300);
  return mensagem ? { ...d, mensagem, lugar: casa(c.lugar, /^[\w.-]{1,40}(:\d{1,6}){0,2}$/), onde: um(c.onde, ONDE), versao: casa(c.versao, VERSAO) } : null;
}
/* limite por endereço, só na memória */
export function freio(max, janela, agora = Date.now) {
  let conta = new Map(), desde = agora();
  return ip => { if (agora() - desde > janela) { conta = new Map(); desde = agora(); } const n = (conta.get(ip) || 0) + 1; if (conta.size < 5000 || conta.has(ip)) conta.set(ip, n); return n > max; };
}

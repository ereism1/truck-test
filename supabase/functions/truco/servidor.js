// @ts-nocheck
/* O juiz do online. Toda jogada passa aqui: confere de quem é a vez, aplica a regra, joga pelo computador
   e manda pra cada pessoa só o que ela pode ver. Quem chama já provou quem é (uid). */
import { Motor, Partida, Prosa } from '../_shared/jogo.js';

export class Recusa extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const time = p => p % 2, LIMITE_ROBO = 120;

export function Servidor({ rpc, apagaConta, rng, agora = () => Date.now() }) {
  const pessoa = (P, p) => P.gente[p].tipo === 'pessoa' && !P.gente[p].saiu;
  const pacote = (P, p, atos, t) => ({ sala: P.sala, seq: P.seq, restam: Math.max(0, P.prazo - t), atos: atos.map(x => ({ ...Partida.paraAssento(x.ato, p), v: x.v[p] })) });
  const visoes = P => P.gente.map((_, p) => (pessoa(P, p) ? Partida.visao(P, p) : null));

  /* fecha a conta quando a partida acaba; só vale estatística se tinha gente dos dois lados */
  function resultado(P, so) {
    const jogadores = P.gente.map((g, p) => ({ g, p })).filter(({ g, p }) => g.tipo === 'pessoa' && !g.contado && (so === undefined || p === so)).map(({ g, p }) => { g.contado = true; return { id: g.id, time: time(p), abandono: !!g.saiu, envidos: P.conta[p].envidos, flores: P.conta[p].flores }; });
    if (!P.vale || !jogadores.length) return null;
    return { modo: P.s.n, ranqueada: P.ranqueada, venc: P.s.vencedor ?? 1 - time(so), pts: P.s.pts, jogadores };
  }

  /* lê, mexe, joga pelo computador e grava; se alguém gravou antes, começa de novo */
  async function muda(uid, fn) {
    for (let vez = 0; vez < 6; vez++) {
      const d = await rpc('sv_partida', { p_quem: uid }); if (!d) throw new Recusa('Tu não tá em nenhuma partida', 404);
      const P = d.estado, eu = P.gente.findIndex(g => g.id === uid && !g.saiu); if (eu < 0) throw new Recusa('Tu não tá nessa partida', 404);
      P.sala = d.sala;
      if (d.situacao === 'fim') return pacote(P, eu, [{ ato: { seq: P.seq, p: null, t: 'nada', ev: [] }, v: visoes(P) }], agora());
      const atos = [], t = agora(), antes = P.prazo, poe = ato => { if (ato) atos.push({ ato, v: visoes(P) }); return ato; };
      const fica = await fn(P, eu, poe, t);
      if (fica === false) return pacote(P, eu, [{ ato: { seq: P.seq, p: null, t: 'nada', ev: [] }, v: visoes(P) }], t);
      let robos = 0; while (robos < LIMITE_ROBO && Partida.vezDoBot(P)) { poe(Partida.botJoga(P, rng, 90)); robos++; }
      const andou = atos.some(x => !['sinal', 'nada'].includes(x.ato.t));
      if (andou) Partida.marcaPrazo(P, t, 800 + robos * 1300); else P.prazo = antes;
      if (P.s.fim && !P.fimEm) P.fimEm = t + robos * 1300; if (!P.s.fim) P.fimEm = 0;
      for (const x of atos) for (const v of x.v) if (v) v.prazo = P.prazo;
      const acabou = P.s.vencedor !== null, saiu = P.gente.filter(g => g.saiu && !g.solto).map(g => { g.solto = true; return g.id; });
      const res = acabou ? resultado(P) : fica?.res || null, sairam = acabou ? P.gente.filter(g => g.tipo === 'pessoa').map(g => g.id) : saiu;
      const envios = P.gente.map((g, p) => ({ g, p })).filter(({ p }) => p !== eu && pessoa(P, p)).map(({ g, p }) => ({ para: g.id, evento: 'lance', corpo: pacote(P, p, atos, t) }));
      const meu = pacote(P, eu, atos, t), { sala, ...guarda } = P;
      if (await rpc('sv_grava', { p_sala: d.sala, p_versao: d.versao, p_estado: guarda, p_envios: envios, p_resultado: res, p_sairam: sairam.length ? sairam : null, p_fim: acabou || !P.gente.some((_, p) => pessoa(P, p)) })) return meu;
    }
    throw new Recusa('Muita gente mexendo junto, tenta de novo', 409);
  }

  const acoes = {
    /* começa quando a sala enche, ou antes disso com o computador completando */
    async comecar(uid, { completa }) {
      const s = await rpc('sv_sala', { p_quem: uid }); if (!s) throw new Recusa('Tu não tá em nenhuma sala', 404);
      if (s.situacao !== 'espera') return acoes.estado(uid);
      const falta = s.modo - s.lugares.length;
      if (falta && !completa) throw new Recusa('Ainda falta gente');
      if (!s.publica && s.dono !== uid) throw new Recusa('Quem começa é o dono da sala', 403);
      if (falta && s.publica && s.espera < 20) throw new Recusa('Espera mais um pouco, pode chegar gente');
      const robos = Object.keys(Partida.PERFIL); for (let i = robos.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [robos[i], robos[j]] = [robos[j], robos[i]]; }
      const gente = Array.from({ length: s.modo }, (_, a) => { const l = s.lugares.find(x => x.assento === a); return l ? { tipo: 'pessoa', id: l.id, nome: l.usuario, foto: l.foto } : { tipo: 'bot', rival: robos.pop() }; });
      const t = agora(), P = Partida.nova({ gente, flor: s.flor, testa: s.testa }, rng, t); P.sala = s.id;
      P.vale = gente.some((g, p) => g.tipo === 'pessoa' && time(p) === 0) && gente.some((g, p) => g.tipo === 'pessoa' && time(p) === 1); P.ranqueada = s.publica && !falta;
      const atos = [{ ato: { seq: P.seq, p: null, t: 'mao', ev: [] }, v: visoes(P) }]; let robosN = 0;
      while (robosN < LIMITE_ROBO && Partida.vezDoBot(P)) { const ato = Partida.botJoga(P, rng, 90); atos.push({ ato, v: visoes(P) }); robosN++; }
      Partida.marcaPrazo(P, t, 3000 + robosN * 1300); if (P.s.fim) P.fimEm = t + robosN * 1300;
      const envios = gente.map((g, p) => ({ g, p })).filter(({ g }) => g.tipo === 'pessoa' && g.id !== uid).map(({ g, p }) => ({ para: g.id, evento: 'lance', corpo: { ...pacote(P, p, atos, t), abre: true } }));
      const { sala, ...guarda } = P, ok = await rpc('sv_abre', { p_sala: s.id, p_estado: guarda, p_gente: s.lugares.length, p_envios: envios });
      return ok ? { ...pacote(P, gente.findIndex(g => g.id === uid), atos, t), abre: true } : acoes.estado(uid);
    },
    estado: uid => muda(uid, () => false),
    voltar: uid => muda(uid, (P, eu, poe) => { if (!Partida.volta(P, eu)) return false; P.seq++; poe({ seq: P.seq, p: null, t: 'nada', ev: [] }); }),
    jogar: (uid, { a }) => muda(uid, (P, eu, poe) => {
      Partida.volta(P, eu);
      if (!a || typeof a.t !== 'string' || !Motor.acoes(P.s, eu).some(x => x.t === a.t && (x.t !== 'carta' || x.i === a.i))) throw new Recusa('Essa jogada não vale agora', 409);
      poe(Partida.pessoaJoga(P, eu, a));
    }),
    sinal: (uid, { k }) => muda(uid, (P, eu, poe) => { if (!Motor.sinaisPossiveis(P.s, eu).includes(k)) throw new Recusa('Esse sinal não dá', 409); poe(Partida.sinal(P, eu, k)); }),
    tempo: uid => muda(uid, (P, eu, poe, t) => { if (P.s.fim || t < P.prazo) return false; poe(Partida.tempo(P)); }),
    proxima: uid => muda(uid, (P, eu, poe, t) => {
      if (!P.s.fim || P.s.vencedor !== null) return false;
      if (!P.prontos.includes(eu)) P.prontos.push(eu);
      const todos = P.gente.every((g, p) => Partida.bot(P, p) || P.prontos.includes(p));
      if (todos || t - P.fimEm >= 8000) { poe(Partida.proxima(P, rng, t)); return; }
      P.seq++; poe({ seq: P.seq, p: null, t: 'nada', ev: [] });
    }),
    /* abandonar: conta derrota na hora; se o time ficou sem ninguém, o outro leva */
    sair: uid => muda(uid, (P, eu, poe) => {
      const g = P.gente[eu]; g.saiu = true; g.fora = true; P.seq++;
      const eles = 1 - time(eu), temGente = w => P.gente.some((x, p) => time(p) === w && pessoa(P, p));
      if (P.vale && P.s.vencedor === null && !temGente(time(eu)) && temGente(eles)) { P.s.vencedor = eles; P.s.fim = { venc: eles }; P.s.pend = null; P.s.resumo = [{ p: eles, n: 0, motivo: 'wo' }]; poe({ seq: P.seq, p: null, t: 'wo', ev: [{ t: 'fimJogo', p: eles }] }); return; }
      poe({ seq: P.seq, p: eu, t: 'saiu', ev: [] });
      return { res: P.vale && P.s.vencedor === null ? resultado(P, eu) : null };
    }),
    async recado(uid, { texto }) {
      texto = String(texto ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 80); if (!texto) throw new Recusa('Recado vazio');
      if (Prosa.barra(texto)) throw new Recusa('Isso não entra na mesa');
      const d = await rpc('sv_partida', { p_quem: uid }); if (!d) throw new Recusa('Tu não tá em nenhuma partida', 404);
      const P = d.estado, eu = P.gente.findIndex(g => g.id === uid), envios = P.gente.map((g, p) => ({ g, p })).filter(({ p }) => p !== eu && pessoa(P, p)).map(({ g }) => ({ para: g.id, evento: 'recado', corpo: { sala: d.sala, p: eu, texto } }));
      if (await rpc('sv_recado', { p_sala: d.sala, p_autor: uid, p_texto: texto, p_envios: envios }) !== 'ok') throw new Recusa('Devagar, tchê', 429);
      return { ok: true };
    },
    async apagar_conta(uid) {
      if (await rpc('sv_partida', { p_quem: uid })) await acoes.sair(uid).catch(() => { });
      await apagaConta(uid); return { ok: true };
    }
  };
  return { atende(uid, corpo) { const f = Object.hasOwn(acoes, corpo?.acao) ? acoes[corpo.acao] : null; if (!f) throw new Recusa('Não entendi o pedido'); return f(uid, corpo); } };
}

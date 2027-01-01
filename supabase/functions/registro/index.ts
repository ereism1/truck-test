// Registro de uso (segurança e manutenção). Separado do jogo de propósito: se isto cair, a partida segue.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { aparelho, freio, limpaConta, limpaErro, limpaPresenca } from './limpa.js';

const chave = () => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')['default']; } catch { return undefined; } };
const banco = createClient(Deno.env.get('SUPABASE_URL')!, chave() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
async function rpc(nome: string, args: any) { const { data, error } = await banco.rpc(nome, args); if (error) { console.error(nome, error.message); throw new Error('banco'); } return data; }

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' };
const responde = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
/* o começo do x-forwarded-for quem escreve é o visitante: vale o fim, e só se não tiver coisa melhor */
const ipDe = (h: Headers) => h.get('cf-connecting-ip') ?? h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? null;
const calma = freio(40, 60_000);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responde({ erro: 'só POST' }, 405);
  try {
    const ip = ipDe(req.headers); if (calma(ip ?? '')) return responde({ erro: 'devagar' }, 429);
    const cru = await req.text(); if (cru.length > 2000) return responde({ erro: 'pedido grande demais' }, 413);
    let c: any; try { c = JSON.parse(cru); } catch { return responde({ erro: 'pedido torto' }, 400); }
    const d = { ...aparelho(req.headers.get('user-agent') ?? ''), pais: (req.headers.get('cf-ipcountry') ?? '').replace(/[^A-Z]/g, '').slice(0, 2) };
    /* sem conta: só soma, e o endereço não vai pro banco */
    if (c?.acao === 'conta' || c?.acao === 'erro') {
      const x = c.acao === 'conta' ? limpaConta(c, d) : limpaErro(c, d); if (!x) return responde({ erro: 'não entendi' }, 400);
      await rpc(c.acao === 'conta' ? 'sv_conta' : 'sv_erro', { p: x }); return responde({ ok: true });
    }
    if (c?.acao !== 'presenca') return responde({ erro: 'não entendi' }, 400);
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, ''), { data, error } = token ? await banco.auth.getUser(token) : { data: null, error: true } as any;
    if (error || !data?.user) return responde({ erro: 'precisa entrar' }, 401);
    const x = limpaPresenca(c, d); return responde({ acesso: await rpc('sv_presenca', { p_quem: data.user.id, p_acesso: x.acesso, p_ip: ip, p_d: x.dados, p_fim: x.fim }) });
  } catch (e) { console.error(e); return responde({ erro: 'deu problema no servidor' }, 500); }
});

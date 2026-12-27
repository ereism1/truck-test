// Porta de entrada do servidor do Truco Gaudério (Supabase Edge Function).
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Recusa, Servidor } from './servidor.js';

const chave = () => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')['default']; } catch { return undefined; } };
const segredo = chave() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const banco = createClient(Deno.env.get('SUPABASE_URL')!, segredo, { auth: { persistSession: false, autoRefreshToken: false } });
/* baralho embaralhado com sorteio do sistema, que ninguém adivinha */
const poco = new Uint32Array(256); let gasto = 256;
const rng = () => { if (gasto === 256) { crypto.getRandomValues(poco); gasto = 0; } return poco[gasto++] / 4294967296; };

const servidor = Servidor({
  rng,
  async rpc(nome: string, args: any) { const { data, error } = await banco.rpc(nome, args); if (error) { console.error(nome, error.message); throw error.code === 'P0001' ? new Recusa(error.message) : new Error('banco'); } return data; },
  async apagaConta(uid: string) { await banco.rpc('sv_solta', { p_quem: uid }); await banco.storage.from('fotos').remove([`${uid}/foto.jpg`]); const { error } = await banco.auth.admin.deleteUser(uid); if (error) throw error; }
} as any);

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' };
const responde = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responde({ erro: 'só POST' }, 405);
  try {
    const cru = await req.text(); if (cru.length > 2000) return responde({ erro: 'pedido grande demais' }, 413);
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
    const { data, error } = token ? await banco.auth.getUser(token) : { data: null, error: true } as any;
    if (error || !data?.user) return responde({ erro: 'precisa entrar' }, 401);
    let corpo: any; try { corpo = JSON.parse(cru); } catch { return responde({ erro: 'pedido torto' }, 400); }
    return responde(await servidor.atende(data.user.id, corpo));
  } catch (e: any) {
    if (e instanceof Recusa) return responde({ erro: e.message }, (e as any).status);
    console.error(e); return responde({ erro: 'deu problema no servidor' }, 500);
  }
});

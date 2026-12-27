# Ligar o online

O servidor está pronto e testado, mas não está ligado a projeto nenhum. Enquanto `jogo/config.js` estiver vazio, o botão "Jogar online" diz "Em breve".

## Passo a passo

1. **Cria o projeto** em supabase.com, no plano gratuito, região São Paulo. A senha do banco fica contigo.
2. **Sobe o banco e a função.** No computador, dentro da pasta do projeto:
   ```
   npx supabase login
   npx supabase link --project-ref CODIGO_DO_PROJETO
   npm run www
   npx supabase db push
   npx supabase functions deploy truco
   ```
3. **E-mails com código.** Em Authentication > Emails, cola os dois modelos de `supabase/modelos/`: `confirmar.html` em "Confirm signup" e `senha.html` em "Reset password". Sem isso o e-mail chega com link, e o jogo pede código.
4. **Carteiro de verdade (obrigatório).** O e-mail que vem no Supabase só entrega pra quem é da equipe do projeto, e só 2 por hora. Em Authentication > SMTP, põe um serviço de envio (Resend, Brevo e outros têm plano gratuito). Em geral ele pede um domínio teu.
5. **Senha.** Em Authentication > Providers > Email: confirmação de e-mail ligada, senha mínima de 8.
6. **Liga no jogo.** Em `jogo/config.js`, põe a `url` do projeto e a chave **publishable**. As duas são públicas. **A chave secreta (`sb_secret_...`) nunca entra no repositório nem no app.**
7. `npm run www`, envia pro GitHub, e o site e os apps saem com o online ligado.

## Como funciona

- As cartas de todo mundo ficam só no servidor. Cada aparelho recebe apenas o que aquela pessoa pode ver.
- Toda jogada é conferida no servidor, com as mesmas regras de `jogo/motor.js`.
- Quem passa 1 minuto sem jogar corre ou larga a carta mais fraca. Na segunda vez seguida, o computador assume até a pessoa voltar.
- Quem abandona leva derrota. Se um time fica sem ninguém, o outro ganha.
- Só pontua no ranking quem joga em "Achar partida" com a mesa cheia de gente.
- O computador completa a mesa quando falta gente: na sala fechada, quando o dono quiser; em "Achar partida", depois de 20 segundos.

## Cuidar da mesa

As denúncias ficam na tabela `privado.denuncias`, com os últimos recados da pessoa. No editor SQL do Supabase:

```sql
select id, quando, usuario_alvo, motivo, texto, prova from privado.denuncias where not resolvida order by quando;
update privado.denuncias set resolvida = true where id = 1;
```

Pra banir, Authentication > Users > a pessoa > Ban user. As lojas esperam resposta rápida a denúncia: alguém precisa olhar isso todo dia.

## Testar

A tarefa **Online** do GitHub sobe um Supabase completo e joga nele a cada mudança. No teu computador, com Docker: `npx supabase start` e depois `testes/online/api.mjs`, do jeito que está em `.github/workflows/online.yml`.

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
3. **Carteiro de verdade (obrigatório, e antes do passo 4).** O e-mail que vem no Supabase só entrega pra quem é da equipe do projeto, e sem carteiro próprio ele não deixa trocar o texto dos e-mails. Em Authentication > Emails > SMTP Settings, liga o "custom SMTP". Pra começar sem domínio, serve um Gmail criado só pro jogo: servidor `smtp.gmail.com`, porta 587, usuário é o e-mail inteiro e a senha é uma "senha de app" do Google (não a senha da conta). O limite é de umas 500 mensagens por dia. Quando crescer, troca por Resend ou Brevo com domínio próprio. Depois, em Authentication > Rate Limits, confere quantos e-mails por hora estão liberados.
4. **E-mail pra trocar a senha.** É o único que o jogo manda. Em Authentication > Emails, cola `supabase/modelos/senha.html` em "Reset password". Sem isso o e-mail chega com link, e o jogo pede código. O `confirmar.html` só serve se um dia a confirmação de e-mail voltar.
5. **Entrar.** Em Authentication > Sign In / Providers > Email: "Confirm email" **desligado** (a pessoa entra direto) e senha mínima de 8. Pra entrar com Google: cria no Google um Client ID do tipo "Web application" com a origem `https://jogadaderei.com.br`, liga o Google no mesmo painel com esse Client ID, e põe o mesmo número em `google`, no `jogo/config.js`. O Client ID é público; o Client Secret, não.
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

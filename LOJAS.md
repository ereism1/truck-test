# Chegar nas lojas

## Google Play
1. Conta de desenvolvedor: US$ 25, uma vez só.
2. Chave de assinatura: passo 3 do LEIAME. Com ela sai o `.aab`.
3. Conta pessoal nova: teste fechado com 12 pessoas durante 14 dias seguidos antes de publicar.
4. Formulários: privacidade (`privacidade.html`), exclusão de conta (`apagar-conta.html`), segurança dos dados, classificação indicativa.

## App Store
1. Apple Developer: US$ 99 por ano. O nome da conta aparece como vendedor.
2. O app já compila no GitHub e abre no iPhone simulado. Falta assinar com a tua conta, o que exige um Mac ou os certificados nos Secrets.
3. TestFlight antes: até 10.000 testadores de fora.
4. Conta de demonstração pro revisor: cria uma com e-mail e senha e manda nas notas.

## O que o app já tem por causa das lojas
- Filtro de recado, denunciar, bloquear e regras da mesa.
- Apagar a conta por dentro do app.
- Política de privacidade por dentro do app, em Ajustes.
- Funciona sem internet e tem vibração e compartilhar nativos, o que pesa contra a recusa por "site embrulhado".

## O que pode dar errado
- **Palavrão ligado de fábrica.** A classificação vai pra 18 anos e é o ponto mais provável de reclamação da Apple. Se recusarem, o caminho é sair desligado: em `jogo/jogo.js`, troca `boca: true` por `boca: false`.
- **Contato.** gaudtruck@gmail.com, já nas páginas de regras e privacidade. Alguém precisa ler essa caixa.
- **Truco não é aposta aqui.** Não tem dinheiro nem prêmio. Deixa isso claro nos formulários.

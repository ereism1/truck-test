# Jogada de Rei

Central de jogos de carta. O primeiro jogo é o **Truco Gaúcho**: mano a mano, em duplas e em trios. Roda no navegador, instala no iPhone e no Android, joga sem internet contra o computador e online contra outras pessoas.

- `jogo/` é o código do jogo. Mexe aqui.
- `www/` é gerada a partir de `jogo/` (`npm run www`). É o truco: vai no endereço `/truco/` do site e também é o miolo do app.
- `central/` é a página de entrada do site. `oficina/monta_site.py` junta a central com o truco em `saida-site/`, que é o que vai pro ar.
- `android/` e `ios/` são os projetos dos apps (Capacitor).
- `supabase/` é o servidor do online: banco, função que apita o jogo e modelos de e-mail.
- `oficina/` tem os programas que desenham cartas, retratos, texturas e ícones.
- `testes/` confere as regras, as partidas inteiras e, em `testes/online/`, o servidor.

**Pra ligar o online: [ONLINE.md](ONLINE.md). Pra chegar nas lojas: [LOJAS.md](LOJAS.md).**

## 1. Pôr no ar e instalar no iPhone e no Android

O GitHub Pages gratuito exige repositório público, então o código fica visível pra todo mundo.

1. No repositório: Settings > General, no fim da página, **Change visibility** > **Public**.
2. Settings > Pages > Source: **GitHub Actions**.
3. Em Actions, abre **Site** e aperta **Run workflow**. O endereço fica `https://ereism1.github.io/NOME-DO-REPOSITORIO/`.
4. No celular, abre o endereço. iPhone: Safari > Compartilhar > Adicionar à Tela de Início. Android: menu do jogo > Instalar no celular.

## 2. APK do Android

Cada envio roda a tarefa **Android** em Actions. Quando termina, baixa **truco-apk-de-teste** no fim da página dela.

Esse APK usa uma chave descartável, que muda a cada compilação: pra atualizar, desinstala o anterior.

Desde 30/09/2026, no Brasil, aparelho Android certificado barra app de desenvolvedor não verificado. Pra instalar o APK:
- pelo cabo, com `adb install app-debug.apk`; ou
- pelo "advanced flow" do próprio Android, pra quem aceita o risco; ou
- com conta gratuita de distribuição limitada (até 20 aparelhos), que pede chave fixa: passo 3.

## 3. Chave fixa e loja

Faz isto uma vez, no teu computador. **Guarda o arquivo e a senha em dois lugares: é com eles que tu prova que o app é teu.** O `.gitignore` já impede que a chave suba.

```
keytool -genkeypair -v -keystore truco.jks -alias truco -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 truco.jks > chave.txt
```

No GitHub, em Settings > Secrets and variables > Actions, cria `CHAVE_BASE64` (conteúdo do `chave.txt`) e `CHAVE_SENHA`. Depois apaga o `chave.txt`. Na próxima compilação aparece **truco-assinado**, com o APK e o `.aab` da Play Store.

O identificador `br.com.jogadaderei.truco` **não muda mais depois da primeira publicação**. Se quiser outro, troca antes em `capacitor.config.json`, `android/app/build.gradle`, `android/app/src/main/res/values/strings.xml` e na pasta e no `package` do `MainActivity.java`.

A loja pede política de privacidade: já existe em `www/privacidade.html`.

## 4. Testar no computador

```
npm run servir     # abre http://localhost:8080
npm run teste
```

## 5. Homologação

Toda mudança passa antes por `https://ereism1.github.io/homologacao/` e só vai pro site oficial com o "pode subir" do dono.

1. Trabalhar no ramo `homologacao` e rodar `oficina/publica_homologacao.sh`. Ele testa, monta e publica no repositório `ereism1/homologacao` (Pages no ramo `main`).
2. Aprovado, juntar `homologacao` no `main` e enviar: isso publica o site oficial e compila os apps.

O banco é outro (projeto Supabase `zdvagfwmrimdrrfohiua`), com contas e ranking só de teste. Mudou algo em `supabase/`? Aplica primeiro nele e, no "pode subir", no oficial (`uilpuqmiupviczezkcze`). Lá não tem login do Google nem e-mail de troca de senha.

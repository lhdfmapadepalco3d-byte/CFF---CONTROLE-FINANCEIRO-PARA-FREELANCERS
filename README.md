# CFF — Controle Financeiro para Freelancers (Android)

O app é a página `www/index.html` empacotada com o Capacitor. O GitHub Actions monta o app Android na nuvem a cada envio para a branch `main`.

## 1. Criar o repositório

1. No GitHub, crie um repositório **privado** (exemplo: `cff-android`).
2. Envie todos os arquivos desta pasta para ele, inclusive a pasta oculta `.github`.
   - Pelo site: em "Add file → Upload files", arraste o conteúdo da pasta. A pasta `.github` precisa ir junto.
3. Ao enviar, o workflow **"Gerar app Android"** começa sozinho (aba **Actions**).

## 2. Baixar o APK de teste

Sem chave de assinatura configurada, o workflow gera um APK de teste:

- Aba **Actions** → clique na execução mais recente → em **Artifacts**, baixe `CFF-android-1.0.N`.
- Dentro do .zip está o `CFF-1.0.N-teste.apk`. Passe para o celular e instale (é preciso permitir "instalar apps de fontes desconhecidas").

## 3. Versão final assinada (APK e AAB para a Play Store)

Faça isso **uma vez só** e guarde a chave para sempre. Sem ela, não dá para atualizar o app na Play Store.

1. Aba **Actions** → **"Criar chave de assinatura (rodar uma vez)"** → **Run workflow**.
2. Baixe o artifact `chave-cff-GUARDE-E-APAGUE`. Ele tem:
   - `cff.jks`: a chave. Guarde em local seguro (pen drive e nuvem particular).
   - `KEYSTORE_BASE64.txt` e `senhas.txt`.
3. Em **Settings → Secrets and variables → Actions → New repository secret**, crie:
   | Nome | Valor |
   |---|---|
   | `KEYSTORE_BASE64` | todo o conteúdo de `KEYSTORE_BASE64.txt` |
   | `KEYSTORE_PASSWORD` | a senha de `senhas.txt` |
   | `KEY_ALIAS` | `cff` |
   | `KEY_PASSWORD` | a mesma senha |
4. Apague a execução da chave na aba Actions (menu ⋯ → Delete workflow run).
5. Rode **"Gerar app Android"** de novo (Actions → Run workflow). Agora o artifact traz:
   - `CFF-1.0.N.apk`: assinado, para instalar direto ou distribuir.
   - `CFF-1.0.N.aab`: para enviar à Google Play.

O número da versão sobe sozinho a cada compilação.

## Atualizar o app

Edite `www/index.html` e envie para a `main`. Uma nova versão é gerada automaticamente.

## Detalhes técnicos

- Capacitor 9.2 (Node 24, Java 21, Android SDK 37), mínimo Android 8.0.
- ID do app: `com.lhdf.cff`. Para mudar, edite `capacitor.config.json` **antes** de publicar na Play Store.
- Plugins: `@capacitor/share` e `@capacitor/filesystem`, para enviar a imagem e o resumo direto pelo menu de compartilhar do Android (WhatsApp).
- O leitor de PDF (pdf.js) já vem dentro do app e funciona sem internet.
- Ícone, ícone adaptável e tela de abertura são gerados a partir da pasta `assets/`.
- Os dados ficam salvos no próprio celular. Use **Salvar projeto** no app para fazer backup (arquivo `CFF-projeto-AAAA-MM-DD.json`) e **Abrir projeto** para restaurar ou passar para outro aparelho.
- Versão para iPhone (site-app): https://lhdfmapadepalco3d-byte.github.io/CFF---CONTROLE-FINANCEIRO-PARA-FREELANCERS/ — no Safari, Compartilhar → Adicionar à Tela de Início. Ela se atualiza sozinha a cada envio para a `main`.

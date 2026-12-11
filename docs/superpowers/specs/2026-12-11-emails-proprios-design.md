# E-mails do login enviados pelo BJJ Core (Hostinger)

## Por quê
O Firebase bloqueou a edição dos modelos de e-mail do projeto `gbadmin-48ff9`. O e-mail de confirmação chega cru
("Verify your email for gbadmin-48ff9"), em inglês, e é a primeira coisa que uma academia nova vê.

## Decisão (aprovada pelo Leandro em 11/12/2026)
O próprio sistema monta e envia os e-mails de **confirmação de e-mail** e de **nova senha**, pelo PHP da Hostinger
(`mail()`, como o `site/demo.php`), saindo de `noreply@bjjcore.com.br`, com o visual do BJJ Core. O link abre
`https://bjjcore.com.br/conta/`, a página própria que já existe.

Alternativas descartadas: suporte do Firebase (não libera); plano Blaze (custo); deixar o e-mail padrão (feio).

## Como
- `api/email-conta.php` (mesmo endereço em todos os subdomínios, então sem problema de CSP/CORS).
- **Confirmação:** o app manda o `idToken` do login recém-criado. O PHP confere com o Google (`accounts:lookup`),
  pega o e-mail da própria conta e só manda para ele. Ninguém de fora dispara e-mail para terceiros.
- **Nova senha:** o app manda o e-mail. Resposta sempre igual, exista a conta ou não (não revela quem tem conta).
- O link vem de `accounts:sendOobCode` com `returnOobLink` (chave de serviço). O PHP tira o `oobCode` e monta o
  link da `/conta` com o endereço de volta (só endereços do próprio sistema).
- Limites: confirmação 5 por hora por conta; nova senha 5 por hora por IP e 3 por hora por e-mail. Passou do
  limite, o app mostra "Muitas tentativas".
- **Reserva:** sem a chave instalada, com erro do Google ou do envio, o app usa o e-mail padrão do Firebase.
  Ninguém fica sem conseguir entrar.

## Segurança
- Conta de serviço com o papel **Administrador do Firebase Authentication** (só logins; não lê o banco).
- A chave fica **fora da pasta pública**: `segredos/firebase-admin.json`, ao lado da pasta do site.
- O token de acesso (1 h) fica guardado na mesma pasta `segredos`. A pasta `api/_*` não abre pelo navegador.
- Quem cria e instala a chave é o Leandro (passo a passo em `docs/EMAILS.md`).

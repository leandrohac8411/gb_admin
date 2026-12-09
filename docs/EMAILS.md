# E-mails do login (Firebase)

O sistema não escreve esses e-mails: quem manda é o Firebase Authentication. São dois:

- **Verificação de e-mail**: vai quando alguém cria o login (painel, portal do aluno ou do professor). Vem de `sendEmailVerification`.
- **Redefinição de senha**: vai em "Esqueci a senha". Vem de `sendPasswordResetEmail`.

O texto, o remetente e o assunto se mudam no **Firebase Console › Authentication › Templates** (projeto `gbadmin-48ff9`). Não muda nada no código e não tem custo.

## 1. Nome que aparece nos e-mails
**Configurações do projeto › Geral › Nome público** (*Public-facing name*): `BJJ Core`.
É o `%APP_NAME%` dos modelos. Sem isso, aparece algo como "project-123456789".

## 2. Remetente com o domínio bjjcore.com.br (opcional, grátis)
Em **Templates**, clique no lápis de qualquer modelo › **Personalizar domínio** › `bjjcore.com.br`.
O Firebase mostra uns registros de DNS (TXT e CNAME). Coloque-os no hPanel › **Domínios › DNS / Nameservers** do `bjjcore.com.br` e volte para **Verificar**. Pode levar até 48 h.
Depois disso o e-mail sai de `noreply@bjjcore.com.br`, e não de `noreply@gbadmin-48ff9.firebaseapp.com`. Também cai menos no spam.

## 3. Idioma
Em **Templates**, embaixo da lista, **Idioma do modelo**: Português (Brasil).

## 4. Verificação de e-mail
- **Nome do remetente:** `BJJ Core`
- **Responder para:** um e-mail real da academia (se quiser que respondam)
- **Assunto:** `Confirme seu e-mail no BJJ Core`
- **Mensagem** (cole como está):

```html
<div style="background:#f4f4f2;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#171717">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden">
    <div style="background:#111111;padding:20px 28px">
      <img src="https://bjjcore.com.br/img/bjjcore-logo.png" alt="BJJ Core" width="150" style="display:block;width:150px;height:auto;border:0">
    </div>
    <div style="padding:28px">
      <h1 style="font-size:22px;margin:0 0 12px">Falta só confirmar seu e-mail</h1>
      <p style="font-size:15px;line-height:1.6;margin:0 0 22px">
        Oi! Seu acesso ao BJJ Core foi criado com o e-mail <b>%EMAIL%</b>.
        Toque no botão abaixo para confirmar que ele é seu e liberar a entrada.
      </p>
      <p style="margin:0 0 26px">
        <a href="%LINK%" style="display:inline-block;background:#e51d30;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:8px">Confirmar meu e-mail</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:0">
        Se o botão não funcionar, copie este endereço no navegador:<br>
        <a href="%LINK%" style="color:#e51d30;word-break:break-all">%LINK%</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:18px 0 0">
        Não pediu esse acesso? Pode ignorar este e-mail.
      </p>
    </div>
    <div style="border-top:1px solid #eeeeee;padding:16px 28px;font-size:12px;color:#9a9a9a">
      BJJ Core · Gestão. Tecnologia. Evolução.
    </div>
  </div>
</div>
```

## 5. Redefinição de senha
- **Nome do remetente:** `BJJ Core`
- **Assunto:** `Crie uma nova senha no BJJ Core`
- **Mensagem:**

```html
<div style="background:#f4f4f2;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#171717">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden">
    <div style="background:#111111;padding:20px 28px">
      <img src="https://bjjcore.com.br/img/bjjcore-logo.png" alt="BJJ Core" width="150" style="display:block;width:150px;height:auto;border:0">
    </div>
    <div style="padding:28px">
      <h1 style="font-size:22px;margin:0 0 12px">Vamos criar uma senha nova</h1>
      <p style="font-size:15px;line-height:1.6;margin:0 0 22px">
        Recebemos um pedido para trocar a senha do acesso <b>%EMAIL%</b>.
        Toque no botão abaixo e escolha a nova senha. O link vale por 1 hora.
      </p>
      <p style="margin:0 0 26px">
        <a href="%LINK%" style="display:inline-block;background:#e51d30;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:8px">Criar nova senha</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:0">
        Se o botão não funcionar, copie este endereço no navegador:<br>
        <a href="%LINK%" style="color:#e51d30;word-break:break-all">%LINK%</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:18px 0 0">
        Não foi você? Ignore este e-mail: sua senha continua a mesma.
      </p>
    </div>
    <div style="border-top:1px solid #eeeeee;padding:16px 28px;font-size:12px;color:#9a9a9a">
      BJJ Core · Gestão. Tecnologia. Evolução.
    </div>
  </div>
</div>
```

## 6. Página própria para o link do e-mail (/conta)
O botão do e-mail abre `https://bjjcore.com.br/conta/` (arquivos `conta/index.html`, `css/conta.css`, `js/conta/app.js`), no visual do BJJ Core, e não a página padrão do Firebase. Ela:
- **confirma o e-mail** e mostra "E-mail confirmado!";
- **cria a senha nova** (mínimo 8 caracteres, repetindo, com "mostrar as senhas");
- desfaz uma troca de e-mail, se for o caso;
- avisa em português quando o link venceu ou já foi usado;
- mostra o botão de volta para o app de onde o e-mail saiu (painel, portal do aluno ou do professor). Os apps mandam esse endereço junto com o e-mail; a página só aceita endereços do próprio sistema.

Para ligar: **Authentication › Templates**, lápis de qualquer modelo › **Personalizar URL de ação** › `https://bjjcore.com.br/conta/`. Vale para todos os modelos.
Antes, confira em **Authentication › Settings › Domínios autorizados**: `bjjcore.com.br`, `admin.bjjcore.com.br`, `aluno.bjjcore.com.br` e `professor.bjjcore.com.br`. Se um endereço do app não estiver lá, o e-mail sai do mesmo jeito, só sem o botão de volta certo (a página mostra os três).

## 7. Conferir
Crie um login de teste (com um e-mail seu) e use "Esqueci a senha". Os dois e-mails devem chegar com o nome **BJJ Core**, o assunto novo e o botão vermelho.

Depois de ligar a URL de ação (passo 6), o botão abre a página do BJJ Core: crie a senha nova por ela e entre no app com a senha nova.

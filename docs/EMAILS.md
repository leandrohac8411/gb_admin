# E-mails do login (confirmação de e-mail e nova senha)

O Firebase bloqueou a edição dos modelos de e-mail do projeto `gbadmin-48ff9` (aviso "As atualizações de modelos de
e-mail não estão disponíveis para este projeto"). Por isso o **próprio BJJ Core** monta e manda esses dois e-mails,
pela Hostinger, com a logo e o botão vermelho, saindo de `noreply@bjjcore.com.br`:

- **Confirmação de e-mail**: quando alguém cria o login (painel, portal do aluno ou do professor) ou toca em "reenviar".
- **Nova senha**: em "Esqueci a senha".

Quem faz isso é o `api/email-conta.php`. Desenho e decisões: `docs/superpowers/specs/2026-12-11-emails-proprios-design.md`.

**Enquanto a chave abaixo não estiver instalada, nada quebra:** o app manda o e-mail padrão do Firebase (agora em
português). Assim que a chave entra, os e-mails passam a sair com a cara do BJJ Core, sem mexer no código.

## 1. Caixa de e-mail
hPanel › **Emails**: a caixa `noreply@bjjcore.com.br` precisa existir (sem ela o Gmail recusa). Já está criada.

## 2. Criar a chave (Google Cloud, uma vez só)
1. Abra https://console.cloud.google.com/iam-admin/serviceaccounts?project=gbadmin-48ff9 (com a conta Google dona do Firebase).
2. **Criar conta de serviço**. Nome: `bjjcore-emails`. Toque em **Criar e continuar**.
3. Em **Papel**, procure e escolha **Administrador do Firebase Authentication** (*Firebase Authentication Admin*).
   Só esse papel: ele cuida dos logins e **não** lê nem apaga os dados das academias. **Continuar** › **Concluir**.
4. Abra a conta `bjjcore-emails` › aba **Chaves** › **Adicionar chave** › **Criar nova chave** › **JSON** › **Criar**.
   Um arquivo `.json` baixa no computador. **Ele é a senha do sistema de logins: não mande por WhatsApp nem e-mail.**

## 3. Instalar a chave na Hostinger
1. hPanel › **Arquivos** › **Gerenciador de arquivos**.
2. Vá até a pasta que **contém** a pasta do site (`public_html`), normalmente `domains/bjjcore.com.br/`.
   A chave fica **fora** da `public_html`: assim ninguém consegue baixá-la pelo site.
3. Crie a pasta `segredos` ali (ao lado da `public_html`, e não dentro dela).
4. Envie o arquivo `.json` para dentro de `segredos` e renomeie para `firebase-admin.json`.
5. Apague o arquivo `.json` do seu computador (e da lixeira).

Ficou assim:
```
domains/bjjcore.com.br/
  public_html/        ← o site (o git envia para cá)
  segredos/
    firebase-admin.json
```

## 4. Conferir
1. Abra https://bjjcore.com.br/api/email-conta.php no navegador. Deve aparecer `{"instalado":true}`.
   Se aparecer `false`, a pasta ou o nome do arquivo estão diferentes do passo 3.
2. No painel, toque em **Esqueci a senha** com o seu e-mail. Deve chegar o e-mail **"Crie uma nova senha no BJJ Core"**,
   de **BJJ Core <noreply@bjjcore.com.br>**, com a logo e o botão vermelho. O botão abre `bjjcore.com.br/conta`.
3. Se chegar o e-mail simples do Firebase, o BJJ Core não conseguiu mandar e usou a reserva: veja o log de erros
   do PHP no hPanel (linhas que começam com `BJJ Core email-conta:`).

## Se a chave vazar
Google Cloud › Contas de serviço › `bjjcore-emails` › **Chaves**: apague a chave e crie outra (passos 2.4 e 3).

## Limites contra abuso
- Confirmação: até 5 por hora para a mesma conta.
- Nova senha: até 5 por hora do mesmo endereço de internet e 3 por hora para o mesmo e-mail.
- A resposta de "Esqueci a senha" é sempre a mesma, exista a conta ou não.

## Página do link do e-mail (/conta)
O botão do e-mail abre `https://bjjcore.com.br/conta/` (arquivos `conta/index.html`, `css/conta.css`, `js/conta/app.js`), no visual do BJJ Core, e não a página padrão do Firebase. Ela:
- **confirma o e-mail** e mostra "E-mail confirmado!";
- **cria a senha nova** (mínimo 8 caracteres, repetindo, com "mostrar as senhas");
- desfaz uma troca de e-mail, se for o caso;
- avisa em português quando o link venceu ou já foi usado;
- mostra o botão de volta para o app de onde o e-mail saiu (painel, portal do aluno ou do professor). Os apps mandam esse endereço junto com o e-mail; a página só aceita endereços do próprio sistema.


## Carimbo do contrato (aceite por link)

A página `bjjcore.com.br/contrato/` registra o aceite do cliente com o IP, o aparelho e a hora, carimbados pelo `api/carimbo.php` com um selo (HMAC). O selo usa um segredo que fica só na Hostinger:

1. No Gerenciador de Arquivos da Hostinger, abra a pasta `segredos` (ao lado do `public_html`, a mesma da chave dos e-mails).
2. Crie o arquivo `carimbo.key` e cole nele **64 letras e números aleatórios** (por exemplo, gerados por um gerador de senhas). Salve.
3. Confira em `https://bjjcore.com.br/api/carimbo.php`: deve aparecer `{"instalado":true}`.

Não mande esse conteúdo para ninguém (nem para o Claude) e não o coloque no repositório. Sem o arquivo, a página avisa que não deu para registrar o aceite.

# Família no portal, CPF e contrato por link: plano de implementação

> **Para quem executa:** use superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** o cadastro passa a ter CPF e endereço, o contrato é aceito pelo cliente num link único e fica salvo no aluno, e um login do portal reúne a família (adulto e filhos), com troca de perfil pela foto.

**Arquitetura:**
- Lógica pura em `js/logica/*`, testada com `node --test`. As telas ficam em `js/telas/*` e `js/aluno/*`.
- A cópia pública do contrato fica em `contratosLink/{token}`, na raiz do Firestore. O aceite é gravado direto pela página, com regras estreitas.
- O PHP da Hostinger só carimba o IP e a hora com um HMAC.
- A família é um mapa `perfis` no documento `acessos/{email}`. Nas regras, `meuPerfil(id)` substitui `== meuAlunoId()`.

**Tecnologia:** JS puro (módulos ES), Firebase 10.12.2 pela CDN, Firestore Rules, PHP 8.2 (Hostinger) e `node --test`.

**Desenho:** `docs/superpowers/specs/2026-12-11-familia-cpf-contrato-design.md`

## Regras gerais

- **Commit e push só quando o Leandro disser "Sim, commit e push".** Os passos "Fechar" de cada tarefa rodam os testes, não fazem commit.
- **Antes de entregar:** `npm test > "$TEMP/t.txt" 2>&1; grep -E "^ℹ (pass|fail)" "$TEMP/t.txt"` precisa mostrar `fail 0`.
- **Final de linha LF.** Escrita por Python usa `newline="\n"`.
- **O CPF nunca entra em** espelho do portal, `acessos`, `resumo`, `contratosLink` (só mascarado) nem painel do dono.
- **Máscara do CPF:** `***.456.789-**`, ou seja, só os dígitos 4 a 9 aparecem.
- **Link:** token de 32 caracteres `[A-Za-z0-9]`, validade de **30 dias**, endereço `https://bjjcore.com.br/contrato/#<token>`.
- **Família:** no máximo **8** perfis por login. O principal é o adulto; sem adulto, o primeiro filho em ordem alfabética.
- **Obrigatórios só em cadastro novo:** CPF e endereço do contratante, e o e-mail do responsável no kids. Na edição de aluno antigo nada trava.
- **Segredo do selo:** `dirname(__DIR__, 2) . '/segredos/carimbo.key'`. Nunca entra no repositório; o `.gitignore` já cobre `segredos/`.
- **Mudou `firestore.rules`:** lembrar o Leandro de rodar `firebase deploy --only firestore:rules`.
- **Cache:** ao mudar um CSS ou JS carregado por tag com `?v=`, subir a versão (`v=20261211b` ou a próxima letra).

## Pontos de atenção na revisão

1. **Foto de turma kids vista por adulto sem filho.** Ao pôr as turmas kids no portal, um aluno adulto sem filho **não** pode ler as fotos nem fazer check-in nelas. Por isso a grade guarda as turmas kids num mapa à parte, `turmasKids`, e as regras exigem um perfil kids no login (tarefa 10).
2. **Login com perfil inativo.** Um filho trancado continua no menu? Não: só entram em `perfis` os alunos ativos. Se nenhum perfil estiver ativo, `ativo:false` (tarefa 8).
3. **Assinar duas vezes, ou depois do prazo.** A regra recusa, e a página mostra "já assinado" ou "vencido" (tarefas 4 e 6).
4. **Uma escolha de perfil guardada que não existe mais.** Por exemplo, o filho saiu do login: o portal volta ao perfil principal sem erro (tarefa 11).
5. **E-mail do responsável igual ao de um adulto de outra família.** Isso é permitido de propósito, porque o pai é quem treina. Mas dois adultos com o mesmo e-mail continuam barrados (tarefa 2).

---

## Parte 1: CPF, contrato e link

### Tarefa 1: CPF e CNPJ

**Arquivos:**
- Criar: `js/logica/documentos-br.js`
- Teste: `tests/documentos-br.test.mjs`

**Interfaces:**
- Produz:
  - `cpfValido(texto) -> string` devolve os 11 dígitos, ou `""` se for inválido;
  - `formatarCpf(digitos) -> "000.000.000-00"`;
  - `mascararCpf(digitos) -> "***.456.789-**"`;
  - `cnpjValido(texto) -> string` devolve os 14 dígitos, ou `""`;
  - `formatarCnpj(digitos) -> "00.000.000/0000-00"`.

- [ ] **Passo 1: teste que falha**
  - `cpfValido("529.982.247-25") === "52998224725"` e `cpfValido("52998224725") === "52998224725"`.
  - `cpfValido("111.111.111-11") === ""`, `cpfValido("529.982.247-24") === ""`, `cpfValido("") === ""`.
  - `mascararCpf("52998224725") === "***.982.247-**"` e `formatarCpf("52998224725") === "529.982.247-25"`.
  - `cnpjValido("11.222.333/0001-81") === "11222333000181"` e `cnpjValido("11.111.111/1111-11") === ""`.
- [ ] **Passo 2:** `node --test tests/documentos-br.test.mjs` falha, porque o módulo ainda não existe.
- [ ] **Passo 3:** implementar os dígitos verificadores pelo cálculo padrão da Receita. Repetições como `000…` e `111…` são inválidas.
- [ ] **Passo 4:** o teste passa.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 2: cadastro com CPF, endereço e e-mail do responsável; Configurações com CNPJ

**Arquivos:**
- Criar: `js/logica/contratante.js`
- Modificar:
  - `js/telas/alunos.js` (`abrirFormAluno`, por volta das linhas 25 a 135);
  - `js/telas/admin.js` (Configurações, perto da linha 206 para o formulário e da linha 341 para o salvar).
- Teste: `tests/contratante.test.mjs`

**Interfaces:**
- Consome: `cpfValido` e `cnpjValido` (tarefa 1), e `emailValido` de `js/logica/portal.js`.
- Produz:
  - `problemaNoContratante({ cpf, endereco }, { novo }) -> string` (texto do erro, ou `""`);
  - `problemaNoEmailResponsavel(texto, { novo }) -> string`;
  - `contratanteDe(aluno) -> { nome, cpf, endereco, email, telefone }`. Para kids, devolve os dados de `responsavel`; para adulto, os do próprio aluno.

- [ ] **Passo 1: teste que falha**
  - `problemaNoContratante({cpf:"",endereco:""},{novo:true}) === "Informe o CPF do contratante."`
  - com o CPF válido e `endereco:"ab"`, `{novo:true}` devolve `"Informe o endereço completo."` (exige pelo menos 8 caracteres)
  - `problemaNoContratante({cpf:"",endereco:""},{novo:false}) === ""`
  - `problemaNoContratante({cpf:"123",endereco:""},{novo:false}) === "Confira o CPF."`, porque um CPF preenchido é sempre conferido
  - `problemaNoEmailResponsavel("", {novo:true}) === "Informe o e-mail do responsável: é com ele que a família entra no portal."`
  - `problemaNoEmailResponsavel("x@", {novo:false}) === "Confira o e-mail do responsável."`
  - `contratanteDe({categoria:"kids", nome:"João", responsavel:{nome:"Ana", cpf:"52998224725", endereco:"Rua 1", email:"ana@x.com", telefone:"61999999999"}}).nome === "Ana"`
  - `contratanteDe({categoria:"adulto", nome:"Leo", cpf:"52998224725", endereco:"Rua 2", emailPortal:"leo@x.com", telefone:"61"}).email === "leo@x.com"`
- [ ] **Passo 2:** o teste falha.
- [ ] **Passo 3:** implementar em `js/logica/contratante.js`.
- [ ] **Passo 4: formulário do aluno.**
  - **Adulto:** campos `f-cpf` (`inputmode="numeric"`) e `f-end` depois do e-mail.
  - **Kids:** na seção Responsável, `f-remail`, `f-rcpf` e `f-rend`.
  - **Validação:** entra na cadeia `falha` depois do telefone, usando `problemaNoContratante` e, no kids, `problemaNoEmailResponsavel`.
  - **Gravação:**
    - adulto: `campos.cpf` (só dígitos) e `campos.endereco`;
    - kids: `responsavel.email` (`emailValido`), `responsavel.cpf` e `responsavel.endereco`;
    - campo vazio numa edição apaga a chave.
  - **Ao abrir a edição,** o CPF aparece formatado (`formatarCpf`).
- [ ] **Passo 5: Configurações › Academia.**
  - Campos `cf-cnpj`, `cf-cidade` e `cf-resp` (responsável legal).
  - Ao salvar, `c.academia` mantém `cidade`. Hoje a linha 341 a perde, e isto corrige.
  - Grava `cnpj` (só dígitos, ou `""`) e `responsavelLegal`. Um CNPJ preenchido e inválido dá o erro "Confira o CNPJ.".
- [ ] **Passo 6: teste de texto** em `tests/contratante.test.mjs`. O fonte de `js/telas/alunos.js` contém `f-cpf`, `f-remail` e `problemaNoContratante`, e o de `js/telas/admin.js` contém `cf-cnpj` e `responsavelLegal`.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 3: campos do contrato e modelo padrão

**Arquivos:**
- Criar: `js/logica/contrato-padrao.js`
- Modificar:
  - `js/logica/modelos.js` (`CAMPOS` e a função nova);
  - `js/logica/bjjcore.js` (`dadosIniciaisAcademia` inclui o modelo);
  - `js/telas/admin.js` (`telaModelos` de `modelosDoc` ganha o botão).
- Teste: `tests/contrato-modelo.test.mjs`

**Interfaces:**
- Consome: `contratanteDe` (tarefa 2), `formatarCpf` e `formatarCnpj` (tarefa 1), e `cobrancaDoPlano` de `js/logica/cobranca.js`.
- Produz:
  - `CONTRATO_PADRAO = { id: "contrato-padrao", nome: "Contrato de prestação de serviços (modelo Base BJJ)", texto }`;
  - `varsDoContrato(aluno, d, hojeISO) -> objeto`, com as chaves `contratante, cpf, endereco, email, telefone, aluno, nascimento, plano, valor, vencimento, forma, imagem, academia, cnpj, enderecoAcademia, responsavelAcademia, cidade, data`;
  - `CAMPOS` ganha `contratante, cpf, endereco, email, aluno, nascimento, vencimento, forma, imagem, cnpj, enderecoAcademia, responsavelAcademia, cidade`.

- [ ] **Passo 1: teste que falha**
  - **Kids** (com responsável Ana e CPF `52998224725`): `contratante === "Ana"`, `cpf === "529.982.247-25"` e `aluno === "João"`.
  - **Adulto:** `aluno === "o próprio CONTRATANTE"`.
  - **Forma de pagamento:** plano com `cobranca:"cartao"` dá `"cartão de crédito recorrente"`; senão, `"Pix, dinheiro ou cartão na hora"`.
  - **Imagem:** `autorizaImagem:false` dá `"não autoriza"`.
  - **Campo vazio:** `preencher(CONTRATO_PADRAO.texto, {})` mantém `{{cpf}}` visível.
  - **O modelo padrão:**
    - contém os 14 títulos de CLÁUSULA e o aviso "Não é assessoria jurídica";
    - mantém os colchetes `[7]`, `[15]`, `[30]`, `[60]`, `[índice, ex.: IPCA]` e `[e-mail ou WhatsApp da academia]`.
  - **Academia nova:** `dadosIniciaisAcademia(...).modelosDoc` contém o id `contrato-padrao`.
- [ ] **Passo 2:** o teste falha.
- [ ] **Passo 3: o modelo.** O texto é o do docx `modelo-contrato-academia-jiu-jitsu-base-bjj.docx`, já lido no desenho. Os colchetes de dados viram campos:
  - CONTRATADA: `{{academia}}`, `{{cnpj}}`, `{{enderecoAcademia}}` e `{{responsavelAcademia}}`;
  - CONTRATANTE: `{{contratante}}`, `{{cpf}}`, `{{endereco}}`, `{{telefone}}` e `{{email}}`;
  - ALUNO: `{{aluno}}` e `{{nascimento}}`;
  - 2.1: `{{plano}}` e `{{valor}}`;
  - 2.2: `{{vencimento}}` e `{{forma}}`;
  - 11.1: "O CONTRATANTE {{imagem}} o uso…";
  - local e data: `{{cidade}}, {{data}}`.
- [ ] **Passo 4: o botão.** Na tela de modelos de documento, "Adicionar contrato padrão" só aparece quando nenhum item tem `id === "contrato-padrao"`. Ao tocar, faz `push` do modelo e `store.salvar()`.
- [ ] **Passo 5:** `verContrato` (`js/telas/operacao.js:155`) passa a usar `varsDoContrato` quando o modelo é o padrão. Os outros modelos continuam com `varsParaContato`.
- [ ] **Passo 6:** o teste passa.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 4: link do contrato no banco (lógica, nuvem e regras)

**Arquivos:**
- Criar:
  - `js/logica/contrato-link.js`;
  - `js/nuvem/contratos-link.js`.
- Modificar: `firestore.rules`, com um `match /contratosLink/{token}` antes do `match /{caminho=**}`.
- Teste: `tests/contrato-link.test.mjs`

**Interfaces:**
- Consome: `mascararCpf` (tarefa 1), `contratanteDe` (tarefa 2) e `varsDoContrato` / `preencher` (tarefa 3).
- Produz, em `js/logica/contrato-link.js`:
  - `novoToken(aleatorio = crypto.getRandomValues) -> string` de 32 caracteres `[A-Za-z0-9]`;
  - `textoParaAssinar(aluno, d, hojeISO, modelo) -> string`, com o CPF completo;
  - `copiaPublica({ ct, aluno, d, hojeISO, modelo, academiaId, agoraMs }) -> { academiaId, academia, numero, texto, contratante, status:"pendente", expiraEmMs }`, em que `texto` traz o CPF mascarado e `expiraEmMs = agoraMs + 30 dias`;
  - `aplicarAssinatura(ct, aluno, link) -> void`. Grava em `ct`: `status:"assinado"`, `assinadoEm` (ISO), `assinatura`, e `textoAssinado = ct.textoAssinar`. Grava em `aluno.autorizaImagem` o valor de `link.assinatura.imagem === "autoriza"`.
- Produz, em `js/nuvem/contratos-link.js`:
  - `criarLink(token, copia)`, que grava `expiraEm` como `Timestamp.fromMillis` e `criadoEm` como `serverTimestamp()`;
  - `apagarLink(token)`;
  - `linksAssinados(academiaId) -> [{ token, ...dados }]`, com a consulta `where("academiaId","==",…)` e `where("status","==","assinado")`;
  - `lerLink(token)`;
  - `assinarLink(token, assinatura)`, que faz `updateDoc` com `{ status:"assinado", assinatura: { ...assinatura, em: serverTimestamp() } }`.

- [ ] **Passo 1: teste que falha**
  - `novoToken()` casa com `/^[A-Za-z0-9]{32}$/`.
  - `copiaPublica(...)` para um aluno com CPF `52998224725`:
    - o JSON **não** contém `52998224725` nem `529.982.247-25`;
    - contém `***.982.247-**`;
    - `expiraEmMs - agoraMs === 30*86400000`.
  - `aplicarAssinatura`: `ct.textoAssinado === ct.textoAssinar`. Depois de `aluno.cpf = "00000000000"`, o `ct.textoAssinado` continua igual ao de antes.
  - **Regras** (conferidas pelo texto, como em `tests/regras-portal.test.mjs`), no bloco `contratosLink/{token}`:
    - `allow get: if true;`
    - nenhum `allow list` e nenhum `allow read`;
    - o `update` exige `resource.data.status == 'pendente'`, `request.time < resource.data.expiraEm`, `request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'assinatura'])`, `request.resource.data.assinatura.keys().hasOnly(['nome', 'imagem', 'em', 'ip', 'aparelho', 'selo'])`, `request.resource.data.assinatura.em == request.time` e `imagem in ['autoriza', 'nao']`;
    - um `allow list` separado, só para membro: `membro(resource.data.academiaId) || superadmin()`;
    - `create` e `delete` só para membro ou superadmin.
- [ ] **Passo 2:** o teste falha.
- [ ] **Passo 3:** implementar a lógica, a nuvem e a regra.
  - **Limites:** `nome` com 5 a 120 caracteres, `ip` até 64, `aparelho` até 300, `selo` com exatamente 64.
  - **Como a regra separa os casos:** `get` livre e `list` só para membros. Assim a consulta do painel funciona, e um anônimo não consegue listar.
- [ ] **Passo 4:** o teste passa.
- [ ] **Fechar:** `npm test` com `fail 0`. Avisar o Leandro do `firebase deploy` na entrega.

### Tarefa 5: carimbo PHP (IP, aparelho, hora e selo)

**Arquivos:**
- Criar:
  - `api/_carimbo.php` (funções);
  - `api/carimbo.php` (endpoint);
  - `tests/php/carimbo-teste.php`.
- Modificar: `tests/email-proprio.test.mjs`, ou criar `tests/carimbo.test.mjs`, que roda o PHP do mesmo jeito que o teste dos e-mails (`C:/xampp/php/php.exe`, pulando se o PHP não existir).

**Interfaces:**
- Produz:
  - `cb_selo(string $token, string $ip, string $aparelho, string $em, string $segredo): string`, que é `hash_hmac('sha256', "$token|$ip|$aparelho|$em", $segredo)` (64 hex);
  - `cb_conferir(...mesmos campos..., string $selo): bool`, com `hash_equals`;
  - `cb_segredo(): ?string`, que lê `segredos/carimbo.key`;
  - **o endpoint:**
    - `POST {token}` responde 200 com `{ip, aparelho, em, selo}`, em que `em` é a hora em ISO 8601 UTC;
    - token fora de `/^[A-Za-z0-9]{32}$/` responde 400;
    - sem o segredo responde 503;
    - `GET` responde `{"instalado":bool}`;
    - o aparelho é o `HTTP_USER_AGENT` cortado em 300 caracteres.

- [ ] **Passo 1: teste PHP que falha**
  - o selo tem 64 caracteres;
  - `cb_conferir` é `true` com os mesmos dados e `false` com `ip` trocado, e também com `em` trocado.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3:** implementar.
  - O `.htaccess` da raiz já bloqueia `api/_`.
  - Os subdomínios não precisam do carimbo, porque o link fica em `bjjcore.com.br`.
- [ ] **Passo 4:** passa.
- [ ] **Fechar:** `npm test` com `fail 0`.
- [ ] **Em `docs/EMAILS.md`**, nova seção "Carimbo do contrato" com o passo do Leandro: criar `segredos/carimbo.key` com 64 caracteres aleatórios, gerados no próprio gerenciador de arquivos, e nunca enviar esse conteúdo ao Claude.

### Tarefa 6: página pública `/contrato/`

**Arquivos:**
- Criar:
  - `contrato/index.html` (no molde de `conta/index.html`, usando `css/conta.css`);
  - `js/contrato/app.js`;
  - `js/logica/contrato-aceite.js`;
  - `css/contrato.css` (impressão e caixa de texto).
- Teste: `tests/contrato-aceite.test.mjs`

**Interfaces:**
- Consome: `lerLink` e `assinarLink` (tarefa 4), e `api/carimbo.php` (tarefa 5).
- Produz:
  - `situacaoDoLink(link, agoraMs) -> "inexistente" | "vencido" | "assinado" | "pendente"`;
  - `podeAceitar({ marcado, nome, imagem }) -> boolean`. Exige `marcado`, `imagem` em `["autoriza","nao"]` e um nome com pelo menos 2 palavras de 2 letras ou mais;
  - `rodapeAceite(assinatura) -> "Aceito eletronicamente por {nome} em {dd/mm/aaaa} às {hh:mm} · IP {ip}"`.

- [ ] **Passo 1: teste que falha**
  - `situacaoDoLink(null, 0) === "inexistente"`;
  - `situacaoDoLink({status:"pendente", expiraEmMs:10}, 11) === "vencido"`;
  - `situacaoDoLink({status:"assinado", expiraEmMs:10}, 11) === "assinado"`;
  - `podeAceitar({marcado:true, nome:"Leandro", imagem:"autoriza"}) === false` e `podeAceitar({marcado:true, nome:"Leandro Henrique", imagem:"nao"}) === true`;
  - `rodapeAceite({nome:"Ana Souza", em:"2026-12-11T17:32:00Z", ip:"1.2.3.4"})` contém `"Ana Souza"` e `"IP 1.2.3.4"`, com a hora no fuso de Brasília (`America/Sao_Paulo`): `"11/12/2026 às 14:32"`.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3: a página.**
  - **O token** vem de `location.hash.slice(1)`.
  - **Mensagens:**
    - "inexistente" e "vencido": "Este link não vale mais. Peça um novo à academia.";
    - "assinado": mostra o texto, o rodapé e o botão "Salvar PDF" (`window.print()`).
  - **"pendente":** mostra o texto, as opções de imagem, a caixa "Li e aceito", o nome completo e o botão "Aceitar contrato", desligado até `podeAceitar`.
  - **Ao aceitar:**
    1. `fetch("/api/carimbo.php", {method:"POST", body: JSON.stringify({token})})`;
    2. `assinarLink(token, {nome, imagem, ip, aparelho, selo})`;
    3. relê e mostra como assinado.
  - **Falhas:** erro no carimbo ou na gravação mostra "Não deu para registrar agora. Tente de novo.", e o botão volta a ficar ativo.
- [ ] **Passo 4: impressão.** `@media print` esconde os botões e o formulário e imprime o texto com o rodapé, em fonte 11pt.
- [ ] **Passo 5:** o teste passa. Teste de texto: `contrato/index.html` referencia `../js/contrato/app.js` e `css/conta.css`.
- [ ] **Passo 6: no navegador.** Com o preview "gb-admin" (porta 8767), abrir `/contrato/#` mais um token inexistente e conferir a mensagem. A 320 px de largura, a página não pode passar da tela.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 7: enviar, receber a assinatura e guardar no aluno

**Arquivos:**
- Modificar:
  - `js/telas/operacao.js` (`verContrato` e a tela Contratos);
  - `js/telas/aluno.js` (a ficha ganha a seção Contratos);
  - `js/telas/index.js`, ou onde o painel logado abre, para buscar as assinaturas.
- Criar: `js/logica/contrato-recebe.js`
- Teste: `tests/contrato-recebe.test.mjs`

**Interfaces:**
- Consome: tudo da tarefa 4, `linkWhats` (`js/logica/whatsapp.js`) e `contratanteDe` (tarefa 2).
- Produz:
  - `receberAssinaturas(dados, links) -> { mudou: boolean, tokens: string[] }`. Para cada link assinado cujo `numero` bate com um contrato **pendente** que tem `ct.token === link.token`, chama `aplicarAssinatura` e devolve os tokens que devem ser apagados. Um link assinado de contrato que já está assinado também entra em `tokens`, para apagar;
  - `mensagemEnvio({ academia, contratante, link }) -> string`.

- [ ] **Passo 1: teste que falha**
  - um contrato pendente com `token:"T"` e um link `{token:"T", numero, status:"assinado", assinatura:{nome:"Ana Souza", imagem:"nao", em:"…", ip:"1.1.1.1", aparelho:"x", selo:"…"}}` dão `ct.status === "assinado"`, `aluno.autorizaImagem === false` e `tokens` igual a `["T"]`;
  - um link com token diferente do `ct.token`, por ter sido reenviado, não muda nada;
  - `mensagemEnvio` contém o link e o primeiro nome do contratante.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3: "Enviar para assinatura".** No `verContrato` de um contrato pendente:
  1. gera o token;
  2. se havia `ct.token`, chama `apagarLink(antigo)`;
  3. grava `ct.textoAssinar`, `ct.token` e `ct.enviadoEm`, e chama `store.salvar()`;
  4. chama `criarLink`;
  5. abre a folha com "Abrir no WhatsApp" (`linkWhats(contratante.telefone, mensagem)`) e "Copiar link".
  - O "Marcar como assinado" manual continua existindo, para o papel assinado na recepção.
- [ ] **Passo 4: receber.** Ao abrir o painel no modo `painel` e ao montar a tela Contratos:
  1. `linksAssinados(academiaId)`;
  2. `receberAssinaturas`;
  3. se `mudou`, chama `store.salvar()` e depois `apagarLink` para cada token;
  4. dá o aviso "N contrato(s) assinado(s) pelo link".
  - Um erro só vai para o `console.error`, sem travar o painel.
- [ ] **Passo 5: ficha do aluno.** A seção "Contratos" mostra cada contrato do aluno com o número, o status e a data do aceite. O botão "Ver" abre:
  - quando assinado: o `textoAssinado` com `rodapeAceite` e o botão "Imprimir / salvar PDF" (`window.print` com o CSS de impressão da tarefa 6, carregado no painel);
  - quando pendente: o `verContrato` atual.
- [ ] **Passo 6:** o teste passa.
- [ ] **Passo 7: no navegador.** Com o preview e dados de exemplo:
  1. enviar um contrato e abrir o link gerado em `/contrato/`;
  2. aceitar, o que vai falhar no carimbo local se não houver segredo. Nesse caso, criar `segredos/carimbo.key` **só no ambiente local de teste**, fora do repositório, ou simular a resposta;
  3. voltar ao painel e ver o contrato assinado na ficha.
  - Não usar dados de aluno real.
- [ ] **Fechar:** `npm test` com `fail 0`.

---

## Parte 2: Família no portal

### Tarefa 8: agrupar os acessos por e-mail

**Arquivos:**
- Modificar:
  - `js/logica/portal.js` (`podeTerAcesso`, `espelhoAcesso` e a função nova);
  - `js/logica/portal-sincronia.js` (`calcular`, perto da linha 19; leitura da memória, perto da linha 140).
- Teste: `tests/portal-familia.test.mjs`

**Interfaces:**
- Produz:
  - `loginDoAluno(aluno) -> string`, o e-mail válido ou `""`. Para adulto é o `emailPortal`; para kids, o `responsavel.email`;
  - `podeTerAcesso(aluno)`, que agora é verdadeiro para adulto e para kids com `loginDoAluno` válido;
  - `acessosPorEmail(alunos, academiaId) -> { acessos: Map<email, { alunoId, nome, ativo, academiaId, perfis, kids }>, excedentes: string[] }`, em que `perfis` é `{ [alunoId]: { nome, kids: boolean } }` e `kids` é a lista dos ids kids, usada pelas regras. Só entram alunos com `status === "ativo"`, no máximo 8 por e-mail, em ordem: adulto primeiro, depois kids em ordem alfabética. `excedentes` lista os nomes que ficaram de fora.

- [ ] **Passo 1: teste que falha**
  - **Pai mais 3 filhos.** Leo, adulto com `leo@x.com`, e 3 kids com `responsavel.email:"leo@x.com"` dão 1 acesso: `alunoId === Leo.id`, 4 chaves em `perfis`, `perfis[kid].kids === true` e `kids.length === 3`.
  - **Dois filhos sem pai aluno.** Bia e Ana, kids com `mae@x.com`, dão `alunoId === Ana.id`, a primeira em ordem alfabética.
  - **Sem e-mail do responsável.** Um kid sem `responsavel.email` não gera acesso.
  - **Mais de 8.** Nove alunos no mesmo e-mail dão 8 perfis e `excedentes.length === 1`.
  - **Trancado.** Um kid trancado não entra em `perfis`. Se todos estiverem trancados, o acesso continua existindo com `ativo:false` e `perfis` vazio. Assim a sincronia não apaga e recria o acesso.
  - **Sem CPF nos espelhos.** `JSON.stringify` dos acessos e de `espelhoAluno` de um kid com CPF não contém os dígitos do CPF nem o endereço.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3: sincronia.** `calcular` usa `acessosPorEmail`, e `portal` passa a cobrir todos os alunos com `podeTerAcesso`, kids incluídos. A leitura da memória (linha 140) inclui `perfis` no JSON comparado. Os `excedentes` viram um aviso no `pendencias()` de `js/app.js`: "N criança(s) fora do portal: mais de 8 no mesmo e-mail".
- [ ] **Passo 4:** passa. Os testes de `portal-sincronia.test.mjs` e `portal.test.mjs` foram ajustados ao novo formato.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 9: regras da família

**Arquivos:**
- Modificar: `firestore.rules`
- Teste: `tests/regras-familia.test.mjs`, mais o ajuste de `tests/regras-portal.test.mjs` e `tests/regras-academias.test.mjs`.

**Interfaces:**
- Produz, nas regras:
  - `function meuPerfil(id)`, que vale `id == meuAlunoId() || ('perfis' in acessoMeu() && id in acessoMeu().perfis)`;
  - `function acessoMeu()`, que é o `get` de `acessos/{email}` com `.data`;
  - `function temPerfilKids()`, que é `acessoMeu().get('kids', []).size() > 0`;
  - `function perfilKids(id)`, que é `meuPerfil(id) && id in acessoMeu().get('kids', [])`.

- [ ] **Passo 1: teste que falha**
  - **Nenhuma comparação sobra.** Dentro de `match /academias/{a}/`, nenhuma regra contém mais `== meuAlunoId()`: todas usam `meuPerfil(`. Isso vale para `portal`, `diarios`, `pesos`, `aulas`, `checkinsAluno`, `inscricoesAluno`, `pagamentosAluno` e `avaliacoesAula`.
  - **A raiz antiga não muda.** As regras da raiz (`match /portal/{alunoId}` e `match /checkinsAluno/{id}`, sem academia) continuam com `meuAlunoId()`.
  - **O documento de acesso.** O `create` de `acessos` aceita as chaves `['alunoId', 'nome', 'ativo', 'academiaId', 'perfis', 'kids']` e exige `request.resource.data.get('perfis', {}).size() <= 8` e `request.resource.data.get('kids', []).size() <= 8`.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3:** fazer a troca. `pagamentoOk` e `inscricaoOkEm` também deixam de comparar com `meuAlunoId()` e passam a usar `meuPerfil(d.alunoId)`.
- [ ] **Passo 4:** passa.
- [ ] **Fechar:** `npm test` com `fail 0`. Na entrega, lembrar o `firebase deploy`.

### Tarefa 10: turmas kids no portal

**Arquivos:**
- Modificar:
  - `js/logica/portal.js` (`espelhoGrade`, linha 67);
  - `firestore.rules` (`checkinsAluno`, `diarios/.../aulas`, `fotos` e `avaliacoesAula`);
  - `js/aluno/telas/comum.js` (`turmasDoDia`);
  - as telas do portal que chamam `turmasDoDia` (`grade.js`, `inicio.js` e `checkin.js`).
- Teste: `tests/portal-kids-grade.test.mjs`

**Interfaces:**
- Produz:
  - `espelhoGrade(d, hoje)` devolve `{ turmas, turmasKids, ... }`. `turmas` continua só com as adultas, e `turmasKids` traz as turmas kids no mesmo formato;
  - `gradeDoPerfil(grade, kids: boolean) -> lista de turmas` (em `js/aluno/telas/comum.js`). Kids usa `turmasKids`, adulto usa `turmas`;
  - `turmasDoDia(lista, iso)` passa a receber a lista já filtrada.

- [ ] **Passo 1: teste que falha**
  - `espelhoGrade` com uma turma adulta e uma kids dá a adulta só em `turmas` e a kids só em `turmasKids`.
  - `gradeDoPerfil(g, true)` devolve só as kids.
  - **Regras** (por texto):
    - `checkinsAluno`: o `create` aceita `turmaId in …turmas || (turmaId in …turmasKids && perfilKids(request.resource.data.alunoId))`;
    - `fotos`: o `read` do aluno aceita uma turma kids só com `temPerfilKids()`.
  - as funções `perfilKids` e `temPerfilKids` são as da tarefa 9.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3:** implementar, com cada tela do portal usando `gradeDoPerfil(e.grade, e.perfilKids)`.
- [ ] **Passo 4:** passa.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 11: troca de perfil pela foto

**Arquivos:**
- Modificar:
  - `js/aluno/app.js` (`iniciar` e a troca);
  - `js/aluno/telas/inicio.js` (a foto na linha 73 e o menu);
  - `js/aluno/estado.js` (expor `perfilKids`);
  - o CSS do portal (`css/aluno.css`, com a versão da tag subida).
- Criar: `js/aluno/logica/perfis.js`
- Teste: `tests/portal-perfis.test.mjs`

**Interfaces:**
- Consome: `acesso.perfis` (tarefa 8).
- Produz:
  - `listaDePerfis(acesso) -> [{ id, nome, kids }]`, com o principal primeiro e os outros em ordem alfabética. Sem `perfis`, devolve `[{ id: acesso.alunoId, nome: acesso.nome, kids:false }]`;
  - `perfilInicial(acesso, guardado) -> id`. Devolve `guardado` se ele estiver em `perfis`, senão `acesso.alunoId`;
  - `acessoDoPerfil(acesso, id) -> { ...acesso, alunoId: id, nome: perfis[id].nome }`;
  - **a chave no aparelho** é `bjj-perfil:<email>`.

- [ ] **Passo 1: teste que falha**
  - `perfilInicial({alunoId:"a", perfis:{a:{}, k1:{}}}, "k9") === "a"`;
  - `perfilInicial(..., "k1") === "k1"`;
  - `listaDePerfis` sem `perfis` devolve 1 item;
  - `acessoDoPerfil(acesso, "k1").alunoId === "k1"`.
- [ ] **Passo 2:** falha.
- [ ] **Passo 3: abrir no perfil certo.** `iniciar` usa `perfilInicial(ctx.acesso, localStorage)` e cria o estado com `acessoDoPerfil`. `migrarDiarioAntigo` continua com `ctx.acesso.alunoId`, o principal.
- [ ] **Passo 4: o menu.**
  - Com mais de um perfil, tocar na `#foto` não navega (`preventDefault`): abre um `div.menu-perfis` posicionado logo abaixo da foto.
  - Cada linha tem as iniciais e o primeiro nome, com o perfil atual marcado. A última linha é "Ver perfil", que leva a `#perfil`.
  - Tocar fora ou apertar Esc fecha o menu.
  - **Ao escolher outro perfil:**
    1. `ctx.estado.parar()`;
    2. guarda a escolha no aparelho;
    3. cria o estado de novo com `acessoDoPerfil`;
    4. `location.hash = ""`;
    5. aviso "Vendo o perfil de {primeiro nome}".
  - No perfil kids, o topo mostra a etiqueta "Kids".
- [ ] **Passo 5:** passa.
- [ ] **Passo 6: no navegador.** Com o preview e o portal em modo de demonstração, ou dados de exemplo: abrir o menu a 375 px, trocar de perfil e conferir o aviso, a grade kids e que o menu não sai da tela.
- [ ] **Fechar:** `npm test` com `fail 0`.

### Tarefa 12: aos 16 anos, login próprio

**Arquivos:**
- Modificar: `js/telas/graduacoes.js` (linha 140, a passagem de kids para adulto).
- Teste: dentro de `tests/portal-familia.test.mjs`.

- [ ] **Passo 1: teste que falha.** Depois da passagem, o aluno tem `categoria:"adulto"`, sem `emailPortal`, e `loginDoAluno` devolve `""`. Ou seja, ele sai do login do responsável, porque o `responsavel.email` não conta mais para adulto.
- [ ] **Passo 2:** falha, se `loginDoAluno` ainda olhar `responsavel` para adulto; senão, conferir que já passa e registrar isso.
- [ ] **Passo 3: depois da passagem**, abrir `abrirFormAluno(store, aluno, …)` com o aviso "Cadastre o e-mail, o CPF e o endereço de {primeiro nome}: ele passa a ter o próprio login no portal." O aviso dos 16 anos (`viramAdultos`, em `js/app.js:44`) já existe e não muda.
- [ ] **Passo 4:** passa.
- [ ] **Fechar:** `npm test` com `fail 0`.

---

## Entrega

- **Ao fim da Parte 1:**
  - pedir ao Leandro "Sim, commit e push";
  - lembrar o `firebase deploy --only firestore:rules`, o arquivo `segredos/carimbo.key` e o "Implantar" na Hostinger.
- **Ao fim da Parte 2:** o mesmo pedido, mais o deploy das regras.
- **Teste real** com o Leandro e os filhos dele, só depois de ele confirmar. Nunca com dados de outros alunos.

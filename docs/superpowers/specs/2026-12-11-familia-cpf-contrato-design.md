# Família no portal, CPF e contrato — desenho

**Situação (11/12/2026):** desenho para aprovação do Leandro. Nada implementado.

## Por quê

A GB Sobradinho vai ser o piloto, com cerca de 130 pessoas contando os kids. É comum um pai treinar e ter filhos no kids. O Leandro mesmo treina e tem 3 filhos.

- **Hoje** cada login do portal abre um aluno só, e as crianças não têm acesso nenhum.
- **O que se quer:** um responsável entra com **o próprio e-mail e senha** e acompanha cada filho: vê os dados e **faz o check-in** dele.
- **Aos 16 anos** o aluno passa a ter o próprio login.
- **O contrato** (modelo da Base BJJ, que o Leandro trouxe) pede **CPF e endereço** do contratante, que o sistema ainda não guarda.

## Objetivos

1. Um login com **vários perfis**: o próprio aluno adulto (se treina) e as crianças das quais ele é o responsável.
2. **Troca de perfil discreta:** tocar na foto do topo abre, logo abaixo, os outros perfis do login.
3. O responsável faz **check-in da criança** nas turmas kids.
4. O cadastro de **kids** pede o **e-mail, o CPF e o endereço do responsável**. O de **adulto** pede **CPF e endereço**.
5. Contrato gerado com os campos preenchidos sozinhos, a partir de um modelo padrão.
6. **Contrato enviado por link único** para o cliente aceitar no celular, sem login. O contrato assinado fica **salvo no aluno**, com o texto exato que ele aceitou e o registro do aceite.

## Fora do escopo

- Assinatura com certificado digital (ICP-Brasil). O aceite é eletrônico simples, por link.
- Cobrança automática e nota fiscal. Isso depende do intermediador que a academia vai escolher.
- Um responsável com filhos em **academias diferentes**. Um e-mail continua sendo de uma academia só, como já é hoje.

## O que não pode acontecer

- **O link do contrato mostrar o CPF completo.** O link pode ser repassado, então a cópia pública mostra só `***.456.789-**`.
- **O contrato assinado mudar depois.** Editar o aluno ou o modelo não altera um contrato já assinado.
- **O CPF sair do painel:** ele não vai para o portal, para os espelhos, para o resumo nem para o painel do dono do BJJ Core.
- **Um login ver aluno que não é dele.** O banco tem que barrar, não só a tela.
- **Quem já está cadastrado perder o acesso** ou ficar travado ao editar só porque não tem CPF.

## Caminhos considerados

- **A) Um login com vários perfis.** **Escolhido pelo Leandro.** Uma senha só, troca de perfil na foto. É a maior mudança nas regras do banco.
- **B) Um e-mail por filho** (`pai+filho@gmail.com`). Não muda o banco, mas são várias senhas e só alguns provedores aceitam. Descartado.
- **C) Só o responsável tem login,** e a criança é uma tela dentro dele. Complica a passagem aos 16 anos. Descartado.

## Desenho

### Dados

- **Aluno adulto:** novos campos `cpf` (só dígitos, 11) e `endereco` (texto livre: rua, número, bairro, cidade/UF, CEP).
- **Aluno kids:** `responsavel` ganha `email`, `cpf` e `endereco`. Os campos que já existem continuam: `nome`, `parentesco`, `telefone`, `buscam`.
- **Configurações › Academia:** ganha `cnpj` e `responsavelLegal`. O campo `endereco` já existe.
- **Obrigatórios só em cadastro novo**, igual ao e-mail obrigatório do adulto (commit 2dcceb9). Na edição de um aluno antigo, os campos aparecem vazios e não travam o salvar.
- **CPF:** conferido pelos dígitos verificadores, aceito com ou sem pontuação e gravado só com os dígitos. Na tela aparece como `000.000.000-00`.

### Login da família (o documento `acessos/{email}`)

- **Hoje** o documento é `{ alunoId, nome, ativo, academiaId }`.
- **Passa a ter** também `perfis`: um mapa `alunoId → { nome, kids }` com todos os alunos daquele e-mail, inclusive o próprio.
- `alunoId` e `nome` continuam sendo o **perfil principal**: o adulto, se ele treina; senão, o primeiro filho em ordem alfabética.
- `ativo` vale `true` quando **algum** dos perfis está ativo.

**Como o painel monta os acessos** (em `portal-sincronia`):
- Agrupa os alunos pelo e-mail de login. Para o adulto, é o `emailPortal`. Para a criança, é o `responsavel.email`.
- `podeTerAcesso` passa a aceitar a criança que tem e-mail do responsável válido. Uma criança sem esse e-mail continua sem acesso.
- **Limite:** no máximo 8 perfis por login.

**Validação no cadastro:**
- O e-mail do responsável de uma criança **pode** ser igual ao `emailPortal` de um adulto. É o caso do pai que treina.
- Dois **adultos** continuam não podendo usar o mesmo e-mail.

**Mudança de e-mail do responsável:** a criança sai do login antigo e entra no novo, na próxima sincronia do painel. A sincronia já compara e apaga o que sobrou.

### Regras do banco

- **Uma função nova**, `meuPerfil(id)`. Vale quando `id == meuAlunoId()`, ou quando o acesso tem `perfis` e `id in perfis`. Ela substitui `== meuAlunoId()` nas regras dentro de `academias/{a}`, que são o portal, os diários, os pesos, `checkinsAluno`, `inscricoesAluno`, `pagamentosAluno`, `avaliacoesAula` e as outras que hoje comparam com o aluno do e-mail.
- **Criar e atualizar `acessos`:** a lista de chaves permitidas ganha `perfis`. O campo tem que ser um mapa com no máximo 8 chaves.
- **As regras antigas da raiz** (o espaço de antes da multiacademia) **não mudam.**
- **Testes:** as regras ganham testes no emulador, se o projeto já os tiver. Se não tiver, os casos ficam descritos no plano para o Leandro testar no console.
- **O Leandro roda `firebase deploy`** depois dessa mudança.

### Portal: troca de perfil

- **Login com um perfil só:** nada muda, e tocar na foto continua abrindo `#perfil`.
- **Login com mais de um perfil:** tocar na foto do topo abre um **menu pequeno logo abaixo da foto**.
  - O menu tem uma linha por perfil, com a foto ou as iniciais e o primeiro nome. O perfil atual vem marcado.
  - A última linha é "Ver perfil", que leva a `#perfil`.
  - Tocar fora do menu fecha.
- **Ao trocar:**
  - o estado reinicia com `{ ...acesso, alunoId: escolhido, nome }`, fechando as escutas do perfil anterior;
  - a tela volta para o início;
  - aparece um aviso rápido: "Vendo o perfil de João".
- **A última escolha** fica guardada no aparelho, por e-mail.
- **A migração do diário antigo** roda só para o perfil principal.
- **No perfil de uma criança,** o topo mostra o nome dela e uma etiqueta discreta "Kids".

### Check-in das crianças

- **Hoje** o espelho da grade (`espelhoGrade`) leva só as turmas adultas.
- **Passa a levar também as turmas kids**, cada uma com a sua `categoria`.
- **O portal mostra para cada perfil só as turmas da categoria dele.** Perfil adulto vê as turmas adultas, perfil kids vê as turmas kids.
- **O check-in da criança segue o mesmo fluxo do adulto:** pedido pelo portal e confirmação no painel. A regra `checkinOk` não muda.

### Aos 16 anos

- **No Dashboard,** entra um alerta para cada criança ativa que já fez 16: "fez 16 anos: passe para a turma adulta e cadastre o e-mail dele".
- **Ao mudar a categoria para adulto,** o formulário passa a pedir o e-mail, o CPF e o endereço do próprio aluno. Ele sai do login do responsável e ganha o próprio, pelo mesmo agrupamento.

### Contrato

**Campos novos nos modelos** (`CAMPOS`):

| Campo | O que entra |
|---|---|
| `contratante` | o próprio aluno adulto; na criança, o responsável |
| `cpf` | CPF do contratante, formatado |
| `endereco` | endereço do contratante |
| `email` | e-mail do contratante |
| `aluno` | o nome do aluno |
| `nascimento` | data de nascimento do aluno |
| `vencimento` | dia do vencimento |
| `forma` | forma de pagamento: "cartão de crédito recorrente" ou "Pix, dinheiro ou cartão na hora" |
| `imagem` | "autoriza" ou "não autoriza" |
| `cnpj` | CNPJ da academia |
| `enderecoAcademia` | endereço da academia |
| `responsavelAcademia` | responsável legal da academia |
| `cidade` | cidade da academia |

- O campo `telefone` já existe e continua.
- **No contrato de adulto,** o trecho do ALUNO diz "o próprio CONTRATANTE".
- **Modelo padrão:** o texto do modelo da Base BJJ, com os colchetes trocados pelos campos acima. Os colchetes que dependem da academia continuam colchetes para ela completar: o prazo de aviso da grade, o índice de reajuste, os dias de atraso, os dias de trancamento e o contato da LGPD.
  - O aviso "Não é assessoria jurídica… revisão de um advogado" fica no topo do modelo.
  - Ele entra em academia nova pelos dados iniciais.
  - Nas academias que já existem, **Modelos de documentos** ganha o botão "Adicionar contrato padrão", que só aparece se ainda não existir um modelo com esse nome.

### Envio e assinatura por link

**Na tela de Contratos e na ficha do aluno,** o contrato pendente ganha o botão **"Enviar para assinatura"**. Ao tocar:
1. O painel preenche o modelo com os dados do aluno e **congela** o texto em `textoAssinar`, com o CPF completo, dentro do contrato no balde `contratos` (só o painel lê).
2. Cria a **cópia pública** em `contratosLink/{token}`:
   - o `token` tem 32 caracteres aleatórios (`crypto.getRandomValues`);
   - campos: `academiaId`, `academia` (nome), `numero`, `texto` (o mesmo texto, com o CPF mascarado `***.456.789-**`), `contratante` (nome), `status: "pendente"`, `criadoEm`, `expiraEm` (30 dias).
3. Abre o WhatsApp do contratante (`linkWhats`) com uma mensagem pronta e o link `bjjcore.com.br/contrato/#<token>`. Também tem um botão para copiar o link.
4. Reenviar gera um token novo e apaga o anterior.

**A página `/contrato/`** fica no domínio principal, como a `/conta/`, sem login. O que o cliente vê e faz:
- o contrato preenchido, a escolha **Autorizo / Não autorizo** o uso de imagem (cláusula 11), a caixa **"Li e aceito"** e o campo **"Seu nome completo"**;
- o botão **"Aceitar contrato"** fica liberado só com a caixa marcada e o nome com ao menos duas palavras;
- ao aceitar, a página chama `api/carimbo.php`. Esse PHP devolve `{ ip, aparelho, em, selo }`, em que `selo` é um HMAC-SHA256 de `token|ip|aparelho|em` com um segredo guardado em `segredos/` na Hostinger. O selo prova depois que o IP e a hora vieram do servidor. **O PHP não grava no banco**, então não precisa de nenhuma chave nova do Firebase;
- a página grava o aceite na cópia pública: `status: "assinado"` e `assinatura: { nome, imagem, em, ip, aparelho, selo }`;
- link inválido, vencido ou já assinado mostra uma mensagem clara. Um link já assinado mostra o contrato com o aceite e o botão "Salvar PDF".

**Regras de `contratosLink/{token}`:**
- `get` liberado para qualquer um. `list` negado, para ninguém conseguir varrer os contratos.
- `create` e `delete`: só membro da academia em `academiaId`, ou o superadmin.
- `update` sem login, só quando todas estas condições valem: o contrato está `pendente`; `request.time` é menor que `expiraEm`; só `status` e `assinatura` mudam; `status` vira `assinado`; `assinatura` tem exatamente as chaves `nome, imagem, em, ip, aparelho, selo`, com tamanhos limitados.

**Como fica salvo no aluno:**
- Quando o painel abre ou a tela de Contratos é aberta, ele lê os `contratosLink` assinados da academia (consulta por `academiaId` e `status`, permitida a membros).
- Para cada um, copia para o contrato do aluno: `status: "assinado"`, `assinadoEm`, `assinatura` e `textoAssinado` (o `textoAssinar` congelado, com o CPF completo).
- Atualiza o `autorizaImagem` do aluno conforme a escolha do cliente.
- Apaga a cópia pública.
- **Na ficha do aluno,** a seção **Contratos** mostra o número, o status e a data do aceite, com **"Ver contrato"**: o texto assinado mais o rodapé "Aceito eletronicamente por Fulano em 11/12/2026 às 14:32 · IP … · aparelho …".
- **Imprimir / salvar PDF** usa `window.print` com um CSS de impressão.
- **O contrato assinado não muda** quando o aluno ou o modelo é editado depois.

## Testes (o que precisa ficar provado)

- **CPF:** os dígitos verificadores; aceita com e sem pontuação; recusa `111.111.111-11`.
- **Cadastro:** CPF, endereço e e-mail do responsável obrigatórios só em cadastro novo; o e-mail do responsável pode ser igual ao `emailPortal` de um adulto.
- **Agrupamento de acessos:**
  - pai que treina mais 3 filhos dá 1 acesso com 4 perfis, e o principal é o pai;
  - 2 filhos sem pai aluno dão 1 acesso, e o principal é o primeiro em ordem alfabética;
  - criança sem e-mail do responsável não ganha acesso;
  - mais de 8 perfis no mesmo e-mail: o resto fica de fora, com aviso no painel;
  - trocar o e-mail do responsável tira o perfil do acesso antigo.
- **Espelhos sem CPF:** nenhum espelho (portal, acesso, resumo) contém `cpf` nem `endereco`.
- **Grade:** as turmas kids entram com `categoria`; o filtro por perfil mostra só as da categoria certa.
- **Contrato:** adulto e criança preenchem contratante, CPF e aluno corretamente; um campo vazio fica visível, como já é hoje.
- **Link:**
  - o token tem 32 caracteres;
  - a cópia pública traz o CPF mascarado e nunca o completo;
  - o contrato assinado copiado para o aluno fica igual ao `textoAssinar` e não muda quando o aluno é editado depois.
- **Página:**
  - o botão só é liberado com a caixa marcada e o nome com duas palavras;
  - link vencido, já assinado ou inexistente mostra a mensagem certa.
- **`carimbo.php`:**
  - devolve o IP, o aparelho e a hora;
  - o selo confere com o segredo e falha quando qualquer campo é alterado;
  - recusa um token com formato inválido.
- **Regras:**
  - sem login, dá para assinar um contrato pendente dentro do prazo;
  - não dá para assinar um vencido ou já assinado, mexer no `texto`, nem listar os contratos.
- **Regras do banco:** o login acessa um perfil da lista dele e é negado num aluno fora da lista, tanto no portal quanto no check-in e no diário.

## Ordem de entrega

1. **CPF, endereço, campos da academia, contrato e link de assinatura.** Exige `firebase deploy`, por causa da coleção `contratosLink`, e criar o segredo do selo em `segredos/` na Hostinger. Eu passo os passos.
2. **Família:** agrupamento, regras, troca de perfil, grade kids e alerta dos 16. Exige `firebase deploy`.

## Decisões minhas (para o Leandro conferir)

- O endereço é **um campo só**, de texto livre, e não rua, número e CEP separados.
- O perfil principal é o adulto; sem adulto, o primeiro filho em ordem alfabética.
- No máximo 8 perfis por login.
- O responsável **vê e escreve no diário** da criança.
- O modelo de contrato entra **por botão** nas academias existentes, sem ser adicionado sozinho.
- O check-in da criança passa pela **mesma confirmação do painel** que o do adulto.
- O link vale por **30 dias**.
- O PDF sai pelo **Imprimir › Salvar como PDF** do navegador, sem biblioteca, a partir da ficha do aluno ou da página do link.
- O PHP só carimba o IP e a hora com o selo, **sem gravar no banco**. Assim a chave da Hostinger continua só com a permissão de logins.

# Bot do WhatsApp agenda a aula experimental — desenho

Aprovado pelo Leandro em 14/12/2026 (desenho da integração e o mockup do cartão em Configurações).

## Por quê
A academia vai usar um bot no WhatsApp para atender quem quer conhecer o jiu-jítsu. O bot precisa ver as
aulas experimentais disponíveis e agendar uma, e o agendamento tem de cair no painel como prospect, sem a
recepção digitar nada. O dono precisa ver se a ligação está funcionando.

## Objetivos
- O bot consulta as aulas dos próximos dias e agenda a experimental por um endereço no Hostinger.
- O agendamento vira prospect em "Aula experimental", origem **WhatsApp**, com a turma e o dia marcados
  (a regra dos 14 dias corridos continua a mesma: conta da primeira aula feita).
- Mesmo telefone de um prospect em aberto: atualiza esse prospect, não cria outro.
- Configurações › Bot do WhatsApp mostra o estado, os números e os últimos pedidos.

## Fora desta versão
Cancelar ou remarcar pelo bot; mandar mensagem de volta pelo WhatsApp; qualquer dado financeiro.

## Anti-objetivos
- Ninguém grava agendamento direto no Firebase pela internet (só o servidor, com a conta de serviço).
- A chave nunca fica guardada em texto: só o hash. Ela aparece inteira uma única vez.
- Custo zero: nada de Blaze nem Cloud Functions.

## Caminhos considerados
1. **Endereço no Hostinger (PHP) com chave da academia** — escolhido. O PHP confere a chave e a turma e grava
   com a conta de serviço que o envio de e-mails já usa. Funciona com qualquer fornecedor de bot.
2. Bot grava direto no Firestore — descartado: as regras não conseguem conferir um segredo; qualquer um
   mandaria agendamentos falsos.
3. Cloud Functions — descartado: exige o plano Blaze.

## Como funciona
**Chave.** Formato `<academiaId>.<segredo>` (segredo: 32 caracteres base64url, gerado no navegador com
`crypto.getRandomValues`). O painel grava em `academias/{a}/integracoes/bot`:
`{ ativo, chaveHash (sha-256 hex do segredo), chaveFim (4 últimos), criadaEm }`. Gerar outra troca o hash:
a antiga para na hora. Desligar = `ativo: false`.

**Endereço `api/bot.php`** (cabeçalho `Authorization: Bearer <chave>`):
- `GET ?acao=aulas&dias=7` (1 a 14) → `{ ok, aulas: [{ turmaId, data, horario, programa, categoria, publico }] }`,
  a partir de `painel/turmas` (dia da semana de cada turma), de hoje em diante.
- `POST ?acao=agendar` JSON `{ nome, telefone, turmaId, data, nascimento?, categoria?, obs? }` →
  confere tudo (nome 3–80; telefone 10–13 dígitos; turma existe e é daquele dia da semana; data de hoje até
  30 dias; nascimento válido e categoria batendo com a turma; obs até 300) e grava em
  `academias/{a}/entradaBot/{auto}`. Responde `{ ok, mensagem }` ou `{ ok:false, erro }` com o motivo em português.
- `GET ?acao=saude&academia=<id>` (sem chave) → `{ ok, servidor, ligado }`, para o "Testar agora".
- Limites: 60 pedidos/min por IP e 20 agendamentos/hora por academia; corpo até 4 KB; só https em produção.
- Academia suspensa (`status != 'ativa'`) ou bot desligado → 403.
- Cada pedido atualiza `integracoes/botStatus`: `ultimoPedido`, `ultimaRecusa {motivo, em}`,
  `porMes {"2026-12": n}` e `recentes` (os 10 últimos: nome, turma, data, situação, em — sem telefone).

**Painel.** Ouve `entradaBot` (como os pedidos do portal): junta em Prospects e só apaga o pedido depois de gravar.

**Regras.** `integracoes/bot`: lê e grava só o dono (ou superadmin), com as chaves fixas e o hash de 64
caracteres. `integracoes/botStatus`: membro lê; ninguém grava pelo app. `entradaBot`: membro lê e apaga;
ninguém cria pelo app. Exige `firebase deploy --only firestore:rules`.

**Tela.** Configurações ganha a seção "Bot do WhatsApp" com os componentes do painel (kpis, card, lista, tags,
btn): estado (Desligado / Aguardando o primeiro pedido / Funcionando / Parado há N dias — parado após 72 h),
experimentais agendadas no mês, quantas viraram matrícula, recusados; endereço com Copiar; chave (só o fim) com
Gerar nova; Como configurar o bot; Testar agora; Desligar; últimos pedidos. Prospects ganha a origem "WhatsApp".

## Decisões do construtor
- Prospect criado: `interesse: "Aula experimental pelo WhatsApp"`, `obs` com a mensagem do bot.
- Telefone igual = mesmos 8 últimos dígitos, prospect fora de matriculado/perdido.
- "Viraram matrícula" conta prospects de origem WhatsApp na etapa matriculado.

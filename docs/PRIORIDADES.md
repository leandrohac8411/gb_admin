# BJJ Core: o que falta e em que ordem fazer

Comparação com a lista de funções do GBAPP (`Doc1.pdf`, 32 itens), feita em 07/12/2026.
Regra combinada: **cobrança automática fica por último** (ainda não há banco/intermediário para cobrar).
**Nota fiscal** entra preparada ("semi-pronta"): tudo que não depende de contratar um emissor fica feito,
e no dia de contratar falta só ligar a chave.

---

## 1. O que NÃO temos

| # | Função | Hoje |
|---|---|---|
| N1 | Cobrança automática (Pix recorrente, cartão, boleto) | Baixa à mão em Financeiro. |
| N2 | Financeiro no portal do aluno (mensalidades, recibos, pagar) | **Feito em 08/12/2026** (local, sem commit): abas A pagar e Pagos, recibo, Pix copia e cola e "Já paguei". |
| N3 | Bloquear check-in de quem está atrasado | Inadimplente faz check-in normal. |
| N4 | Fechamento mensal de aulas e pagamento dos professores | **Feito em 08/12/2026** (local, sem commit): Financeiro › Professores, valor por aula, quem deu a aula, fechar e reabrir o mês. |
| N5 | Avaliação da aula pelo aluno, ligada ao professor | O aluno marca dificuldade; não avalia aula/professor. |
| N6 | Contrato com aceite/assinatura digital | "Assinado" marcado à mão. |
| N7 | Visão própria do professor (turmas, presença, alunos, sem financeiro) | **Entrega 1 feita em 08/12/2026** (local, sem commit): Portal do professor `/professor` (escala, trocas na hora, grade GB, assunto extra, foto da aula com presença e convidado) e a Escala no painel. Falta (entregas 2 e 3): desempenho por professor, avaliação da aula, aulas mais cheias, extrato do professor, recados e o assunto extra no portal do aluno. |
| N8 | Notificações e conquistas celebradas no app do aluno | Nenhum aviso. |
| N9 | **Emissão de nota fiscal (NFS-e)** | Não existe. Nem CPF do aluno é guardado. |

## 2. O que temos EM PARTE

| # | Função | O que tem | O que falta |
|---|---|---|---|
| P1 | Mensagens automáticas (vencimento, aniversário, grau, atestado) | Modelos + públicos + Copiar mensagem | Lista diária "a enviar" com link do WhatsApp; lembrete de atestado (não guardamos validade do atestado). |
| P2 | Mensalidades do mês seguinte | **Feito em 08/12/2026** (local, sem commit) | Gera sozinho ao abrir o painel; liga e desliga em Configurações. |
| P3 | Congelamento e renovação de plano | Trancar e trocar plano | Congelar com data de volta (prorroga o vencimento) e aviso de renovação de plano trimestral/semestral/anual. |
| P4 | Venda de produtos (kimono, faixa) | Tela de estoque pronta, mas desligada | Religar e registrar a venda (entra no caixa e baixa estoque). |
| P5 | Funil de interessados | Prospects com aula experimental | Tarefa de retorno com data e taxa de conversão por origem. |
| P6 | Desempenho por professor | Presença por dia e horário | Aulas dadas, média de alunos por aula e evolução por professor. |
| P7 | Cadastro da equipe | Faixa, graus, foto, turmas | Contato, documentos e quais programas cada um pode dar. |
| P8 | Previsão de receita | Previsto do mês | Projeção dos próximos 3 meses (mensalidades + planos longos). |
| P9 | Relatórios com filtros | Fixos em 30 dias | Período, faixa, idade, plano, Adultos/Kids em todos. |
| P10 | Otimização da grade | Presença por dia/horário | Ocupação por turma (média e lotação) para decidir mudar/abrir horário. |
| P11 | Previsão de quem vai sair | Sumidos e Frequência baixa | "Risco de sair" (queda de frequência + atraso + tempo de casa). |
| P12 | Histórico competitivo | Medalhas por campeonato | Lutas, vitórias/derrotas e evolução no perfil. |
| P13 | Dashboard por perfil de aluno | Faixa, plano, Adultos/Kids | Faixa etária e "sem plano ativo". |

Fora do nosso alcance: "Patrimônio de conquistas GB" com registro **oficial da organização** depende de integração com a GB.

---

## 3. Ordem de prioridade

Critério: primeiro o que custa **zero**, usa dados que já temos e ajuda o dia a dia ou a venda do BJJ Core.

| Ordem | Item | Por quê | Tamanho |
|---|---|---|---|
| 1 | ~~**P2** Mensalidades geradas todo mês~~ ✔ feito | Tira trabalho manual e é a base do financeiro do portal, do bloqueio, da nota e da cobrança. | Pequeno |
| 2 | ~~**N4** Fechamento mensal (aulas × professores)~~ ✔ feito | Dados já existem (turmas + presenças). Fecha o mês sem planilha. | Médio |
| 3 | **P6 + P9 + P10** Relatório por professor, filtros e ocupação | Mesmo trabalho de relatório; responde "que horário/professor enche". | Médio |
| 4 | **N3** Bloqueio de check-in do inadimplente | Configurável (ligado/desligado, dias de tolerância). Pressão para pagar sem cobrança automática. | Pequeno |
| 5 | ~~**N2** Financeiro no portal~~ ✔ feito (com Pix copia e cola) | Aluno vê o que deve e o que pagou, com recibo para imprimir. Menos pergunta na recepção. | Médio |
| 6 | **P1** Lembretes do dia | Lista "hoje mandar": vencendo em 3 dias, atrasados, aniversários, graus, atestados. Um toque abre o WhatsApp. | Pequeno |
| 7 | **N9 fase 1** Nota fiscal preparada (ver seção 4) | Deixa tudo pronto para ligar o emissor. | Médio |
| 8 | **P3** Congelar com data de volta e renovação | Evita perder aluno que viaja ou se machuca. | Pequeno |
| 9 | **N5** Avaliação da aula (1 toque no check-in) | Feedback por professor; casa com o check-in novo. | Pequeno |
| 10 | **P4** Venda de produtos | Tela já existe; falta registrar a venda no caixa. | Pequeno |
| 11 | **P5** Funil com tarefas e conversão | Ajuda a fechar matrícula de quem veio do Instagram. | Pequeno |
| 12 | **P7 + N7** Equipe completa e visão do professor | Mexe nas regras de acesso do banco: fazer com calma, testado. | Grande |
| 13 | **N6** Aceite de contrato no portal | Aceite simples (data, hora, aparelho) no app do aluno. Assinatura com validade jurídica forte exige serviço pago. | Médio |
| 14 | **P8 + P13** Previsão de receita e dashboard por idade | Gestão mais fina. | Pequeno |
| 15 | **P11** Risco de sair | Usa frequência + atraso; precisa de alguns meses de dados reais. | Médio |
| 16 | **N8** Avisos no app do aluno | Começar com avisos dentro do app (grátis). Push no celular precisa de servidor. | Médio |
| 17 | **P12** Histórico competitivo | Bom para o aluno, baixo impacto na gestão. | Pequeno |
| 18 | **N9 fase 2** Ligar o emissor de nota | Quando houver CNPJ/contador definidos e emissor contratado. | Pequeno (com a fase 1 feita) |
| 19 | **N1** Cobrança automática | Por último, quando houver banco/intermediário. | Grande |

---

## 4. Nota fiscal (NFS-e): deixar semi-pronta

Academia vende **serviço**, então a nota é **NFS-e** (nota de serviço), emitida para o município.
A atividade aparece na lista de serviços da LC 116/2003 no item **6.04** (ginástica, dança, esportes, artes marciais e congêneres).
**Confirmar com o contador:** código de serviço exato, alíquota de ISS, regime (MEI/Simples), se o DF usa o
emissor nacional de NFS-e ou o próprio, e se a nota é por mensalidade ou consolidada no mês.

### Fase 1: o que dá para fazer agora, sem custo e sem emissor

1. **Dados fiscais da academia** em Configurações: razão social, CNPJ, inscrição municipal, regime, código de serviço, alíquota de ISS, texto padrão da descrição ("Mensalidade de jiu-jítsu – {{plano}} – {{mes}}").
2. **Dados do tomador** na ficha do aluno: CPF (com validação do dígito), e-mail e endereço opcionais. Para criança, a nota sai no nome e CPF do **responsável**.
3. **Situação da nota em cada mensalidade paga:** `a emitir` → `emitida` (número, data, link do PDF) ou `erro` (motivo). Nada muda para quem não usa nota.
4. **Tela "Notas fiscais"** no Financeiro: lista do mês com o que falta emitir, filtros, e **Exportar CSV** no formato de lote para emitir no portal da prefeitura/emissor nacional enquanto não há integração. Dá para marcar como emitida à mão (número + data).
5. **Peça de ligação pronta:** um módulo `js/nuvem/nota-fiscal.js` com uma função única
   `emitirNota({ academia, tomador, servico, valor, competencia })` → `{ numero, link }`.
   Na fase 1 ela responde "emissor não configurado"; na fase 2 passa a chamar o servidor. As telas já usam essa função.
6. Testes para: CPF válido, montagem da descrição, quem é o tomador (aluno ou responsável), quais mensalidades entram na lista.

### Fase 2: no dia de implantar

- **Contratar um emissor com API** (exemplos: Focus NFe, NFE.io, PlugNotas, eNotas; o **Asaas** também emite NFS-e e ainda faz a cobrança da N1, o que junta as duas coisas num lugar só). Ver preço por nota e se atende o DF.
- **Certificado digital A1** da academia (alguns emissores dispensam e usam o login da prefeitura).
- **Servidor para guardar a chave do emissor:** a chave **não pode** ficar no navegador. Opção sem custo extra: um endpoint PHP pequeno na **Hostinger** que já hospeda o BJJ Core (recebe o pedido com o login do Firebase conferido, chama o emissor, devolve número e link). A outra opção, Cloud Functions, exige o plano pago (Blaze) do Firebase.
- Trocar a resposta da função `emitirNota` para chamar esse endpoint e, se quiser, emitir sozinho ao marcar a mensalidade como paga.

### Cobrança automática (N1): mesma ideia, por último

Quando houver banco/intermediário, o mesmo endpoint da Hostinger recebe os avisos de pagamento (webhook) e dá baixa
na mensalidade sozinho. Com P2 (mensalidades geradas) e N2 (financeiro no portal) já feitos, falta só: criar a cobrança
no intermediário, mostrar o Pix/boleto no portal e tratar o aviso de pago.

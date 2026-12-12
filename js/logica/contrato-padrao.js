// Contrato padrão do BJJ Core: modelo de referência publicado pela Base BJJ, com os dados preenchidos
// pelos campos {{...}}. O que depende da academia (prazos, índice, contato da LGPD) fica em [ ] para ela completar.
export const CONTRATO_PADRAO = {
  id: "contrato-padrao",
  nome: "Contrato de prestação de serviços (modelo Base BJJ)",
  tipo: "Contrato",
  texto: `Modelo de referência publicado pela Base BJJ. Não é assessoria jurídica: adapte à sua academia e peça a revisão de um advogado antes de usar. Os campos entre colchetes [ ] devem ser preenchidos.

CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ENSINO DE JIU-JITSU

CONTRATADA: {{academia}}, inscrita no CNPJ sob o nº {{cnpj}}, com sede em {{enderecoAcademia}}, neste ato representada por {{responsavelAcademia}}.

CONTRATANTE: {{contratante}}, CPF nº {{cpf}}, residente em {{endereco}}, telefone {{telefone}}, e-mail {{email}}.

ALUNO: {{aluno}}, nascido em {{nascimento}}.

As partes acima celebram este contrato, que se rege pelas cláusulas a seguir.

CLÁUSULA 1 – OBJETO
1.1. A CONTRATADA prestará ao ALUNO aulas de Jiu-Jitsu nas turmas e horários da grade vigente da academia, compatíveis com o plano escolhido na Cláusula 2.
1.2. A grade de horários pode ser alterada pela CONTRATADA mediante aviso com antecedência mínima de [7] dias.

CLÁUSULA 2 – PLANO, VALOR E PAGAMENTO
2.1. Plano contratado: {{plano}}. Valor: {{valor}} por mês.
2.2. Vencimento: todo dia {{vencimento}} de cada mês. Forma de pagamento: {{forma}}.
2.3. O valor poderá ser reajustado uma vez a cada 12 meses pelo [índice, ex.: IPCA], com aviso prévio de 30 dias.

CLÁUSULA 3 – ATRASO
3.1. O pagamento em atraso terá multa de 2% (dois por cento) e juros de 1% (um por cento) ao mês, proporcionais aos dias de atraso.
3.2. Após [15] dias de atraso, a CONTRATADA poderá suspender o acesso às aulas, mediante aviso ao CONTRATANTE, até a regularização do pagamento.

CLÁUSULA 4 – DURAÇÃO E CANCELAMENTO
4.1. O plano mensal vigora por prazo indeterminado e pode ser cancelado a qualquer tempo, por escrito, com aviso prévio de [30] dias, sem multa.
4.2. Nos planos com desconto por período (trimestral, semestral ou anual), o cancelamento antecipado implica apenas a devolução proporcional do desconto concedido sobre os meses já utilizados; os meses não utilizados e já pagos serão restituídos.

CLÁUSULA 5 – TRANCAMENTO
5.1. O CONTRATANTE poderá trancar a matrícula por até [60] dias por ano, por motivo de saúde, viagem ou trabalho, mediante pedido por escrito. Durante o trancamento não há cobrança e o prazo do plano fica suspenso.

CLÁUSULA 6 – AULAS NÃO FREQUENTADAS
6.1. Aulas não frequentadas pelo ALUNO não geram desconto nem crédito. Aulas canceladas pela CONTRATADA serão repostas ou abatidas da mensalidade seguinte.

CLÁUSULA 7 – SAÚDE
7.1. O CONTRATANTE declara que o ALUNO está apto à prática de atividade física de contato e se compromete a informar à CONTRATADA, antes de iniciar e sempre que houver mudança, condições de saúde, lesões, cirurgias, uso de medicamentos ou gravidez.
7.2. A CONTRATADA poderá solicitar atestado médico de aptidão e preenchimento de questionário de saúde.

CLÁUSULA 8 – RISCOS DA MODALIDADE
8.1. O Jiu-Jitsu é uma modalidade de contato que envolve risco de lesões. O ALUNO se compromete a seguir as orientações do professor e as regras de segurança do tatame.
8.2. Esta cláusula não exclui nem limita a responsabilidade da CONTRATADA prevista em lei, inclusive no Código de Defesa do Consumidor.

CLÁUSULA 9 – REGRAS DA ACADEMIA
9.1. O ALUNO seguirá o regulamento interno da academia (higiene, kimono limpo, unhas cortadas, respeito aos colegas e professores), que é parte deste contrato. Falta grave poderá levar à rescisão, com aviso por escrito.

CLÁUSULA 10 – GRADUAÇÃO
10.1. A graduação (graus e faixas) segue os critérios técnicos da CONTRATADA e da equipe a que ela é filiada. O pagamento das mensalidades não garante graduação.

CLÁUSULA 11 – USO DE IMAGEM
11.1. O CONTRATANTE {{imagem}} o uso de fotos e vídeos do ALUNO feitos durante as aulas e eventos, sem fins de venda de imagem, nas redes sociais e materiais da academia. A autorização pode ser revogada a qualquer momento, por escrito, sem afetar o restante deste contrato.

CLÁUSULA 12 – DADOS PESSOAIS (LGPD)
12.1. Os dados pessoais informados serão usados pela CONTRATADA para matrícula, cobrança, comunicação sobre aulas e segurança do ALUNO, conforme a Lei 13.709/2018. O titular pode pedir acesso, correção ou exclusão dos dados pelo contato [e-mail ou WhatsApp da academia].

CLÁUSULA 13 – ALUNO MENOR DE IDADE
13.1. Quando o ALUNO for menor de idade, o CONTRATANTE é o seu responsável legal, assina este contrato e responde pelas obrigações aqui previstas.

CLÁUSULA 14 – FORO
14.1. Fica eleito o foro da comarca do domicílio do CONTRATANTE para resolver questões deste contrato.

{{cidade}}, {{data}}.`
};

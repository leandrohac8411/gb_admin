// Contrato padrão do BJJ Core (versão 3: razão social na CONTRATADA): preenchido pelos campos {{...}} com os dados da academia
// (Configurações), de quem contrata e do aluno (ficha) e do plano. Prazos fixos (7, 15 e 60 dias) podem
// ser mudados em Modelos de documentos.
export const CONTRATO_PADRAO = {
  id: "contrato-padrao",
  nome: "Contrato de prestação de serviços (BJJ Core)",
  tipo: "Contrato",
  versao: 3,
  texto: `CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ENSINO E PRÁTICA DE JIU-JITSU

CONTRATADA: {{razaoSocial}}, nome fantasia {{academia}}, inscrita no CNPJ sob o nº {{cnpj}}, com sede em {{enderecoAcademia}}, neste ato representada por {{responsavelAcademia}}.

CONTRATANTE: {{contratante}}, inscrito(a) no CPF sob o nº {{cpf}}, residente em {{endereco}}, telefone {{telefone}} e e-mail {{email}}.

ALUNO: {{aluno}}, nascido(a) em {{nascimento}}, podendo ser o próprio CONTRATANTE ou pessoa sob sua responsabilidade legal.

As partes acima identificadas celebram o presente contrato, mediante as cláusulas e condições a seguir estabelecidas.

CLÁUSULA 1 — DO OBJETO
1.1. O presente contrato tem por objeto a prestação de serviços de ensino e prática supervisionada de Jiu-Jitsu, conforme a metodologia adotada pela CONTRATADA.
1.2. O ALUNO terá acesso às aulas de acordo com o plano contratado, respeitando os horários, a faixa etária e o nível técnico das turmas.
1.3. A CONTRATADA poderá alterar horários, professores e turmas mediante comunicação prévia de 7 (sete) dias, ressalvadas situações emergenciais. Alterações que comprometam substancialmente o serviço contratado permitirão o cancelamento sem penalidade.

CLÁUSULA 2 — DO PLANO E DAS CONDIÇÕES DE PAGAMENTO
2.1. A contratação observará as seguintes condições:
• Plano contratado: {{plano}};
• Frequência: {{frequencia}};
• Data de início: {{inicio}};
• Vigência: {{vigencia}};
• Valor: {{valor}} por {{periodo}};
• Taxa de matrícula: {{taxaMatricula}};
• Vencimento: dia {{vencimento}};
• Forma de pagamento: {{forma}};
• Renovação automática: {{renovacao}}.
2.2. Os valores poderão ser reajustados a cada 12 (doze) meses, com base na variação acumulada do IPCA, mediante aviso prévio de 30 (trinta) dias.
2.3. A cobrança recorrente dependerá de autorização expressa do CONTRATANTE.

CLÁUSULA 3 — DA INADIMPLÊNCIA
3.1. O atraso no pagamento acarretará multa de 2% (dois por cento) e juros de 1% (um por cento) ao mês, proporcionais aos dias de atraso.
3.2. Após 15 (quinze) dias de inadimplência, a CONTRATADA poderá suspender o acesso às aulas, mediante comunicação prévia, permanecendo exigíveis os débitos anteriormente constituídos.

CLÁUSULA 4 — DA VIGÊNCIA E DO CANCELAMENTO
4.1. O contrato terá vigência conforme o plano contratado. A renovação automática dependerá de autorização expressa do CONTRATANTE.
4.2. Os planos mensais sem fidelização poderão ser cancelados a qualquer momento, sem multa, permanecendo devidos os valores regularmente constituídos até o encerramento.
4.3. Nos planos com descontos vinculados à permanência, o cancelamento antecipado poderá implicar a recomposição proporcional dos descontos efetivamente usufruídos, desde que previamente informada. Os valores antecipados referentes aos períodos não utilizados serão restituídos, descontados os encargos legítimos.
4.4. O cancelamento deverá ser solicitado pelos canais oficiais da CONTRATADA, que fornecerá confirmação do encerramento.
4.5. Nas contratações realizadas pela internet ou fora do estabelecimento comercial, será assegurado o direito de arrependimento de 7 (sete) dias, nos termos do Código de Defesa do Consumidor.

CLÁUSULA 5 — DO TRANCAMENTO E DA FREQUÊNCIA
5.1. O CONTRATANTE poderá solicitar o trancamento da matrícula por até 60 (sessenta) dias a cada 12 (doze) meses, por motivos de saúde, lesão, viagem ou trabalho.
5.2. Durante o trancamento autorizado, as cobranças serão suspensas ou, nos planos antecipadamente pagos, a vigência será prorrogada pelo período correspondente.
5.3. A ausência voluntária do ALUNO não gera direito automático a descontos ou reposições, nem caracteriza cancelamento.
5.4. Aulas canceladas pela CONTRATADA que comprometam o serviço contratado serão repostas ou compensadas proporcionalmente.

CLÁUSULA 6 — DA SAÚDE, SEGURANÇA E RISCOS DA PRÁTICA
6.1. O CONTRATANTE declara, conforme seu conhecimento, que o ALUNO possui condições de saúde compatíveis com a prática de Jiu-Jitsu, comprometendo-se a informar lesões, limitações físicas e demais condições relevantes à sua segurança.
6.2. A CONTRATADA poderá solicitar questionário de saúde ou atestado médico, quando necessário ou legalmente exigido.
6.3. O CONTRATANTE declara estar ciente de que o Jiu-Jitsu é uma arte marcial de contato físico que envolve riscos inerentes, incluindo contusões, entorses, lesões musculares, articulares e fraturas.
6.4. O ALUNO deverá respeitar seus limites físicos, seguir as orientações dos professores e interromper imediatamente qualquer técnica diante da sinalização de desistência do parceiro de treinamento.
6.5. Em caso de acidente ou emergência, a CONTRATADA poderá acionar os serviços de atendimento emergencial e comunicar o responsável ou contato cadastrado.
6.6. A ciência dos riscos não exclui nem limita a responsabilidade legal da CONTRATADA pela prestação dos serviços.

CLÁUSULA 7 — DAS NORMAS DE CONDUTA
7.1. O ALUNO deverá respeitar o regulamento interno da academia, previamente disponibilizado, especialmente quanto à higiene pessoal, limpeza do kimono, unhas cortadas, segurança e respeito aos professores e demais alunos.
7.2. São vedados comportamentos agressivos, discriminatórios, intimidatórios ou que coloquem em risco a integridade física de terceiros.
7.3. O descumprimento das normas poderá resultar em advertência, suspensão ou rescisão contratual, mediante comunicação fundamentada e observada a gravidade da conduta.

CLÁUSULA 8 — DA GRADUAÇÃO
8.1. A concessão de graus e faixas seguirá os critérios técnicos e pedagógicos da CONTRATADA e da organização de Jiu-Jitsu à qual estiver vinculada, quando aplicável.
8.2. A graduação poderá considerar frequência, evolução técnica, disciplina, comportamento e tempo de treinamento.
8.3. O pagamento das mensalidades, o tempo de matrícula ou o cumprimento de determinada quantidade de aulas não garantem automaticamente a graduação.

CLÁUSULA 9 — DOS UNIFORMES, EVENTOS E PERTENCES PESSOAIS
9.1. Kimonos, faixas, rashguards, equipamentos, inscrições em competições, seminários e eventos não estão incluídos na mensalidade, salvo previsão expressa no plano contratado.
9.2. Eventuais taxas adicionais deverão ser previamente informadas ao CONTRATANTE.
9.3. O ALUNO deverá zelar por seus pertences pessoais, sendo eventuais ocorrências de perda, furto ou dano analisadas conforme as circunstâncias e a legislação aplicável.

CLÁUSULA 10 — DO PORTAL DO ALUNO E CONTROLE DE FREQUÊNCIA
10.1. A CONTRATADA poderá disponibilizar plataforma digital para acompanhamento de aulas, frequência, graduação, diário de treinamento e informações financeiras.
10.2. As credenciais de acesso são pessoais e intransferíveis.
10.3. A utilização de reconhecimento facial para registro de presença observará a legislação de proteção de dados pessoais, mediante informação específica e base legal adequada.
10.4. Será disponibilizado meio alternativo de registro de presença aos alunos que não utilizarem o reconhecimento facial.

CLÁUSULA 11 — DO USO DE IMAGEM
11.1. A utilização da imagem e voz do ALUNO para divulgação institucional, redes sociais e materiais promocionais dependerá de autorização específica, livre e facultativa, formalizada separadamente.
11.2. A autorização poderá ser revogada a qualquer momento, sem prejuízo da continuidade dos serviços contratados.
11.3. Autorização dada no aceite deste contrato: o CONTRATANTE {{imagem}} o uso da imagem e voz do ALUNO nos termos acima.

CLÁUSULA 12 — DA PROTEÇÃO DE DADOS PESSOAIS
12.1. Os dados pessoais do CONTRATANTE e do ALUNO serão tratados em conformidade com a Lei nº 13.709/2018 (LGPD), para fins de matrícula, gestão financeira, controle de frequência, acompanhamento técnico, comunicação e segurança.
12.2. A CONTRATADA poderá utilizar plataformas digitais e fornecedores de tecnologia necessários à execução dos serviços, observadas as obrigações legais de proteção de dados.
12.3. O tratamento de dados sensíveis, incluindo informações de saúde e biometria, observará as hipóteses legais específicas e as medidas de segurança aplicáveis.
12.4. O titular poderá exercer seus direitos pelo seguinte canal: {{contatoAcademia}}, conforme informações complementares disponibilizadas no Aviso de Privacidade.

CLÁUSULA 13 — DOS ALUNOS MENORES DE IDADE
13.1. Quando o ALUNO for menor de idade, o contrato deverá ser celebrado por seu representante ou assistente legal, conforme aplicável, que responderá pelas obrigações assumidas.
13.2. O responsável legal compromete-se a manter atualizadas as informações cadastrais, condições de saúde e contatos de emergência.
13.3. A CONTRATADA deverá observar as condições adequadas de segurança, supervisão e proteção do menor, inclusive quanto ao tratamento de seus dados pessoais.

CLÁUSULA 14 — DA FORMALIZAÇÃO E DO FORO
14.1. O presente contrato poderá ser formalizado por assinatura física ou eletrônica, mediante mecanismos que permitam comprovar a autoria, a integridade do documento e a manifestação de vontade das partes.
14.2. O CONTRATANTE terá acesso à íntegra do contrato antes da assinatura e receberá ou poderá obter uma cópia após sua formalização.
14.3. Fica assegurado o foro do domicílio do CONTRATANTE para a resolução de eventuais controvérsias, sem prejuízo das demais opções legalmente asseguradas.

E, por estarem de acordo, as partes formalizam o presente instrumento.

{{cidade}}, {{data}}.

CONTRATADA — {{academia}}
CONTRATANTE — {{contratante}}

Documento formalizado por meio do BJJ Core.`
};

// Cópia guardada pela academia (Modelos de documentos): versão antiga sem edição vira a atual sozinha.
// Editada pela academia, fica como está (ela escolhe trocar em Modelos).
const HASHES_ANTIGOS = new Set(["16bx2f4", "1ieblna"]); // v1, v2
const hashTexto = s => { let h = 5381; for (const c of String(s || "")) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
export function atualizarContratoPadrao(modelosDoc) {
  const m = (modelosDoc || []).find(x => x.id === CONTRATO_PADRAO.id);
  if (!m || (Number(m.versao) || 1) >= CONTRATO_PADRAO.versao || !HASHES_ANTIGOS.has(hashTexto(m.texto))) return false;
  Object.assign(m, { nome: CONTRATO_PADRAO.nome, texto: CONTRATO_PADRAO.texto, versao: CONTRATO_PADRAO.versao });
  return true;
}

// O que ficou sem preencher no contrato ({{campo}}) e onde completar, na ordem do texto.
const ONDE = {
  academia: "Nome da academia (Configurações)", razaoSocial: "Razão social da academia (Configurações)", cnpj: "CNPJ da academia (Configurações)", enderecoAcademia: "Endereço da academia (Configurações)",
  responsavelAcademia: "Responsável legal da academia (Configurações)", contatoAcademia: "Telefone ou e-mail da academia (Configurações)",
  cidade: "Cidade da academia (Configurações)", contratante: "Nome de quem contrata (ficha do aluno)", cpf: "CPF de quem contrata (ficha do aluno)",
  endereco: "Endereço de quem contrata (ficha do aluno)", telefone: "Telefone de quem contrata (ficha do aluno)", email: "E-mail de quem contrata (ficha do aluno)",
  nascimento: "Data de nascimento do aluno (ficha do aluno)", plano: "Plano do aluno (ficha do aluno)", valor: "Valor do plano (ficha do aluno)"
};
export function camposQueFaltam(texto) {
  const vistos = [...String(texto || "").matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(x => x[1]).filter(k => k !== "imagem");
  return [...new Set(vistos)].map(k => ONDE[k] || `Campo {{${k}}}`);
}

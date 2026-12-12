// Contrato por link: traz os aceites feitos pela página /contrato/ para o contrato do aluno (painel).
import { aplicarAssinatura } from "./contrato-link.js";

// Só assina o contrato pendente cujo link é o atual (ct.token). O link assinado continua valendo para o
// cliente rever e salvar o PDF até vencer; o vencido e o que não é mais de nenhum contrato (reenviado)
// voltam em "apagar" (o link guarda dado pessoal: não fica no banco sem prazo).
export function receberAssinaturas(dados, links, agoraMs = Date.now()) {
  let mudou = false;
  const apagar = [];
  for (const link of links || []) {
    const ct = (dados.contratos || []).find(c => c.token === link.token && c.numero === link.numero);
    if (link.status === "assinado" && ct && ct.status === "pendente") {
      aplicarAssinatura(ct, (dados.alunos || []).find(a => a.id === ct.alunoId), link);
      mudou = true;
    }
    if (!ct || Number(link.expiraEmMs || 0) <= agoraMs) apagar.push(link.token);
  }
  return { mudou, apagar };
}

export const mensagemEnvio = ({ academia, contratante, link }) =>
  `Olá, ${String(contratante || "").trim().split(/\s+/)[0] || "tudo bem"}! Segue o contrato da ${academia} para você ler e aceitar pelo celular: ${link}`;

// Dados vivos do aluno no formato do Diário de Tatame (perfil, aulas, grade, currículo e âncoras),
// montados do espelho do GB Admin + o que o aluno escreveu. "pronto" quando o espelho e a grade chegaram.
import * as n from "./nuvem.js";
import { definirAluno, enviarAvaliacoesPendentes } from "./dados.js";
import { montarEstadoDiario } from "../logica/portal-diario.js";
import { eventosDoPortal } from "../logica/portal-eventos.js";
import { hojeISO, somarDias } from "./logica/datas.js";

export function iniciarEstado(usuario, acesso, onMudar) {
  const fontes = { portal: undefined, grade: undefined, diario: [], pendentes: [], prefs: {}, inscricoes: [], avisos: [], trocas: [], assuntos: [] };
  const e = { uid: usuario.uid, email: usuario.email, nome: acesso.nome, alunoId: acesso.alunoId, perfilKids: !!acesso.perfis?.[acesso.alunoId]?.kids, perfil: null, aulas: null, grade: null, curriculo: null, ancoras: null, pronto: false, erro: null };
  definirAluno({ alunoId: acesso.alunoId, presente: (turmaId, data) => (e.aulas || []).some(a => a.turmaId === turmaId && a.data === data) });
  const montar = () => {
    if (fontes.portal === undefined || fontes.grade === undefined) return;
    Object.assign(e, montarEstadoDiario({ ...fontes, kids: e.perfilKids }), { pronto: true, academia: fontes.grade?.academia || null,
      eventos: eventosDoPortal(fontes.grade, fontes.portal?.eventos, fontes.inscricoes, hojeISO()),
      // Pagamentos: as mensalidades do aluno (espelho) + os "já paguei" que o painel ainda não juntou.
      financeiro: fontes.portal?.financeiro || null, avisosPagamento: fontes.avisos.map(x => x.mensalidadeId),
      // Avaliação com estrelas do professor (semana do adulto, mês da criança), na hora.
      avaliacoesProfessor: fontes.avProf || [] });
    onMudar();
  };
  const falhou = err => {
    console.error(err);
    e.erro = err?.code === "permission-denied" ? "O banco recusou o acesso. Se a academia tirou seu acesso, fale com o professor."
      : "Não consegui carregar os dados. Confira a internet e abra de novo.";
    onMudar();
  };
  const paradas = [
    n.ouvirPortal(acesso.alunoId, p => { fontes.portal = p; montar(); }, falhou),
    n.ouvirGrade(g => { fontes.grade = g; montar(); }, falhou),
    n.ouvirDiario(acesso.alunoId, l => { fontes.diario = l; montar(); enviarAvaliacoesPendentes(l); }, err => console.error(err)),
    n.meusCheckins(acesso.alunoId, l => { fontes.pendentes = l; montar(); }, err => console.error(err)),
    n.ouvirPreferencias(acesso.alunoId, p => { fontes.prefs = p; montar(); }, err => console.error(err)),
    n.ouvirInscricoes(acesso.alunoId, l => { fontes.inscricoes = l; montar(); }, err => console.error(err)),
    n.ouvirAvisosPagamento(acesso.alunoId, l => { fontes.avisos = l; montar(); }, err => console.error(err)),
    n.ouvirAvaliacoesProfessor(acesso.alunoId, l => { fontes.avProf = l; montar(); }, err => console.warn("avaliações do professor indisponíveis", err?.code || err)),
    // Quem vai dar a aula e o assunto extra (da semana passada em diante): sem eles, fica a grade do painel.
    n.ouvirTrocas(somarDias(hojeISO(), -7), l => { fontes.trocas = l; montar(); }, err => console.error(err)),
    n.ouvirAssuntos(somarDias(hojeISO(), -7), l => { fontes.assuntos = l; montar(); }, err => console.error(err))
  ];
  e.parar = () => paradas.forEach(f => f());
  return e;
}

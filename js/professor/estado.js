// Dados vivos do professor: espelhos do painel (equipe + o dele) + trocas + assuntos + presenças que ele mandou.
// "pronto" quando a equipe e o espelho dele chegaram.
import * as n from "./nuvem.js";
import { montarEstadoProfessor } from "../logica/portal-professor.js";
import { hojeISO, somarDias } from "../logica/datas.js";

const agoraHHMM = () => new Date().toTimeString().slice(0, 5);

export function iniciarEstado(usuario, acesso, onMudar) {
  const fontes = { equipe: undefined, espelho: undefined, trocas: [], assuntos: [], pedidos: [] };
  const e = { uid: usuario.uid, email: usuario.email, nome: acesso.nome, professorId: acesso.professorId, pronto: false, erro: null };
  const montar = () => {
    if (fontes.equipe === undefined || fontes.espelho === undefined) return;
    if (!fontes.equipe) { e.erro = "A academia ainda não publicou a escala. Peça para abrirem o GB Admin."; onMudar(); return; }
    Object.assign(e, montarEstadoProfessor(fontes, acesso.professorId, hojeISO(), agoraHHMM()),
      { pronto: true, erro: null, equipe: fontes.equipe, espelho: fontes.espelho || { alunos: {}, presencas: {} }, pedidos: fontes.pedidos });
    onMudar();
  };
  const falhou = err => {
    console.error(err);
    e.erro = err?.code === "permission-denied" ? "O banco recusou o acesso. Se a academia tirou seu acesso, fale com a recepção."
      : "Não consegui carregar os dados. Confira a internet e abra de novo.";
    onMudar();
  };
  const paradas = [
    n.ouvirEquipe(x => { fontes.equipe = x; montar(); }, falhou),
    n.ouvirMeuEspelho(acesso.professorId, x => { fontes.espelho = x; montar(); }, falhou),
    n.ouvirTrocas(l => { fontes.trocas = l; montar(); }, err => console.error(err)),
    n.ouvirAssuntos(somarDias(hojeISO(), -1), l => { fontes.assuntos = l; montar(); }, err => console.error(err)),
    n.ouvirMinhasPresencas(acesso.professorId, l => { fontes.pedidos = l; montar(); }, err => console.error(err)),
    // Regra nova pode não estar publicada ainda: sem ela, só não aparece o "enviado".
    n.ouvirMeusEventos(acesso.professorId, l => { e.meusEventos = l; onMudar(); }, err => console.error(err)),
    n.ouvirMinhasParticipacoes(acesso.professorId, l => { e.participacoes = l; onMudar(); }, err => console.error(err))
  ];
  e.remontar = montar;
  e.parar = () => paradas.forEach(f => f());
  return e;
}

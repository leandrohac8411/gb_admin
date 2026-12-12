// Ficha do aluno (painel logado): cartão "Portal do aluno" para liberar ou tirar o acesso ao /aluno.
// Só muda aluno.emailPortal e salva; o espelho (js/logica/portal-sincronia.js) grava ou apaga o acesso.
import { esc, perguntar, toast } from "../ui/util.js";
import { loginDoAluno, emailValido, PORTAL_PUBLICADO } from "../logica/portal.js";

const ENDERECO = PORTAL_PUBLICADO.replace(/^https?:\/\//, "");
// E-mail que o banco recusou: já é aluno de outra academia do BJJ Core (não diz qual).
const EM_USO = "Esse e-mail já está em uso no BJJ Core. Peça outro e-mail ao aluno.";

// Pausa por atraso (3 semanas): o porquê para o admin; volta sozinho quando a mensalidade for paga.
const avisoPausa = m => (m ? `<p class="aviso">Acesso pausado: a mensalidade que venceu em ${m.vencimento.split("-").reverse().join("/")} passou de 3 semanas de atraso. Volta sozinho quando for paga.</p>` : "");

export function cartaoPortal(a, emailEmUso = false, pausa = null) {
  // Criança: entra pelo login da família (e-mail do responsável, editado no cadastro).
  if (a.categoria === "kids") {
    const e = loginDoAluno(a);
    return `<div class="card portal-cartao"><div class="card-cab"><div><h3>Portal do aluno</h3>
      <small>${e ? `Entra pelo login da família: <b>${esc(e)}</b>. O responsável troca de perfil tocando na foto, no portal.${a.status === "ativo" ? "" : " · fora do portal enquanto a matrícula estiver trancada"}`
        : "Sem acesso: cadastre o e-mail do responsável (Editar) para a família acompanhar e fazer o check-in."}</small></div></div>
      ${e && emailEmUso ? `<p class="aviso">${EM_USO}</p>` : ""}${e ? avisoPausa(pausa) : ""}</div>`;
  }
  const email = a.emailPortal || "";
  return `<div class="card portal-cartao"><div class="card-cab"><div><h3>Portal do aluno</h3>
      <small>${email ? `Acesso liberado para <b>${esc(email)}</b>${a.status === "ativo" ? "" : " · suspenso enquanto a matrícula estiver trancada"}` : `O aluno vê as aulas, as fotos e escreve o diário dele em ${ENDERECO}.`}</small></div></div>
    ${email && emailEmUso ? `<p class="aviso">${EM_USO}</p>` : ""}${email ? avisoPausa(pausa) : ""}
    ${email ? '<button class="btn sec peq" id="portal-tirar">Tirar acesso</button>'
      : `<form class="portal-liberar" novalidate><input class="input" type="email" id="portal-email" placeholder="E-mail do aluno" autocomplete="off" value="">
        <button class="btn peq">Liberar acesso</button></form><p class="aviso" id="portal-erro" hidden></p>`}</div>`;
}

export function ligarCartaoPortal(el, store, a, ctx) {
  const form = el.querySelector(".portal-liberar");
  if (form) form.onsubmit = e => {
    e.preventDefault();
    const email = emailValido(el.querySelector("#portal-email").value), erro = el.querySelector("#portal-erro");
    const mostrar = msg => { erro.textContent = msg; erro.hidden = false; };
    if (!email) return mostrar("Confira o e-mail.");
    const outro = store.dados.alunos.find(x => x !== a && x.emailPortal === email);
    if (outro) return mostrar(`Esse e-mail já está liberado para ${outro.nome}.`);
    a.emailPortal = email;
    if (store.salvar() === false) { delete a.emailPortal; return; }
    toast(`Acesso liberado. Peça para o aluno abrir ${ENDERECO} e tocar em Primeiro acesso.`);
    ctx.redesenhar();
    // Quando o espelho terminar: se o banco recusou o e-mail, a ficha mostra o aviso.
    store.espelhando?.then(() => { if (store.portal?.emailsEmUso?.().includes(email)) { toast(EM_USO); ctx.redesenhar(); } });
  };
  el.querySelector("#portal-tirar")?.addEventListener("click", async () => {
    if (!await perguntar("Tirar acesso ao portal?", `${a.nome} deixa de entrar no /aluno. O diário dele fica guardado e volta se o acesso for liberado de novo.`, "Tirar acesso", "Cancelar")) return;
    const antes = a.emailPortal;
    delete a.emailPortal;
    if (store.salvar() === false) { a.emailPortal = antes; return; }
    toast("Acesso ao portal retirado");
    ctx.redesenhar();
  });
}

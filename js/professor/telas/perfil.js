// Perfil do professor, como o do aluno: foto, faixa e graus, categorias de idade e peso, medalhas,
// programas, aulas, ganhos, eventos e os dados pessoais do cadastro. Tudo vem da academia (Professores).
import { esc, iniciais, perguntar, fotoSegura, numero, nomeMes, abrirFolha } from "../../aluno/ui/util.js";
import { faixaSVG, NOMES, corDaFaixa } from "../../aluno/ui/faixa.js";
import { categoriaIdade, categoriaPeso } from "../../aluno/logica/categorias.js";
import { hojeISO } from "../../logica/datas.js";

const EMOJI = { ouro: "🥇", prata: "🥈", bronze: "🥉" };
const NOME_MEDALHA = { ouro: "Ouro", prata: "Prata", bronze: "Bronze" };
const reais = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = iso => String(iso || "").split("-").reverse().join("/");

// A foto só é buscada uma vez por sessão (a tela redesenha quando os dados chegam).
let fotoGuardada;
const fotoHTML = (foto, nome) => (foto ? `<img src="${foto}" alt="" class="pp-foto-img">` : `<span class="ini">${esc(iniciais(nome))}</span>`);

export default {
  menu: "perfil",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado, hoje = hojeISO();
    const p = e.espelho?.perfil || {}, progs = e.eu.programas || [];
    const cor = corDaFaixa(p.faixa || "preta"), graus = Number(p.graus) || 0;
    const [ay, am] = String(p.faixaDesde || "").split("-").map(Number);
    const ci = categoriaIdade(p.nascimento, hoje), cp = p.peso ? categoriaPeso(p.peso, p.sexo) : null;
    const medalhas = (p.medalhas || []).filter(m => EMOJI[m?.medalha]);
    const mes = (e.espelho?.pagamentos || [])[0];
    const eventos = (e.equipe?.eventos || []).length;
    el.innerHTML = `<div class="pf"><div class="logo pf-logo" role="img" aria-label="Academia"></div>
        <div class="foto" id="pp-foto">${fotoHTML(fotoGuardada, e.eu.nome)}</div>
        <h3>Prof. ${esc(e.eu.nome)}</h3><small class="muted">${esc(e.academia?.nome || "")}</small></div>
      <div class="beltwrap">${faixaSVG(graus, { cor })}<div class="lbl"><span>Faixa ${NOMES[cor]}${ay && am ? ` desde ${nomeMes(am).slice(0, 3)}/${ay}` : ""}</span><span>${graus} ${graus === 1 ? "grau" : "graus"}</span></div></div>
      <div class="cats">
        <button class="cat" id="catIdade"><small>Categoria de idade</small><b>${ci ? ci.nome : "—"}</b><span>${ci ? `${ci.idadeNoAno} anos no ano` : p.nascimento ? "abaixo de 16 anos" : "sem nascimento no cadastro"}</span></button>
        <button class="cat" id="catPeso"><small>Categoria de peso</small><b>${cp ? cp.nome : "—"}</b><span>${cp ? `${numero(p.peso)} kg${cp.limite ? " · até " + numero(cp.limite) : ""}` : !p.sexo ? "sem sexo no cadastro" : "sem peso no cadastro"}</span></button>
      </div>
      ${medalhas.length ? `<section class="card medalhas"><div class="med-cab"><b>Medalhas</b><span>${["ouro", "prata", "bronze"].map(m => `${EMOJI[m]} ${medalhas.filter(x => x.medalha === m).length}`).join(" · ")}</span></div>
        ${medalhas.map(m => `<div class="med-linha"><span class="med-ic" aria-hidden="true">${EMOJI[m.medalha]}</span><div><b>${esc(NOME_MEDALHA[m.medalha])} · ${esc(m.titulo)}</b><small>${esc(dataBR(m.data))}${m.categoria ? ` · ${esc(m.categoria)}` : ""}</small></div></div>`).join("")}</section>` : ""}
      <div class="card kv">
        <div><span>Peso</span><span class="step"><b>${p.peso ? numero(p.peso) + " kg" : "—"}</b></span></div>
        <div><span>Programas</span><span class="step"><b>${progs.length ? progs.map(x => `<span class="pp-prog ${x === "Kids" ? "kids" : ""}">${esc(x)}</span>`).join(" ") : "—"}</b></span></div>
        <div><span>Aulas nos próximos 28 dias</span><span class="step"><b>${e.minhasAulas.length}</b></span></div>
        <a class="kv-link" href="#ganhos"><span>Ganhos${mes ? ` <small class="muted">${reais(mes.total)} no mês</small>` : ""}</span><b>›</b></a>
        <a class="kv-link" href="#eventos"><span>Eventos da academia</span>${eventos ? `<span class="pg-selo">${eventos} próximo${eventos === 1 ? "" : "s"}</span>` : ""}<b>›</b></a>
        <button id="dados"><span>Dados pessoais</span><b>›</b></button>
      </div>
      <p class="muted" style="font-size:12.5px;text-align:center;margin:0">Faixa, graus e dados pessoais são cadastrados pela academia em Professores.</p>
      <button class="btn sair" id="sair"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M21 12H10M17 8l4 4-4 4"/></svg><span>Sair da conta</span></button>`;
    if (fotoGuardada === undefined && ctx.nuvem.minhaFoto) {
      fotoGuardada = null;
      ctx.nuvem.minhaFoto(e.eu.id).then(m => { fotoGuardada = fotoSegura(m) || null; const f = el.querySelector("#pp-foto"); if (f) f.outerHTML = `<div class="foto" id="pp-foto">${fotoHTML(fotoGuardada, e.eu.nome)}</div>`; })
        .catch(err => console.error(err));
    }
    // Dados pessoais do cadastro na academia: aqui só para ver.
    const abrirDados = () => abrirFolha((folha, fechar) => {
      const linha = (rotulo, valor) => `<div class="field"><label>${esc(rotulo)}</label><input class="input" value="${esc(valor || "—")}" readonly></div>`;
      folha.innerHTML = `<h3>Dados pessoais</h3>
        ${linha("Nome", e.eu.nome)}${linha("Nascimento", dataBR(p.nascimento))}
        ${linha("Sexo", p.sexo === "M" ? "Masculino" : p.sexo === "F" ? "Feminino" : "")}${linha("Peso", p.peso ? `${numero(p.peso)} kg` : "")}
        ${linha("Telefone", p.telefone)}${linha("E-mail", e.email)}
        <p class="muted" style="font-size:12.5px;margin:0">Esses dados vêm do seu cadastro na academia. Para corrigir, fale com a recepção.</p>
        <button class="btn ghost" id="fechar">Fechar</button>`;
      folha.querySelector("#fechar").onclick = fechar;
    });
    el.querySelector("#dados").onclick = abrirDados;
    el.querySelector("#catIdade").onclick = abrirDados;
    el.querySelector("#catPeso").onclick = abrirDados;
    el.querySelector("#sair").onclick = async () => { if (await perguntar("Sair do portal?", "Para entrar de novo, use seu e-mail e senha.", "Sair", "Cancelar")) ctx.nuvem.sair(); };
  }
};

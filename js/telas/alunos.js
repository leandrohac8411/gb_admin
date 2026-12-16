// Alunos: abas Adultos | Kids, busca, filtros, tabela (cartões no celular), cadastro e exportação CSV.
import { problemaNaFoto } from "../logica/cadastro-rosto.js";
import { botaoCamera, ligarCameras } from "../ui/camera.js";
import { esc, abrirFolha, toast, dataLonga } from "../ui/util.js";
import { normalizar, csv } from "../ui/util-admin.js";
import { botaoWhats } from "../ui/whats.js";
import { mensagemDeCobranca } from "../logica/modelos.js";
import { faixasDe, nomeFaixa, CORES_FAIXA, grausMax, corBase } from "../ui/faixa.js";
import { hojeISO, somarDias, dataValida } from "../logica/datas.js";
import { inadimplentes } from "../logica/financeiro.js";
import { idadeEm, corrigirFaixa, datasDaGraduacao, corrigirDatasGraduacao } from "../logica/graduacao.js";
import { irmaos, valorComDesconto } from "../logica/familia.js";
import { telefoneValido, valorDoAluno, outroContato } from "../logica/regras-cadastro.js";
import { problemaNoEmail, emailValido } from "../logica/portal.js";
import { limiteDoStore } from "../logica/academia.js";
import { cpfValido, formatarCpf } from "../logica/documentos-br.js";
import { problemaNoContratante, problemaNoEmailResponsavel } from "../logica/contratante.js";
import { icone } from "../menu.js";
import { cabecalho, pessoa, faixaCelula, PILL_STATUS, aba, definirAba, daAba, abasCategoria, ligarAbas, anosTexto, chipsVencimento, ligarChipsVencimento } from "./comum.js";
import { presencasQueContam } from "../logica/aula-livre.js";
import { taxaDeMatricula, valorDaTaxa } from "../logica/taxa-matricula.js";

const estado = { busca: "", status: "Todos", faixa: null };

export function aulas30(alunoId, checkins, hoje) {
  const desde = somarDias(hoje, -30);
  return checkins.filter(c => c.alunoId === alunoId && c.data > desde && c.data <= hoje).length;
}

// Folha de cadastro/edição. aluno = null cria um novo (na categoria da aba aberta, ou inicial.categoria).
// Tira as chaves opcionais vazias (o responsável sem e-mail/CPF/endereço não grava "").
const semVazios = (o, chaves) => { for (const k of chaves) if (!o[k]) delete o[k]; return o; };

export function abrirFormAluno(store, aluno, aoSalvar, inicial = {}) {
  const hoje = hojeISO(), novo = !aluno;
  // Plano da academia (BJJ Core): no limite de alunos ativos, não cadastra aluno novo.
  const lim = novo ? limiteDoStore(store) : null;
  if (lim?.nivel === "cheio") { toast(lim.texto); return; }
  const categoria = aluno?.categoria || inicial.categoria || aba(), kids = categoria === "kids";
  const planos = store.dados.planos.filter(p => (p.ativo || p.id === aluno?.plano) && (p.id === "Kids") === kids);
  const a = aluno || { sexo: "M", faixa: "branca", graus: 0, plano: planos[0]?.id, autorizaImagem: true, ...inicial };
  const r = a.responsavel || {};
  const sel = (id, nome, lista, atual) => `<select class="input" id="${id}" name="${nome}">${lista.map(([v, t]) => `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>${novo ? (kids ? "Nova criança" : "Novo aluno") : "Editar aluno"} ${kids ? '<span class="tag kids">Kids</span>' : ""}</h3>
      <form class="campos" novalidate>
        <div class="field cheio"><label for="f-nome">Nome completo${kids ? " da criança" : ""}</label><input class="input" id="f-nome" name="nome" value="${esc(a.nome || "")}" autocomplete="off"></div>
        <div class="field"><label for="f-sexo">Sexo</label>${sel("f-sexo", "sexo", [["M", "Masculino"], ["F", "Feminino"]], a.sexo)}</div>
        <div class="field"><label for="f-nasc">Nascimento</label><input class="input" type="date" id="f-nasc" name="nascimento" value="${esc(a.nascimento || "")}" max="${hoje}"></div>
        <div class="field"><label for="f-peso">Peso (kg)</label><input class="input" type="number" inputmode="decimal" step="0.1" min="${kids ? 10 : 20}" max="250" id="f-peso" name="peso" value="${esc(a.peso ?? "")}"></div>
        ${kids ? "" : `<div class="field"><label for="f-tel">Telefone</label><input class="input" id="f-tel" name="telefone" value="${esc(a.telefone || "")}" inputmode="tel"></div>
        <div class="field cheio"><label for="f-email">E-mail <small class="muted">(é o login dele no portal do aluno)</small></label><input class="input" type="email" id="f-email" name="email" value="${esc(a.emailPortal || "")}" autocomplete="off" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${novo ? "Obrigatório" : "Opcional"}"></div>
        <div class="field"><label for="f-cpf">CPF <small class="muted">(para o contrato)</small></label><input class="input" id="f-cpf" name="cpf" value="${esc(formatarCpf(a.cpf || ""))}" inputmode="numeric" autocomplete="off" placeholder="${novo ? "Obrigatório" : "Opcional"}"></div>
        <div class="field cheio"><label for="f-end">Endereço completo</label><input class="input" id="f-end" name="endereco" value="${esc(a.endereco || "")}" autocomplete="off" placeholder="Rua ou quadra, número, bairro, cidade/UF, CEP"></div>`}
        <div class="field"><label for="f-faixa">Faixa</label>${sel("f-faixa", "faixa", faixasDe(categoria).map(f => [f, nomeFaixa(f)]), a.faixa)}</div>
        <div class="field"><label for="f-graus">Graus</label>${sel("f-graus", "graus", opcoesGraus(a.faixa || faixasDe(categoria)[0], kids), String(a.graus))}</div>
        <div class="field"><label for="f-dfaixa">Recebeu a faixa em</label><input class="input" type="date" id="f-dfaixa" name="desdeFaixa" value="${novo ? "" : esc(a.desdeFaixa || "")}" max="${hoje}"></div>
        <div class="field" id="f-dgrau-campo"${Number(a.graus) > 0 ? "" : " hidden"}><label for="f-dgrau">Recebeu o último grau em</label><input class="input" type="date" id="f-dgrau" name="ultimaGraduacao" value="${novo || !(Number(a.graus) > 0) ? "" : esc(a.ultimaGraduacao || "")}" max="${hoje}"></div>
        <div class="field cheio"><label for="f-aant">${kids ? "Aulas desde o último grau, antes do sistema" : "Aulas nesta faixa antes do sistema"} <small class="muted">opcional</small></label><input class="input" type="number" inputmode="numeric" min="0" max="999" step="1" id="f-aant" name="aulasAnteriores" value="${a.aulasAnteriores ? esc(String(a.aulasAnteriores)) : ""}" placeholder="0"></div>
        <small class="muted cheio" style="margin-top:-6px">${novo ? "Para quem já treinava: com as datas e as aulas, a contagem das Graduações continua de onde parou. Em branco, conta a partir de hoje." : "Faixa, graus e datas aqui são para corrigir o cadastro. Graduação de verdade é em Graduações."}</small>
        <div class="field"><label for="f-plano">Plano</label>${sel("f-plano", "plano", planos.map(p => [p.id, `${p.nome} · R$ ${p.valor}`]), a.plano)}</div>
        <div class="field"><label for="f-valor">Valor combinado (R$) <small class="muted">opcional</small></label><input class="input" type="text" inputmode="decimal" id="f-valor" name="valorAluno" value="${a.valorCombinado ? esc(String(a.valor).replace(".", ",")) : ""}" placeholder="Vazio = valor do plano"></div>
        <small class="muted cheio" style="margin-top:-6px">Para um valor diferente só deste aluno (ex.: família toda com desconto, de R$ 220 por R$ 170 cada). Reajuste do plano não muda esse valor.</small>
        <div class="field cheio"><label>Vencimento</label>${chipsVencimento("f-venc", "vencimentoDia", a.vencimentoDia || store.dados.config.vencimentoPadrao || 10)}</div>
        ${novo ? `<label class="check cheio"><input type="checkbox" id="f-taxa" name="cobrarTaxa"> Cobrar taxa de matrícula</label>
        <div class="field" id="f-taxa-campo" hidden><label for="f-taxa-valor">Valor da taxa (R$)</label><input class="input" type="text" inputmode="decimal" id="f-taxa-valor" name="taxaValor" value="${store.dados.config.taxaMatricula ? esc(String(store.dados.config.taxaMatricula).replace(".", ",")) : ""}" placeholder="Ex.: 150,00"></div>` : ""}
        ${kids ? `<div class="secao">Responsável</div>
        <div class="field"><label for="f-rnome">Nome do responsável</label><input class="input" id="f-rnome" name="rnome" value="${esc(r.nome || "")}" autocomplete="off"></div>
        <div class="field"><label for="f-rpar">Parentesco</label>${sel("f-rpar", "rparentesco", ["mãe", "pai", "avó", "avô", "tia", "tio", "outro"].map(x => [x, x[0].toUpperCase() + x.slice(1)]), r.parentesco || "mãe")}</div>
        <div class="field"><label for="f-rtel">Telefone do responsável</label><input class="input" id="f-rtel" name="rtelefone" value="${esc(r.telefone || "")}" inputmode="tel"></div>
        <div class="field cheio"><label for="f-remail">E-mail do responsável <small class="muted">(é o login da família no portal)</small></label><input class="input" type="email" id="f-remail" name="remail" value="${esc(r.email || "")}" autocomplete="off" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${novo ? "Obrigatório" : "Opcional"}"></div>
        <div class="field"><label for="f-rcpf">CPF do responsável</label><input class="input" id="f-rcpf" name="rcpf" value="${esc(formatarCpf(r.cpf || ""))}" inputmode="numeric" autocomplete="off" placeholder="${novo ? "Obrigatório" : "Opcional"}"></div>
        <div class="field cheio"><label for="f-rend">Endereço do responsável</label><input class="input" id="f-rend" name="rendereco" value="${esc(r.endereco || "")}" autocomplete="off" placeholder="Rua ou quadra, número, bairro, cidade/UF, CEP"></div>
        <div class="field"><label for="f-rbusca">Quem pode buscar</label><input class="input" id="f-rbusca" name="rbuscam" value="${esc(r.buscam || "")}" placeholder="Ex.: pai, mãe e avó"></div>
        <div class="secao">Outro contato <small class="muted">(opcional, se não conseguir falar com o responsável)</small></div>
        <div class="field"><label for="f-cnome">Nome</label><input class="input" id="f-cnome" name="cnome" value="${esc(a.outroContato?.nome || "")}" autocomplete="off"></div>
        <div class="field"><label for="f-cpar">Parentesco</label>${sel("f-cpar", "cparentesco", ["mãe", "pai", "avó", "avô", "tia", "tio", "outro"].map(x => [x, x[0].toUpperCase() + x.slice(1)]), a.outroContato?.parentesco || "pai")}</div>
        <div class="field"><label for="f-ctel">Telefone</label><input class="input" id="f-ctel" name="ctelefone" value="${esc(a.outroContato?.telefone || "")}" inputmode="tel"></div>
        <div class="secao">Saúde e autorizações</div>
        <div class="field cheio"><label for="f-saude">Alergias e observações</label><input class="input" id="f-saude" name="saude" value="${esc(a.saude || "")}" placeholder="Ex.: alergia a amendoim"></div>
        <label class="check cheio"><input type="checkbox" name="autorizaImagem"${a.autorizaImagem ? " checked" : ""}> Autoriza uso de imagem em fotos e vídeos da academia</label>` : ""}
        ${novo && store.modo === "painel" ? `<div class="field cheio" id="f-foto-campo"><span class="rotulo">Foto do rosto (opcional)</span>
          <div class="foto-escolha">
            <span class="rosto-mini vazio-mini" id="f-foto-previa" aria-hidden="true">${icone("alunos")}</span>
            <div class="cresce"><b id="f-foto-nome">Nenhuma foto escolhida</b><small class="muted">De frente, só a pessoa. Depois de salvar, pede a autorização.</small></div>
            <div class="foto-botoes"><label class="btn sec peq" for="f-foto" id="f-foto-btn">Escolher foto</label>${botaoCamera("f-foto")}</div>
            <input type="file" accept="image/*" id="f-foto" hidden>
          </div></div>` : ""}
        <p class="aviso cheio" id="f-erro" hidden></p>
        <div class="acoes cheio"><button type="button" class="btn ghost" id="f-cancelar">Cancelar</button><button class="btn" type="submit">${novo ? "Cadastrar" : "Salvar"}</button></div>
      </form>`;
    const form = el.querySelector("form"), erro = el.querySelector("#f-erro");
    el.querySelector("#f-cancelar").onclick = fechar;
    ligarChipsVencimento(el, "f-venc");
    // Taxa de matrícula: marcada, pede o valor; desmarcada, nada é cobrado.
    el.querySelector("#f-taxa")?.addEventListener("change", () => { el.querySelector("#f-taxa-campo").hidden = !el.querySelector("#f-taxa").checked; if (!el.querySelector("#f-taxa-campo").hidden) el.querySelector("#f-taxa-valor").focus(); });
    // Graus que a faixa escolhida comporta (adulto 4; kids GBK 5 ou 11).
    el.querySelector("#f-faixa")?.addEventListener("change", ev => {
      const g = el.querySelector("#f-graus"), atual = Number(g.value) || 0, lista = opcoesGraus(ev.target.value, kids);
      g.innerHTML = lista.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
      g.value = String(Math.min(atual, lista.length - 1));
      mostrarGrau();
    });
    // A data do último grau só aparece quando há grau; sem grau, vale a data da faixa.
    const mostrarGrau = () => { el.querySelector("#f-dgrau-campo").hidden = !(Number(el.querySelector("#f-graus").value) > 0); };
    el.querySelector("#f-graus")?.addEventListener("change", mostrarGrau);
    el.querySelector("#f-nome").focus();
    const foto = el.querySelector("#f-foto");
    ligarCameras(el);
    // Mostra a foto escolhida em miniatura (só na tela; quem grava é o cadastro do rosto).
    let urlPrevia = null;
    if (foto) foto.onchange = () => {
      const arq = foto.files?.[0], previa = el.querySelector("#f-foto-previa");
      if (urlPrevia) URL.revokeObjectURL(urlPrevia);
      urlPrevia = arq && /^image\//.test(arq.type) ? URL.createObjectURL(arq) : null;
      previa.innerHTML = urlPrevia ? `<img src="${urlPrevia}" alt="">` : icone("alunos");
      previa.classList.toggle("vazio-mini", !urlPrevia);
      el.querySelector("#f-foto-nome").textContent = arq ? "Foto escolhida" : "Nenhuma foto escolhida";
      el.querySelector("#f-foto-btn").textContent = arq ? "Trocar foto" : "Escolher foto";
    };
    form.onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const nome = f.nome.trim().replace(/\s+/g, " ");
      const idade = f.nascimento && dataValida(f.nascimento) ? idadeEm(f.nascimento, hoje) : null;
      const grad = datasDaGraduacao(f, f.graus, hoje, novo ? {} : { desdeFaixa: aluno.desdeFaixa, ultimaGraduacao: aluno.ultimaGraduacao });
      const falha = nome.length < 3 ? "Escreva o nome completo."
        : f.nascimento && (!dataValida(f.nascimento) || f.nascimento > hoje) ? "Data de nascimento inválida."
        : kids && !f.nascimento ? "Informe a data de nascimento da criança."
        : kids && novo && (idade < 3 || idade > 17) ? "Kids é para crianças de 3 a 17 anos."
        : f.peso && !(Number(f.peso) >= (kids ? 10 : 20) && Number(f.peso) <= 250) ? "Peso fora do esperado."
        : kids && (f.rnome || "").trim().length < 3 ? "Escreva o nome do responsável."
        : kids && (f.rtelefone || "").replace(/\D/g, "").length < 8 ? "Informe o telefone do responsável."
        : !telefoneValido(kids ? f.rtelefone : f.telefone) ? "Confira o telefone: só números, com DDD (8 a 13 dígitos)."
        : kids && !telefoneValido(f.ctelefone) ? "Confira o telefone do outro contato: só números, com DDD (8 a 13 dígitos)."
        : kids && problemaNoEmailResponsavel(f.remail, { novo }) ? problemaNoEmailResponsavel(f.remail, { novo })
        : problemaNoContratante(kids ? { cpf: f.rcpf, endereco: f.rendereco } : { cpf: f.cpf, endereco: f.endereco }, { novo }) ? problemaNoContratante(kids ? { cpf: f.rcpf, endereco: f.rendereco } : { cpf: f.cpf, endereco: f.endereco }, { novo })
        : !kids && problemaNoEmail(f.email, aluno?.id || null, store.dados.alunos, { obrigatorio: novo }) ? problemaNoEmail(f.email, aluno?.id || null, store.dados.alunos, { obrigatorio: novo })
        : f.cobrarTaxa && !valorDaTaxa(f.taxaValor) ? "Informe o valor da taxa de matrícula (ex.: 150,00)."
        : grad.erro ? grad.erro
        : foto ? problemaNaFoto(foto.files?.[0]) : "";
      if (falha) { erro.textContent = falha; erro.hidden = false; return; }
      const valorPlano = !novo && aluno.plano === f.plano && !aluno.valorCombinado ? aluno.valor : (planos.find(p => p.id === f.plano)?.valor ?? 0);
      const vAluno = valorDoAluno(f.valorAluno, valorPlano);
      if (!vAluno) { erro.textContent = "Confira o valor combinado: entre R$ 0,01 e R$ 100.000, com até 2 casas para os centavos."; erro.hidden = false; return; }
      const campos = { nome, sexo: f.sexo, nascimento: f.nascimento || "", peso: f.peso ? Number(f.peso) : null, plano: f.plano,
        valor: vAluno.valor, valorCombinado: vAluno.combinado, vencimentoDia: Number(f.vencimentoDia) || store.dados.config.vencimentoPadrao || 10 };
      // Criança: outro contato para emergência; vazio numa edição apaga.
      const contato = kids ? outroContato(f) : null;
      if (contato) campos.outroContato = contato; else if (aluno) delete aluno.outroContato;
      if (kids) Object.assign(campos, {
        telefone: f.rtelefone.trim(), saude: f.saude.trim(), autorizaImagem: !!f.autorizaImagem,
        responsavel: semVazios({ nome: f.rnome.trim(), parentesco: f.rparentesco, telefone: f.rtelefone.trim(), buscam: f.rbuscam.trim(),
          email: emailValido(f.remail), cpf: cpfValido(f.rcpf), endereco: (f.rendereco || "").trim() }, ["email", "cpf", "endereco"])
      });
      else {
        campos.telefone = (f.telefone || "").trim();
        // E-mail = login no portal do aluno: preenchido, o acesso é liberado (o espelho grava acessos/{email}).
        const email = emailValido(f.email);
        if (email) campos.emailPortal = email; else if (aluno) delete aluno.emailPortal;
        // Contrato: CPF (só dígitos) e endereço do próprio aluno; vazio numa edição apaga.
        const cpf = cpfValido(f.cpf), endereco = (f.endereco || "").trim();
        if (cpf) campos.cpf = cpf; else if (aluno) delete aluno.cpf;
        if (endereco) campos.endereco = endereco; else if (aluno) delete aluno.endereco;
      }
      const d = store.dados;
      let alvo = aluno;
      if (novo) {
        const graus = Number(f.graus) || 0;
        alvo = { id: store.novoId(kids ? "k" : "a"), categoria, ...campos, faixa: f.faixa, graus, desde: hoje, desdeFaixa: grad.desdeFaixa, ultimaGraduacao: grad.ultimaGraduacao, status: "ativo" };
        if (grad.aulasAnteriores) alvo.aulasAnteriores = grad.aulasAnteriores;
        // No painel logado todo aluno novo é real (vai para o banco); a etiqueta "Real" o separa dos de exemplo.
        if (store.modo === "painel") alvo.real = true;
        const manos = irmaos(alvo, d.alunos);
        if (manos.length && !alvo.valorCombinado) { alvo.valor = valorComDesconto(alvo.valor, manos.length, d.config.descontoIrmaos ?? 10); toast(`Irmão de ${manos.map(x => x.nome.split(" ")[0]).join(", ")}: desconto de ${d.config.descontoIrmaos ?? 10}%`); }
        d.alunos.unshift(alvo);
        if (f.faixa !== "branca" || graus) d.graduacoes.push({ alunoId: alvo.id, data: grad.ultimaGraduacao, faixa: f.faixa, graus });
        const comp = hoje.slice(0, 7), dv = String(alvo.vencimentoDia).padStart(2, "0"), venc = `${comp}-${dv}` < hoje ? hoje : `${comp}-${dv}`;
        d.mensalidades.push({ id: store.novoId("m"), alunoId: alvo.id, competencia: comp, vencimento: venc, valor: alvo.valor, pagoEm: null, forma: null });
        if (f.cobrarTaxa) d.mensalidades.push(taxaDeMatricula({ id: store.novoId("m"), alunoId: alvo.id, hojeISO: hoje, valor: valorDaTaxa(f.taxaValor) }));
        const numero = `CTR-${hoje.slice(0, 4)}-${String(100 + d.contratos.length).padStart(3, "0")}`;
        d.contratos.push({ id: store.novoId("ct"), numero, alunoId: alvo.id, modeloId: d.modelosDoc.some(m => m.id === "contrato-padrao") ? "contrato-padrao" : "doc1", emissao: hoje, status: "pendente" });
      } else {
        Object.assign(alvo, campos);
        corrigirFaixa(d, alvo, f.faixa, f.graus, hoje);
        corrigirDatasGraduacao(d, alvo, grad);
      }
      const arqFoto = novo ? foto?.files?.[0] : null;
      store.salvar();
      fechar();
      toast(novo ? `${nome.split(" ")[0]} cadastrado!` : "Dados salvos");
      aoSalvar?.(alvo);
      // Rosto só depois do aluno gravado: as regras do banco exigem que o aluno exista.
      if (arqFoto) Promise.resolve(store.gravando).then(ok => ok !== false && import("./rosto.js").then(m => m.cadastrarFotoRosto(store, alvo, arqFoto)));
    };
  });
}

const opcoesGraus = (faixa, kids) => Array.from({ length: grausMax(faixa, kids) + 1 }, (_, g) => [String(g), String(g)]);

export default {
  titulo: "Alunos",
  montar(el, params, ctx) {
    if (params[0] === "busca") {
      // Veio da busca do topo: procura nas duas abas e abre a que tem resultado.
      const q = normalizar(params[1] || ""), acha = c => ctx.store.dados.alunos.some(a => (a.categoria || "adulto") === c && (normalizar(a.nome).includes(q) || normalizar(a.responsavel?.nome).includes(q)));
      Object.assign(estado, { busca: params[1] || "", status: "Todos", faixa: null });
      if (!acha(aba()) && acha(aba() === "kids" ? "adulto" : "kids")) definirAba(aba() === "kids" ? "adulto" : "kids");
      history.replaceState(null, "", "#alunos");
    }
    const { store } = ctx, hoje = hojeISO(), kids = aba() === "kids";
    // Kids: o filtro é pela cor (cinza, amarela...), não pelas 13 faixas com ponta; cabe numa barra só.
    const faixas = kids ? [...new Set(faixasDe("kids").map(corBase))] : faixasDe(aba());
    if (estado.faixa && !faixas.includes(estado.faixa)) estado.faixa = null;
    const lim = limiteDoStore(store);
    el.innerHTML = cabecalho("Alunos", "Matrículas, faixas e frequência.",
      `<button class="btn sec" id="exportar">${icone("documentos")}Exportar CSV</button><button class="btn" id="novo"${lim?.nivel === "cheio" ? ` disabled title="${esc(lim.texto)}"` : ""}>${icone("prospects")}${kids ? "Nova criança" : "Novo aluno"}</button>`) +
      (lim && lim.nivel !== "ok" ? `<div class="aviso-plano ${lim.nivel}">${esc(lim.texto)}</div>` : "") +
      abasCategoria(store.dados) +
      `<div class="card"><div class="filtros" style="margin-bottom:12px">
        <label class="busca">${icone("alunos")}<input id="busca" type="search" placeholder="${kids ? "Buscar pela criança ou responsável" : "Buscar aluno pelo nome"}" value="${esc(estado.busca)}" aria-label="Buscar aluno"></label>
        <div class="chips seg" id="f-status">${["Todos", "Ativos", "Inadimplentes", "Trancados"].map(s => `<button class="chip${estado.status === s ? " on" : ""}" data-s="${s}">${s === "Inadimplentes" ? '<span class="longo">Inadimplentes</span><span class="curto">Em atraso</span>' : s}</button>`).join("")}</div>
      </div>
      <div class="chips seg" id="f-faixa" style="margin-bottom:6px">${faixas.map(f => `<button class="chip${estado.faixa === f ? " on" : ""}" data-f="${f}"><span class="bolinha" style="background:${CORES_FAIXA[f]}"></span>${nomeFaixa(f)}</button>`).join("")}</div>
      <div id="lista"></div></div>`;

    const lista = el.querySelector("#lista");
    let visiveis = [];
    function desenharLista() {
      const d = store.dados, devendo = new Set(inadimplentes(d.mensalidades, d.alunos, hoje)), q = normalizar(estado.busca);
      const daCategoria = d.alunos.filter(daAba);
      visiveis = daCategoria.filter(a =>
        (!q || normalizar(a.nome).includes(q) || normalizar(a.responsavel?.nome).includes(q)) && (!estado.faixa || (kids ? corBase(a.faixa) : a.faixa) === estado.faixa) &&
        (estado.status === "Todos" || (estado.status === "Ativos" && a.status === "ativo") ||
          (estado.status === "Trancados" && a.status === "trancado") || (estado.status === "Inadimplentes" && devendo.has(a.id))))
        .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
      // Inadimplente: o WhatsApp já vem no nome, com o lembrete de pagamento escrito.
      const cobrar = a => { const m = mensagemDeCobranca(a, d, hoje); return botaoWhats(m.telefone, m.texto, "Cobrar"); };
      const sub = a => kids
        ? `${anosTexto(idadeEm(a.nascimento, hoje))} · resp.: ${esc(a.responsavel?.nome || "—")}${a.responsavel?.telefone ? " " + esc(a.responsavel.telefone) : ""}`
        : `${esc(a.plano)}${a.telefone ? " · " + esc(a.telefone) : ""}`;
      lista.innerHTML = `<p class="muted" style="font-size:12px;margin:8px 0">${visiveis.length} de ${daCategoria.length} ${kids ? "crianças" : "alunos"}</p>` + (visiveis.length
        ? `<table class="tabela resp"><thead><tr><th>${kids ? "Criança" : "Aluno"}</th><th>Faixa</th><th class="num">Aulas 30 dias</th><th>Desde</th><th>Status</th></tr></thead><tbody>` +
          visiveis.map(a => `<tr class="clica" data-id="${esc(a.id)}" tabindex="0"><td class="cheia">${pessoa(a, sub(a))}</td>
            <td>${faixaCelula(a)}</td><td class="num" data-l="Aulas 30d:">${aulas30(a.id, presencasQueContam(d), hoje)}</td>
            <td class="esconde-m">${dataLonga(a.desde)}</td><td class="al-status">${devendo.has(a.id) ? PILL_STATUS.inadimplente + cobrar(a) : PILL_STATUS[a.status]}</td></tr>`).join("") + `</tbody></table>`
        : `<div class="vazio">Nenhum${kids ? "a criança encontrada" : " aluno encontrado"} com esses filtros.</div>`);
      lista.querySelectorAll(".al-status .whats-btn").forEach(b => b.addEventListener("click", e => e.stopPropagation()));
      lista.querySelectorAll("tr[data-id]").forEach(tr => {
        const ir = () => ctx.ir(`aluno/${encodeURIComponent(tr.dataset.id)}`);
        tr.onclick = ir; tr.onkeydown = e => { if (e.key === "Enter") ir(); };
      });
    }
    ligarAbas(el, ctx, () => { estado.faixa = null; });
    el.querySelector("#busca").oninput = e => { estado.busca = e.target.value; desenharLista(); };
    el.querySelectorAll("#f-status [data-s]").forEach(b => b.onclick = () => {
      estado.status = b.dataset.s; el.querySelectorAll("#f-status .chip").forEach(c => c.classList.toggle("on", c === b)); desenharLista();
    });
    el.querySelectorAll("#f-faixa [data-f]").forEach(b => b.onclick = () => {
      estado.faixa = estado.faixa === b.dataset.f ? null : b.dataset.f;
      el.querySelectorAll("#f-faixa .chip").forEach(c => c.classList.toggle("on", c.dataset.f === estado.faixa)); desenharLista();
    });
    el.querySelector("#novo").onclick = () => abrirFormAluno(store, null, a => ctx.ir(`aluno/${a.id}`));
    el.querySelector("#exportar").onclick = () => {
      const cab = ["Nome", "Faixa", "Graus", "Plano", "Telefone", "Desde", "Status", "Aulas 30 dias", ...(kids ? ["Responsável", "Idade"] : [])];
      const linhas = [cab, ...visiveis.map(a => [a.nome, nomeFaixa(a.faixa), a.graus, a.plano, a.telefone, dataLonga(a.desde), a.status, aulas30(a.id, store.dados.checkins, hoje),
        ...(kids ? [a.responsavel?.nome || "", idadeEm(a.nascimento, hoje)] : [])])];
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([csv(linhas)], { type: "text/csv;charset=utf-8" }));
      link.download = `${kids ? "kids" : "alunos"}-gb-sobradinho-${hoje}.csv`;
      link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
    desenharLista();
    if (params[0] === "novo") { history.replaceState(null, "", "#alunos"); abrirFormAluno(store, null, a => ctx.ir(`aluno/${a.id}`)); }
  }
};

// Portal do aluno, lado do painel: depois de salvar e ao abrir, mantém o espelho (acessos, portal,
// portalGrade e portalAulas = quem participou de cada aula) e junta na lista de presença os check-ins que os alunos fizeram pelo celular.
// "nuvem" é o js/nuvem/portal.js (injetado para o teste usar um falso).
import { juntarPedidosBot } from "./bot-whatsapp.js";
import { juntarAvaliacoesKids } from "./avaliacao-professor.js";
import { atrasoQueBloqueia } from "./portal-financeiro.js";
import { espelhoAluno, espelhoGrade, espelhoAulas, mudancasEspelho, podeTerAcesso, acessosPorEmail, emailValido } from "./portal.js";
import { juntarCheckinsAluno } from "./portal-checkin.js";
import { professorDandoAula } from "./professor-aluno.js";
import { juntarInscricoesAluno } from "./portal-eventos.js";
import { juntarAvisosPagamento } from "./portal-financeiro.js";
import { somarDias } from "./datas.js";
import { espelhoAcessoProfessor, espelhoEquipe, espelhoProfessor, podeTerAcessoProfessor, juntarTrocas, juntarPresencasProfessor, juntarEventosProfessor, juntarParticipacaoProfessor } from "./portal-equipe.js";
import { juntarAvaliacoesAula } from "./feedback-aula.js";

// O acesso como o painel o calcula (mesma ordem de chaves), para comparar com o que veio do banco.
const acessoComparavel = a => {
  const o = { alunoId: a.alunoId, nome: a.nome, ativo: a.ativo, academiaId: a.academiaId };
  if (a.perfis) {
    o.perfis = Object.fromEntries(Object.keys(a.perfis).sort().map(k => [k, { nome: a.perfis[k]?.nome, kids: a.perfis[k]?.kids }]));
    o.kids = [...(a.kids || [])].sort();
  }
  return o;
};

export function criarSincroniaPortal({ store, nuvem, hoje, academiaId }) {
  const memoria = { acessos: new Map(), portal: new Map(), portalGrade: new Map(), portalAulas: new Map(), acessosEquipe: new Map(), portalEquipe: new Map(), portalProfessor: new Map() };
  // E-mails de aluno que o banco recusou (já são de outra academia do BJJ Core): não tenta de novo.
  const recusados = new Set();
  let excedentes = [];
  let fila = Promise.resolve();

  const calcular = () => {
    const d = store.dados, comAcesso = (d.alunos || []).filter(podeTerAcesso);
    // Família: um e-mail reúne o adulto e as crianças de quem ele é o responsável (até 8 perfis).
    // Mensalidade com 3 semanas de atraso: o perfil sai do portal até pagar.
    const familia = acessosPorEmail(d.alunos, academiaId, a => !!atrasoQueBloqueia(d, a, hoje));
    excedentes = familia.excedentes;
    const profs = (d.professores || []).filter(podeTerAcessoProfessor);
    return {
      acessos: familia.acessos,
      portal: new Map(comAcesso.map(a => [a.id, espelhoAluno(d, a, hoje)])),
      portalGrade: new Map([["atual", espelhoGrade(d, hoje)]]),
      portalAulas: espelhoAulas(d, hoje),
      // Portal do professor: a equipe (escala, grade, programas) para todos e o espelho de cada professor com e-mail.
      acessosEquipe: new Map(profs.map(p => [emailValido(p.email), espelhoAcessoProfessor(p, academiaId)])),
      portalEquipe: new Map([["atual", espelhoEquipe(d, hoje)]]),
      portalProfessor: new Map(profs.map(p => [p.id, espelhoProfessor(d, p, hoje)]))
    };
  };
  // Uma gravação por vez; a memória só muda depois que o banco confirmou.
  // Uma falha não trava as próximas: a memória não mudou, então a próxima vez tenta de novo.
  const sincronizar = () => (fila = fila.catch(() => {}).then(async () => {
    // Rostos ainda chegando: espera (a foto do aluno no portal vem deles). O painel chama de novo quando chegam.
    // Dados ainda da cópia do aparelho (pode estar incompleta): espera os do banco. Senão, quem "sumiu" da
    // cópia perdia o acesso ao portal.
    if (store.rostosProntos === false || store.dadosConfirmados === false) return;
    const novos = calcular();
    let falha = null;
    // Cada parte por si: uma recusada (regra ainda não publicada, por exemplo) não impede as outras.
    for (const colecao of ["acessos", "acessosEquipe", "portalGrade", "portal", "portalAulas", "portalEquipe", "portalProfessor"]) try {
      const m = mudancasEspelho(memoria[colecao], novos[colecao]);
      // Trava: apagar mais da metade dos acessos de uma vez é sinal de dados incompletos, não de gente saindo.
      if ((colecao === "acessos" || colecao === "acessosEquipe") && m.apagar.length > 1 && m.apagar.length * 2 > memoria[colecao].size) {
        console.warn(`Espelho: ${m.apagar.length} acessos sumiriam de uma vez em ${colecao}; nada foi apagado.`);
        m.apagar = [];
      }
      if (!m.gravar.length && !m.apagar.length) continue;
      if (colecao === "acessos" || colecao === "acessosEquipe") {
        // Um acesso por vez: a recusa de um (e-mail de outra academia) não impede os outros.
        if (m.apagar.length) await nuvem.gravarEspelho({ gravar: [], apagar: m.apagar }, colecao);
        const gravar = [];
        for (const [id, obj] of m.gravar) {
          if (recusados.has(id)) continue;
          try { await nuvem.gravarEspelho({ gravar: [[id, obj]], apagar: [] }, colecao); gravar.push([id, obj]); }
          catch (e) { if (e?.code !== "permission-denied") throw e; recusados.add(id); console.warn(`Portal: o banco recusou o acesso de ${id} (${colecao}).`); }
        }
        for (const [id, obj] of gravar) memoria[colecao].set(id, JSON.stringify(obj));
        for (const id of m.apagar) memoria[colecao].delete(id);
        continue;
      }
      await nuvem.gravarEspelho(m, colecao);
      for (const [id, obj] of m.gravar) memoria[colecao].set(id, JSON.stringify(obj));
      for (const id of m.apagar) memoria[colecao].delete(id);
    } catch (e) { falha ||= e; }
    if (falha) throw falha;
  }));

  // Inscrições em eventos pedidas pelo portal: entram na lista (ordem de chegada, respeitando as vagas)
  // e o pedido só é apagado depois que o banco confirmou. Uma junção por vez (o banco pode avisar de novo).
  let filaInscricoes = Promise.resolve();
  const juntarInscricoes = pedidos => (filaInscricoes = filaInscricoes.catch(() => {}).then(async () => {
    if (!pedidos?.length) return false;
    const r = juntarInscricoesAluno(store.dados.eventos || [], pedidos, { alunos: store.dados.alunos || [], hoje });
    const ok = !r.mudou || (store.salvar({ sistema: true }) !== false && (await store.gravando) !== false);
    if (ok) await nuvem.apagarInscricoesAluno(r.apagar);
    return r.mudou;
  }));

  // "Já paguei" do portal: marca a mensalidade (a recepção confere e dá baixa) e apaga o pedido depois de gravar.
  let filaAvisos = Promise.resolve();
  const juntarAvisos = pedidos => (filaAvisos = filaAvisos.catch(() => {}).then(async () => {
    if (!pedidos?.length) return false;
    const r = juntarAvisosPagamento(store.dados.mensalidades || [], pedidos);
    const ok = !r.mudou || (store.salvar({ sistema: true }) !== false && (await store.gravando) !== false);
    if (ok) await nuvem.apagarAvisosPagamento(r.apagar);
    return r.mudou;
  }));

  // Portal do professor: trocas de aula (valem na hora; o painel copia para a escala e o fechamento)
  // e presenças pela foto (entram nos check-ins, com os convidados). Uma junção por vez.
  let filaEquipe = Promise.resolve();
  const juntarEquipe = (tipo, pedidos) => (filaEquipe = filaEquipe.catch(() => {}).then(async () => {
    if (!pedidos?.length) return false;
    const r = tipo === "trocas" ? juntarTrocas(store.dados, pedidos, hoje)
      : tipo === "eventos" ? juntarEventosProfessor(store.dados, pedidos, p => store.novoId(p))
      : tipo === "participacao" ? juntarParticipacaoProfessor(store.dados, pedidos, hoje)
      : tipo === "avaliacao" ? juntarAvaliacoesAula(store.dados, pedidos, hoje)
      : juntarPresencasProfessor(store.dados, pedidos, p => store.novoId(p), hoje);
    const ok = !r.mudou || (store.salvar({ sistema: true }) !== false && (await store.gravando) !== false);
    if (ok && r.apagar.length) await (tipo === "trocas" ? nuvem.apagarTrocas(r.apagar) : tipo === "eventos" ? nuvem.apagarEventosProfessor(r.apagar) : tipo === "participacao" ? nuvem.apagarParticipacoesProfessor(r.apagar) : tipo === "avaliacao" ? nuvem.apagarAvaliacoesAula(r.apagar) : nuvem.apagarPresencasProfessor(r.apagar));
    return r.mudou;
  }));
  const ouvir = (fn, tipo, aoMudar) => (fn ? fn(lista => juntarEquipe(tipo, lista).then(mudou => { if (mudou) aoMudar?.(); }).catch(e => console.error(e))) : () => {});

  return {
    // Nomes que ficaram fora do portal (mais de 8 alunos no mesmo e-mail): o painel avisa.
    excedentes: () => excedentes,
    aposSalvar: sincronizar,
    ouvirTrocas: aoMudar => ouvir(nuvem.ouvirTrocas, "trocas", aoMudar),
    ouvirPresencasProfessor: aoMudar => ouvir(nuvem.ouvirPresencasProfessor, "presencas", aoMudar),
    ouvirEventosProfessor: aoMudar => ouvir(nuvem.ouvirEventosProfessor, "eventos", aoMudar),
    ouvirParticipacoesProfessor: aoMudar => ouvir(nuvem.ouvirParticipacoesProfessor, "participacao", aoMudar),
    ouvirAvaliacoesAula: aoMudar => ouvir(nuvem.ouvirAvaliacoesAula, "avaliacao", aoMudar),
    // Painel aberto: o "já paguei" aparece na hora no Financeiro. Devolve a função que para de ouvir.
    ouvirAvisosPagamento(aoMudar) {
      if (!nuvem.ouvirAvisosPagamento) return () => {};
      return nuvem.ouvirAvisosPagamento(lista => juntarAvisos(lista).then(mudou => { if (mudou) aoMudar?.(); }).catch(e => console.error(e)));
    },
    emailsEmUso: () => [...recusados],
    // Avaliação mensal dos kids pelo professor: entra na ficha (não apaga: o portal da família lê a mesma).
    // Bot do WhatsApp: o pedido de experimental vira prospect; o pedido só sai da caixa depois de gravar.
    ouvirPedidosBot(aoMudar) {
      if (!nuvem.ouvirPedidosBot) return () => {};
      let fila = Promise.resolve();
      return nuvem.ouvirPedidosBot(lista => (fila = fila.catch(() => {}).then(async () => {
        if (!lista?.length) return;
        const r = juntarPedidosBot(store.dados, lista, p => store.novoId(p), hoje);
        const ok = !r.mudou || (store.salvar({ sistema: true }) !== false && (await store.gravando) !== false);
        if (ok && r.apagar.length) await nuvem.apagarPedidosBot(r.apagar);
        if (r.mudou) aoMudar?.();
      })).catch(e => console.error(e)));
    },
    ouvirAvaliacoesKids(aoMudar) {
      if (!nuvem.ouvirAvaliacoesKids) return () => {};
      let fila = Promise.resolve();
      return nuvem.ouvirAvaliacoesKids(lista => (fila = fila.catch(() => {}).then(async () => {
        if (!juntarAvaliacoesKids(store.dados, lista).mudou) return;
        if (store.salvar({ sistema: true }) !== false && (await store.gravando) !== false) aoMudar?.();
      })).catch(e => console.error(e)));
    },
    // Painel aberto: recebe as inscrições na hora. Devolve a função que para de ouvir.
    ouvirInscricoes(aoMudar) {
      if (!nuvem.ouvirInscricoes) return () => {};
      return nuvem.ouvirInscricoes(lista => juntarInscricoes(lista).then(mudou => { if (mudou) aoMudar?.(); }).catch(e => console.error(e)));
    },
    // Cada etapa da abertura por si: uma que falhe não impede o espelho (acessos ao portal) de rodar no fim.
    async aoAbrir() {
      let falha = null;
      const etapa = async f => { try { await f(); } catch (e) { console.error(e); falha ||= e; } };
      await etapa(async () => {
      const pendentes = await nuvem.checkinsPendentes(somarDias(hoje, -7));
      const junta = juntarCheckinsAluno(store.dados.checkins, pendentes, { turmas: store.dados.turmas || [], hoje }), apagar = junta.apagar;
      // Professor que fez check-in na aula que ele mesmo deu: não é treino (o pedido é apagado igual).
      const novos = junta.novos.filter(c => !professorDandoAula(store.dados, c.alunoId, c.turmaId, c.data));
      let gravou = true;
      if (novos.length) {
        store.dados.checkins.push(...novos);
        // Só apaga os pendentes depois que o banco confirmou; senão eles ficam para a próxima abertura.
        gravou = store.salvar({ sistema: true }) !== false && (await store.gravando) !== false;
      }
      if (gravou && apagar.length) await nuvem.apagarCheckinsAluno(apagar);
      });
      // Inscrições em eventos pedidas pelo portal: entram na lista (ordem de chegada, respeitando as vagas).
      if (nuvem.inscricoesPendentes) await etapa(async () => juntarInscricoes(await nuvem.inscricoesPendentes()));
      // Regras ainda sem pagamentosAluno (deploy pendente): o resto do espelho continua.
      if (nuvem.avisosPagamentoPendentes) await nuvem.avisosPagamentoPendentes().then(juntarAvisos).catch(e => console.error(e));
      // Portal do professor (regras novas podem ainda não estar publicadas: o resto continua).
      if (nuvem.trocasPendentes) await nuvem.trocasPendentes().then(l => juntarEquipe("trocas", l)).catch(e => console.error(e));
      if (nuvem.presencasProfessorPendentes) await nuvem.presencasProfessorPendentes().then(l => juntarEquipe("presencas", l)).catch(e => console.error(e));
      if (nuvem.eventosProfessorPendentes) await nuvem.eventosProfessorPendentes().then(l => juntarEquipe("eventos", l)).catch(e => console.error(e));
      if (nuvem.participacoesProfessorPendentes) await nuvem.participacoesProfessorPendentes().then(l => juntarEquipe("participacao", l)).catch(e => console.error(e));
      if (nuvem.avaliacoesAulaPendentes) await nuvem.avaliacoesAulaPendentes().then(l => juntarEquipe("avaliacao", l)).catch(e => console.error(e));
      if (nuvem.lerAcessosEquipe) {
        try { for (const { id, professorId, nome, ativo, academiaId: ac } of await nuvem.lerAcessosEquipe()) memoria.acessosEquipe.set(id, JSON.stringify({ professorId, nome, ativo, academiaId: ac })); }
        catch (e) { console.error(e); }
      }
      // O que já está no banco entra na memória: assim um acesso que ninguém mais tem é apagado.
      await etapa(async () => { for (const a of await nuvem.lerAcessos()) memoria.acessos.set(a.id, JSON.stringify(acessoComparavel(a))); });
      // Aulas já no banco: as que não mudaram não são regravadas, e as antigas (mais de 30 dias) são apagadas.
      await etapa(async () => { for (const { id, turmaId, data, presentes } of await nuvem.lerAulas()) memoria.portalAulas.set(id, JSON.stringify({ turmaId, data, presentes })); });
      await sincronizar();
      if (falha) throw falha;
    }
  };
}

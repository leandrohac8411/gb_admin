// Portal do aluno, lado do painel: depois de salvar e ao abrir, mantém o espelho (acessos, portal,
// portalGrade e portalAulas = quem participou de cada aula) e junta na lista de presença os check-ins que os alunos fizeram pelo celular.
// "nuvem" é o js/nuvem/portal.js (injetado para o teste usar um falso).
import { espelhoAluno, espelhoAcesso, espelhoGrade, espelhoAulas, mudancasEspelho, podeTerAcesso, emailValido } from "./portal.js";
import { juntarCheckinsAluno } from "./portal-checkin.js";
import { juntarInscricoesAluno } from "./portal-eventos.js";
import { somarDias } from "./datas.js";

export function criarSincroniaPortal({ store, nuvem, hoje }) {
  const memoria = { acessos: new Map(), portal: new Map(), portalGrade: new Map(), portalAulas: new Map() };
  let fila = Promise.resolve();

  const calcular = () => {
    const d = store.dados, comAcesso = (d.alunos || []).filter(a => podeTerAcesso(a) && emailValido(a.emailPortal));
    return {
      acessos: new Map(comAcesso.map(a => [emailValido(a.emailPortal), espelhoAcesso(a)])),
      portal: new Map(comAcesso.map(a => [a.id, espelhoAluno(d, a, hoje)])),
      portalGrade: new Map([["atual", espelhoGrade(d, hoje)]]),
      portalAulas: espelhoAulas(d, hoje)
    };
  };
  // Uma gravação por vez; a memória só muda depois que o banco confirmou.
  // Uma falha não trava as próximas: a memória não mudou, então a próxima vez tenta de novo.
  const sincronizar = () => (fila = fila.catch(() => {}).then(async () => {
    const novos = calcular();
    for (const colecao of ["portalGrade", "acessos", "portal", "portalAulas"]) {
      const m = mudancasEspelho(memoria[colecao], novos[colecao]);
      if (!m.gravar.length && !m.apagar.length) continue;
      await nuvem.gravarEspelho(m, colecao);
      for (const [id, obj] of m.gravar) memoria[colecao].set(id, JSON.stringify(obj));
      for (const id of m.apagar) memoria[colecao].delete(id);
    }
  }));

  // Inscrições em eventos pedidas pelo portal: entram na lista (ordem de chegada, respeitando as vagas)
  // e o pedido só é apagado depois que o banco confirmou. Uma junção por vez (o banco pode avisar de novo).
  let filaInscricoes = Promise.resolve();
  const juntarInscricoes = pedidos => (filaInscricoes = filaInscricoes.catch(() => {}).then(async () => {
    if (!pedidos?.length) return false;
    const r = juntarInscricoesAluno(store.dados.eventos || [], pedidos, { alunos: store.dados.alunos || [], hoje });
    const ok = !r.mudou || (store.salvar() !== false && (await store.gravando) !== false);
    if (ok) await nuvem.apagarInscricoesAluno(r.apagar);
    return r.mudou;
  }));

  return {
    aposSalvar: sincronizar,
    // Painel aberto: recebe as inscrições na hora. Devolve a função que para de ouvir.
    ouvirInscricoes(aoMudar) {
      if (!nuvem.ouvirInscricoes) return () => {};
      return nuvem.ouvirInscricoes(lista => juntarInscricoes(lista).then(mudou => { if (mudou) aoMudar?.(); }).catch(e => console.error(e)));
    },
    async aoAbrir() {
      const pendentes = await nuvem.checkinsPendentes(somarDias(hoje, -7));
      const { novos, apagar } = juntarCheckinsAluno(store.dados.checkins, pendentes, { turmas: store.dados.turmas || [], hoje });
      let gravou = true;
      if (novos.length) {
        store.dados.checkins.push(...novos);
        // Só apaga os pendentes depois que o banco confirmou; senão eles ficam para a próxima abertura.
        gravou = store.salvar() !== false && (await store.gravando) !== false;
      }
      if (gravou && apagar.length) await nuvem.apagarCheckinsAluno(apagar);
      // Inscrições em eventos pedidas pelo portal: entram na lista (ordem de chegada, respeitando as vagas).
      if (nuvem.inscricoesPendentes) await juntarInscricoes(await nuvem.inscricoesPendentes());
      // O que já está no banco entra na memória: assim um acesso que ninguém mais tem é apagado.
      for (const a of await nuvem.lerAcessos()) {
        const { id, alunoId, nome, ativo } = a;
        memoria.acessos.set(id, JSON.stringify({ alunoId, nome, ativo }));
      }
      // Aulas já no banco: as que não mudaram não são regravadas, e as antigas (mais de 30 dias) são apagadas.
      for (const { id, turmaId, data, presentes } of await nuvem.lerAulas()) memoria.portalAulas.set(id, JSON.stringify({ turmaId, data, presentes }));
      await sincronizar();
    }
  };
}

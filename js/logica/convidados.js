// Convidados na aula (pela foto, no painel ou no /professor): só o nome, sem ficha de aluno e sem rosto.
// Na 3ª aula com o mesmo nome, vira prospect para a recepção fechar a matrícula.
import { somarDias } from "./datas.js";

export const VEZES_PARA_PROSPECT = 3;
export const chaveNome = nome => String(nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const limpo = nome => String(nome || "").replace(/\s+/g, " ").trim().slice(0, 80);
const ddmm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function nomesRecentes(convidados, hojeISO, dias = 90) {
  const desde = somarDias(hojeISO, -dias), por = new Map();
  for (const c of convidados || []) {
    if (!c?.nome || !c.data || c.data < desde) continue;
    const k = chaveNome(c.nome), atual = por.get(k);
    if (!atual || c.data >= atual.data) por.set(k, { nome: limpo(c.nome), data: c.data });
  }
  return [...por.values()].map(x => x.nome).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function registrarConvidados(d, { turmaId, data, professorId, convidados }, novoId) {
  d.convidados ||= [];
  const naAula = new Set(d.convidados.filter(c => c.turmaId === turmaId && c.data === data).map(c => chaveNome(c.nome)));
  let n = 0;
  for (const c of convidados || []) {
    const nome = limpo(c?.nome), k = chaveNome(nome);
    if (!k || naAula.has(k)) continue;
    naAula.add(k);
    const item = { id: novoId("cv"), nome, turmaId, data };
    if (professorId) item.professorId = professorId;
    const p = c.prospectId && (d.prospects || []).find(x => x.id === c.prospectId);
    if (p) { item.prospectId = p.id; if (p.experimental) p.experimental.feita = data; }
    d.convidados.push(item);
    n++;
  }
  return n;
}

export function prospectsDeConvidados(d, hojeISO, novoId) {
  const jaProspect = new Set((d.prospects || []).map(p => chaveNome(p.nome)));
  const por = new Map();
  for (const c of d.convidados || []) {
    const k = chaveNome(c.nome);
    if (!k) continue;
    if (!por.has(k)) por.set(k, []);
    por.get(k).push(c);
  }
  const novos = [];
  for (const [k, lista] of por) {
    if (jaProspect.has(k) || lista.some(c => c.prospectId) || lista.length < VEZES_PARA_PROSPECT) continue;
    const ordem = [...lista].sort((a, b) => a.data.localeCompare(b.data)), nome = limpo(ordem[ordem.length - 1].nome);
    novos.push({ id: novoId("r"), nome, telefone: "", interesse: "Convidado", origem: "Convidado", etapa: "experimental", criadoEm: hojeISO,
      obs: `Treinou como convidado em ${ordem.map(c => ddmm(c.data)).join(", ")}` });
  }
  return novos;
}

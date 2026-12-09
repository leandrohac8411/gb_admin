// A aula como na folha da GB: seções de técnicas (defesa pessoal e jiu-jitsu esportivo) e os extras
// (treino educativo, treino específico, tópicos). Aula no formato antigo (sem seção) vira uma lista só.
// t = item de temaDaAula: { programa, tema, tecnicas, defesa?, educativo?, especifico?, topico? }
const posicao = tema => (String(tema || "").includes(":") ? String(tema).split(":")[0].trim() : "");

export function secoesDaAula(t) {
  const tecs = (t?.tecnicas || []).filter(x => x?.nome);
  const temFolha = tecs.some(x => x.secao) || ["defesa", "educativo", "especifico", "topico"].some(k => t?.[k]);
  const secoes = [];
  if (!temFolha) { if (tecs.length) secoes.push({ titulo: "Técnicas", sub: "", tecnicas: tecs }); }
  else {
    const defesa = tecs.filter(x => x.secao === "defesa"), esporte = tecs.filter(x => x.secao !== "defesa");
    if (defesa.length || t.defesa) secoes.push({ titulo: "Defesa pessoal", sub: t.defesa || "", tecnicas: defesa });
    if (esporte.length) secoes.push({ titulo: "Jiu-jitsu esportivo", sub: posicao(t.tema), tecnicas: esporte });
  }
  const extras = [[`Treino educativo ${t?.programa || ""}`.trim(), t?.educativo], ["Treino específico", t?.especifico], [`Tópicos ${t?.programa || ""}`.trim(), t?.topico]]
    .filter(([, v]) => v);
  return { secoes, extras };
}

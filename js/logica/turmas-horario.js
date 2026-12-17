// Duas turmas no mesmo dia e horário só quando são Kids de idades que não se cruzam
// (Mini Campeões 3–6 e Kids 7–13 dividindo o tatame). Adulto, ou idades que se cruzam, é choque.
const cruzam = (a, b) => Number(a.idadeMin) <= Number(b.idadeMax) && Number(b.idadeMin) <= Number(a.idadeMax);

export function choqueDeHorario(turmas, nova, atual = null) {
  return (turmas || []).some(x => x !== atual && (!atual || x.id !== atual.id) && x.diaSemana === nova.diaSemana && x.horario === nova.horario
    && !(x.categoria === "kids" && nova.categoria === "kids" && !cruzam(x, nova)));
}

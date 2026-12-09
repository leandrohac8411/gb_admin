// Migração: o carimbo da hora (request.time) que a regra exige, sem dependências (o portal do aluno também usa).
// A regra exige o carimbo da hora da gravação (request.time): na cópia, o carimbo antigo dá lugar ao
// do servidor (quem chama passa o serverTimestamp()).
export const carimbarParaCopia = (colecao, dados, carimbo) =>
  colecao === "rostos" || colecao === "fotos" ? { ...dados, atualizadoEm: carimbo } : dados;
export const carimbarDiario = (sub, dados, carimbo) =>
  sub === "pesos" ? { ...dados, criadoEm: carimbo } : { ...dados, atualizadoEm: carimbo };

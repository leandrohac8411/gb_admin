import { test } from "node:test";
import assert from "node:assert/strict";
import { radarSVG } from "../js/aluno/ui/graficos.js";
import { resumoDaAula, faltaNota, nivelDificuldade, DIFICULDADES } from "../js/aluno/logica/tecnicas.js";

const pontosDoPoligono = s => (s.match(/<polygon points="([^"]+)" fill="rgba/) || [])[1]?.split(" ") || [];

test("radar do portal: posição sem dados não é desenhada como 0% (o polígono passa só pelas que têm nota)", () => {
  const itens = ["Guarda", "Raspagem", "Passagem", "Costas", "Finalização", "Defesa de costas", "4 apoios", "Quedas"]
    .map((rotulo, i) => ({ rotulo, nota: i < 4 ? 80 : null }));
  const pts = pontosDoPoligono(radarSVG(itens));
  assert.equal(pts.length, 4);
  assert.ok(!pts.includes("150,128"), "nenhum ponto no centro do gráfico");
});

test("radar do portal: com menos de 3 posições com nota não há polígono, só os pontos", () => {
  const s = radarSVG([{ rotulo: "Guarda", nota: 80 }, { rotulo: "Costas", nota: 30 }, { rotulo: "Quedas", nota: null }]);
  assert.equal(pontosDoPoligono(s).length, 0);
  assert.equal((s.match(/<circle /g) || []).length, 2);
});

test("resumo da aula: o que treinei vem das técnicas com nota, e o revisar das que não saíram bem", () => {
  const r = resumoDaAula({ tecnicas: [
    { nome: "Abrir a guarda em pé", categoria: "Passagem", resultado: "asvezes" },
    { nome: "Leg drag", categoria: "Passagem", resultado: "nao" },
    { nome: "Bloqueio do chute", categoria: "Quedas", resultado: "bem" }
  ] });
  assert.deepEqual(r.treinei.map(t => t.nome), ["Abrir a guarda em pé", "Leg drag", "Bloqueio do chute"]);
  assert.deepEqual(r.revisar, ["Leg drag", "Abrir a guarda em pé"]);
  assert.deepEqual(resumoDaAula({}), { treinei: [], revisar: [] });
});

test("faltaNota: só avisa quando a aula tem técnicas e nenhuma recebeu nota", () => {
  assert.equal(faltaNota([{ nome: "A", resultado: null }, { nome: "B", resultado: null }]), true);
  assert.equal(faltaNota([{ nome: "A", resultado: "bem" }, { nome: "B", resultado: null }]), false);
  assert.equal(faltaNota([]), false);
});

test("dificuldade em 3 rostos: as notas antigas de 1 a 5 caem no rosto certo", () => {
  assert.deepEqual(DIFICULDADES.map(d => d.valor), [1, 3, 5]);
  assert.equal(nivelDificuldade(1), 1); assert.equal(nivelDificuldade(2), 1);
  assert.equal(nivelDificuldade(3), 3);
  assert.equal(nivelDificuldade(4), 5); assert.equal(nivelDificuldade(5), 5);
  assert.equal(nivelDificuldade(null), null);
});

test("radar do portal: cada posição com registro mostra o % ao lado do nome; sem registro, não", () => {
  const s = radarSVG([{ rotulo: "Passagem", nota: 40 }, { rotulo: "Guarda", nota: 100 }, { rotulo: "Costas", nota: null }]);
  assert.match(s, /Passagem<tspan[^>]*> 40%<\/tspan>/);
  assert.match(s, /Guarda<tspan[^>]*> 100%<\/tspan>/);
  assert.ok(!/Costas<tspan/.test(s));
});

test("precisa melhorar: separa o que saiu na aula do que sofreu no rola, com o %", async () => {
  const { precisaMelhorar } = await import("../js/aluno/logica/meujogo.js");
  const aula = (data, tecnicas, rolaSofri) => ({ id: data, data, horario: "19:00", tecnicas, rolaSofri });
  const aulas = [
    aula("2026-12-01", [], ["Passagem"]), aula("2026-12-02", [], ["Passagem", "Finalização"]),
    aula("2026-12-03", [], ["Passagem", "Finalização"]), aula("2026-12-08", [{ nome: "P1", categoria: "Passagem", resultado: "bem" }], []),
    aula("2026-12-09", [{ nome: "P2", categoria: "Passagem", resultado: "bem" }, { nome: "F1", categoria: "Finalização", resultado: "nao" }], [])];
  const pm = precisaMelhorar(aulas);
  const fin = pm.find(x => x.titulo === "Finalização"), pas = pm.find(x => x.titulo === "Passagem");
  assert.equal(fin.nota, 0);
  assert.equal(fin.motivo, "No rola, sofreu em 2 de 5 aulas · na aula, 0 de 1 técnica saiu bem");
  assert.equal(pas.nota, 40);
  assert.equal(pas.motivo, "No rola, sofreu em 3 de 5 aulas · na aula, 2 de 2 técnicas saíram bem");
});

test("precisa melhorar: posição só com rola (sem técnica na aula) não fala da aula", async () => {
  const { precisaMelhorar } = await import("../js/aluno/logica/meujogo.js");
  const aulas = ["2026-12-01", "2026-12-02"].map(data => ({ id: data, data, horario: "19:00", tecnicas: [], rolaSofri: ["Quedas"] }));
  assert.equal(precisaMelhorar(aulas)[0].motivo, "No rola, sofreu em 2 de 2 aulas");
});

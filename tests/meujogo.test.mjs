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

// Achados da revisão final da auditoria.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(p, "utf8");

test("resumos de Equipe e Alunos leem os 30 dias inteiros (todas as páginas, com teto)", () => {
  const t = ler("js/telas/auditoria.js");
  assert.match(t, /while \(!r\.fim && estado\.eventos\.length < TETO\)/);
  assert.match(t, /desdeMs: Date\.now\(\) - 30 \* DIA, depoisDe/);
});

test("assinatura pelo link e contrato padrão novo são gravações do sistema", () => {
  const c = ler("js/telas/contrato-folha.js"), a = ler("js/telas/admin.js");
  assert.match(c, /atualizarContratoPadrao\(d\.modelosDoc\)\) store\.salvar\(\{ sistema: true \}\)/);
  assert.match(c, /if \(mudou\) \{ store\.salvar\(\{ sistema: true \}\);/);
  assert.match(a, /atualizarContratoPadrao\(d\.modelosDoc\)\) store\.salvar\(\{ sistema: true \}\)/);
});

test("suporte do BJJ Core aparece como suporte, não como Administrador", () => {
  assert.match(ler("js/telas/index.js"), /if \(!membro && usuario\.uid === SUPERADMIN_UID\) return \{ nome: "BJJ Core \(suporte\)", papel: "superadmin", perfil: "BJJ Core" \};/);
});

test("avaliação da aula é registrada quando o aluno salva, não pelo enviador automático", () => {
  const n = ler("js/aluno/nuvem.js"), d = ler("js/aluno/dados.js");
  const env = n.slice(n.indexOf("export const enviarAvaliacao"), n.indexOf("export const apagarDiario"));
  assert.doesNotMatch(env, /registrando/);
  assert.match(d, /n\.registrarAcao\("avaliou-aula"/);
});

test("tela recarrega ao voltar e tem Atualizar; erro de leitura não pagina sem limite", () => {
  const t = ler("js/telas/auditoria.js");
  assert.match(t, /id="aud-atualizar"/);
  assert.match(t, /Date\.now\(\) - estado\.lidoEm > RECARREGAR/);
  assert.match(t, /estado\.fim = true; estado\.erro =/);
});

test("entrada no painel não derruba a abertura sem localStorage", () => {
  assert.match(ler("js/telas/index.js"), /try \{ if \(deveRegistrarEntrada\(localStorage, "painel"/);
});

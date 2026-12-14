// BJJ Core multiacademia: confere o texto das regras (o emulador não roda aqui: sem Java). Plano 2026-12-05, Task 3.
// Fase 1 (firestore.rules): acrescenta o espaço das academias e mantém o antigo funcionando.
// Fase 2 (firestore.rules.fase2): só o espaço das academias (publicada depois da migração).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fase1 = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
const fase2 = readFileSync(new URL("../firestore.rules.fase2", import.meta.url), "utf8");
const bloco = (regras, nome) => {
  const i = regras.indexOf(`match /${nome}`);
  assert.ok(i >= 0, `falta match /${nome}`);
  return regras.slice(i, regras.indexOf("\n    }", i));
};
const funcao = (regras, nome) => {
  const i = regras.indexOf(`function ${nome}(`);
  assert.ok(i >= 0, `falta function ${nome}`);
  return regras.slice(i, regras.indexOf("\n    }", i));
};

for (const [fase, regras] of [["fase 1", fase1], ["fase 2", fase2]]) {
  test(`${fase}: superadmin pelo UID do dono do BJJ Core`, () => {
    assert.match(funcao(regras, "superadmin"), /request\.auth\.uid == 'Uhr6XYnS5jcaLEB05MaJFW11Msu1'/);
  });

  test(`${fase}: membro só da própria academia, e só com ela ativa`, () => {
    assert.match(funcao(regras, "academiaAtiva"), /\.status == 'ativa'/);
    const m = funcao(regras, "membro");
    assert.match(m, /membroDe\(\)\.academiaId == a/);
    assert.match(m, /academiaAtiva\(a\)/);
    assert.match(funcao(regras, "dono"), /membroDe\(\)\.papel == 'dono'/);
    const al = funcao(regras, "alunoDa");
    assert.match(al, /email_verified == true/);
    assert.match(al, /\.academiaId == a/);
    assert.match(al, /academiaAtiva\(a\)/);
  });

  test(`${fase}: dados da academia só para quem é dela; config e usuarios só o dono`, () => {
    const p = bloco(regras, "academias/{a}/painel/{doc}");
    assert.match(p, /allow read: if membro\(a\) \|\| superadmin\(\);/);
    assert.match(p, /\(membro\(a\) \|\| superadmin\(\)\) && nomeOk\(doc\)/);
    // Só o dono grava as Configurações, os usuários e os perfis (a matriz de telas): a equipe não se dá permissão.
    assert.match(p, /\(doc != 'config' && doc != 'usuarios' && doc != 'perfis'\) \|\| dono\(a\) \|\| superadmin\(\)/);
    // getAfter: a academia nova é criada no mesmo lote que os documentos do painel (get() ainda não a veria).
    assert.match(p, /itens\.size\(\) <= getAfter\(\/databases\/\$\(database\)\/documents\/academias\/\$\(a\)\)\.data\.plano\.limiteAlunos \* 2 \+ 50/);
    assert.match(funcao(regras, "nomeOk"), /mensalidades-\[0-9\]\{4\}/);
  });

  test(`${fase}: a academia (status, plano) só o superadmin grava`, () => {
    const a = bloco(regras, "academias/{a} ");
    assert.match(a, /allow write: if superadmin\(\);/);
  });

  test(`${fase}: membro só nasce de convite, com e-mail confirmado, e uma academia por conta`, () => {
    const m = bloco(regras, "membros/{uid}");
    assert.match(m, /request\.auth\.token\.email_verified == true/);
    assert.match(m, /!exists\(\/databases\/\$\(database\)\/documents\/membros\/\$\(request\.auth\.uid\)\)/);
    assert.match(m, /exists\(\/databases\/\$\(database\)\/documents\/convites\/\$\(request\.auth\.token\.email\)\)/);
    assert.match(m, /request\.resource\.data\.academiaId == conviteMeu\(\)\.academiaId/);
    assert.match(m, /allow update: if superadmin\(\);/);
  });

  test(`${fase}: convite do dono só para a equipe da academia dele`, () => {
    const c = bloco(regras, "convites/{email}");
    assert.match(c, /dono\(request\.resource\.data\.academiaId\) && request\.resource\.data\.papel == 'equipe'/);
  });

  test(`${fase}: acesso de aluno: criar se não existe, alterar só na mesma academia`, () => {
    const a = bloco(regras, "acessos/{email}");
    assert.match(a, /allow create: if \(membro\(request\.resource\.data\.academiaId\) \|\| superadmin\(\)\)/);
    assert.match(a, /membro\(resource\.data\.academiaId\) && request\.resource\.data\.academiaId == resource\.data\.academiaId/);
  });

  test(`${fase}: portal dentro da academia: aluno só da própria academia`, () => {
    assert.match(bloco(regras, "academias/{a}/portal/{alunoId}"), /alunoDa\(a\) && meuPerfil\(alunoId\)/);
    assert.match(bloco(regras, "academias/{a}/diarios/{alunoId} "), /alunoDa\(a\) && meuPerfil\(alunoId\)/);
    assert.match(bloco(regras, "academias/{a}/checkinsAluno/{id}"), /academias\/\$\(a\)\/portalGrade\/atual/);
    assert.match(bloco(regras, "academias/{a}/inscricoesAluno/{id}"), /inscricaoOkEm\(a, id, request\.resource\.data\)/);
  });

  test(`${fase}: "já paguei" do portal: o aluno grava só o dele; a equipe lê e apaga`, () => {
    const b = bloco(regras, "academias/{a}/pagamentosAluno/{id}");
    const tem = (texto, trecho) => assert.ok(texto.includes(trecho), trecho);
    tem(b, "allow read: if membro(a) || superadmin() || (alunoDa(a) && meuPerfil(resource.data.alunoId));");
    tem(b, "allow delete: if membro(a) || superadmin();");
    tem(b, "allow create, update: if alunoDa(a) && pagamentoOk(id, request.resource.data);");
    const p = funcao(regras, "pagamentoOk");
    tem(p, "d.keys().hasOnly(['alunoId', 'mensalidadeId', 'criadoEm'])");
    tem(p, "meuPerfil(d.alunoId)");
    tem(p, "id == d.alunoId + '_' + d.mensalidadeId");
    tem(p, "d.criadoEm == request.time");
  });

  test(`${fase}: rosto e foto dentro da academia`, () => {
    assert.match(bloco(regras, "academias/{a}/rostos/{pessoaId}"), /academias\/\$\(a\)\/painel\/alunos/);
    assert.match(bloco(regras, "academias/{a}/fotos/{fotoId}"), /academias\/\$\(a\)\/painel\/turmas/);
  });

  test(`${fase}: nenhuma regra aberta e o resto negado`, () => {
    assert.doesNotMatch(regras, /if true/);
    assert.match(regras, /match \/\{caminho=\*\*\} \{\s*\r?\n\s*allow read, write: if false;/);
  });
}

test("fase 1 mantém o espaço antigo funcionando (o app no ar não pode quebrar)", () => {
  for (const m of ["painel/{doc}", "rostos/{pessoaId}", "fotos/{fotoId}", "portal/{alunoId}", "checkinsAluno/{id}", "inscricoesAluno/{id}"]) assert.ok(fase1.includes(`match /${m}`), m);
  assert.match(fase1, /function permitido\(\)/);
});

test("só na fase 1 o superadmin copia check-ins e inscrições pendentes dos alunos (migração)", () => {
  for (const c of ["checkinsAluno", "inscricoesAluno"]) {
    assert.match(bloco(fase1, `academias/{a}/${c}/{id}`), /allow create, update: if superadmin\(\);/, c);
    assert.doesNotMatch(bloco(fase2, `academias/{a}/${c}/{id}`), /if superadmin\(\);/, c);
  }
});

test("fase 2 tira o espaço antigo, mas deixa cada aluno levar o próprio diário", () => {
  for (const m of ["match /painel/{doc}", "match /rostos/{pessoaId}", "match /fotos/{fotoId}", "match /portal/{alunoId}", "function permitido()"]) assert.ok(!fase2.includes(m), m);
  const d = bloco(fase2, "diarios/{alunoId}/{resto=**}");
  assert.match(d, /allow read, delete: if alunoLegado\(alunoId\) \|\| superadmin\(\);/);
});

// Revisão final.
test("I1: aluno do espaço antigo (raiz) só se o acesso é da GB ou ainda sem academia", () => {
  const gb = /\(!\('academiaId' in get\(\/databases\/\$\(database\)\/documents\/acessos\/\$\(request\.auth\.token\.email\)\)\.data\) \|\| get\(\/databases\/\$\(database\)\/documents\/acessos\/\$\(request\.auth\.token\.email\)\)\.data\.academiaId == 'gb-sobradinho'\)/;
  assert.match(funcao(fase1, "aluno"), gb);
  assert.match(funcao(fase2, "alunoLegado"), gb);
});

for (const [fase, regras] of [["fase 1", fase1], ["fase 2", fase2]]) {
  test(`${fase}: I4 teto do balde de alunos não trava edição que não aumenta o balde`, () => {
    assert.match(bloco(regras, "academias/{a}/painel/{doc}"), /\|\| \(resource != null && request\.resource\.data\.itens\.size\(\) <= resource\.data\.itens\.size\(\)\)/);
  });
  test(`${fase}: I5 equipe não apaga config, usuarios, perfis nem meta`, () => {
    const p = bloco(regras, "academias/{a}/painel/{doc}");
    assert.match(p, /allow read: if membro\(a\) \|\| superadmin\(\);/);
    assert.match(p, /allow delete: if superadmin\(\) \|\| dono\(a\) \|\| \(membro\(a\) && !\(doc in \['config', 'usuarios', 'perfis', 'meta'\]\)\);/);
  });
}

test("I6: na fase 1 o superadmin também atualiza pedidos copiados (rodar a migração de novo)", () => {
  for (const c of ["checkinsAluno", "inscricoesAluno"]) assert.match(bloco(fase1, `academias/{a}/${c}/{id}`), /allow create, update: if superadmin\(\);/, c);
});

// Portal do professor (plano 2026-12-08): o professor nunca é membro e nunca lê o painel.
for (const [fase, regras] of [["fase 1", fase1], ["fase 2", fase2]]) {
  test(`${fase}: professor liberado = e-mail confirmado + acessosEquipe ativo da academia ativa`, () => {
    const f = funcao(regras, "professorDa");
    assert.ok(f.includes("email_verified == true"));
    assert.ok(f.includes("acessosEquipe"));
    assert.ok(f.includes(".ativo == true"));
    assert.ok(f.includes("academiaAtiva(a)"));
    assert.ok(funcao(regras, "habilitado").includes("hasAll(['GB1', 'GB2'])"));
  });

  test(`${fase}: o professor não lê nem grava o painel`, () => {
    assert.ok(!bloco(regras, "academias/{a}/painel/{doc}").includes("professorDa"));
  });

  test(`${fase}: espelho do professor só para ele; equipe para todos os professores`, () => {
    assert.ok(bloco(regras, "academias/{a}/portalProfessor/{pid}").includes("pid == meuProfessorId()"));
    assert.ok(bloco(regras, "academias/{a}/portalEquipe/{id}").includes("professorDa(a)"));
    assert.ok(bloco(regras, "acessosEquipe/{email}").includes("hasOnly(['professorId', 'nome', 'ativo', 'academiaId'])"));
  });

  test(`${fase}: troca de aula só pelo dono atual (ou pegando aula em aberto) e para quem pode dar`, () => {
    const b = bloco(regras, "academias/{a}/trocasAula/{id}");
    assert.ok(b.includes("em == request.time"));
    assert.ok(b.includes("de == meuProfessorId()"));
    assert.ok(b.includes("trocaPermitida("));
    const f = funcao(regras, "trocaPermitida");
    assert.ok(f.includes("donoAtual == meuProfessorId()"));
    assert.ok(f.includes("donoAtual == null && d.para == meuProfessorId()"));
    assert.ok(f.includes("habilitado("));
  });

  test(`${fase}: presença e assunto do professor levam o id dele`, () => {
    const p = bloco(regras, "academias/{a}/presencasProfessor/{id}");
    assert.ok(p.includes("professorId == meuProfessorId()"));
    assert.ok(p.includes("criadoEm == request.time"));
    assert.ok(p.includes("alunoIds.size() <= 80"));
    assert.ok(bloco(regras, "academias/{a}/assuntosAula/{id}").includes("texto.size() <= 200"));
  });

  test(`${fase}: o professor aprende rosto só de aluno dele, sem mexer no consentimento`, () => {
    const r = bloco(regras, "academias/{a}/rostos/{pessoaId}");
    assert.ok(r.includes("portalProfessor"));
    assert.ok(r.includes("consentimento == resource.data.consentimento"));
    assert.ok(r.includes("mini == resource.data.mini"));
    assert.ok(bloco(regras, "academias/{a}/fotos/{fotoId}").includes("professorDa(a)"));
  });
}

for (const [fase, arq] of [["fase 1", "firestore.rules"], ["fase 2", "firestore.rules.fase2"]]) {
  test(`${fase}: o professor pode trocar o plano do dia (tema e até 10 técnicas)`, async () => {
    const { readFileSync } = await import("node:fs");
    const r = readFileSync(arq, "utf8"), i = r.indexOf("match /academias/{a}/assuntosAula/{id}"), b = r.slice(i, r.indexOf("\n    }", i));
    assert.ok(b.includes("'texto', 'tema', 'tecnicas'"));
    assert.ok(b.includes("tema.size() <= 120"));
    assert.ok(b.includes("tecnicas.size() <= 10"));
  });
}

for (const [fase, arq] of [["fase 1", "firestore.rules"], ["fase 2", "firestore.rules.fase2"]]) {
  test(`${fase}: o professor cadastra evento só em nome dele, com campos limitados`, async () => {
    const { readFileSync } = await import("node:fs");
    const r = readFileSync(arq, "utf8"), i = r.indexOf("match /academias/{a}/eventosProfessor/{id}");
    assert.ok(i > 0);
    const b = r.slice(i, r.indexOf("\n    }", i));
    assert.ok(b.includes("hasOnly(['professorId', 'titulo', 'tipo', 'publico', 'data', 'hora', 'local', 'vagas', 'descricao', 'criadoEm'])"));
    assert.ok(b.includes("professorId == meuProfessorId()"));
    assert.ok(b.includes("titulo.size() <= 80"));
    assert.ok(b.includes("descricao.size() <= 300"));
    assert.ok(b.includes("criadoEm == request.time"));
    assert.ok(!b.includes("allow update"));
  });
}

for (const [fase, arq] of [["fase 1", "firestore.rules"], ["fase 2", "firestore.rules.fase2"]]) {
  test(`${fase}: o professor marca presença em evento só em nome dele`, async () => {
    const { readFileSync } = await import("node:fs");
    const r = readFileSync(arq, "utf8"), i = r.indexOf("match /academias/{a}/participacaoProfessor/{id}");
    assert.ok(i > 0);
    const b = r.slice(i, r.indexOf("\n    }", i));
    assert.ok(b.includes("hasOnly(['professorId', 'eventoId', 'quer', 'criadoEm'])"));
    assert.ok(b.includes("professorId == meuProfessorId()"));
    assert.ok(b.includes("id == meuProfessorId() + '_' + request.resource.data.eventoId"));
    assert.ok(b.includes("quer is bool"));
  });
}

for (const [fase, arq] of [["fase 1", "firestore.rules"], ["fase 2", "firestore.rules.fase2"]]) {
  test(`${fase}: avaliação da aula — o aluno grava só a dele, sem nome para o professor`, async () => {
    const { readFileSync } = await import("node:fs");
    const r = readFileSync(arq, "utf8");
    assert.match(funcao(r, "nomeOk"), /avaliacoesAula-\[0-9\]\{4\}-\[0-9\]\{2\}/);
    const b = bloco(r, "academias/{a}/avaliacoesAula/{id}");
    assert.ok(b.includes("allow read: if membro(a) || superadmin() || (alunoDa(a) && meuPerfil(resource.data.alunoId))"));
    assert.ok(b.includes("allow delete: if membro(a) || superadmin()"));
    assert.ok(b.includes("allow create, update: if alunoDa(a)"));
    assert.ok(b.includes("hasOnly(['alunoId', 'turmaId', 'data', 'tecnicas', 'nota', 'dificil', 'comentario', 'criadoEm'])"));
    assert.ok(b.includes("meuPerfil(request.resource.data.alunoId)"));
    assert.ok(b.includes("id == request.resource.data.alunoId + '_' + request.resource.data.turmaId + '_' + request.resource.data.data"));
    assert.ok(b.includes("academias/$(a)/portalGrade/atual).data.turmas"));
    assert.ok(b.includes("request.resource.data.tecnicas is map && request.resource.data.tecnicas.size() <= 20"));
    assert.ok(b.includes("request.resource.data.tecnicas.values().hasOnly(['bem', 'asvezes', 'nao'])"));
    assert.ok(b.includes("(request.resource.data.nota == null || request.resource.data.nota in [1, 2, 3, 4, 5])"));
    assert.ok(b.includes("request.resource.data.dificil is list && request.resource.data.dificil.size() <= 12"));
    assert.ok(b.includes("request.resource.data.comentario is string && request.resource.data.comentario.size() <= 280"));
    assert.ok(b.includes("request.resource.data.criadoEm == request.time"));
    assert.ok(!/professorDa\(a\)/.test(b), "o professor não lê as respostas");
  });
}

test("o professor da academia lê os check-ins dos alunos (só leitura) para a chamada da aula", () => {
  for (const regras of [fase1, fase2]) {
    const b = bloco(regras, "academias/{a}/checkinsAluno/{id}");
    assert.match(b, /allow read: if membro\(a\) \|\| superadmin\(\) \|\| professorDa\(a\) \|\| \(alunoDa\(a\) && meuPerfil\(resource\.data\.alunoId\)\);/);
    assert.doesNotMatch(b, /allow (create|update|delete)[^;]*professorDa/);
  }
});

test("avaliação do professor: ele grava só a dele e só de aluno do espelho dele; o aluno ou a família lê só a própria", () => {
  for (const regras of [fase1, fase2]) {
    const b = bloco(regras, "academias/{a}/avaliacoesProfessor/{id}");
    assert.match(b, /allow read: if membro\(a\) \|\| superadmin\(\) \|\| \(professorDa\(a\) && resource\.data\.professorId == meuProfessorId\(\)\) \|\| \(alunoDa\(a\) && meuPerfil\(resource\.data\.alunoId\)\);/);
    assert.match(b, /allow delete: if membro\(a\) \|\| superadmin\(\) \|\| \(professorDa\(a\) && resource\.data\.professorId == meuProfessorId\(\)\);/);
    assert.match(b, /allow create, update: if professorDa\(a\)/);
    assert.match(b, /keys\(\)\.hasOnly\(\['alunoId', 'professorId', 'professorNome', 'tipo', 'periodo', 'posicoes', 'comportamento', 'comentario', 'comentarioComportamento', 'criadoEm'\]\)/);
    assert.match(b, /request\.resource\.data\.professorId == meuProfessorId\(\)/);
    assert.match(b, /request\.resource\.data\.alunoId in get\(\/databases\/\$\(database\)\/documents\/academias\/\$\(a\)\/portalProfessor\/\$\(meuProfessorId\(\)\)\)\.data\.alunos/);
    assert.match(b, /id == request\.resource\.data\.alunoId \+ '_' \+ request\.resource\.data\.periodo \+ '_' \+ request\.resource\.data\.professorId/);
    assert.match(b, /request\.resource\.data\.tipo in \['semana', 'mes'\]/);
    assert.match(b, /posicoes is map && request\.resource\.data\.posicoes\.size\(\) <= 30/);
    assert.match(b, /comportamento is map && request\.resource\.data\.comportamento\.size\(\) <= 4/);
    assert.match(b, /comentario is string && request\.resource\.data\.comentario\.size\(\) <= 300/);
    assert.match(b, /request\.resource\.data\.criadoEm == request\.time/);
    assert.match(b, /resource == null \|\| resource\.data\.professorId == meuProfessorId\(\)/);
  }
});

test("bot do WhatsApp: a chave (só o hash) é do dono; o status e a caixa de entrada só o servidor grava", () => {
  for (const regras of [fase1, fase2]) {
    const b = bloco(regras, "academias/{a}/integracoes/{id}");
    assert.match(b, /allow read: if superadmin\(\) \|\| \(id == 'bot' && dono\(a\)\) \|\| \(id == 'botStatus' && membro\(a\)\);/);
    assert.match(b, /allow create, update: if \(dono\(a\) \|\| superadmin\(\)\) && id == 'bot'/);
    assert.match(b, /keys\(\)\.hasOnly\(\['ativo', 'chaveHash', 'chaveFim', 'criadaEm'\]\)/);
    assert.match(b, /chaveHash is string && request\.resource\.data\.chaveHash\.matches\('\^\[0-9a-f\]\{64\}\$'\)/);
    assert.match(b, /allow delete: if \(dono\(a\) \|\| superadmin\(\)\) && id == 'bot';/);
    // Toda gravação pelo app é só no documento 'bot' (o botStatus fica só para o servidor).
    for (const l of b.split("\n").filter(l => /allow (create|update|delete|write)/.test(l))) assert.match(l, /id == 'bot'/, l);
    const e = bloco(regras, "academias/{a}/entradaBot/{id}");
    assert.match(e, /allow read, delete: if membro\(a\) \|\| superadmin\(\);/);
    assert.doesNotMatch(e, /allow (create|update|write)/);
  }
});

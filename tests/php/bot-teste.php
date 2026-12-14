<?php
// Testes da parte do api/_bot.php que não usa a internet. Roda pelo tests/bot-whatsapp.test.mjs.
require __DIR__ . '/../../api/_bot.php';
$falhas = 0;
function ok($cond, $nome) { global $falhas; if (!$cond) { $falhas++; echo "FALHOU: $nome\n"; } }

// Chave "<academia>.<segredo de 32>", no cabeçalho Authorization: Bearer.
$seg = str_repeat('aB3_-', 6) . 'xy';
ok(bt_separar_chave("Bearer gbsob.$seg") === ['gbsob', $seg], 'separa a chave');
ok(bt_separar_chave("gbsob.$seg") === null, 'sem Bearer');
ok(bt_separar_chave("Bearer gbsob.curto") === null, 'segredo curto');
ok(bt_separar_chave("Bearer ../x.$seg") === null, 'academia com caractere estranho');
ok(bt_separar_chave('') === null, 'vazio');
ok(bt_chave_confere($seg, hash('sha256', $seg)) === true, 'hash confere');
ok(bt_chave_confere($seg, hash('sha256', 'outro')) === false, 'hash errado');
ok(bt_chave_confere($seg, '') === false, 'sem hash');

// Aulas da grade nos próximos dias (14/12/2026 é segunda).
$turmas = [
  ['id' => 't19', 'diaSemana' => 3, 'horario' => '19:00', 'programa' => 'GB1', 'categoria' => 'adulto'],
  ['id' => 'k17', 'diaSemana' => 2, 'horario' => '17:30', 'programa' => 'Kids', 'categoria' => 'kids', 'publico' => '4 a 6 anos'],
  ['id' => 't07', 'diaSemana' => 1, 'horario' => '07:00', 'programa' => 'GB2', 'categoria' => 'adulto'],
];
$aulas = bt_aulas($turmas, '2026-12-14', 3);
ok(count($aulas) === 3, 'três aulas em três dias: ' . count($aulas));
ok($aulas[0]['data'] === '2026-12-14' && $aulas[0]['turmaId'] === 't07', 'começa hoje');
ok($aulas[1] === ['turmaId' => 'k17', 'data' => '2026-12-15', 'horario' => '17:30', 'programa' => 'Kids', 'categoria' => 'kids', 'publico' => '4 a 6 anos'], 'kids com público');
ok($aulas[2]['data'] === '2026-12-16' && $aulas[2]['publico'] === '', 'adulto sem público');

// Validação do pedido.
$p = ['nome' => '  Marina Souza ', 'telefone' => '(61) 99999-1234', 'turmaId' => 't19', 'data' => '2026-12-16', 'obs' => 'Nunca treinou'];
[$limpo, $erro] = bt_validar($p, $turmas, '2026-12-14');
ok($erro === null, 'pedido bom: ' . $erro);
ok($limpo === ['nome' => 'Marina Souza', 'telefone' => '(61) 99999-1234', 'turmaId' => 't19', 'data' => '2026-12-16', 'obs' => 'Nunca treinou', 'nascimento' => ''], 'pedido limpo');
$erroDe = fn($x) => bt_validar(array_merge($p, $x), $turmas, '2026-12-14')[1];
ok($erroDe(['nome' => 'A']) === 'Escreva o nome.', 'nome curto');
ok($erroDe(['telefone' => '1234']) === 'Telefone inválido.', 'telefone curto');
ok($erroDe(['turmaId' => 'zz']) === 'Essa turma não existe.', 'turma');
ok($erroDe(['data' => '2026-12-15']) === 'Essa turma não tem aula nesse dia.', 'dia da semana');
ok($erroDe(['data' => '2026-12-09']) === 'Escolha um dia de hoje em diante.', 'passado');
ok($erroDe(['data' => '2027-02-03']) === 'Escolha um dia nos próximos 30 dias.', 'longe');
ok($erroDe(['data' => '16/12/2026']) === 'Data inválida.', 'data em outro formato');
ok($erroDe(['nascimento' => '2019-03-02']) === 'A idade não bate com a turma (kids vai até 15 anos).', 'criança em turma adulta');
ok($erroDe(['categoria' => 'kids']) === 'A idade não bate com a turma (kids vai até 15 anos).', 'categoria kids em turma adulta');
ok($erroDe(['obs' => str_repeat('x', 301)]) === 'Observação muito longa.', 'obs longa');
ok($erroDe(['nome' => ['x']]) === 'Escreva o nome.', 'nome não texto');
[$k] = bt_validar(['nome' => 'Theo', 'telefone' => '61988887777', 'turmaId' => 'k17', 'data' => '2026-12-15', 'nascimento' => '2020-05-01'], $turmas, '2026-12-14');
ok($k['nascimento'] === '2020-05-01', 'kids com nascimento');

ok(bt_mensagem(['data' => '2026-12-16', 'horario' => '19:00', 'programa' => 'GB1']) === 'Aula experimental marcada: quarta, 16/12, às 19h00 (GB1).', 'mensagem');

// Formato do Firestore (REST): lê e escreve.
$doc = ['fields' => ['itens' => ['mapValue' => ['fields' => [
  't19' => ['mapValue' => ['fields' => ['id' => ['stringValue' => 't19'], 'diaSemana' => ['integerValue' => '3'], 'real' => ['booleanValue' => true],
    'tags' => ['arrayValue' => ['values' => [['stringValue' => 'a']]]], 'vazio' => ['nullValue' => null], 'n' => ['doubleValue' => 1.5]]]]]]]]];
$lido = fs_doc($doc);
ok($lido['itens']['t19'] === ['id' => 't19', 'diaSemana' => 3, 'real' => true, 'tags' => ['a'], 'vazio' => null, 'n' => 1.5], 'lê o documento');
ok(fs_doc(['fields' => ['x' => ['arrayValue' => []]]]) === ['x' => []], 'lista vazia');
$campos = fs_campos(['nome' => 'A', 'n' => 2, 'ok' => false, 'lista' => [['a' => 1]], 'mapa' => ['b' => 'c'], 'nada' => null]);
ok($campos['nome'] === ['stringValue' => 'A'] && $campos['n'] === ['integerValue' => '2'] && $campos['ok'] === ['booleanValue' => false], 'escreve simples');
ok($campos['lista'] === ['arrayValue' => ['values' => [['mapValue' => ['fields' => ['a' => ['integerValue' => '1']]]]]]], 'escreve lista de mapas');
ok($campos['mapa'] === ['mapValue' => ['fields' => ['b' => ['stringValue' => 'c']]]], 'escreve mapa');
ok($campos['nada'] === ['nullValue' => null], 'escreve nulo');
ok(fs_campos(['vazia' => []])['vazia'] === ['arrayValue' => ['values' => []]], 'lista vazia');

// Status: último pedido, contagem do mês, recusa e os 10 últimos (sem telefone).
$st = bt_status([], ['situacao' => 'agendada', 'nome' => 'Marina', 'turma' => 'GB1', 'data' => '2026-12-16'], '2026-12-14T14:32:00-03:00');
ok($st['ultimoPedido'] === '2026-12-14T14:32:00-03:00' && $st['porMes'] === ['2026-12' => 1], 'agendada conta no mês');
ok($st['recentes'][0] === ['situacao' => 'agendada', 'nome' => 'Marina', 'turma' => 'GB1', 'data' => '2026-12-16', 'em' => '2026-12-14T14:32:00-03:00'], 'recente');
$st = bt_status($st, ['situacao' => 'recusado', 'nome' => '', 'motivo' => 'Telefone inválido.'], '2026-12-14T15:00:00-03:00');
ok($st['porMes'] === ['2026-12' => 1] && $st['recusadosPorMes'] === ['2026-12' => 1], 'recusa conta à parte');
ok($st['ultimaRecusa'] === ['motivo' => 'Telefone inválido.', 'em' => '2026-12-14T15:00:00-03:00'], 'última recusa');
for ($i = 0; $i < 12; $i++) $st = bt_status($st, ['situacao' => 'agendada', 'nome' => "N$i"], '2026-12-14T16:00:00-03:00');
ok(count($st['recentes']) === 10 && $st['recentes'][0]['nome'] === 'N11', 'guarda só os 10 últimos, o mais novo primeiro');

echo $falhas ? "$falhas falha(s)\n" : "OK\n";

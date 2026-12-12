<?php
// Testes do código de verificação e do selo de conferência (api/_carimbo.php). Roda pelo tests/validacao.test.mjs.
require __DIR__ . '/../../api/_carimbo.php';
$falhas = 0;
function ok($cond, $nome) { global $falhas; if (!$cond) { $falhas++; echo "FALHOU: $nome\n"; } }

$seg = str_repeat('k', 64);
$tok = str_repeat('Ab3', 10) . 'Zz';
$cod = cb_codigo($tok, $seg);
ok(preg_match('/^[A-HJ-NP-Z2-9]{12}$/', $cod) === 1, 'código de 12, sem I, O, 0 e 1');
ok(cb_codigo($tok, $seg) === $cod, 'mesmo token, mesmo código');
ok(cb_codigo(str_repeat('Zz9', 10) . 'Ab', $seg) !== $cod, 'outro token, outro código');
ok(cb_codigo($tok, str_repeat('x', 64)) !== $cod, 'outro segredo, outro código');

$pedido = ['academia' => 'GB Exemplo', 'numero' => 'CT-0001', 'nome' => 'Ana Souza', 'cpf' => '***.456.789-**', 'hash' => str_repeat('a', 64)];
$v = cb_validacao($pedido, '2026-12-12T18:42:00Z', $seg);
ok(is_array($v) && strlen($v['selo']) === 64, 'validação com selo');
ok($v['em'] === '2026-12-12T18:42:00Z' && $v['nome'] === 'Ana Souza', 'validação guarda os dados');
ok(cb_validacao_confere($v, $seg), 'confere com os mesmos dados');
foreach (['academia', 'numero', 'nome', 'cpf', 'em', 'hash'] as $k) {
  $t = $v; $t[$k] = $k === 'hash' ? str_repeat('b', 64) : $t[$k] . 'x';
  ok(!cb_validacao_confere($t, $seg), "$k trocado quebra");
}
ok(!cb_validacao_confere($v, str_repeat('x', 64)), 'outro segredo quebra');
ok(!cb_validacao_confere(['selo' => 'x'], $seg), 'dados faltando não conferem');
ok(cb_validacao(['nome' => 'Ana'] + $pedido + [], '2026-12-12T18:42:00Z', $seg) !== null, 'pedido completo aceito');
ok(cb_validacao(array_merge($pedido, ['hash' => 'zz']), '2026-12-12T18:42:00Z', $seg) === null, 'hash inválido recusado');
ok(cb_validacao(array_merge($pedido, ['nome' => str_repeat('n', 121)]), '2026-12-12T18:42:00Z', $seg) === null, 'nome longo recusado');
ok(cb_validacao(array_merge($pedido, ['academia' => ['x']]), '2026-12-12T18:42:00Z', $seg) === null, 'campo que não é texto recusado');
ok(cb_validacao(array_merge($pedido, ['cpf' => '']), '2026-12-12T18:42:00Z', $seg)['cpf'] === '', 'CPF vazio aceito (contrato antigo)');

echo $falhas === 0 ? "OK\n" : "FALHAS: $falhas\n";
exit($falhas === 0 ? 0 : 1);

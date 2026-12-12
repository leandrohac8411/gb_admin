<?php
// Testes do api/_carimbo.php. Roda pelo tests/carimbo.test.mjs.
require __DIR__ . '/../../api/_carimbo.php';
$falhas = 0;
function ok($cond, $nome) { global $falhas; if (!$cond) { $falhas++; echo "FALHOU: $nome\n"; } }

$seg = str_repeat('k', 64);
$tok = str_repeat('Ab3', 10) . 'Zz';
$c = cb_carimbo($tok, '200.1.2.3', "Mozilla\n/5.0", 1797000000, $seg);
ok(is_array($c), 'carimbo sai');
ok(strlen($c['selo']) === 64, 'selo de 64');
ok($c['aparelho'] === 'Mozilla/5.0', 'aparelho sem quebra de linha');
ok($c['em'] === gmdate('Y-m-d\TH:i:s\Z', 1797000000), 'hora em ISO UTC');
ok(cb_conferir($tok, '200.1.2.3', 'Mozilla/5.0', $c['em'], $seg, $c['selo']), 'confere com os mesmos dados');
ok(!cb_conferir($tok, '200.1.2.4', 'Mozilla/5.0', $c['em'], $seg, $c['selo']), 'IP trocado quebra');
ok(!cb_conferir($tok, '200.1.2.3', 'Mozilla/5.0', '2030-01-01T00:00:00Z', $seg, $c['selo']), 'hora trocada quebra');
ok(!cb_conferir($tok, '200.1.2.3', 'Mozilla/5.0', $c['em'], str_repeat('x', 64), $c['selo']), 'outro segredo quebra');
ok(cb_carimbo('curto', '1.1.1.1', 'x', 1, $seg) === null, 'token inválido recusado');
ok(cb_carimbo(str_repeat('a', 31) . '!', '1.1.1.1', 'x', 1, $seg) === null, 'token com símbolo recusado');
ok(strlen(cb_carimbo($tok, '1.1.1.1', str_repeat('y', 900), 1, $seg)['aparelho']) === 300, 'aparelho cortado em 300');
ok(cb_segredo(__DIR__ . '/nao-existe.key') === null, 'sem segredo = null');

echo $falhas === 0 ? "OK\n" : "FALHAS: $falhas\n";
exit($falhas === 0 ? 0 : 1);

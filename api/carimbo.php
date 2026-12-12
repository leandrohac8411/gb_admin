<?php
// Carimbo do aceite do contrato (página /contrato/). Recebe JSON { token, validacao? } e responde
// { ip, aparelho, em, selo } (+ { codigo, validacao } quando vierem os dados do documento).
// 400 = token inválido; 503 = segredo não instalado. GET só diz se o segredo está instalado.
require __DIR__ . '/_carimbo.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$segredo = cb_segredo();
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') { echo json_encode(['instalado' => $segredo !== null]); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); echo '{}'; exit; }
if ($segredo === null) { http_response_code(503); echo '{}'; exit; }
$pedido = json_decode((string)file_get_contents('php://input', false, null, 0, 2048), true);
if (!is_array($pedido)) { http_response_code(400); echo '{}'; exit; }
$c = cb_carimbo((string)($pedido['token'] ?? ''), (string)($_SERVER['REMOTE_ADDR'] ?? ''), (string)($_SERVER['HTTP_USER_AGENT'] ?? ''), time(), $segredo);
if ($c === null) { http_response_code(400); echo '{}'; exit; }
// Com os dados do documento, sai também o código de verificação e o selo da página /validar/.
if (isset($pedido['validacao'])) {
  $v = is_array($pedido['validacao']) ? cb_validacao($pedido['validacao'], $c['em'], $segredo) : null;
  if ($v === null) { http_response_code(400); echo '{}'; exit; }
  $c['codigo'] = cb_codigo((string)$pedido['token'], $segredo);
  $c['validacao'] = $v;
}
echo json_encode($c, JSON_UNESCAPED_UNICODE);

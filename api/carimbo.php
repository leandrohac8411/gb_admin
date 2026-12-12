<?php
// Carimbo do aceite do contrato (página /contrato/). Recebe JSON { token } e responde { ip, aparelho, em, selo }.
// 400 = token inválido; 503 = segredo não instalado. GET só diz se o segredo está instalado.
require __DIR__ . '/_carimbo.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$segredo = cb_segredo();
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') { echo json_encode(['instalado' => $segredo !== null]); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); echo '{}'; exit; }
if ($segredo === null) { http_response_code(503); echo '{}'; exit; }
$pedido = json_decode((string)file_get_contents('php://input', false, null, 0, 1024), true);
$c = cb_carimbo((string)($pedido['token'] ?? ''), (string)($_SERVER['REMOTE_ADDR'] ?? ''), (string)($_SERVER['HTTP_USER_AGENT'] ?? ''), time(), $segredo);
if ($c === null) { http_response_code(400); echo '{}'; exit; }
echo json_encode($c);

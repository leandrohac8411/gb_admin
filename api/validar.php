<?php
// Conferência do selo (página /validar/). Recebe JSON com os dados guardados do aceite
// { academia, numero, nome, cpf, em, hash, selo } e responde { valido }. Não lê nem grava o banco.
require __DIR__ . '/_carimbo.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); echo '{}'; exit; }
$segredo = cb_segredo();
if ($segredo === null) { http_response_code(503); echo '{}'; exit; }
$v = json_decode((string)file_get_contents('php://input', false, null, 0, 2048), true);
echo json_encode(['valido' => is_array($v) && cb_validacao_confere($v, $segredo)]);

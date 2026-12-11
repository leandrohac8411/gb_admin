<?php
// E-mails do login com a cara do BJJ Core: confirmação de e-mail e nova senha.
// Recebe JSON { tipo: "verificar", idToken, voltar } ou { tipo: "senha", email, voltar }.
// Responde { ok, enviado }. 503 = chave não instalada (o app usa o e-mail padrão do Firebase); 429 = muitas tentativas.
require __DIR__ . '/_email-conta.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responder($codigo, $enviado) {
  http_response_code($codigo);
  echo json_encode(['ok' => $codigo === 200, 'enviado' => $enviado]);
  exit;
}

// Aberto no navegador: só diz se a chave está instalada (para conferir a instalação; não mostra nada da chave).
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') { echo json_encode(['instalado' => ec_conta_servico() !== null]); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder(405, false);
$bruto = (string)file_get_contents('php://input', false, null, 0, 8192);
$pedido = json_decode($bruto, true);
if (!is_array($pedido)) responder(400, false);
$tipo = $pedido['tipo'] ?? '';
$voltar = (string)($pedido['voltar'] ?? '');

$conta = ec_conta_servico();
if (!$conta) responder(503, false);
$dir = sys_get_temp_dir();
$agora = time();

try {
  if ($tipo === 'verificar') {
    $idToken = (string)($pedido['idToken'] ?? '');
    if ($idToken === '' || strlen($idToken) > 4096) responder(400, false);
    $quem = ec_quem_e($idToken);
    if (!$quem) responder(401, false);
    [$email, $verificado] = $quem;
    if ($verificado) responder(200, true); // já confirmado: nada a mandar
    if (!ec_limite('verificar:' . $email, 5, 3600, $dir, $agora)) responder(429, false);
    $link = ec_link_conta('verifyEmail', ec_link_google('verificar', $email, ec_token($conta)), $voltar);
  } elseif ($tipo === 'senha') {
    $email = strtolower(trim((string)($pedido['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) responder(400, false);
    if (!ec_limite('senha-ip:' . ($_SERVER['REMOTE_ADDR'] ?? '0'), 5, 3600, $dir, $agora)
      || !ec_limite('senha:' . $email, 3, 3600, $dir, $agora)) responder(429, false);
    $google = ec_link_google('senha', $email, ec_token($conta));
    if ($google === null) responder(200, true); // conta não existe: mesma resposta (não revela quem tem conta)
    $link = ec_link_conta('resetPassword', $google, $voltar);
  } else {
    responder(400, false);
  }
  if ($link === '') throw new RuntimeException('sem código');
  [$assunto, $html, $texto] = ec_mensagem($tipo, $email, $link);
  if (!ec_enviar($email, $assunto, $html, $texto)) throw new RuntimeException('mail');
  responder(200, true);
} catch (Throwable $e) {
  error_log('BJJ Core email-conta: ' . $e->getMessage());
  responder(500, false); // o app manda o e-mail padrão do Firebase
}

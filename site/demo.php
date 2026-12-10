<?php
// Formulário "Solicitar demonstração" da landing (bjjcore.com.br): confere os campos e manda por e-mail.
// Roda na Hostinger (PHP + mail()), sem custo. Responde JSON para o landing-acoes.js.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$DESTINO = 'leandrohacarvalho@gmail.com';   // quem recebe os pedidos
$REMETENTE = 'contato@bjjcore.com.br';      // caixa que existe na Hostinger (Emails); sem ela o Gmail recusa
$MAX_POR_HORA = 5;                          // pedidos por endereço de internet (anti-abuso)

function responder($ok, $msg = '', $codigo = 200) {
  http_response_code($codigo);
  echo json_encode(['ok' => $ok, 'msg' => $msg], JSON_UNESCAPED_UNICODE);
  exit;
}
function campo($nome, $max) {
  $v = trim((string)($_POST[$nome] ?? ''));
  $v = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v); // sem quebra de linha (evita injetar cabeçalho)
  return mb_substr($v, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder(false, 'Método não permitido.', 405);

// Campo escondido: gente não preenche, robô preenche. Finge que deu certo.
if (campo('site', 100) !== '') responder(true);

$nome = campo('nome', 80);
$academia = campo('academia', 100);
$email = campo('email', 120);
$whats = preg_replace('/\D+/', '', campo('whatsapp', 30));
$cidade = campo('cidade', 80);
$alunos = campo('alunos', 40);
$FAIXAS = ['Até 50 alunos', 'Até 100 alunos', 'Até 150 alunos', 'Até 250 alunos', 'Acima de 250 alunos'];

if (mb_strlen($nome) < 2) responder(false, 'Preencha seu nome.', 422);
if (mb_strlen($academia) < 2) responder(false, 'Preencha o nome da academia.', 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) responder(false, 'Confira o e-mail.', 422);
if ($whats !== '' && (strlen($whats) < 10 || strlen($whats) > 13)) responder(false, 'Confira o WhatsApp (com DDD).', 422);
if (!in_array($alunos, $FAIXAS, true)) $alunos = 'Não informado';

// Limite por IP: no máximo $MAX_POR_HORA pedidos por hora.
$ip = $_SERVER['REMOTE_ADDR'] ?? '0';
$arq = sys_get_temp_dir() . '/bjjcore-demo-' . md5($ip);
$agora = time();
$vezes = array_filter(array_map('intval', explode(',', (string)@file_get_contents($arq))), fn($t) => $t > $agora - 3600);
if (count($vezes) >= $MAX_POR_HORA) responder(false, 'Muitos pedidos seguidos. Tente de novo mais tarde.', 429);
$vezes[] = $agora;
@file_put_contents($arq, implode(',', $vezes));

$assunto = "Pedido de demonstração: $academia";
$corpo = "Novo pedido de demonstração pelo site bjjcore.com.br\n\n"
  . "Nome: $nome\n"
  . "Academia: $academia\n"
  . "E-mail: $email\n"
  . 'WhatsApp: ' . ($whats !== '' ? $whats : 'não informado') . "\n"
  . 'Cidade: ' . ($cidade !== '' ? $cidade : 'não informada') . "\n"
  . "Tamanho: $alunos\n\n"
  . 'Enviado em ' . date('d/m/Y H:i') . " (horário do servidor)\n"
  . "Responda este e-mail para falar direto com a pessoa.\n";
$cabecalhos = [
  'From: BJJ Core <' . $REMETENTE . '>',
  'Reply-To: ' . $email,
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: 8bit',
];
$ok = @mail($DESTINO, '=?UTF-8?B?' . base64_encode($assunto) . '?=', $corpo, implode("\r\n", $cabecalhos), '-f' . $REMETENTE);
if (!$ok) responder(false, 'Não consegui enviar agora. Tente de novo em alguns minutos.', 500);
responder(true);

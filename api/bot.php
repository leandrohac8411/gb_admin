<?php
// Bot do WhatsApp: consulta as aulas e agenda a aula experimental. O pedido vai para academias/{a}/entradaBot
// e o painel junta em Prospects. Desenho: docs/superpowers/specs/2026-12-14-bot-whatsapp-design.md.
//   GET  ?acao=aulas&dias=7            (Authorization: Bearer <chave>)
//   POST ?acao=agendar  JSON {nome, telefone, turmaId, data, nascimento?, categoria?, obs?}
//   GET  ?acao=saude&academia=<id>     (sem chave: o "Testar agora" de Configurações)
require __DIR__ . '/_bot.php';
date_default_timezone_set('America/Sao_Paulo');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function sair($codigo, $corpo) { http_response_code($codigo); echo json_encode($corpo, JSON_UNESCAPED_UNICODE); exit; }
function erro($codigo, $msg) { sair($codigo, ['ok' => false, 'erro' => $msg]); }

$metodo = $_SERVER['REQUEST_METHOD'] ?? '';
$acao = (string)($_GET['acao'] ?? '');
$dir = sys_get_temp_dir();
$agora = time();
if (!ec_limite('bot-ip:' . ($_SERVER['REMOTE_ADDR'] ?? '0'), 60, 60, $dir, $agora)) erro(429, 'Muitos pedidos. Tente de novo em um minuto.');

$conta = ec_conta_servico();
if (!$conta) erro(503, 'Servidor sem a chave do Firebase instalada.');

// Testar agora: passo a passo, dizendo onde parou (o código e o motivo do Google; nada da chave).
if ($acao === 'saude' && $metodo === 'GET') {
  $a = (string)($_GET['academia'] ?? '');
  if (!preg_match('/^[A-Za-z0-9_-]{1,60}$/', $a)) erro(400, 'Academia inválida.');
  $falhou = fn($etapa, $e) => sair(500, ['ok' => false, 'etapa' => $etapa, 'detalhe' => trim(preg_replace('/^(token|firestore) /', '', $e->getMessage()))]);
  try { $token = ec_token($conta, BT_ESCOPO); } catch (Throwable $e) { error_log('BJJ Core bot: ' . $e->getMessage()); $falhou('token', $e); }
  try { $cfg = fs_ler("academias/$a/integracoes/bot", $token); } catch (Throwable $e) { error_log('BJJ Core bot: ' . $e->getMessage()); $falhou('firestore', $e); }
  sair(200, ['ok' => true, 'servidor' => true, 'ligado' => !empty($cfg['ativo']) && !empty($cfg['chaveHash'])]);
}

try {
  $token = ec_token($conta, BT_ESCOPO);

  // Daqui em diante, só com a chave da academia.
  $cab = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? (function_exists('getallheaders') ? (getallheaders()['Authorization'] ?? '') : '');
  if ($cab === '' && !empty($_SERVER['HTTP_X_CHAVE'])) $cab = 'Bearer ' . $_SERVER['HTTP_X_CHAVE']; // alternativa: cabeçalho X-Chave
  $chave = bt_separar_chave($cab);
  if (!$chave) erro(401, 'Chave ausente ou em formato errado.');
  [$a, $segredo] = $chave;
  $cfg = fs_ler("academias/$a/integracoes/bot", $token);
  if (!$cfg || !bt_chave_confere($segredo, $cfg['chaveHash'] ?? '')) erro(401, 'Chave inválida.');
  if (empty($cfg['ativo'])) erro(403, 'O bot está desligado nas Configurações.');
  $academia = fs_ler("academias/$a", $token);
  if (($academia['status'] ?? '') !== 'ativa') erro(403, 'Academia sem acesso ativo.');
  $turmas = array_values((array)(fs_ler("academias/$a/painel/turmas", $token)['itens'] ?? []));
  $hoje = date('Y-m-d');

  if ($acao === 'aulas' && $metodo === 'GET') {
    $dias = max(1, min(14, (int)($_GET['dias'] ?? 7)));
    sair(200, ['ok' => true, 'aulas' => bt_aulas($turmas, $hoje, $dias)]);
  }

  if ($acao === 'agendar' && $metodo === 'POST') {
    if (!ec_limite("bot-agendar:$a", 20, 3600, $dir, $agora)) erro(429, 'Muitos agendamentos nesta hora. Tente mais tarde.');
    $pedido = json_decode((string)file_get_contents('php://input', false, null, 0, 4096), true);
    if (!is_array($pedido)) erro(400, 'Corpo do pedido inválido (esperado JSON).');
    [$limpo, $motivo] = bt_validar($pedido, $turmas, $hoje);
    $em = date('c');
    $status = fs_ler("academias/$a/integracoes/botStatus", $token) ?? [];
    if ($motivo) {
      fs_gravar("academias/$a/integracoes/botStatus", bt_status($status, ['situacao' => 'recusado', 'nome' => bt_texto($pedido['nome'] ?? '', 80), 'motivo' => $motivo], $em), $token);
      erro(422, $motivo);
    }
    fs_criar("academias/$a/entradaBot", $limpo + ['recebidoEm' => $em], $token);
    $aula = null;
    foreach (bt_aulas($turmas, $limpo['data'], 1) as $x) if ($x['turmaId'] === $limpo['turmaId']) $aula = $x;
    fs_gravar("academias/$a/integracoes/botStatus", bt_status($status, ['situacao' => 'agendada', 'nome' => $limpo['nome'],
      'turma' => $aula['programa'] ?? '', 'data' => $limpo['data'], 'horario' => $aula['horario'] ?? ''], $em), $token);
    sair(200, ['ok' => true, 'mensagem' => bt_mensagem($aula ?? ['data' => $limpo['data'], 'horario' => '', 'programa' => ''])]);
  }

  erro(404, 'Ação desconhecida. Use aulas, agendar ou saude.');
} catch (Throwable $e) {
  error_log('BJJ Core bot: ' . $e->getMessage());
  erro(500, 'Erro no servidor. Tente de novo.');
}

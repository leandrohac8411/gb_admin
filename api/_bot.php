<?php
// Bot do WhatsApp: funções usadas pelo api/bot.php. Este arquivo não abre pelo navegador (.htaccess: api/_*).
// Desenho: docs/superpowers/specs/2026-12-14-bot-whatsapp-design.md.
require_once __DIR__ . '/_email-conta.php';

const BT_ESCOPO = 'https://www.googleapis.com/auth/datastore';
const BT_DIAS_MAX = 30;      // agenda até 30 dias à frente
const BT_IDADE_KIDS = 16;    // até 15 anos é kids (o mesmo do painel)
const BT_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// "Authorization: Bearer <academia>.<segredo>" → [academia, segredo] ou null.
function bt_separar_chave($cab) {
  if (!preg_match('/^Bearer ([A-Za-z0-9_-]{1,60})\.([A-Za-z0-9_-]{32})$/', trim((string)$cab), $m)) return null;
  return [$m[1], $m[2]];
}
function bt_chave_confere($segredo, $hashGuardado) {
  return is_string($hashGuardado) && strlen($hashGuardado) === 64 && hash_equals($hashGuardado, hash('sha256', $segredo));
}

function bt_data_ok($iso) {
  if (!is_string($iso) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $iso)) return false;
  $d = DateTime::createFromFormat('!Y-m-d', $iso);
  return $d && $d->format('Y-m-d') === $iso;
}
function bt_dia_semana($iso) { return (int)DateTime::createFromFormat('!Y-m-d', $iso)->format('w'); }
function bt_somar($iso, $dias) { return DateTime::createFromFormat('!Y-m-d', $iso)->modify(($dias >= 0 ? '+' : '') . $dias . ' day')->format('Y-m-d'); }
function bt_texto($v, $max) { return is_string($v) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]/u', ' ', $v)), 0, $max) : ''; }

// As aulas da grade de hoje até $dias-1 dias à frente, por dia e horário.
function bt_aulas($turmas, $hoje, $dias) {
  $saida = [];
  for ($i = 0; $i < $dias; $i++) {
    $data = bt_somar($hoje, $i);
    $dia = bt_dia_semana($data);
    $doDia = array_values(array_filter($turmas, fn($t) => isset($t['id'], $t['horario']) && (int)($t['diaSemana'] ?? -1) === $dia));
    usort($doDia, fn($a, $b) => strcmp((string)$a['horario'], (string)$b['horario']));
    foreach ($doDia as $t) $saida[] = ['turmaId' => (string)$t['id'], 'data' => $data, 'horario' => (string)$t['horario'],
      'programa' => (string)($t['programa'] ?? ''), 'categoria' => ($t['categoria'] ?? '') === 'kids' ? 'kids' : 'adulto', 'publico' => (string)($t['publico'] ?? '')];
  }
  return $saida;
}

// Confere o pedido do bot. Devolve [pedido limpo, null] ou [null, motivo em português].
function bt_validar($p, $turmas, $hoje) {
  $nome = bt_texto($p['nome'] ?? '', 80);
  if (mb_strlen($nome) < 3) return [null, 'Escreva o nome.'];
  $telefone = bt_texto($p['telefone'] ?? '', 20);
  $dig = strlen(preg_replace('/\D/', '', $telefone));
  if ($dig < 10 || $dig > 13) return [null, 'Telefone inválido.'];
  $data = $p['data'] ?? '';
  if (!bt_data_ok($data)) return [null, 'Data inválida.'];
  if ($data < $hoje) return [null, 'Escolha um dia de hoje em diante.'];
  if ($data > bt_somar($hoje, BT_DIAS_MAX)) return [null, 'Escolha um dia nos próximos 30 dias.'];
  $turma = null;
  foreach ($turmas as $t) if (($t['id'] ?? null) === ($p['turmaId'] ?? '')) $turma = $t;
  if (!$turma || !is_string($p['turmaId'])) return [null, 'Essa turma não existe.'];
  if ((int)($turma['diaSemana'] ?? -1) !== bt_dia_semana($data)) return [null, 'Essa turma não tem aula nesse dia.'];
  $catTurma = ($turma['categoria'] ?? '') === 'kids' ? 'kids' : 'adulto';
  $nasc = $p['nascimento'] ?? '';
  if ($nasc !== '' && $nasc !== null) {
    if (!bt_data_ok($nasc) || $nasc > $hoje) return [null, 'Data de nascimento inválida.'];
    $idade = DateTime::createFromFormat('!Y-m-d', $nasc)->diff(DateTime::createFromFormat('!Y-m-d', $hoje))->y;
    if (($idade < BT_IDADE_KIDS ? 'kids' : 'adulto') !== $catTurma) return [null, 'A idade não bate com a turma (kids vai até 15 anos).'];
  } else $nasc = '';
  $cat = $p['categoria'] ?? '';
  if (in_array($cat, ['kids', 'adulto'], true) && $cat !== $catTurma) return [null, 'A idade não bate com a turma (kids vai até 15 anos).'];
  $obsBruta = is_string($p['obs'] ?? null) ? trim($p['obs']) : '';
  if (mb_strlen($obsBruta) > 300) return [null, 'Observação muito longa.'];
  return [['nome' => $nome, 'telefone' => $telefone, 'turmaId' => $turma['id'], 'data' => $data, 'obs' => bt_texto($obsBruta, 300), 'nascimento' => $nasc], null];
}

function bt_mensagem($aula) {
  $d = DateTime::createFromFormat('!Y-m-d', $aula['data']);
  return 'Aula experimental marcada: ' . BT_SEMANA[(int)$d->format('w')] . ', ' . $d->format('d/m') . ', às '
    . str_replace(':', 'h', $aula['horario']) . ($aula['programa'] !== '' ? ' (' . $aula['programa'] . ')' : '') . '.';
}

// Status mostrado em Configurações: último pedido, contagem do mês, última recusa e os 10 últimos (sem telefone).
function bt_status($st, $evento, $em) {
  $st = is_array($st) ? $st : [];
  $mes = substr($em, 0, 7);
  $st['ultimoPedido'] = $em;
  $campo = $evento['situacao'] === 'recusado' ? 'recusadosPorMes' : 'porMes';
  $contagem = is_array($st[$campo] ?? null) ? $st[$campo] : [];
  $contagem[$mes] = (int)($contagem[$mes] ?? 0) + 1;
  krsort($contagem);
  $st[$campo] = array_slice($contagem, 0, 13, true);
  if ($evento['situacao'] === 'recusado') $st['ultimaRecusa'] = ['motivo' => (string)($evento['motivo'] ?? ''), 'em' => $em];
  unset($evento['telefone']);
  $recentes = is_array($st['recentes'] ?? null) ? $st['recentes'] : [];
  array_unshift($recentes, $evento + ['em' => $em]);
  $st['recentes'] = array_slice($recentes, 0, 10);
  return $st;
}

// ---------- Formato do Firestore (REST) ----------
if (!function_exists('array_is_list')) { // PHP anterior ao 8.1
  function array_is_list($a) { $i = 0; foreach ($a as $k => $_) if ($k !== $i++) return false; return true; }
}
function fs_valor($v) {
  if (array_key_exists('stringValue', $v)) return $v['stringValue'];
  if (array_key_exists('integerValue', $v)) return (int)$v['integerValue'];
  if (array_key_exists('doubleValue', $v)) return (float)$v['doubleValue'];
  if (array_key_exists('booleanValue', $v)) return (bool)$v['booleanValue'];
  if (array_key_exists('timestampValue', $v)) return $v['timestampValue'];
  if (array_key_exists('mapValue', $v)) return fs_doc($v['mapValue']);
  if (array_key_exists('arrayValue', $v)) return array_map('fs_valor', $v['arrayValue']['values'] ?? []);
  return null;
}
function fs_doc($doc) { return array_map('fs_valor', $doc['fields'] ?? []); }
function fs_para($v) {
  if ($v === null) return ['nullValue' => null];
  if (is_bool($v)) return ['booleanValue' => $v];
  if (is_int($v)) return ['integerValue' => (string)$v];
  if (is_float($v)) return ['doubleValue' => $v];
  if (is_array($v)) return array_is_list($v) ? ['arrayValue' => ['values' => array_map('fs_para', $v)]] : ['mapValue' => ['fields' => fs_campos($v)]];
  return ['stringValue' => (string)$v];
}
function fs_campos($a) { $r = []; foreach ($a as $k => $v) $r[(string)$k] = fs_para($v); return $r; }

// ---------- Partes que usam a internet ----------
function fs_url($caminho) { return 'https://firestore.googleapis.com/v1/projects/' . EC_PROJETO . '/databases/(default)/documents/' . $caminho; }
function fs_pedir($metodo, $url, $token, $corpo = null) {
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $metodo, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token, 'Content-Type: application/json']]);
  if ($corpo !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($corpo));
  $r = curl_exec($ch);
  $st = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return [$st, $r === false ? null : json_decode($r, true)];
}
// Lê um documento: array (os campos), null se não existe; erro do servidor vira exceção.
function fs_ler($caminho, $token) {
  [$st, $r] = fs_pedir('GET', fs_url($caminho), $token);
  if ($st === 404) return null;
  if ($st !== 200) throw new RuntimeException("firestore $st " . substr((string)($r['error']['status'] ?? ''), 0, 40));
  return fs_doc($r);
}
function fs_gravar($caminho, $dados, $token) {
  [$st] = fs_pedir('PATCH', fs_url($caminho), $token, ['fields' => fs_campos($dados)]);
  if ($st !== 200) throw new RuntimeException("gravar $caminho: $st");
}
function fs_criar($colecao, $dados, $token) {
  [$st] = fs_pedir('POST', fs_url($colecao), $token, ['fields' => fs_campos($dados)]);
  if ($st !== 200) throw new RuntimeException("criar $colecao: $st");
}

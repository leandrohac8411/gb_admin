<?php
// Carimbo do aceite do contrato: o servidor diz o IP, o aparelho e a hora e assina os três com um
// segredo que só a Hostinger tem (segredos/carimbo.key, ao lado do public_html). Assim o aceite guardado
// no banco pode ser conferido depois: quem mexer no IP ou na hora quebra o selo. Não grava nada no banco.

const CB_TOKEN = '/^[A-Za-z0-9]{32}$/';

function cb_segredo(?string $arquivo = null): ?string {
  $arquivo = $arquivo ?? dirname(__DIR__, 2) . '/segredos/carimbo.key';
  if (!is_readable($arquivo)) return null;
  $s = trim((string)file_get_contents($arquivo));
  return strlen($s) >= 32 ? $s : null;
}

function cb_selo(string $token, string $ip, string $aparelho, string $em, string $segredo): string {
  return hash_hmac('sha256', "$token|$ip|$aparelho|$em", $segredo);
}

function cb_conferir(string $token, string $ip, string $aparelho, string $em, string $segredo, string $selo): bool {
  return hash_equals(cb_selo($token, $ip, $aparelho, $em, $segredo), $selo);
}

// Os dados do pedido, já limpos: aparelho cortado em 300, IP em 64, hora em ISO 8601 UTC.
function cb_carimbo(string $token, string $ip, string $aparelho, int $agora, string $segredo): ?array {
  if (!preg_match(CB_TOKEN, $token)) return null;
  $ip = substr($ip, 0, 64);
  $aparelho = substr(preg_replace('/[\x00-\x1F\x7F]/', '', $aparelho), 0, 300);
  $em = gmdate('Y-m-d\TH:i:s\Z', $agora);
  return ['ip' => $ip, 'aparelho' => $aparelho, 'em' => $em, 'selo' => cb_selo($token, $ip, $aparelho, $em, $segredo)];
}

// ---------- Código de verificação e selo de conferência (página /validar/) ----------
// O código sai do token e do segredo: só quem aceitou recebe, e é sempre o mesmo para o mesmo contrato.
const CB_LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem I, O, 0 e 1 (confundem ao digitar)
const CB_CAMPOS = ['academia' => 120, 'numero' => 40, 'nome' => 120, 'cpf' => 20];

function cb_codigo(string $token, string $segredo): string {
  $b = hash_hmac('sha256', "codigo|$token", $segredo, true);
  $c = '';
  for ($i = 0; $i < 12; $i++) $c .= CB_LETRAS[ord($b[$i]) % 32];
  return $c;
}

function cb_texto_validacao(array $v): string {
  return implode('|', ['v1', $v['academia'], $v['numero'], $v['nome'], $v['cpf'], $v['em'], $v['hash']]);
}

// Dados do aceite que a página /validar/ mostra, com o selo. null = pedido inválido.
function cb_validacao(array $pedido, string $em, string $segredo): ?array {
  $v = [];
  foreach (CB_CAMPOS as $k => $max) {
    $x = $pedido[$k] ?? '';
    if (!is_string($x) || strlen($x) > $max) return null;
    $v[$k] = preg_replace('/[\x00-\x1F\x7F|]/', '', $x);
  }
  if (!is_string($pedido['hash'] ?? null) || !preg_match('/^[0-9a-f]{64}$/', $pedido['hash'])) return null;
  $v['hash'] = $pedido['hash'];
  $v['em'] = $em;
  $v['selo'] = hash_hmac('sha256', cb_texto_validacao($v), $segredo);
  return $v;
}

function cb_validacao_confere(array $v, string $segredo): bool {
  foreach (['academia', 'numero', 'nome', 'cpf', 'em', 'hash', 'selo'] as $k) if (!is_string($v[$k] ?? null)) return false;
  return hash_equals(hash_hmac('sha256', cb_texto_validacao($v), $segredo), $v['selo']);
}

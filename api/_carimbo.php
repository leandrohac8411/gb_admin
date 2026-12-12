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

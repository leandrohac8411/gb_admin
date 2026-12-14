<?php
// E-mails do login enviados pelo BJJ Core (confirmação de e-mail e nova senha), no lugar do e-mail padrão do Firebase.
// Funções usadas pelo api/email-conta.php. Este arquivo não abre pelo navegador (.htaccess: api/_*).
// Desenho: docs/superpowers/specs/2026-12-11-emails-proprios-design.md. Instalar a chave: docs/EMAILS.md.

const EC_REMETENTE = 'noreply@bjjcore.com.br';           // caixa criada na Hostinger (Emails)
const EC_PROJETO = 'gbadmin-48ff9';
const EC_API_KEY = 'AIzaSyCCRUq-P8RuI-mjzTPLwRUk-uy_AzoMf0Q'; // chave pública do navegador (a mesma do js/nuvem/config.js)
const EC_CONTA = 'https://bjjcore.com.br/conta/';
const EC_LOGO = 'https://bjjcore.com.br/img/bjjcore-logo.png';

// A chave fica FORA da pasta pública: na pasta "segredos", ao lado da pasta do site.
function ec_pasta_segredos() { return dirname(__DIR__, 2) . '/segredos'; }
function ec_arquivo_chave() { return dirname(__DIR__, 2) . '/segredos/firebase-admin.json'; }

// Só volta para o próprio sistema (mesma regra do js/logica/conta-acao.js).
function ec_voltar_seguro($url) {
  $u = parse_url((string)$url);
  if (!$u || ($u['scheme'] ?? '') !== 'https' || empty($u['host'])) return '';
  $h = strtolower($u['host']);
  $nosso = $h === 'bjjcore.com.br' || substr($h, -strlen('.bjjcore.com.br')) === '.bjjcore.com.br';
  return $nosso ? (string)$url : '';
}

// Do link do Google, só o código; o link do e-mail abre a página /conta do BJJ Core.
function ec_link_conta($modo, $linkGoogle, $voltar) {
  parse_str((string)parse_url((string)$linkGoogle, PHP_URL_QUERY), $q);
  $codigo = (string)($q['oobCode'] ?? '');
  if ($codigo === '') return '';
  $p = ['mode' => $modo, 'oobCode' => $codigo];
  $v = ec_voltar_seguro($voltar);
  if ($v !== '') $p['continueUrl'] = $v;
  return EC_CONTA . '?' . http_build_query($p, '', '&', PHP_QUERY_RFC3986);
}

function ec_esc($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

// [assunto, html, texto]
function ec_mensagem($tipo, $email, $link) {
  $senha = $tipo === 'senha';
  $assunto = $senha ? 'Crie uma nova senha no BJJ Core' : 'Confirme seu e-mail no BJJ Core';
  $titulo = $senha ? 'Vamos criar uma senha nova' : 'Falta só confirmar seu e-mail';
  $frase = $senha
    ? 'Recebemos um pedido para trocar a senha do acesso <b>' . ec_esc($email) . '</b>. Toque no botão abaixo e escolha a nova senha. O link vale por 1 hora.'
    : 'Oi! Seu acesso ao BJJ Core foi criado com o e-mail <b>' . ec_esc($email) . '</b>. Toque no botão abaixo para confirmar que ele é seu e liberar a entrada.';
  $botao = $senha ? 'Criar nova senha' : 'Confirmar meu e-mail';
  $rodape = $senha ? 'Não foi você? Ignore este e-mail: sua senha continua a mesma.' : 'Não pediu esse acesso? Pode ignorar este e-mail.';
  $l = ec_esc($link);
  $html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . ec_esc($assunto) . '</title></head>'
    . '<body style="margin:0;background:#f4f4f2"><div style="background:#f4f4f2;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#171717">'
    . '<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden">'
    . '<div style="background:#111111;padding:20px 28px"><img src="' . EC_LOGO . '" alt="BJJ Core" width="150" style="display:block;width:150px;height:auto;border:0"></div>'
    . '<div style="padding:28px"><h1 style="font-size:22px;margin:0 0 12px">' . $titulo . '</h1>'
    . '<p style="font-size:15px;line-height:1.6;margin:0 0 22px">' . $frase . '</p>'
    . '<p style="margin:0 0 26px"><a href="' . $l . '" style="display:inline-block;background:#e51d30;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:8px">' . $botao . '</a></p>'
    . '<p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:0">Se o botão não funcionar, copie este endereço no navegador:<br><a href="' . $l . '" style="color:#e51d30;word-break:break-all">' . $l . '</a></p>'
    . '<p style="font-size:13px;line-height:1.6;color:#6b6b6b;margin:18px 0 0">' . $rodape . '</p></div>'
    . '<div style="border-top:1px solid #eeeeee;padding:16px 28px;font-size:12px;color:#9a9a9a">BJJ Core · Gestão. Tecnologia. Evolução.</div>'
    . '</div></div></body></html>';
  $texto = "$titulo\n\n" . strip_tags(str_replace('<b>', '', $frase)) . "\n\n$botao: $link\n\n$rodape\n\nBJJ Core";
  return [$assunto, $html, $texto];
}

function ec_b64url($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }

// Pedido de token assinado com a chave da conta de serviço (vale 1 hora). O bot usa o escopo do Firestore.
function ec_jwt($conta, $agora, $escopo = 'https://www.googleapis.com/auth/identitytoolkit') {
  $cab = ec_b64url(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
  $carga = ec_b64url(json_encode([
    'iss' => $conta['client_email'], 'scope' => $escopo,
    'aud' => 'https://oauth2.googleapis.com/token', 'iat' => $agora, 'exp' => $agora + 3600
  ]));
  $assinatura = '';
  if (!openssl_sign("$cab.$carga", $assinatura, $conta['private_key'], OPENSSL_ALGO_SHA256)) throw new RuntimeException('assinatura');
  return "$cab.$carga." . ec_b64url($assinatura);
}

// true = pode; false = passou de $max pedidos dentro de $janela segundos.
function ec_limite($chave, $max, $janela, $dir, $agora) {
  $arq = $dir . '/limite-' . md5($chave);
  $vezes = array_values(array_filter(array_map('intval', explode(',', (string)@file_get_contents($arq))), fn($t) => $t > 0 && $t > $agora - $janela));
  if (count($vezes) >= $max) return false;
  $vezes[] = $agora;
  @file_put_contents($arq, implode(',', $vezes), LOCK_EX);
  return true;
}

// ---------- Partes que usam a internet ----------
function ec_post($url, $corpo, $cabecalhos = []) {
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12,
    CURLOPT_POSTFIELDS => is_array($corpo) ? json_encode($corpo) : $corpo,
    CURLOPT_HTTPHEADER => array_merge([is_array($corpo) ? 'Content-Type: application/json' : 'Content-Type: application/x-www-form-urlencoded'], $cabecalhos)
  ]);
  $r = curl_exec($ch);
  $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return [$status, $r === false ? null : json_decode($r, true)];
}

function ec_conta_servico() {
  $arq = ec_arquivo_chave();
  if (!is_readable($arq)) return null;
  $c = json_decode((string)file_get_contents($arq), true);
  return !empty($c['client_email']) && !empty($c['private_key']) ? $c : null;
}

// Token de acesso guardado na pasta segredos enquanto vale (renova 5 min antes).
function ec_token($conta, $escopo = 'https://www.googleapis.com/auth/identitytoolkit') {
  $cache = ec_pasta_segredos() . '/token-firebase' . (strpos($escopo, 'identitytoolkit') !== false ? '' : '-' . md5($escopo)) . '.json';
  $t = json_decode((string)@file_get_contents($cache), true);
  if (!empty($t['token']) && ($t['ate'] ?? 0) > time() + 300) return $t['token'];
  [$st, $r] = ec_post('https://oauth2.googleapis.com/token', http_build_query([
    'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => ec_jwt($conta, time(), $escopo)
  ]));
  if ($st !== 200 || empty($r['access_token'])) throw new RuntimeException('token ' . $st . ' ' . substr((string)($r['error'] ?? ''), 0, 60));
  @file_put_contents($cache, json_encode(['token' => $r['access_token'], 'ate' => time() + (int)($r['expires_in'] ?? 3600)]), LOCK_EX);
  @chmod($cache, 0600);
  return $r['access_token'];
}

// Confere o login pelo Google: devolve [email, verificado] da conta dona do token, ou null.
function ec_quem_e($idToken) {
  [$st, $r] = ec_post('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . EC_API_KEY, ['idToken' => $idToken], ['Referer: https://admin.bjjcore.com.br/']);
  $u = $r['users'][0] ?? null;
  return $st === 200 && !empty($u['email']) ? [strtolower($u['email']), !empty($u['emailVerified'])] : null;
}

// Link do Google para confirmar e-mail ou trocar senha. null quando a conta não existe.
function ec_link_google($tipo, $email, $token) {
  [$st, $r] = ec_post('https://identitytoolkit.googleapis.com/v1/projects/' . EC_PROJETO . '/accounts:sendOobCode', [
    'requestType' => $tipo === 'senha' ? 'PASSWORD_RESET' : 'VERIFY_EMAIL', 'email' => $email, 'returnOobLink' => true
  ], ['Authorization: Bearer ' . $token]);
  if ($st === 200 && !empty($r['oobLink'])) return $r['oobLink'];
  $erro = (string)($r['error']['message'] ?? '');
  if (strpos($erro, 'EMAIL_NOT_FOUND') === 0 || strpos($erro, 'USER_NOT_FOUND') === 0) return null;
  throw new RuntimeException('link: ' . $st . ' ' . $erro);
}

function ec_enviar($para, $assunto, $html, $texto) {
  $sep = 'bjjcore-' . bin2hex(random_bytes(8));
  $corpo = "--$sep\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($texto))
    . "--$sep\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
    . "--$sep--\r\n";
  $cab = ['From: BJJ Core <' . EC_REMETENTE . '>', 'MIME-Version: 1.0', "Content-Type: multipart/alternative; boundary=\"$sep\""];
  return @mail($para, '=?UTF-8?B?' . base64_encode($assunto) . '?=', $corpo, implode("\r\n", $cab), '-f' . EC_REMETENTE);
}

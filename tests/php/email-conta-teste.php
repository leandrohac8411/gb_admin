<?php
// Testes da parte do api/_email-conta.php que não usa a internet. Roda pelo tests/email-proprio.test.mjs.
require __DIR__ . '/../../api/_email-conta.php';
$falhas = 0;
function ok($cond, $nome) { global $falhas; if (!$cond) { $falhas++; echo "FALHOU: $nome\n"; } }

// Volta só para o próprio sistema.
ok(ec_voltar_seguro('https://aluno.bjjcore.com.br/') === 'https://aluno.bjjcore.com.br/', 'volta aluno');
ok(ec_voltar_seguro('https://bjjcore.com.br/x') === 'https://bjjcore.com.br/x', 'volta site');
ok(ec_voltar_seguro('https://bjjcore.com.br.mal.com/') === '', 'recusa domínio parecido');
ok(ec_voltar_seguro('http://bjjcore.com.br/') === '', 'recusa http');
ok(ec_voltar_seguro('javascript:alert(1)') === '', 'recusa javascript');
ok(ec_voltar_seguro('') === '', 'vazio');

// Link da /conta a partir do link do Google.
$l = ec_link_conta('verifyEmail', 'https://gbadmin-48ff9.firebaseapp.com/__/auth/action?mode=verifyEmail&oobCode=AB-c_9&apiKey=x&lang=en', 'https://aluno.bjjcore.com.br/');
ok($l === 'https://bjjcore.com.br/conta/?mode=verifyEmail&oobCode=AB-c_9&continueUrl=https%3A%2F%2Faluno.bjjcore.com.br%2F', 'link confirmação: ' . $l);
$l2 = ec_link_conta('resetPassword', 'https://x/__/auth/action?oobCode=Z1', 'https://mal.com/');
ok($l2 === 'https://bjjcore.com.br/conta/?mode=resetPassword&oobCode=Z1', 'link senha sem volta estranha: ' . $l2);
ok(ec_link_conta('verifyEmail', 'https://x/sem-codigo', '') === '', 'sem oobCode não monta link');

// E-mail: assunto, botão com o link, e-mail escapado, versão em texto.
[$assunto, $html, $texto] = ec_mensagem('verificar', 'a<b>@x.com', 'https://bjjcore.com.br/conta/?mode=verifyEmail&oobCode=Q');
ok($assunto === 'Confirme seu e-mail no BJJ Core', 'assunto confirmação');
ok(strpos($html, 'href="https://bjjcore.com.br/conta/?mode=verifyEmail&amp;oobCode=Q"') !== false, 'botão com link');
ok(strpos($html, 'a&lt;b&gt;@x.com') !== false && strpos($html, 'a<b>') === false, 'e-mail escapado');
ok(strpos($html, 'Confirmar meu e-mail') !== false, 'texto do botão');
ok(strpos($texto, 'https://bjjcore.com.br/conta/?mode=verifyEmail&oobCode=Q') !== false, 'texto com link');
[$a2, $h2] = ec_mensagem('senha', 'p@x.com', 'https://bjjcore.com.br/conta/?mode=resetPassword&oobCode=R');
ok($a2 === 'Crie uma nova senha no BJJ Core' && strpos($h2, 'Criar nova senha') !== false, 'e-mail de senha');

// Assinatura do pedido de token: confere com a chave pública.
$opc = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA];
foreach (['C:/xampp/php/extras/ssl/openssl.cnf', 'C:/xampp/apache/conf/openssl.cnf'] as $cnf) if (PHP_OS_FAMILY === 'Windows' && is_file($cnf)) { $opc['config'] = $cnf; break; }
$par = openssl_pkey_new($opc);
if ($par) {
  openssl_pkey_export($par, $privada, null, $opc);
  $publica = openssl_pkey_get_details($par)['key'];
  $jwt = ec_jwt(['client_email' => 'svc@p.iam.gserviceaccount.com', 'private_key' => $privada], 1000);
  [$h, $c, $s] = explode('.', $jwt);
  $dec = fn($x) => base64_decode(strtr($x, '-_', '+/'));
  $carga = json_decode($dec($c), true);
  ok(json_decode($dec($h), true) === ['alg' => 'RS256', 'typ' => 'JWT'], 'cabeçalho jwt');
  ok($carga['iss'] === 'svc@p.iam.gserviceaccount.com' && $carga['iat'] === 1000 && $carga['exp'] === 4600, 'carga jwt');
  ok($carga['aud'] === 'https://oauth2.googleapis.com/token' && strpos($carga['scope'], 'identitytoolkit') !== false, 'aud e escopo');
  ok(openssl_verify("$h.$c", $dec($s), $publica, OPENSSL_ALGO_SHA256) === 1, 'assinatura confere');
} else { echo "AVISO: openssl sem gerar chave aqui; pulei o teste do jwt\n"; }

// Limite por janela de tempo.
$dir = sys_get_temp_dir() . '/ec-teste-' . getmypid(); @mkdir($dir);
ok(ec_limite('k', 2, 3600, $dir, 100) && ec_limite('k', 2, 3600, $dir, 101), 'dentro do limite');
ok(!ec_limite('k', 2, 3600, $dir, 102), 'passou do limite');
ok(ec_limite('k', 2, 3600, $dir, 4000), 'janela passou, libera');
array_map('unlink', glob("$dir/*")); @rmdir($dir);

echo $falhas ? "FALHAS: $falhas\n" : "OK\n";
exit($falhas ? 1 : 0);

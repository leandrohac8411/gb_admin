import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";

test("vercel.json: CSP sem jsDelivr, com Firebase e cabeçalhos de segurança", () => {
  const v = JSON.parse(readFileSync("vercel.json", "utf8"));
  const h = Object.fromEntries(v.headers.find(x => x.source === "/(.*)").headers.map(x => [x.key, x.value]));
  const csp = h["Content-Security-Policy"];
  assert.ok(!csp.includes("jsdelivr"));
  assert.ok(csp.includes("script-src 'self' 'wasm-unsafe-eval' https://www.gstatic.com"));
  assert.ok(csp.includes("https://*.googleapis.com") && csp.includes("frame-ancestors 'none'"));
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.ok(h["Strict-Transport-Security"].includes("max-age="));
  assert.ok(h["Permissions-Policy"].includes("camera=(self)") && h["Permissions-Policy"].includes("geolocation=()"));
});

test(".vercelignore tira testes, docs e servidor", () => {
  const l = readFileSync(".vercelignore", "utf8").split(/\r?\n/);
  for (const x of ["tests", "docs", "servidor.py", "grade-diario.json"]) assert.ok(l.includes(x), x);
});

test("rostos.js carrega a face-api do próprio site", () => {
  assert.match(readFileSync("js/rostos.js", "utf8"), /const BASE = "\/vendor\/face-api"/);
});

test("modelos de reconhecimento presentes", () => {
  for (const m of ["ssd_mobilenetv1_model-weights_manifest.json", "face_landmark_68_model-weights_manifest.json", "face_recognition_model-weights_manifest.json"])
    assert.ok(existsSync(`vendor/face-api/model/${m}`), m);
});

test("servidor local também sem jsDelivr e servindo vendor/", () => {
  const s = readFileSync("servidor.py", "utf8");
  assert.ok(!s.includes("jsdelivr"));
  assert.ok(s.includes('"vendor/"'));
});

test("servidor local usa os mesmos cabeçalhos do vercel.json (sem drift)", () => {
  const s = readFileSync("servidor.py", "utf8");
  assert.ok(s.includes('open("vercel.json"'), "servidor.py lê vercel.json");
  assert.ok(s.includes("upgrade-insecure-requests"), "remove upgrade-insecure-requests no http local");
});

test("Vercel: /aluno vai para o portal em aluno.bjjcore.com.br (que roda na Hostinger)", () => {
  const v = JSON.parse(readFileSync("vercel.json", "utf8"));
  const r = s => (v.redirects || []).find(x => x.source === s);
  assert.equal(r("/aluno")?.destination, "https://aluno.bjjcore.com.br/");
  assert.equal(r("/aluno/:caminho*")?.destination, "https://aluno.bjjcore.com.br/:caminho*");
  // Temporário (307): dá para voltar atrás sem o navegador do aluno ficar preso no endereço antigo.
  assert.equal(r("/aluno").permanent, false);
  // O domínio do aluno não passa mais pela Vercel: nada de regra por host.
  assert.ok(![...v.headers, ...(v.rewrites || [])].some(x => x.has));
});

// Hostinger (LiteSpeed/Apache) ignora o vercel.json: o .htaccess faz o mesmo papel.
test(".htaccess bloqueia os arquivos internos (docs, tests, regras, servidor, configs e ocultos)", () => {
  const h = readFileSync(".htaccess", "utf8");
  assert.match(h, /RewriteRule \^\(docs\|tests\|ferramentas\|node_modules\)\(\/\|\$\) - \[F,L\]/);
  for (const a of ["servidor\\.py", "firestore\\.rules", "firebase\\.json", "package\\.json", "vercel\\.json", "grade-diario\\.json"]) assert.ok(h.includes(a), a);
  assert.match(h, /RewriteRule \(\^\|\/\)\\\.\(\?!well-known\) - \[F,L\]/, "arquivos ocultos (.git, .env...) bloqueados");
  assert.match(h, /Options -Indexes/);
  // As regras da fase 2 (multiacademia) também ficam fora do site.
  assert.ok(h.includes("firestore\\.rules(\\.fase2)?"), "firestore.rules.fase2 bloqueado");
  assert.match(readFileSync(".vercelignore", "utf8"), /^firestore\.rules\.fase2$/m);
});

test(".htaccess: mesmos cabeçalhos de segurança do vercel.json (sem diferença entre os dois servidores)", () => {
  const h = readFileSync(".htaccess", "utf8");
  const v = JSON.parse(readFileSync("vercel.json", "utf8"));
  const geral = v.headers.find(x => x.source === "/(.*)" && !x.has).headers;
  for (const { key, value } of geral) {
    if (key === "Permissions-Policy") continue;
    assert.ok(h.includes(`Header always set ${key} "${value}"`), key);
  }
  const ppGeral = geral.find(x => x.key === "Permissions-Policy").value;
  const ppAluno = v.headers.find(x => x.source === "/aluno(.*)").headers.find(x => x.key === "Permissions-Policy").value;
  // No site todo, sem GPS; só a pasta do portal (aluno/.htaccess) libera o GPS do check-in.
  // (O LiteSpeed da Hostinger não aplicou o SetEnvIf + env=, por isso a regra fica na pasta.)
  assert.ok(h.includes(`Header always set Permissions-Policy "${ppGeral}"`));
  assert.ok(!h.includes("env=PORTAL_ALUNO"));
  const pasta = readFileSync("aluno/.htaccess", "utf8");
  assert.ok(pasta.includes(`Header always set Permissions-Policy "${ppAluno}"`));
});

test(".htaccess: aluno.<domínio> abre o portal e /aluno abre o portal sem redirecionar", () => {
  const h = readFileSync(".htaccess", "utf8");
  assert.match(h, /RewriteCond %\{HTTP_HOST\} \^aluno\\. \[NC\]\s*\r?\nRewriteRule \^\$ aluno\/index\.html \[L\]/);
  assert.match(h, /RewriteRule \^aluno\$ aluno\/index\.html \[L\]/);
});

test(".vercelignore também tira o .htaccess (só serve na Hostinger)", () => {
  assert.ok(readFileSync(".vercelignore", "utf8").split(/\r?\n/).includes(".htaccess"));
});

// Hostinger: cada subdomínio abre a própria pasta (public_html/admin e public_html/aluno).
// Atalhos (links simbólicos guardados no Git) fazem essas pastas enxergarem os arquivos do site.
import { execSync } from "node:child_process";
const atalhos = () => Object.fromEntries(execSync("git ls-files -s admin aluno", { encoding: "utf8" }).trim().split(/\r?\n/)
  .map(l => l.split(/\s+/)).filter(([modo]) => modo === "120000")
  .map(([, blob, , caminho]) => [caminho, execSync(`git cat-file -p ${blob}`, { encoding: "utf8" })]));

test("admin.<domínio> (pasta admin/): atalhos para o painel e seus arquivos", () => {
  const a = atalhos();
  for (const [caminho, alvo] of [["admin/index.html", "../index.html"], ["admin/css", "../css"], ["admin/js", "../js"], ["admin/img", "../img"], ["admin/vendor", "../vendor"]])
    assert.equal(a[caminho], alvo, caminho);
});

test("aluno.<domínio> (pasta aluno/): atalhos para o visual, o código e as imagens do portal", () => {
  const a = atalhos();
  for (const [caminho, alvo] of [["aluno/css", "../css"], ["aluno/js", "../js"], ["aluno/img", "../img"]]) assert.equal(a[caminho], alvo, caminho);
});

test("pastas dos subdomínios com os cabeçalhos de segurança completos (o GPS só no portal)", () => {
  const v = JSON.parse(readFileSync("vercel.json", "utf8"));
  const geral = v.headers.find(x => x.source === "/(.*)" && !x.has).headers;
  const ppAluno = v.headers.find(x => x.source === "/aluno(.*)").headers.find(x => x.key === "Permissions-Policy").value;
  for (const [arquivo, pp] of [["admin/.htaccess", geral.find(x => x.key === "Permissions-Policy").value], ["aluno/.htaccess", ppAluno]]) {
    const h = readFileSync(arquivo, "utf8");
    for (const { key, value } of geral) assert.ok(h.includes(`Header always set ${key} "${key === "Permissions-Policy" ? pp : value}"`), `${arquivo}: ${key}`);
    assert.match(h, /RewriteRule \(\^\|\/\)\\.\(\?!well-known\) - \[F,L\]/, `${arquivo}: ocultos bloqueados`);
    assert.match(h, /Options -Indexes/);
  }
});

test(".vercelignore tira a pasta admin/ e os atalhos do aluno/ (a Vercel não precisa deles)", () => {
  const l = readFileSync(".vercelignore", "utf8").split(/\r?\n/);
  for (const x of ["admin", "aluno/css", "aluno/js", "aluno/img"]) assert.ok(l.includes(x), x);
});

test("Hostinger: HTML, CSS e JS sempre conferidos (o CDN e o navegador não seguram versão antiga por 7 dias)", () => {
  for (const arquivo of [".htaccess", "admin/.htaccess", "aluno/.htaccess"]) {
    const h = readFileSync(arquivo, "utf8");
    assert.match(h, /<FilesMatch "\\.\(html\|css\|js\|mjs\|json\|webmanifest\)\$">\s*\r?\n\s*Header set Cache-Control "no-cache"/, arquivo);
  }
});

// Landing do BJJ Core: bjjcore.com.br abre o site de apresentação (pasta site/); o painel fica em admin.<domínio>.
test(".htaccess: bjjcore.com.br (e www) abre a landing; os outros endereços continuam no painel", () => {
  const h = readFileSync(".htaccess", "utf8");
  assert.match(h, /RewriteCond %\{HTTP_HOST\} \^\(www\\.\)\?bjjcore\\.com\\.br\$ \[NC\]\r?\nRewriteRule \^\$ site\/index\.html \[L\]/);
});

test("landing (site/index.html) passa pela CSP: sem script inline, sem onclick, sem arquivo embutido", () => {
  const s = readFileSync("site/index.html", "utf8");
  assert.ok(!/<script>/.test(s), "script inline");
  assert.ok(!/\son[a-z]+="/.test(s), "onclick");
  assert.ok(!/data:(image|video)|atob\(/.test(s), "embutido");
  for (const m of s.matchAll(/(?:src="|url\()(\/site\/[^")]+)/g)) assert.ok(existsSync(m[1].slice(1)), m[1]);
  assert.match(s, /href="https:\/\/admin\.bjjcore\.com\.br"[^>]*>Entrar/);
  for (const f of readdirSync("site/js")) assert.ok(!/data:(image|video)|atob\(/.test(readFileSync(`site/js/${f}`, "utf8")), f);
});

// professor.<domínio>: a Hostinger usa a pasta professor/ como raiz; css, js, img e vendor chegam por atalhos.
test("professor.<domínio> (pasta professor/): atalhos e segurança completa", () => {
  for (const x of ["css", "js", "img", "vendor"]) assert.equal(readFileSync(`professor/${x}`, "utf8"), `../${x}`, x);
  const v = JSON.parse(readFileSync("vercel.json", "utf8")), geral = v.headers.find(x => x.source === "/(.*)" && !x.has).headers;
  const h = readFileSync("professor/.htaccess", "utf8");
  for (const { key, value } of geral) assert.ok(h.includes(`Header always set ${key} "${value}"`), key);
  assert.match(h, /RewriteRule \(\^\|\/\)\\\.\(\?!well-known\) - \[F,L\]/);
  assert.match(h, /<FilesMatch "\\.\(html\|css\|js\|mjs\|json\|webmanifest\)\$">\s*\r?\n\s*Header set Cache-Control "no-cache"/);
  const l = readFileSync(".vercelignore", "utf8").split(/\r?\n/);
  for (const x of ["professor/css", "professor/js", "professor/img", "professor/vendor"]) assert.ok(l.includes(x), x);
});

test("landing: pedido de demonstração vai para o demo.php e a política de privacidade existe", () => {
  const s = readFileSync("site/index.html", "utf8");
  for (const n of ["nome", "academia", "email", "whatsapp", "cidade", "alunos", "site"]) assert.match(s, new RegExp(`name="${n}"`), n);
  assert.match(readFileSync("site/js/landing-acoes.js", "utf8"), /fetch\("\/site\/demo\.php"/);
  const php = readFileSync("site/demo.php", "utf8");
  assert.match(php, /FILTER_VALIDATE_EMAIL/);
  assert.match(php, /campo\('site', 100\) !== ''/, "campo escondido contra robô");
  assert.ok(php.includes(String.raw`[\x00-\x1F\x7F]+/u`), "sem quebra de linha nos campos (cabeçalho de e-mail)");
  assert.match(readFileSync(".htaccess", "utf8"), /RewriteRule \^privacidade\$ site\/privacidade\.html \[L\]/);
  assert.ok(existsSync("site/privacidade.html"));
  assert.match(s, /href="\/privacidade"/);
});

test("modelo de rosto guardado por 1 ano (Hostinger e Vercel): os arquivos nunca mudam", () => {
  const h = readFileSync("vendor/face-api/.htaccess", "utf8");
  assert.match(h, /Header set Cache-Control "public, max-age=31536000, immutable"/);
  assert.match(h, /Header unset Expires/);
  const v = JSON.parse(readFileSync("vercel.json", "utf8"));
  const regra = v.headers.find(x => x.source === "/vendor/(.*)");
  assert.equal(regra.headers.find(x => x.key === "Cache-Control").value, "public, max-age=31536000, immutable");
});

test("o modelo de rosto começa a carregar quando a tela da foto abre (antes de tirar a foto)", () => {
  assert.match(readFileSync("js/rostos.js", "utf8"), /export function prepararReconhecimento\(\)/);
  for (const arq of ["js/telas/checkins.js", "js/professor/telas/aula.js", "js/telas/rosto.js"])
    assert.match(readFileSync(arq, "utf8"), /prepararReconhecimento\(\)/, arq);
});

test("cartões de resumo no celular: 2 por linha e o último sozinho ocupa a linha toda", () => {
  const css = readFileSync("css/admin.css", "utf8");
  assert.ok(css.includes("@media (max-width:699px){.kpis,.kpis.kpis2{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis>:last-child:nth-child(odd){grid-column:1/-1;min-height:0}}"));
});

test("prospects: 4 cartões de resumo, com os novos do mês (fecha a linha no celular)", () => {
  const s = readFileSync("js/telas/operacao.js", "utf8");
  assert.ok(s.includes('kpi("Novos no mês", novosMes, `chegaram em ${nomeMes(Number(hoje.slice(5, 7)))}`)'));
  assert.ok(s.includes('const novosMes = d.prospects.filter(p => String(p.criadoEm || "").slice(0, 7) === hoje.slice(0, 7)).length;'));
  assert.match(readFileSync("css/admin.css", "utf8"), /\.kpis>:last-child:nth-child\(odd\)\{grid-column:1\/-1;min-height:0\}/);
});

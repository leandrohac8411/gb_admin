// Carimbo do aceite do contrato (api/carimbo.php): IP, aparelho, hora e selo HMAC (plano 2026-12-11, tarefa 5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const temPhp = (() => { try { execFileSync("php", ["-v"], { stdio: "ignore" }); return true; } catch { return false; } })();
test("PHP: selo confere e quebra quando algo muda", { skip: !temPhp && "sem php nesta máquina" }, () => {
  const saida = execFileSync("php", ["tests/php/carimbo-teste.php"], { encoding: "utf8" });
  assert.match(saida, /^OK/);
});

test("endpoint: segredo fora do site e nada gravado no banco", () => {
  const lib = readFileSync("api/_carimbo.php", "utf8"), ep = readFileSync("api/carimbo.php", "utf8");
  assert.ok(lib.includes("dirname(__DIR__, 2) . '/segredos/carimbo.key'"));
  assert.ok(!/firestore|googleapis/i.test(lib + ep));
  assert.ok(ep.includes("['instalado' => $segredo !== null]"));
  assert.ok(readFileSync(".gitignore", "utf8").includes("segredos/"));
});

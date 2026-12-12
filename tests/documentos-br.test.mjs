// CPF e CNPJ: dígitos verificadores, formato e máscara (plano 2026-12-11, tarefa 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpfValido, formatarCpf, mascararCpf, cnpjValido, formatarCnpj } from "../js/logica/documentos-br.js";

test("CPF: aceita com e sem pontuação e recusa o inválido", () => {
  assert.equal(cpfValido("529.982.247-25"), "52998224725");
  assert.equal(cpfValido("52998224725"), "52998224725");
  assert.equal(cpfValido("111.111.111-11"), "");
  assert.equal(cpfValido("529.982.247-24"), "");
  assert.equal(cpfValido(""), "");
  assert.equal(cpfValido(null), "");
});

test("CPF: formato e máscara", () => {
  assert.equal(formatarCpf("52998224725"), "529.982.247-25");
  assert.equal(mascararCpf("52998224725"), "***.982.247-**");
  assert.equal(formatarCpf(""), "");
});

test("CNPJ: dígitos verificadores e formato", () => {
  assert.equal(cnpjValido("11.222.333/0001-81"), "11222333000181");
  assert.equal(cnpjValido("11.111.111/1111-11"), "");
  assert.equal(cnpjValido("11.222.333/0001-80"), "");
  assert.equal(formatarCnpj("11222333000181"), "11.222.333/0001-81");
});

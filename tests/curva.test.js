import test from "node:test";
import assert from "node:assert/strict";
import { curva } from "../js/charts.js";
import { SPECS, chaveLogin } from "../js/sources.js";

test("curva passa pelos pontos e não ultrapassa os valores", () => {
  const d = curva([[0, 10], [30, 0], [60, 0], [90, 8]]);
  assert.ok(d.startsWith("M0,10C") && d.endsWith(" 90,8"));
  const ys = [...d.matchAll(/,(-?[\d.]+)/g)].map((m) => +m[1]);
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 10);
});

test("usuários: guarda só login e nome, login sem zero à esquerda", () => {
  const [r] = SPECS.find((s) => s.id === "usuario").map({ LOGIN: "0438001097", CPF: "x", NOME: "Fulana Teste", TELEFONE: "y" });
  assert.deepEqual(r, { login: "438001097", nome: "FULANA TESTE" });
  assert.equal(chaveLogin("438001097"), chaveLogin("0438001097"));
});

test("nomeCurto: nome e sobrenome", async () => {
  const { nomeCurto } = await import("../js/norm.js");
  assert.equal(nomeCurto("ANA MARIA DA SILVA SOUZA"), "ANA SOUZA");
  assert.equal(nomeCurto("JOSE DOS SANTOS JUNIOR"), "JOSE SANTOS JUNIOR");
  assert.equal(nomeCurto("004512"), "004512");
});

import test from "node:test";
import assert from "node:assert/strict";
import { colunas, parHbar, rosca, placasTemp, dispersao } from "../js/charts.js";

test("gráficos: sem NaN nos casos de borda", () => {
  const dados = [{ dia: "2026-03-01", a: 0, e: 0 }];
  const saidas = [
    colunas({ dados, series: [{ chave: "a", nome: "A", cor: "#000" }], linha: { chave: "e", nome: "E", cor: "#111" }, valores: true, rotulo: (d) => d.dia, titulo: "t" }).svg,
    parHbar({ itens: [{ nome: "x", a: 0, b: 0 }], a: { chave: "a", nome: "A", cor: "#000" }, b: { chave: "b", nome: "B", cor: "#111" } }),
    rosca({ rotulo: "r", parte: { v: 0, nome: "s", cor: "#000" }, resto: { v: 0, nome: "n", cor: "#111" } }),
    placasTemp([{ nome: "AAA0A00", n: 1, media: null }]),
    placasTemp([{ nome: "AAA0A00", n: 1, media: 3 }]),
    dispersao({ pontos: [{ dia: "2026-03-01", temp: 0 }], dias: ["2026-03-01"], limite: 0 }),
  ];
  for (const s of saidas) assert.ok(!/NaN|Infinity|undefined/.test(s), s);
});

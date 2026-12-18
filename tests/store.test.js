import test from "node:test";
import assert from "node:assert/strict";
import { mesclar } from "../js/store.js";

const arq = (hash, min, max, registros) => ({ hash, arquivo: hash + ".xlsx", min, max, registros });
const r = (ref, v) => ({ ref, v });

test("mesclar: mesmo hash não muda nada", () => {
  const a = mesclar(null, arq("h1", "2026-03-01", "2026-03-02", [r("2026-03-01", 1)]));
  const b = mesclar(a, arq("h1", "2026-03-01", "2026-03-02", [r("2026-03-01", 99)]));
  assert.equal(b.duplicado, true);
  assert.deepEqual(b.rows, a.rows);
});

test("mesclar: exportação nova do mesmo período substitui só o intervalo dela", () => {
  const a = mesclar(null, arq("h1", "2026-03-01", "2026-03-10", [r("2026-03-01", 1), r("2026-03-10", 2)]));
  const b = mesclar(a, arq("h2", "2026-03-05", "2026-03-20", [r("2026-03-10", 3), r("2026-03-20", 4)]));
  assert.deepEqual(b.rows.map((x) => x.v), [1, 3, 4]); // o 2 (dia 10) foi substituído pelo 3
  assert.equal(b.arquivos.length, 2);
});

test("mesclar: o registro guardado não carrega as linhas dentro de 'arquivos'", () => {
  const a = mesclar(null, arq("h1", "2026-03-01", "2026-03-01", [r("2026-03-01", 1)]));
  assert.equal(a.arquivos[0].registros, undefined);
});

test("mesclar: partes de uma exportação dividida se somam, mesmo com períodos sobrepostos", async () => {
  const { ehParte } = await import("../js/importer.js");
  assert.ok(ehParte("LFTG0171 (2).xlsx") && ehParte("WYMS-EXPORT-DLG0406107W - 3.csv"));
  assert.ok(!ehParte("WYMS-EXPORT-DLG0406119W-1796905205.csv") && !ehParte("Base Expedido.xlsx"));
  const a = mesclar(null, { hash: "1", min: "2026-01-01", max: "2026-12-31", parte: true, registros: [{ ref: "2026-03-01", k: 1 }] });
  const b = mesclar(a, { hash: "2", min: "2026-01-01", max: "2026-12-31", parte: true, registros: [{ ref: "2026-03-01", k: 2 }] });
  assert.equal(b.rows.length, 2);
});

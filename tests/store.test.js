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

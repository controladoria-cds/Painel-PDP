// Fontes novas e cadastros. Dados sintéticos.
import test from "node:test";
import assert from "node:assert/strict";
import { lerAba, chaveCab } from "../js/sources.js";
import { mesclar } from "../js/store.js";

test("chaveCab: data do Excel (serial ou dd/mm/aaaa) vira AAAAMMDD; texto segue normalizado", () => {
  assert.equal(chaveCab(46082), "20260301"); // 01/03/2026
  assert.equal(chaveCab("01/03/2026"), "20260301");
  assert.equal(chaveCab("Cd Item"), "CDITEM");
});

test("Custo Item: colunas de competência viram linhas item × mês; filial preservada", () => {
  const m = [["Relatório"], ["Emp", "Filial", "Cd Item", "Nm Item", 46082, 46113],
    ["1", "10", "0042", "Frango", 12.5, null], ["1", "20", "0042", "Frango", 13.5, 14]];
  const r = lerAba(m);
  assert.equal(r.fonte, "custo");
  assert.equal(r.dim, true);
  assert.deepEqual(r.registros.map((x) => [x.filial, x.item, x.mes, x.custo]), [["10", "0042", "2026-03", 12.5], ["20", "0042", "2026-03", 13.5], ["20", "0042", "2026-04", 14]]);
  assert.equal(r.min, null);
});

test("Base Itens e Frete: cadastros, motorista não é guardado", () => {
  const it = lerAba([["ITEM", "DESCRIÇÃO - ITEM", "TP PESO", "KG MED"], ["0042", "Coxa", "VARIAVEL", "10,5"]]);
  assert.deepEqual([it.fonte, it.registros[0].item, it.registros[0].kgMed], ["item", "0042", 10.5]);
  const fr = lerAba([["x"], ["Nr Ordem Embarque Trc", "Cd Viagem Transporte", "Cd Filial", "Cd Placa Veiculo", "Cd Placa Dianteira", "Cd Motorista"], ["1001", "V9", "10", "abc1d23", null, "MOT123"]]);
  assert.equal(fr.fonte, "frete");
  assert.ok(!JSON.stringify(fr.registros).includes("MOT123"));
});

test("mesclar de cadastro substitui tudo; mesmo hash não muda", () => {
  const a = mesclar(null, { hash: "h1", dim: true, registros: [{ item: "1" }, { item: "2" }] });
  const b = mesclar(a, { hash: "h2", dim: true, registros: [{ item: "3" }] });
  assert.deepEqual(b.rows, [{ item: "3" }]);
  assert.equal(mesclar(b, { hash: "h2", dim: true, registros: [] }).duplicado, true);
});

test("Teste de aderência: uma linha por aplicação, itens dentro", () => {
  const m = [["ID", "DATA DA APLICAÇÃO DO TESTE", "AGENTE", "PLACA", "INFORME A OE", "QUANTIDADE DE PRODUTOS", "CODIGO PRODUTO 1", "QUANTIDADE DO PRODUTO 1", "CODIGO PRODUTO 2", "QUANTIDADE DO PRODUTO 2"],
    ["t1", "05/03/2026 09:00", "ana", "abc1d23", "1001", "2", "0042", "3", "0043", "1"]];
  const r = lerAba(m);
  assert.equal(r.fonte, "teste");
  assert.equal(r.registros.length, 1);
  assert.deepEqual(r.registros[0].itens, [{ item: "0042", qtd: 3 }, { item: "0043", qtd: 1 }]);
  assert.equal(r.registros[0].placa, "ABC1D23");
});

test("Amostragem: cada caixa preenchida vira uma medição", () => {
  const m = [["ID", "Data Coleta", "CODIGO DO PRODUTO", "SIF", "QUANTIDADE DE CAIXAS", "PESO BALANÇA CAIXA 1", "PESO ETIQUETA CAIXA 1", "PESO BALANÇA CAIXA 2", "PESO ETIQUETA CAIXA 2"],
    ["s1", "05/03/2026 09:00", "0042", "SIF1", "2", "10,2", "10", "9,9", "10"]];
  const r = lerAba(m);
  assert.equal(r.fonte, "amostra");
  assert.deepEqual(r.registros.map((x) => [x.caixa, x.pesoBal, x.pesoEtq]), [[1, 10.2, 10], [2, 9.9, 10]]);
});

test("LEMG0148: reconhece pelo cabeçalho e guarda viagem, placa e item", () => {
  const m = [["x"], ["Dt Atualizacao", "Cd Filial", "Cd Nota Fiscal", "Cd Nota Fiscal Acb", "Cd Viagem Transporte", "Cd Placa Rcb", "Cd Item", "Qt Peso Nota", "Kg Divergentes Abs"],
    ["10/03/2026 08:00", "10", "N1", "N9", "V9", "abc1d23", "0042", "50", "2"]];
  const r = lerAba(m);
  assert.equal(r.fonte, "devdet");
  assert.deepEqual([r.registros[0].viagem, r.registros[0].placa, r.registros[0].item, r.registros[0].pesoNota], ["V9", "ABC1D23", "0042", 50]);
});

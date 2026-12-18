// Dados 100% sintéticos. Rodar: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { norm, NUM, DT, COD, PLACA, dataAjustada } from "../js/norm.js";
import { lerAba, detectar } from "../js/sources.js";
import { kpis, serieDiaria, cobre, meses } from "../js/rules.js";

test("norm: cabeçalho com quebra de linha, acento e símbolo", () => {
  assert.equal(norm("AGENTE DE\nPREVENÇÃO"), "AGENTEDEPREVENCAO");
  assert.equal(norm("AVARIA?"), "AVARIA");
  assert.equal(norm("PRÉ FRIO"), "PREFRIO");
});

test("COD preserva zero à esquerda e tira .0", () => {
  assert.equal(COD("00123"), "00123");
  assert.equal(COD("456.0"), "456");
  assert.equal(COD(789), "789");
});

test("NUM: vírgula decimal, milhar e sinal", () => {
  assert.equal(NUM("1.234,56"), 1234.56);
  assert.equal(NUM("-12,5"), -12.5);
  assert.equal(NUM("abc"), null);
  assert.equal(NUM(null), null);
});

test("DT: serial do Excel, dd/mm/aaaa e ISO; data impossível é rejeitada", () => {
  assert.equal(DT(46023.5), "2026-01-01 12:00:00"); // 46023 = 01/01/2026
  assert.equal(DT("05/03/2026 10:59:00"), "2026-03-05 10:59:00");
  assert.equal(DT("2026-03-05T08:00:00"), "2026-03-05 08:00:00");
  assert.equal(DT("31/02/2026"), null);
  assert.equal(DT("texto"), null);
});

test("data ajustada: 10h59 fica no dia, 11h00 vai para o seguinte", () => {
  assert.equal(dataAjustada("2026-03-05 10:59:59"), "2026-03-05");
  assert.equal(dataAjustada("2026-03-05 11:00:00"), "2026-03-06");
  assert.equal(dataAjustada("2026-03-31 23:00:00"), "2026-04-01");
});

test("PLACA: normaliza hífen e texto em volta", () => {
  assert.equal(PLACA("abc-1d23"), "ABC1D23");
  assert.equal(PLACA("Outro(a) - RYG2G71"), "RYG2G71");
});

const expMatrix = [
  ["Relatório 2"],
  ["Dt Faturamento Nfs", "Nr Ordem Embarque Trc", "Cd Nota Fiscal", "Cd Placa Veiculo", "Qt Peso Bruto", "Tp Faturamento", "CPF Motorista"],
  ["05/03/2026 10:59:00", "1001", "N1", "abc1d23", "100,5", "VENDA", "11111111111"],
  ["05/03/2026 11:30:00", "1001", "N2", "ABC1D23", "50", "VENDA", "11111111111"], // OE repetida, outro item/NF
  ["06/03/2026 08:00:00", "1002", "N3", "XYZ9A87", "70", "VENDA", "22222222222"],
  [null, null, null, null, null, null, null],
  ["data ruim", "1003", "N4", "AAA1A11", "1", "VENDA", null],
];

test("lerAba: acha cabeçalho na linha 2, ignora vazias, rejeita sem data e não guarda CPF", () => {
  const r = lerAba(expMatrix);
  assert.equal(r.fonte, "exp");
  assert.equal(r.header, 2);
  assert.equal(r.lidas, 4);
  assert.equal(r.rejeitadas, 1);
  assert.equal(r.rejeicoes[0].linha, 7);
  assert.ok(!JSON.stringify(r.registros).includes("1111111111"), "CPF não pode aparecer nos registros");
  assert.deepEqual(r.registros.map((x) => x.ref), ["2026-03-05", "2026-03-06", "2026-03-06"]);
});

test("detectar: aba desconhecida devolve null", () => {
  assert.equal(detectar([["a", "b"], [1, 2]]), null);
});

test("lerAba: cabeçalho duplicado usa a 1ª coluna", () => {
  const m = [["ID", "Data Coleta", "AGENTE DE PREVENÇÃO", "AVARIA?", "FIM DE CONFERENCIA", "PROCESSO", "INFORME A OE", "PROCESSO"],
    ["a1", "05/03/2026 09:00", "ana", "NÃO", "05/03/2026 09:30", "EXPEDIÇÃO", "1001", "OUTRO"]];
  assert.equal(lerAba(m).registros[0].processo, "EXPEDIÇÃO");
});

test("erro: cada bloco preenchido vira uma linha, com ID e posição do bloco", () => {
  const m = [["ID", "Data Coleta", "PESO AUDITADO", "OE", "PROCESSO", "TIPO DIVERGENCIA 1", "CODIGO PRODUTO 1", "QUANTIDADE PRODUTO 1", "TIPO DIVERGENCIA 2", "CODIGO PRODUTO 2", "QUANTIDADE PRODUTO 2"],
    ["e1", "05/03/2026 09:00", "10,5", "1001", "EXPEDIÇÃO", "SOBRA", "0042", "2", "FALTA", "0043", "1"],
    ["e2", "05/03/2026 09:10", "5", "1002", "EXPEDIÇÃO", "SOBRA", "0042", "1", null, null, null]];
  const r = lerAba(m);
  assert.equal(r.fonte, "erro");
  assert.equal(r.registros.length, 3);
  assert.deepEqual(r.registros.map((x) => [x.id, x.bloco, x.tipo]), [["e1", 1, "SOBRA"], ["e1", 2, "FALTA"], ["e2", 1, "SOBRA"]]);
  assert.equal(r.registros[0].item, "0042");
});

// ---- KPIs ----
const aud = (id, oe, ref, processo = "EXPEDIÇÃO") => ({ id, oe, ref, processo });
const base = () => ({
  exp: [{ oe: "1", ref: "2026-03-05" }, { oe: "1", ref: "2026-03-05" }, { oe: "2", ref: "2026-03-05" }, { oe: "3", ref: "2026-03-10" }, { oe: "4", ref: "2026-03-31" }],
  aud: [aud("a", "1", "2026-03-05"), aud("b", "1", "2026-03-05"), aud("c", "2", "2026-03-05"), aud("d", "9", "2026-03-06", "RECEBIMENTO")],
  erro: [{ id: "a", bloco: 1, ref: "2026-03-05", tipo: "SOBRA" }, { id: "a", bloco: 2, ref: "2026-03-05", tipo: "FALTA" }],
  prefrio: [{ oe: "1", ref: "2026-03-05", temp: -2 }, { oe: "1", ref: "2026-03-05", temp: -4 }],
  dev: [{ nf: "N1", cliente: "C1", ref: "2026-03-07", peso: 10.5 }, { nf: "N1", cliente: "C1", ref: "2026-03-07", peso: 4 }, { nf: "N2", cliente: "C2", ref: "2026-03-08", peso: 1 }],
});

test("kpis: OE repetida conta uma vez; auditoria só de EXPEDIÇÃO; sobras separadas das demais divergências", () => {
  const k = kpis(base(), "2026-03");
  assert.equal(k.expedidas.valor, 4);
  assert.equal(k.auditadas.valor, 2);
  assert.equal(k.auditadas.eventos, 3);
  assert.equal(k.errosSobra.valor, 1);
  assert.equal(k.errosSobra.divergencias, 2);
  assert.equal(k.cobertura.valor, 0.5);
  assert.equal(k.pctErros.valor, 0.5);
  assert.equal(k.acuracidade.valor, 0.5);
});

test("kpis: pré-frio com duas medições na mesma OE cobre uma OE; média sobre as medições", () => {
  const k = kpis(base(), "2026-03");
  assert.equal(k.prefrio.oes, 1);
  assert.equal(k.prefrio.valor, 0.25);
  assert.equal(k.prefrio.media, -3);
});

test("kpis: devolução soma kg sem arredondar, NF e clientes distintos", () => {
  const k = kpis(base(), "2026-03");
  assert.equal(k.devolucao.valor, 15.5);
  assert.equal(k.devolucao.nfs, 2);
  assert.equal(k.devolucao.clientes, 2);
});

test("kpis: fonte ausente é 'sem-base'; fonte que cobre o mês com 0 efetivo é zero", () => {
  const d = base();
  d.erro = [];
  assert.equal(kpis(d, "2026-03").errosSobra.estado, "sem-base");
  assert.equal(kpis(d, "2026-03").acuracidade.estado, "sem-base");
  d.erro = [{ id: "z", bloco: 1, ref: "2026-03-01", tipo: "FALTA" }]; // cobre o mês, nenhuma sobra
  const k = kpis(d, "2026-03");
  assert.equal(k.errosSobra.estado, "ok");
  assert.equal(k.errosSobra.valor, 0);
  assert.equal(k.acuracidade.valor, 1);
});

test("kpis: denominador zero vira sem-base, não 0%", () => {
  const d = base();
  d.exp = [{ oe: "7", ref: "2026-02-01" }, { oe: "8", ref: "2026-04-01" }]; // cobre março por intervalo, mas sem OE em março
  const k = kpis(d, "2026-03");
  assert.equal(k.expedidas.valor, 0);
  assert.equal(k.cobertura.estado, "sem-base");
});

test("cobre/meses/serieDiaria", () => {
  const d = base();
  assert.equal(cobre(d, "exp", "2026-04"), false);
  assert.deepEqual(meses(d), ["2026-03"]);
  const s = serieDiaria(d, "2026-03");
  assert.equal(s.length, 31);
  assert.deepEqual([s[4].exp, s[4].aud, s[4].erros], [2, 2, 1]);
  assert.equal(s[6].devKg, 14.5);
});

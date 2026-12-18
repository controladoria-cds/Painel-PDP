// Vínculos e regras por processo. Dados sintéticos.
import test from "node:test";
import assert from "node:assert/strict";
import { kpis, cobre, auditorias, anomalias, devolucoes, aderencia, prefrio, amostragem, registros, resumoFontes } from "../js/rules.js";

const M = "2026-03";
const base = () => ({
  exp: [{ filial: "10", oe: "1", nf: "N1", placa: "AAA1A11", ref: "2026-03-05" }, { filial: "10", oe: "2", nf: "N2", placa: "BBB2B22", ref: "2026-03-06" }],
  aud: [
    { id: "a1", oe: "1", placa: "AAA1A11", ref: "2026-03-05", processo: "EXPEDIÇÃO", conferente: "CONF 1", separador: "SEP 1", agente: "AG 1" },
    { id: "a2", oe: "2", placa: "BBB2B22", ref: "2026-03-06", processo: "EXPEDIÇÃO", conferente: "CONF 1", separador: "SEP 2", agente: "AG 1" },
  ],
  erro: [
    { id: "a1", bloco: 1, oe: "1", ref: "2026-03-05", tipo: "SOBRA", item: "42", qtd: 2, quem: "SEPARADOR", separador: "SEP 1", conferente: "CONF 1", processo: "EXPEDIÇÃO" },
    { id: "a2", bloco: 1, oe: "2", ref: "2026-03-06", tipo: "FALTA", item: "43", qtd: -1, quem: "CONFERENTE", separador: "SEP 2", conferente: "CONF 1", processo: "EXPEDIÇÃO" },
    { id: "a2", bloco: 2, oe: "2", ref: "2026-03-06", tipo: "FALTA", item: "99", qtd: 1, quem: null, separador: "SEP 2", conferente: "CONF 1", processo: "EXPEDIÇÃO" },
  ],
  item: [{ item: "42", descricao: "Coxa", kgMed: 10 }, { item: "43", descricao: "Peito", kgMed: 5 }],
  custo: [{ filial: "10", item: "42", mes: "2026-02", custo: 8 }, { filial: "20", item: "42", mes: "2026-02", custo: 10 }, { filial: "10", item: "43", mes: "2026-03", custo: 20 }],
  frete: [{ oe: "1", viagem: "V1", placa: "AAA1A11" }],
  dev: [
    { filial: "10", nf: "D1", nfRef: "N1", ref: "2026-03-10", cliente: "Cliente A", motivo: "1", dsMotivo: "Avaria", item: "42", nmItem: "Coxa", peso: 30 },
    { filial: "10", nf: "D2", nfRef: "N2", ref: "2026-03-11", cliente: "Cliente A", motivo: "2", dsMotivo: "Prazo", item: "43", nmItem: "Peito", peso: 20 },
    { filial: "10", nf: "D3", nfRef: "N9", ref: "2026-03-12", cliente: "Cliente B", motivo: "1", dsMotivo: "Avaria", item: "42", nmItem: "Coxa", peso: 5 },
    { filial: "20", nf: "D1", nfRef: "N1", ref: "2026-03-10", cliente: "Cliente C", motivo: "1", dsMotivo: "Avaria", item: "42", nmItem: "Coxa", peso: 1 }, // mesma NF em outra filial
  ],
  devdet: [{ viagem: "V0", placa: "ZZZ0Z00", item: "0", ref: "2026-03-01", pesoNota: 1 }, { viagem: "V1", placa: "AAA1A11", item: "42", ref: "2026-03-12", pesoNota: 7 }, { viagem: "V7", placa: "CCC3C33", item: "50", ref: "2026-03-20", pesoNota: 3 }],
  teste: [
    { id: "t1", oe: "1", placa: "AAA1A11", ref: "2026-03-05", itens: [{ item: "42", qtd: 1 }] }, // retorna pela viagem
    { id: "t2", oe: "9", placa: "CCC3C33", ref: "2026-03-10", itens: [{ item: "50", qtd: 1 }] }, // retorna por placa+item em 15 dias
    { id: "t3", oe: "8", placa: "DDD4D44", ref: "2026-03-01", itens: [{ item: "60", qtd: 1 }] }, // sem retorno e fora da janela
    { id: "t4", oe: "7", placa: "EEE5E55", ref: "2026-03-28", itens: [{ item: "61", qtd: 1 }] }, // sem retorno, janela ainda aberta
  ],
  prefrio: [{ oe: "1", placa: "AAA1A11", ref: "2026-03-05", temp: -3, status: "OK" }, { oe: "2", placa: "AAA1A11", ref: "2026-03-06", temp: 2, status: "FORA DA META" }, { oe: "3", placa: "BBB2B22", ref: "2026-03-06", temp: null, status: null }],
  amostra: [
    { id: "s1", caixa: 1, ref: "2026-03-05", item: "42", sif: "S1", pesoBal: 10.2, pesoEtq: 10 }, { id: "s1", caixa: 2, ref: "2026-03-05", item: "42", sif: "S1", pesoBal: 9.8, pesoEtq: 10 },
    { id: "s1", caixa: 3, ref: "2026-03-05", item: "42", sif: "S1", pesoBal: 50, pesoEtq: null }, // sem etiqueta: fora das médias
  ],
});

test("anomalias: kg = |qtd| × kg médio; R$ = kg × custo vigente (média das filiais, último mês ≤ ocorrência); sem custo não inventa valor", () => {
  const a = anomalias(base(), M);
  assert.equal(a.ocorrencias, 3);
  assert.equal(a.qtd, 4);
  assert.equal(a.kg, 20 + 5); // item 99 sem cadastro fica fora
  assert.equal(a.kgLinhas, 2);
  assert.equal(a.valor, 20 * 9 + 5 * 20); // 42: média(8,10)=9 do mês anterior; 43: 20 no mês
  assert.equal(a.valorLinhas, 2);
});

test("anomalias: colaborador vem de quem errou; sem função fica de fora do ranking", () => {
  const a = anomalias(base(), M);
  assert.deepEqual(a.colaboradores.map((c) => c.nome).sort(), ["CONF 1", "SEP 1"]);
  assert.ok(a.porFuncao.some((f) => f.nome === "SEPARADOR"));
});

test("anomalias: sem Base Itens/Custo, kg e valor ficam sem-base", () => {
  const d = base(); d.item = []; d.custo = [];
  const a = anomalias(d, M);
  assert.equal(a.kgEstado, "sem-base");
  assert.equal(a.valor, null);
  assert.equal(a.valorEstado, "sem-base");
});

test("auditorias: ranking por pessoa, placa com devolução calculada à parte", () => {
  const a = auditorias(base(), M);
  assert.deepEqual(a.conferentes[0], { nome: "CONF 1", aud: 2, erros: 1 }); // sobras só: 1 (a FALTA não conta)
  assert.deepEqual(a.placas.map((p) => [p.nome, p.aud, p.devKg]), [["AAA1A11", 1, 7], ["BBB2B22", 1, 0]]);
  assert.equal(a.topOes[0].nome, "1");
});

test("devolução: NF repetida em filiais diferentes conta duas vezes; top e notas por cliente", () => {
  const d = devolucoes(base(), M);
  assert.equal(d.kg, 56);
  assert.equal(d.nfs, 4);
  assert.equal(d.clientesN, 3);
  assert.equal(d.clientes[0].nome, "Cliente A");
  assert.deepEqual(d.clientes[0].notas.map((n) => n.nf), ["D1", "D2"]);
  assert.equal(d.motivos[0].nome, "1 · Avaria");
});

test("devolução → auditoria: NF → OE no Expedido → auditoria até 30 dias antes; NF sem OE vai à parte", () => {
  const v = devolucoes(base(), M).vinculo;
  assert.equal(v.estado, "ok");
  assert.equal(v.kgAud, 30 + 20); // D1 (N1→OE1) e D2 (N2→OE2), filial 10
  assert.equal(v.kgSemOe, 5 + 1); // N9 não existe; N1 da filial 20 não é a N1 da filial 10
  assert.equal(v.kgSemAud, 0);
});

test("aderência: viagem, placa+item, não retornou e aguardando", () => {
  const a = aderencia(base(), M);
  const por = Object.fromEntries(a.linhas.map((t) => [t.id, [t.resultado, t.via]]));
  assert.deepEqual(por.t1, ["retornou", "viagem"]);
  assert.deepEqual(por.t2, ["retornou", "placa+item"]);
  assert.equal(por.t3[0], "nao-retornou");
  assert.equal(por.t4[0], "aguardando");
  assert.equal(a.testes, 4);
  assert.equal(a.pctRetornou, 2 / 3); // sobre resolvidos; aguardando fica de fora
  assert.equal(a.transportadores.estado, "sem-base");
});

test("aderência: duas aplicações na mesma OE contam duas vezes e são sinalizadas", () => {
  const d = base(); d.teste.push({ id: "t5", oe: "1", placa: "AAA1A11", ref: "2026-03-06", itens: [] });
  const a = aderencia(d, M);
  assert.equal(a.testes, 5);
  assert.equal(a.oesRepetidas, 1);
});

test("aderência sem fonte de retorno: resultado fica sem base, não 'não retornou'", () => {
  const d = base(); d.devdet = [];
  const a = aderencia(d, M);
  assert.equal(a.retornoEstado, "sem-base");
  assert.equal(a.naoRetornou, 0);
});

test("pré-frio: fora da meta usa o limite informado; sem temperatura não entra", () => {
  const p = prefrio(base(), M);
  assert.equal(p.medicoes, 3);
  assert.equal(p.semTemp, 1);
  assert.equal(p.fora, 1);
  assert.equal(p.dentro, 1);
  assert.equal(prefrio(base(), M, 5).fora, 0);
  assert.ok(p.status.some((s) => s.nome === "Sem status"));
});

test("amostragem: médias só com caixas que têm os dois pesos", () => {
  const a = amostragem(base(), M);
  const i = a.itens[0];
  assert.equal(i.coletas, 1);
  assert.equal(i.caixas, 3);
  assert.equal(i.pares, 2);
  assert.ok(Math.abs(i.mediaBal - 10) < 1e-9 && i.mediaEtq === 10 && Math.abs(i.dif) < 1e-9);
});

test("sem base fora da cobertura; registros e resumo", () => {
  assert.equal(anomalias(base(), "2026-04").estado, "sem-base");
  assert.equal(devolucoes(base(), "2026-04").estado, "sem-base");
  assert.equal(registros(base(), "erro", M).length, 1);
  assert.equal(registros(base(), "erro-todas", M).length, 3);
  assert.ok(resumoFontes(base()).find((f) => f.id === "item").cadastro);
});

test("devolução → auditoria: auditoria fora da janela de 30 dias não conta", () => {
  const d = base(); d.dev = [{ filial: "10", nf: "D9", nfRef: "N1", ref: "2026-04-20", cliente: "C", motivo: "1", dsMotivo: "x", item: "42", peso: 8 }];
  d.exp.push({ filial: "10", oe: "9", nf: "N7", ref: "2026-04-18" }); d.aud.push({ id: "z", oe: "9", ref: "2026-04-18", processo: "EXPEDIÇÃO" });
  const v = devolucoes(d, "2026-04").vinculo;
  assert.equal(v.estado, "ok");
  assert.equal(v.kgSemAud, 8); // OE 1 foi auditada em 05/03: mais de 30 dias antes de 20/04
});

test("aderência: limite exato de 15 dias entra; 16 não", () => {
  const d = base(); d.teste = [{ id: "a", oe: "8", placa: "PPP1P11", ref: "2026-03-01", itens: [{ item: "7" }] }, { id: "b", oe: "8", placa: "QQQ1Q11", ref: "2026-03-01", itens: [{ item: "7" }] }];
  d.devdet.push({ viagem: "Vx", placa: "PPP1P11", item: "7", ref: "2026-03-16", pesoNota: 1 }, { viagem: "Vy", placa: "QQQ1Q11", item: "7", ref: "2026-03-17", pesoNota: 1 });
  const por = Object.fromEntries(aderencia(d, M).linhas.map((t) => [t.id, t.resultado]));
  assert.deepEqual(por, { a: "retornou", b: "nao-retornou" });
});

test("cobertura: mês no meio de dois arquivos que não o cobrem não vira zero", () => {
  const d = { aud: [{ id: "1", oe: "1", ref: "2026-01-10", processo: "EXPEDIÇÃO" }, { id: "2", oe: "2", ref: "2026-03-10", processo: "EXPEDIÇÃO" }] };
  assert.equal(cobre(d, "aud", "2026-02"), true); // sem arquivos: vale o intervalo das linhas
  d._arq = { aud: [{ min: "2026-01-10", max: "2026-01-31" }, { min: "2026-03-01", max: "2026-03-10" }] };
  assert.equal(cobre(d, "aud", "2026-02"), false);
  assert.equal(cobre(d, "aud", "2026-03"), true);
});

test("acuracidade: sobras e auditadas no mesmo universo (processo) e nunca negativa", () => {
  const d = base();
  d.erro = [{ id: "x", bloco: 1, ref: "2026-03-05", tipo: "SOBRA", processo: "RECEBIMENTO" }]; // outro processo: fora
  assert.equal(kpis(d, M).errosSobra.valor, 0);
  d.erro = Array.from({ length: 5 }, (_, i) => ({ id: "e" + i, bloco: 1, ref: "2026-03-05", tipo: "SOBRA", processo: "EXPEDIÇÃO" })); // 5 sobras, 2 auditadas
  const k = kpis(d, M);
  assert.equal(k.acuracidade.valor, 0);
  assert.equal(k.acuracidade.excede, true);
});

test("pré-frio: OEs que não estão no Expedido não passam de 100%; sem OE expedida é sem-base", () => {
  const d = base(); d.prefrio = [{ oe: "1", ref: "2026-03-05", temp: -1 }, { oe: "1", ref: "2026-03-05", temp: -2 }, { oe: "77", ref: "2026-03-05", temp: -2 }];
  assert.equal(prefrio(d, M).cobertura.valor, 0.5);
  assert.equal(kpis(d, M).prefrio.valor, 0.5);
  d.exp = [{ filial: "10", oe: "5", nf: "x", ref: "2026-02-01" }, { filial: "10", oe: "6", nf: "y", ref: "2026-04-01" }];
  assert.equal(kpis(d, M).prefrio.estado, "sem-base");
});

test("basesParadas: base que termina antes do fim do mês é avisada", async () => {
  const { basesParadas } = await import("../js/rules.js");
  const d = { exp: [{ ref: "2026-12-10 08:00:00" }], aud: [{ ref: "2026-11-25 08:00:00" }], erro: [{ ref: "2026-12-08 08:00:00" }] };
  assert.deepEqual(basesParadas(d, "2026-12"), [{ id: "aud", ate: "2026-11-25" }]);
  assert.deepEqual(basesParadas(d, "2026-11"), []);
});

test("resumoGeral: auditoria WYMS com divergência vira anomalia, kg, perda e acuracidade", async () => {
  const { resumoGeral } = await import("../js/rules.js");
  const { lerCsv } = await import("../js/csv.js");
  assert.deepEqual(lerCsv(new TextEncoder().encode('A;B\n1;"x;y"\n')), [["A", "B"], ["1", "x;y"]]);
  const d = {
    exp: [{ oe: "100", peso: 1000, ref: "2026-12-02" }, { oe: "100", peso: 1000, ref: "2026-12-02" }, { oe: "200", peso: 500, ref: "2026-12-03" }],
    waud: [{ id: "1", oe: "100", carga: "c1", ref: "2026-12-02" }, { id: "2", oe: "200", carga: "c2", ref: "2026-12-03" }],
    wdet: [
      { id: "1", ref: "2026-12-02", itemConf: "9", qtdConf: 10, pesoConf: 0, itemAud: "9", qtdAud: 10, pesoAud: 0 },
      { id: "2", ref: "2026-12-03", itemConf: "9", qtdConf: 10, pesoConf: 0, itemAud: "8", qtdAud: 13, pesoAud: 0 },
      { id: "2", ref: "2026-12-03", itemConf: "8", qtdConf: 0, pesoConf: 0, itemAud: "9", qtdAud: 0, pesoAud: 0 },
    ],
    item: [{ item: "8", kgMed: 6 }], custo: [{ filial: "1", item: "8", mes: "2026-12", custo: 5 }],
  };
  const g = resumoGeral(d, "2026-12");
  assert.equal(g.cargasAuditadas, 2); assert.equal(g.pesoAuditado, 1500); // peso da OE uma vez, mesmo com 2 NFs
  assert.equal(g.anomalias, 2); // item 9 faltou 10, item 8 sobrou 13
  assert.equal(g.acuracidade.erros, 1); assert.equal(g.acuracidade.den, 2); assert.equal(g.acuracidade.valor, 0.5);
  assert.equal(g.semKg, 1); // item 9 sem kg médio
  assert.equal(g.pesoAnomalias, 78); assert.equal(g.perdaContida, 390); // 13 cx × 6 kg × R$ 5
});

test("errosPorAgente: devolução ligada à OE pela pesagem e ao agente que auditou", async () => {
  const { errosPorAgente } = await import("../js/rules.js");
  const d = {
    balanca: [
      { placa: "AAA1A11", op: "EXPEDIÇÃO", oe: "1", carga: null, dt: "2026-12-02 08:00:00", ref: "2026-12-02" },
      { placa: "AAA1A11", op: "EXPEDIÇÃO", oe: "1", carga: null, dt: "2026-12-02 09:00:00", ref: "2026-12-02" }, // repesagem
      { placa: "AAA1A11", op: "DEVOLUÇÃO", oe: null, carga: "C9", dt: "2026-12-04 08:00:00", ref: "2026-12-04" },
    ],
    devfis: [
      { carga: "C9", item: "9", nf: "5", qtdNf: 10, qtdRec: 8, tipo: "FALTA", dt: "2026-12-04 10:00:00", ref: "2026-12-04", placa: "AAA1A11" },
      { carga: "C9", item: "9", nf: "5", qtdNf: 10, qtdRec: 8, tipo: "FALTA", dt: "2026-12-04 10:00:00", ref: "2026-12-04", placa: "AAA1A11" }, // repetida: não soma
      { carga: "C9", item: "7", nf: "5", qtdNf: 4, qtdRec: 4, tipo: "FALTA", dt: "2026-12-04 10:00:00", ref: "2026-12-04", placa: "AAA1A11" }, // saldo 0
    ],
    waud: [{ id: "1", oe: "1", agente: "AGENTE 1", ref: "2026-12-02" }],
  };
  const e = errosPorAgente(d, "2026-12");
  assert.equal(e.total, 1); assert.deepEqual(e.agentes, [{ nome: "AGENTE 1", v: 1 }]); assert.equal(e.cargasLigadas, 1);
});

test("errosPorAgente: devolução depois de 2 dias não liga; placa TSP é ignorada", async () => {
  const { errosPorAgente } = await import("../js/rules.js");
  const mk = (dtDev) => ({
    balanca: [
      { placa: "AAA1A11", op: "EXPEDIÇÃO", oe: "1", carga: null, dt: "2026-12-02 08:00:00", ref: "2026-12-02" },
      { placa: "AAA1A11", op: "DEVOLUÇÃO", oe: null, carga: "C9", dt: dtDev, ref: dtDev.slice(0, 10) },
    ],
    devfis: [{ carga: "C9", item: "9", nf: "5", qtdNf: 10, qtdRec: 8, tipo: "FALTA", dt: dtDev, ref: dtDev.slice(0, 10), placa: "AAA1A11" }],
    waud: [{ id: "1", oe: "1", agente: "AGENTE 1", ref: "2026-12-02" }],
  });
  assert.equal(errosPorAgente(mk("2026-12-05 08:00:00"), "2026-12").total, 0); // 3 dias: não é desta OE
  assert.equal(errosPorAgente(mk("2026-12-05 08:00:00"), "2026-12").semOe, 1);
  assert.equal(errosPorAgente(mk("2026-12-03 08:00:00"), "2026-12").auditadasQueVoltaram, 1);
  const t = errosPorAgente(mk("2026-12-03 08:00:00"), "2026-12", new Set(["AAA1A11"]));
  assert.equal(t.total, 0); assert.equal(t.tsp, 1);
});

test("devolucoes: sem OE pela NF, liga LFTG0171 → devolução WYMS → pesagem → OE auditada", async () => {
  const { devolucoes } = await import("../js/rules.js");
  const d = {
    dev: [{ filial: "1", nf: "50", nfRef: "49", dt: "2026-12-04 08:00:00", ref: "2026-12-04", item: "9", peso: 100, cliente: "X" }],
    exp: [{ oe: "7", nf: "1", filial: "1", ref: "2026-12-02", peso: 500 }],
    aud: [{ id: "1", oe: "7", processo: "EXPEDIÇÃO", ref: "2026-12-02" }],
    devfis: [{ carga: "C9", nf: "50", item: "9", ref: "2026-12-04", dt: "2026-12-04 10:00:00" }],
    balanca: [
      { placa: "AAA1A11", op: "EXPEDIÇÃO", oe: "7", carga: null, dt: "2026-12-02 08:00:00", ref: "2026-12-02" },
      { placa: "AAA1A11", op: "DEVOLUÇÃO", oe: null, carga: "C9", dt: "2026-12-03 08:00:00", ref: "2026-12-03" },
    ],
  };
  const v = devolucoes(d, "2026-12").vinculo;
  assert.equal(v.viaPesagem, 1); assert.equal(v.kgAud, 100); assert.equal(v.kgSemOe, 0);
});

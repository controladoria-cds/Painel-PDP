// Fontes: detecção por cabeçalho e conversão linha -> fato. Só colunas listadas em `map` são guardadas:
// CPF, contatos, motorista e qualquer outro campo pessoal nunca saem da planilha.
import { norm, S, UP, COD, NUM, INT, DT, PLACA, dataAjustada } from "./norm.js";

export const NBLOCOS = 12; // os checklists têm até 10 blocos hoje; tolera até 12
const HEADER_SCAN = 8; // linhas examinadas à procura do cabeçalho (os relatórios têm cabeçalho na linha 2)

/** Chave de coluna: texto normalizado; cabeçalho que é data (competência do Custo Item) vira AAAAMMDD. */
export function chaveCab(c) {
  if (typeof c === "number" && c > 20000 && c < 80000) return (DT(c) || "").slice(0, 10).replace(/-/g, "");
  if (typeof c === "string") { const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(c); if (m) return `${m[3]}${m[2].padStart(2, "0")}${m[1].padStart(2, "0")}`; }
  return norm(c);
}

const cab = (d) => {
  const id = COD(d.ID), dt = DT(d.DATACOLETA);
  return id && dt ? { id, dt, ref: dt.slice(0, 10) } : null;
};
const COMP = /^(\d{4})(\d{2})\d{2}(?:\d{6})?$/;

/** Login do WYMS comparável entre fontes (com ou sem zero à esquerda). */
export const chaveLogin = (v) => String(v ?? "").trim().toUpperCase().replace(/^0+/, "");

export const SPECS = [
  { // checklist de erros: tem 'PESO AUDITADO' e blocos de divergência; vem antes da auditoria
    id: "erro", nome: "Check List Erros de Expedição", grao: "linha de divergência (bloco)",
    req: ["ID", "DATACOLETA", "PESOAUDITADO", "TIPODIVERGENCIA1"],
    map(d) {
      const c = cab(d);
      if (!c) return null;
      const base = { id: c.id, dt: c.dt, ref: c.ref, processo: S(d.PROCESSO), oe: COD(d.OE), placa: PLACA(d.PLACA), agente: UP(d.AGENTEDEPREVENCAO),
        conferente: UP(d.CONFERENTE), separador: UP(d.SEPARADOR), pesoAud: NUM(d.PESOAUDITADO), qtdErros: INT(d.QUANTIDADEDEERROS) };
      const out = [];
      for (let p = 1; p <= NBLOCOS; p++) {
        const tipo = S(d["TIPODIVERGENCIA" + p]), item = COD(d["CODIGOPRODUTO" + p]);
        if (tipo || item) out.push({ ...base, bloco: p, tipo, item, qtd: NUM(d["QUANTIDADEPRODUTO" + p]), quem: S(d["QUEMERROU" + p]) });
      }
      return out.length ? out : null;
    },
  },
  {
    id: "teste", nome: "Check List Teste de Aderência", grao: "aplicação do teste (itens dentro)",
    req: ["ID", "DATADAAPLICACAODOTESTE", "AGENTE", "QUANTIDADEDEPRODUTOS"],
    map(d) {
      const id = COD(d.ID), dt = DT(d.DATADAAPLICACAODOTESTE);
      if (!id || !dt) return null;
      const itens = [];
      for (let p = 1; p <= NBLOCOS; p++) {
        const item = COD(d["CODIGOPRODUTO" + p]), qtd = NUM(d["QUANTIDADEDOPRODUTO" + p]);
        if (item || qtd != null) itens.push({ item, qtd });
      }
      return [{ id, dt, ref: dt.slice(0, 10), agente: UP(d.AGENTE), placa: PLACA(d.PLACA), oe: COD(d.INFORMEAOE), qtdProdutos: INT(d.QUANTIDADEDEPRODUTOS), itens }];
    },
  },
  {
    id: "amostra", nome: "Amostragem CDMI", grao: "caixa medida",
    req: ["ID", "DATACOLETA", "CODIGODOPRODUTO", "PESOBALANCACAIXA1"],
    map(d) {
      const id = COD(d.ID), dt = DT(d.DATACOLETA) || DT(d.DATADAAMOSTRA);
      if (!id || !dt) return null;
      const out = [];
      for (let p = 1; p <= 10; p++) {
        const pb = NUM(d["PESOBALANCACAIXA" + p]), pe = NUM(d["PESOETIQUETACAIXA" + p]);
        const un = [];
        for (let k = 1; k <= 10; k++) { const v = NUM(d[`CAIXA${p}PESODAUNIDADE${k}`]); if (v != null) un.push(v); }
        if (pb == null && pe == null && !un.length) continue;
        out.push({ id, caixa: p, dt, ref: dt.slice(0, 10), agente: UP(d.AGENTE), item: COD(d.CODIGODOPRODUTO), sif: COD(d.SIF), qCaixas: INT(d.QUANTIDADEDECAIXAS),
          pesoBal: pb, pesoEtq: pe, nUn: un.length, somaUn: un.length ? un.reduce((a, b) => a + b, 0) : null });
      }
      return out.length ? out : null;
    },
  },
  {
    id: "aud", nome: "Check List Auditoria", grao: "auditoria (ID da coleta)",
    req: ["ID", "DATACOLETA", "AGENTEDEPREVENCAO", "AVARIA", "FIMDECONFERENCIA"],
    map(d) {
      const c = cab(d);
      if (!c) return null;
      return [{ id: c.id, dt: c.dt, ref: c.ref, processo: S(d.PROCESSO), oe: COD(d.INFORMEAOE), placa: PLACA(d.PLACA), agente: UP(d.AGENTEDEPREVENCAO),
        conferente: UP(d.CONFERENTE), separador: UP(d.SEPARADOR), avaria: S(d.AVARIA) }];
    },
  },
  {
    id: "exp", nome: "Expedido Mês", grao: "linha de faturamento (OE/NF)",
    req: ["DTFATURAMENTONFS", "NRORDEMEMBARQUETRC", "TPFATURAMENTO"],
    map(d) {
      const dt = DT(d.DTFATURAMENTONFS);
      if (!dt) return null;
      return [{ filial: COD(d.CDFILIAL), oe: COD(d.NRORDEMEMBARQUETRC), nf: COD(d.CDNOTAFISCAL), placa: PLACA(d.CDPLACAVEICULO), dt, ref: dataAjustada(dt),
        peso: NUM(d.QTPESOBRUTO), tipo: S(d.TPFATURAMENTO) }];
    },
  },
  {
    id: "prefrio", nome: "Pré-frio", grao: "medição",
    req: ["DATA", "PLACADOVEICULO", "PREFRIO", "TIPOLOGIA"],
    map(d) {
      const dt = DT(d.DATA);
      if (!dt) return null;
      return [{ dt, ref: dt.slice(0, 10), placa: PLACA(d.PLACADOVEICULO), oe: COD(d.OE), temp: NUM(d.PREFRIO), tipologia: S(d.TIPOLOGIA), status: S(d.STATUS) }];
    },
  },
  {
    id: "dev", nome: "Devolução (LFTG0171)", grao: "nota/item devolvido",
    req: ["CDNF", "CDNFREF", "DSMOTIVODEVOLUCAO", "DTEMISSAO"],
    map(d) {
      const dt = DT(d.DTEMISSAO);
      if (!dt) return null;
      const ent = DT(d.DTENTRADASAIDA);
      return [{ filial: COD(d.CDFILIAL), nf: COD(d.CDNF), nfRef: COD(d.CDNFREF), placa: PLACA(d.CDPLACA), dtEntrada: ent, dt, ref: dt.slice(0, 10), cliente: S(d.NMCLIENTE),
        motivo: COD(d.CDMOTIVO), dsMotivo: S(d.DSMOTIVODEVOLUCAO), item: COD(d.CDITEM), nmItem: S(d.NMITEM), peso: NUM(d.QTPESO) }];
    },
  },
  {
    id: "devdet", nome: "Entrada de devolução (LEMG0148)", grao: "nota/item recebido",
    req: ["DTATUALIZACAO", "CDNOTAFISCALACB", "KGDIVERGENTESABS"],
    map(d) {
      const dt = DT(d.DTATUALIZACAO);
      if (!dt) return null;
      return [{ filial: COD(d.CDFILIAL), nf: COD(d.CDNOTAFISCAL), nfAcb: COD(d.CDNOTAFISCALACB), viagem: COD(d.CDVIAGEMTRANSPORTE), placa: PLACA(d.CDPLACARCB),
        item: COD(d.CDITEM), status: S(d.STATUS), tipoDiv: S(d.TIPODIVERGENCIA), pesoNota: NUM(d.QTPESONOTA), pesoRec: NUM(d.QTPESORECEBIDO), kgDiv: NUM(d.KGDIVERGENTES), dt, ref: dt.slice(0, 10) }];
    },
  },
  // ---- WYMS (CSV): auditoria, conferente, detalhe, devolução física e pesagem. Só colunas listadas ficam guardadas.
  {
    id: "waud", nome: "WYMS Auditoria (0406119W)", grao: "auditoria finalizada",
    req: ["ID", "OEVIAGEM", "FIMAUDITORIA", "TESTEDEADERENCIA"],
    map(d) {
      const status = UP(d.STATUS);
      if (status && !/FINALIZ|CONCLU|REALIZ/.test(status)) return []; // cancelada não conta
      const id = COD(d.ID), dt = DT(d.DATADEINICIO);
      if (!id || !dt) return null;
      return [{ id, dt, ref: dt.slice(0, 10), carga: COD(d.CARGA), oe: COD(d.OEVIAGEM), placa: PLACA(d.PLACA), tipo: S(d.TIPO), conferente: UP(d.CONFERENTE), agente: UP(d.AUDITOR), teste: UP(d.TESTEDEADERENCIA) === "SIM" }];
    },
  },
  {
    id: "wconf", nome: "WYMS Conferente (0406132W)", grao: "conferência da carga",
    req: ["ID", "CARGA", "PLACA", "CONFERENTE", "TIPODACARGA", "AUDITORIA"],
    map(d) {
      const id = COD(d.ID), dt = DT(d.DATADEINICIO);
      if (!id || !dt) return null;
      return [{ id, dt, ref: dt.slice(0, 10), carga: COD(d.CARGA), placa: PLACA(d.PLACA), conferente: UP(d.CONFERENTE), processo: S(d.TIPODACARGA), agente: UP(d.AUDITOR) }];
    },
  },
  {
    id: "wdet", nome: "WYMS Detalhe da auditoria (0406120W)", grao: "palete/item conferido × auditado",
    req: ["ID", "CONFERIDOPALLET", "CONFERIDOPRODUTO", "AUDITADOPRODUTO", "AUDITADOPESOTOTAL"],
    map(d) {
      const status = UP(d.STATUS);
      if (/CANCEL/.test(status || "")) return []; // a maior parte do arquivo é cancelada
      const id = COD(d.ID), dt = DT(d.DATADECRIACAO);
      if (!id || !dt) return null;
      return [{ id, dt, ref: dt.slice(0, 10), status, itemConf: COD(d.CONFERIDOPRODUTO), qtdConf: NUM(d.CONFERIDOQTD), pesoConf: NUM(d.CONFERIDOPESOTOTAL),
        itemAud: COD(d.AUDITADOPRODUTO), qtdAud: NUM(d.AUDITADOQTD), pesoAud: NUM(d.AUDITADOPESOTOTAL) }];
    },
  },
  {
    id: "devfis", nome: "WYMS Devolução física (0403035W)", grao: "nota/item recebido",
    req: ["DATA", "CARGA", "PLACA", "NF", "CODPRODUTO", "QTDNFCX", "QTDRECCX"],
    map(d) {
      const dt = DT(d.DATA);
      if (!dt) return null;
      return [{ dt, ref: dt.slice(0, 10), carga: COD(d.CARGA), placa: PLACA(d.PLACA), nf: COD(d.NF), item: COD(d.CODPRODUTO), qtdNf: NUM(d.QTDNFCX), qtdRec: NUM(d.QTDRECCX),
        difCx: NUM(d.DIFCAIXAS), pesoNf: NUM(d.PESOLIQUIDONF), pesoRec: NUM(d.PESOLIQUIDORECEBIDO), tipo: UP(d.TIPO) }];
    },
  },
  {
    id: "balanca", nome: "WYMS Pesagem (0501107W)", grao: "pesagem de placa",
    req: ["PLACA", "TIPODEOPERACAO", "DATAHORAABERTURADEPESO", "PESONF"],
    map(d) {
      if (S(d.MOTIVODAEXCLUSAO)) return [];
      const dt = DT(d.DATAHORAABERTURADEPESO);
      if (!dt) return null;
      return [{ dt, ref: dt.slice(0, 10), placa: PLACA(d.PLACA), op: UP(d.TIPODEOPERACAO), oe: COD(d.OE), carga: COD(d.CARGA), pesoNf: NUM(d.PESONF), pesoDiv: NUM(d.PESODEDIVERGENCIA) }];
    },
  },
  {
    id: "wsep", nome: "WYMS Separador (0406107W)", grao: "carga × OE × item × separador (reduzido)", chave: (o) => `${o.carga}|${o.oe}|${o.item}|${o.sep}`,
    req: ["IDSEPARADOR", "RGDACAIXA", "OEVIAGEM", "CARGA"],
    map(d) {
      if (/CANCEL/.test(UP(d.STATUS) || "")) return [];
      const dt = DT(d.DATADECRIACAO), sep = UP(d.IDSEPARADOR);
      if (!dt || !sep) return null;
      return [{ ref: dt.slice(0, 10), carga: COD(d.CARGA), oe: COD(d.OEVIAGEM), item: COD(d.PRODUTO), sep }]; // sem dt: só o dia, para pesar menos
    },
  },
  { // usuários do WYMS: só login e nome (CPF, e-mail e telefone nunca são guardados)
    id: "usuario", nome: "WYMS Usuários (0102001W)", grao: "login", dim: true,
    req: ["LOGIN", "CPF", "NOME", "TENTATIVASDELOGIN"],
    map(d) {
      const login = chaveLogin(d.LOGIN), nome = UP(d.NOME);
      return login && nome ? [{ login, nome }] : null;
    },
  },
  { // cadastros: a carga nova substitui a anterior inteira (sem período)
    id: "item", nome: "Base Itens", grao: "item", dim: true,
    req: ["ITEM", "DESCRICAOITEM", "TPPESO", "KGMED"],
    map(d) {
      const item = COD(d.ITEM);
      return item ? [{ item, descricao: S(d.DESCRICAOITEM), classe: S(d.CLASSE), tpPeso: S(d.TPPESO), kgMed: NUM(d.KGMED) }] : null;
    },
  },
  {
    id: "custo", nome: "Custo Item", grao: "item × competência", dim: true,
    req: ["EMP", "FILIAL", "CDITEM", "NMITEM"],
    map(d) {
      const filial = COD(d.FILIAL), item = COD(d.CDITEM);
      if (!filial || !item) return null;
      const out = [];
      for (const [k, v] of Object.entries(d)) {
        const m = COMP.exec(k), custo = m ? NUM(v) : null;
        if (custo != null) out.push({ filial, item, nome: S(d.NMITEM), mes: `${m[1]}-${m[2]}`, custo });
      }
      return out.length ? out : null;
    },
  },
  {
    id: "frete", nome: "Frete viagem Placa OE", grao: "OE", dim: true,
    req: ["NRORDEMEMBARQUETRC", "CDVIAGEMTRANSPORTE", "CDPLACADIANTEIRA", "CDMOTORISTA"],
    map(d) {
      const oe = COD(d.NRORDEMEMBARQUETRC);
      return oe ? [{ oe, viagem: COD(d.CDVIAGEMTRANSPORTE), filial: COD(d.CDFILIAL), placa: PLACA(d.CDPLACAVEICULO), placaDiant: PLACA(d.CDPLACADIANTEIRA) }] : null;
    },
  },
];

export const spec = (id) => SPECS.find((s) => s.id === id);
export const PERIODICAS = SPECS.filter((s) => !s.dim).map((s) => s.id);
export const DIMENSOES = SPECS.filter((s) => s.dim).map((s) => s.id);

/** Acha a primeira linha (até HEADER_SCAN) cujos cabeçalhos normalizados contêm todos os `req` de alguma fonte. */
export function detectar(matrix) {
  for (let h = 0; h < Math.min(HEADER_SCAN, matrix.length); h++) {
    const keys = new Set((matrix[h] || []).map(chaveCab));
    const s = SPECS.find((sp) => sp.req.every((k) => keys.has(k)));
    if (s) return { spec: s, header: h };
  }
  return null;
}

const vazia = (row) => !row || row.every((c) => c == null || String(c).trim() === "");

/** Acumulador de fatos de uma fonte: usado por matriz (xlsx) e por fluxo de linhas (CSV grande). */
function acumulador(sp, headerRow, header) {
  const cols = [];
  (headerRow || []).forEach((c, i) => { const k = chaveCab(c); if (k && !cols.some((x) => x[0] === k)) cols.push([k, i]); }); // duplicado: vale a 1ª posição
  const registros = [], rejeicoes = [], vistos = sp.chave ? new Set() : null;
  let lidas = 0, rejeitadas = 0;
  return {
    add(row, linha) {
      if (vazia(row)) return;
      lidas++;
      const d = {};
      for (const [k, i] of cols) d[k] = row[i];
      const out = sp.map(d);
      if (!out) { rejeitadas++; if (rejeicoes.length < 5) rejeicoes.push({ linha, motivo: "dado obrigatório ausente ou inválido" }); return; }
      for (const o of out) {
        if (vistos) { const k = sp.chave(o); if (vistos.has(k)) continue; vistos.add(k); } // fonte reduzida: um fato por chave
        o._l = linha; registros.push(o);
      }
    },
    fim() {
      let min = null, max = null;
      if (!sp.dim) for (const x of registros) { if (min === null || x.ref < min) min = x.ref; if (max === null || x.ref > max) max = x.ref; }
      return { fonte: sp.id, nome: sp.nome, dim: !!sp.dim, header: header + 1, lidas, aceitas: lidas - rejeitadas, rejeitadas, rejeicoes, registros, min, max };
    },
  };
}

/** Converte uma aba (matriz de linhas) em fatos. Devolve null se nenhuma fonte for reconhecida. */
export function lerAba(matrix) {
  const det = detectar(matrix);
  if (!det) return null;
  const a = acumulador(det.spec, matrix[det.header], det.header);
  for (let r = det.header + 1; r < matrix.length; r++) a.add(matrix[r], r + 1);
  return a.fim();
}

/** Igual a lerAba, mas lê um fluxo assíncrono de linhas (CSV de centenas de MB sem montar a matriz inteira). */
export async function lerLinhas(linhas) {
  const it = linhas[Symbol.asyncIterator](), head = [];
  for (let i = 0; i < HEADER_SCAN; i++) { const n = await it.next(); if (n.done) break; head.push(n.value); }
  const det = detectar(head);
  if (!det) return null;
  const a = acumulador(det.spec, head[det.header], det.header);
  let linha = det.header + 1;
  for (let i = det.header + 1; i < head.length; i++) a.add(head[i], ++linha);
  for (let n = await it.next(); !n.done; n = await it.next()) a.add(n.value, ++linha);
  return a.fim();
}

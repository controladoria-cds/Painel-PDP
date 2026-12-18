// Fontes: detecção por cabeçalho e conversão linha -> fato. Só colunas listadas em `map` são guardadas:
// CPF, contatos e qualquer outro campo pessoal nunca saem da planilha.
import { norm, S, UP, COD, NUM, INT, DT, PLACA, dataAjustada } from "./norm.js";

export const NBLOCOS = 12; // o checklist de erros tem 10 blocos hoje; tolera até 12
const HEADER_SCAN = 8; // linhas examinadas à procura do cabeçalho (os relatórios têm cabeçalho na linha 2)

const cab = (d) => {
  const id = COD(d.ID), dt = DT(d.DATACOLETA);
  return id && dt ? { id, dt, ref: dt.slice(0, 10) } : null;
};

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
      return [{ oe: COD(d.NRORDEMEMBARQUETRC), nf: COD(d.CDNOTAFISCAL), placa: PLACA(d.CDPLACAVEICULO), dt, ref: dataAjustada(dt),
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
      return [{ filial: COD(d.CDFILIAL), nf: COD(d.CDNF), nfRef: COD(d.CDNFREF), dt, ref: dt.slice(0, 10), cliente: S(d.NMCLIENTE),
        motivo: COD(d.CDMOTIVO), dsMotivo: S(d.DSMOTIVODEVOLUCAO), item: COD(d.CDITEM), nmItem: S(d.NMITEM), peso: NUM(d.QTPESO) }];
    },
  },
];

export const spec = (id) => SPECS.find((s) => s.id === id);

/** Acha a primeira linha (até HEADER_SCAN) cujos cabeçalhos normalizados contêm todos os `req` de alguma fonte. */
export function detectar(matrix) {
  for (let h = 0; h < Math.min(HEADER_SCAN, matrix.length); h++) {
    const keys = new Set((matrix[h] || []).map(norm));
    const s = SPECS.find((sp) => sp.req.every((k) => keys.has(k)));
    if (s) return { spec: s, header: h };
  }
  return null;
}

const vazia = (row) => !row || row.every((c) => c == null || String(c).trim() === "");

/** Converte uma aba (matriz de linhas) em fatos. Devolve null se nenhuma fonte for reconhecida. */
export function lerAba(matrix) {
  const det = detectar(matrix);
  if (!det) return null;
  const { spec: sp, header } = det;
  const cols = [];
  (matrix[header] || []).forEach((c, i) => { const k = norm(c); if (k && !cols.some((x) => x[0] === k)) cols.push([k, i]); }); // duplicado: vale a 1ª posição
  const registros = [], rejeicoes = [];
  let lidas = 0, rejeitadas = 0;
  for (let r = header + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (vazia(row)) continue;
    lidas++;
    const d = {};
    for (const [k, i] of cols) d[k] = row[i];
    const out = sp.map(d);
    if (!out) { rejeitadas++; if (rejeicoes.length < 5) rejeicoes.push({ linha: r + 1, motivo: "sem data/ID válidos" }); continue; }
    for (const o of out) { o._l = r + 1; registros.push(o); }
  }
  const refs = registros.map((x) => x.ref).sort();
  return { fonte: sp.id, nome: sp.nome, header: header + 1, lidas, aceitas: lidas - rejeitadas, rejeitadas, rejeicoes, registros, min: refs[0] ?? null, max: refs.at(-1) ?? null };
}

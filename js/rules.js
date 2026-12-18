// Regras dos indicadores (ver REGRAS.md). Puras: recebem os fatos e a competência 'YYYY-MM'.
// Nada é arredondado aqui; arredonde só na apresentação.
import { norm } from "./norm.js";

export const META_ACURACIDADE = 0.95;
export const FONTES = ["exp", "aud", "erro", "prefrio", "dev"];

const mesDe = (ref) => ref.slice(0, 7);
const noMes = (rows, mes) => (rows || []).filter((r) => mesDe(r.ref) === mes);
const distintos = (rows, campo) => new Set(rows.map((r) => r[campo]).filter((v) => v != null)).size;
const soma = (rows, campo) => rows.reduce((a, r) => a + (r[campo] ?? 0), 0);

/** Competências presentes em qualquer fonte, da mais nova para a mais antiga. */
export function meses(data) {
  const s = new Set();
  for (const id of FONTES) for (const r of data[id] || []) s.add(mesDe(r.ref));
  return [...s].sort().reverse();
}

/** A fonte cobre a competência? (tem linhas e o mês cai entre a menor e a maior data carregada). */
export function cobre(data, id, mes) {
  const rows = data[id] || [];
  if (!rows.length) return false;
  let min = "9999", max = "0000";
  for (const r of rows) { if (r.ref < min) min = r.ref; if (r.ref > max) max = r.ref; }
  return mesDe(min) <= mes && mes <= mesDe(max);
}

const ok = (valor, extra = {}) => ({ estado: "ok", valor, ...extra });
const semBase = (motivo) => ({ estado: "sem-base", valor: null, motivo });
const razao = (num, den, motivo) => (den > 0 ? ok(num / den, { num, den }) : semBase(motivo));

const ehExpedicao = (p) => norm(p) === "EXPEDICAO";
const ehSobra = (t) => norm(t) === "SOBRA";

export function kpis(data, mes, meta = META_ACURACIDADE) {
  const exp = noMes(data.exp, mes), aud = noMes(data.aud, mes).filter((r) => ehExpedicao(r.processo)), erro = noMes(data.erro, mes);
  const sobras = erro.filter((r) => ehSobra(r.tipo)), dev = noMes(data.dev, mes), pre = noMes(data.prefrio, mes);
  const c = (id) => cobre(data, id, mes);

  const expedidas = c("exp") ? ok(distintos(exp, "oe")) : semBase("Expedido Mês não cobre a competência");
  const auditadas = c("aud") ? ok(distintos(aud, "oe"), { eventos: distintos(aud, "id") }) : semBase("Check List Auditoria não cobre a competência");
  const errosSobra = c("erro") ? ok(new Set(sobras.map((r) => r.id + "|" + r.bloco)).size, { divergencias: erro.length }) : semBase("Check List Erros não cobre a competência");

  const cobertura = expedidas.estado === "ok" && auditadas.estado === "ok" ? razao(auditadas.valor, expedidas.valor, "Sem OEs expedidas") : semBase("Precisa de expedição e auditoria");
  const pctErros = auditadas.estado === "ok" && errosSobra.estado === "ok" ? razao(errosSobra.valor, auditadas.valor, "Sem OEs auditadas") : semBase("Precisa de auditoria e erros");
  const acuracidade = pctErros.estado === "ok" ? ok(1 - pctErros.valor, { num: pctErros.den - pctErros.num, den: pctErros.den, meta }) : semBase(pctErros.motivo);

  const devolucao = c("dev")
    ? ok(soma(dev, "peso"), { nfs: distintos(dev, "nf"), clientes: distintos(dev, "cliente") })
    : semBase("LFTG0171 não cobre a competência");

  let prefrio = semBase("Pré-frio não cobre a competência");
  if (c("prefrio") && expedidas.estado === "ok") {
    const comTemp = pre.filter((r) => r.temp != null);
    prefrio = ok(razao(distintos(pre, "oe"), expedidas.valor, "Sem OEs expedidas").valor, {
      oes: distintos(pre, "oe"), den: expedidas.valor, media: comTemp.length ? soma(comTemp, "temp") / comTemp.length : null, medicoes: pre.length,
    });
  }
  return { expedidas, auditadas, errosSobra, cobertura, pctErros, acuracidade, devolucao, prefrio };
}

const diasDoMes = (mes) => {
  const [y, m] = mes.split("-").map(Number);
  return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
};

/** Série por dia operacional: OEs expedidas, auditadas e erros (sobras). */
export function serieDiaria(data, mes) {
  const exp = noMes(data.exp, mes), aud = noMes(data.aud, mes).filter((r) => ehExpedicao(r.processo));
  const sob = noMes(data.erro, mes).filter((r) => ehSobra(r.tipo)), dev = noMes(data.dev, mes);
  return diasDoMes(mes).map((dia) => {
    const e = exp.filter((r) => r.ref === dia), a = aud.filter((r) => r.ref === dia);
    return { dia, exp: distintos(e, "oe"), aud: distintos(a, "oe"), erros: new Set(sob.filter((r) => r.ref === dia).map((r) => r.id + "|" + r.bloco)).size,
      devKg: soma(dev.filter((r) => r.ref === dia), "peso") };
  });
}

/** Linhas que compõem um número, para o "Ver registros". */
export function registros(data, fonte, mes) {
  let rows = noMes(data[fonte], mes);
  if (fonte === "aud") rows = rows.filter((r) => ehExpedicao(r.processo));
  if (fonte === "erro") rows = rows.filter((r) => ehSobra(r.tipo));
  return rows;
}

/** Resumo por fonte para a tela de conferência: período efetivo e quantidade de linhas. */
export function resumoFontes(data) {
  return FONTES.map((id) => {
    const rows = data[id] || [];
    const refs = rows.map((r) => r.ref).sort();
    return { id, linhas: rows.length, min: refs[0] ?? null, max: refs.at(-1) ?? null };
  });
}

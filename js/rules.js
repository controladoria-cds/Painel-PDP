// Regras dos indicadores e vínculos entre fontes (ver REGRAS.md). Puras: recebem os fatos e a competência 'YYYY-MM'.
// Conceito herdado do painel legado (Automação CD Itajaí). Nada é arredondado aqui; arredonde só na apresentação.
import { norm } from "./norm.js";

export const META_ACURACIDADE = 0.95;
export const LIMITE_PREFRIO_C = 0; // hipótese do legado: temperatura > limite = fora da meta
export const JANELA_DEV_AUDITORIA_DIAS = 30; // devolução → auditoria da OE (legado: até 30 dias antes)
export const JANELA_ADERENCIA_DIAS = 15; // teste → retorno por placa + item (legado: 15 dias)
export const PERIODICAS = ["exp", "aud", "erro", "teste", "amostra", "prefrio", "dev", "devdet"];
export const WYMS = ["waud", "wconf", "wdet", "devfis", "balanca", "wsep"]; // bases WYMS (CSV/xlsx): também definem os meses disponíveis
export const CADASTROS = ["item", "custo", "frete", "usuario"];
export const FONTES = [...PERIODICAS, ...WYMS, ...CADASTROS];

const mesDe = (ref) => ref.slice(0, 7);
const noMes = (rows, mes) => (rows || []).filter((r) => mesDe(r.ref) === mes);
const distintos = (rows, campo) => new Set(rows.map((r) => r[campo]).filter((v) => v != null)).size;
const soma = (rows, campo) => rows.reduce((a, r) => a + (r[campo] ?? 0), 0);
const dias = (a, b) => Math.round((Date.UTC(...b.split("-").map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...a.split("-").map((x, i) => (i === 1 ? x - 1 : +x)))) / 864e5);
const ehExpedicao = (p) => norm(p) === "EXPEDICAO";
const ehSobra = (t) => norm(t) === "SOBRA";
/** Sobras do mês no mesmo universo das auditorias: processo EXPEDIÇÃO (checklist sem processo preenchido entra). */
const sobrasDe = (rows) => (rows || []).filter((r) => ehSobra(r.tipo) && (!r.processo || ehExpedicao(r.processo)));
const chaveNf = (filial, nf) => `${filial ?? ""}|${nf}`;
const ok = (valor, extra = {}) => ({ estado: "ok", valor, ...extra });
const semBase = (motivo) => ({ estado: "sem-base", valor: null, motivo });
const razao = (num, den, motivo) => (den > 0 ? ok(num / den, { num, den }) : semBase(motivo));

/** Ranking: maior valor primeiro; empate por nome (pt-BR). Total Geral nunca entra. */
function ranking(map, n = 5) {
  return [...map.entries()].filter(([k]) => k != null && norm(k) !== "TOTALGERAL")
    .sort((a, b) => b[1].v - a[1].v || String(a[0]).localeCompare(String(b[0]), "pt-BR")).slice(0, n);
}

/** Competências presentes em qualquer fonte periódica, da mais nova para a mais antiga. */
export function meses(data) {
  const s = new Set();
  for (const id of [...PERIODICAS, ...WYMS]) for (const r of data[id] || []) s.add(mesDe(r.ref));
  return [...s].sort().reverse();
}

/** A fonte cobre a competência? (tem linhas e o mês cai entre a menor e a maior data carregada). */
export function cobre(data, id, mes) {
  const rows = data[id] || [];
  if (!rows.length) return false;
  // Com os arquivos importados, vale a união dos períodos de cada um: um mês que nenhum arquivo cobre não vira zero.
  const arq = (data._arq?.[id] || []).filter((a) => a.min && a.max);
  if (arq.length) return arq.some((a) => mesDe(a.min) <= mes && mes <= mesDe(a.max));
  let min = "9999", max = "0000";
  for (const r of rows) { if (r.ref < min) min = r.ref; if (r.ref > max) max = r.ref; }
  return mesDe(min) <= mes && mes <= mesDe(max);
}

// ---------- índices dos vínculos (uma vez por carga de dados) ----------
const cache = new WeakMap();
function indices(data) {
  let I = cache.get(data);
  if (I) return I;
  I = { kgMed: new Map(), custo: new Map(), descItem: new Map(), viagemPorOe: new Map(), placaPorOe: new Map(), expPorNf: new Map(), audPorOe: new Map(), devdetPorViagem: new Map(), devdetPorPlaca: new Map(), sepPorItem: new Map(), sepPorCarga: new Map() };
  cache.set(data, I);
  // Base Itens: caixa média só se o valor for único por item (legado: ambíguo não vale)
  for (const r of data.item || []) {
    I.descItem.set(r.item, r.descricao);
    if (r.kgMed == null) continue;
    I.kgMed.set(r.item, I.kgMed.has(r.item) && I.kgMed.get(r.item) !== r.kgMed ? null : r.kgMed);
  }
  // Custo Item: média das filiais por item × mês; vigência = último mês ≤ ao da ocorrência
  const tmp = new Map();
  for (const r of data.custo || []) { const k = r.item + "|" + r.mes; const o = tmp.get(k) || { s: 0, n: 0, item: r.item, mes: r.mes }; o.s += r.custo; o.n++; tmp.set(k, o); }
  for (const o of tmp.values()) { const l = I.custo.get(o.item) || []; l.push([o.mes, o.s / o.n]); I.custo.set(o.item, l); }
  for (const l of I.custo.values()) l.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const r of data.frete || []) { if (r.viagem) I.viagemPorOe.set(r.oe, r.viagem); if (r.placa) I.placaPorOe.set(r.oe, r.placa); }
  for (const r of data.exp || []) { if (r.nf && !I.expPorNf.has(chaveNf(r.filial, r.nf))) I.expPorNf.set(chaveNf(r.filial, r.nf), r.oe); if (r.placa && r.oe && !I.placaPorOe.has(r.oe)) I.placaPorOe.set(r.oe, r.placa); }
  for (const r of data.aud || []) { if (!r.oe || !ehExpedicao(r.processo)) continue; const l = I.audPorOe.get(r.oe) || []; l.push(r.ref); I.audPorOe.set(r.oe, l); }
  for (const r of data.wsep || []) { // separador da carga: por item; sem o item, só se a carga teve um único separador (legado)
    (I.sepPorItem.get(r.carga + "|" + r.item) || I.sepPorItem.set(r.carga + "|" + r.item, new Set()).get(r.carga + "|" + r.item)).add(r.sep);
    (I.sepPorCarga.get(r.carga) || I.sepPorCarga.set(r.carga, new Set()).get(r.carga)).add(r.sep);
  }
  for (const r of data.devdet || []) {
    if (r.viagem) (I.devdetPorViagem.get(r.viagem) || I.devdetPorViagem.set(r.viagem, []).get(r.viagem)).push(r);
    if (r.placa) (I.devdetPorPlaca.get(r.placa) || I.devdetPorPlaca.set(r.placa, []).get(r.placa)).push(r);
  }
  return I;
}
/** NF da devolução → OE. NF referenciada primeiro; filial igual quando o Expedido a traz, senão só pela nota. */
const oeDaNf = (I, r) => I.expPorNf.get(chaveNf(r.filial, r.nfRef)) ?? I.expPorNf.get(chaveNf(null, r.nfRef)) ?? I.expPorNf.get(chaveNf(r.filial, r.nf)) ?? I.expPorNf.get(chaveNf(null, r.nf));
const custoKg = (I, item, mes) => { const l = I.custo.get(item); if (!l) return null; let v = null; for (const [m, c] of l) { if (m <= mes) v = c; else break; } return v; };

// ---------- KPIs centrais (expedição, auditoria, erros, acuracidade) ----------
export function kpis(data, mes, meta = META_ACURACIDADE) {
  const exp = noMes(data.exp, mes), aud = noMes(data.aud, mes).filter((r) => ehExpedicao(r.processo)), erro = noMes(data.erro, mes);
  const sobras = sobrasDe(erro), dev = noMes(data.dev, mes), pre = noMes(data.prefrio, mes);
  const c = (id) => cobre(data, id, mes);

  const expedidas = c("exp") ? ok(distintos(exp, "oe")) : semBase("Expedido Mês não cobre a competência");
  const auditadas = c("aud") ? ok(distintos(aud, "oe"), { eventos: distintos(aud, "id") }) : semBase("Check List Auditoria não cobre a competência");
  const errosSobra = c("erro") ? ok(new Set(sobras.map((r) => r.id + "|" + r.bloco)).size, { divergencias: erro.length }) : semBase("Check List Erros não cobre a competência");
  const cobertura = expedidas.estado === "ok" && auditadas.estado === "ok" ? razao(auditadas.valor, expedidas.valor, "Sem OEs expedidas") : semBase("Precisa de expedição e auditoria");
  const pctErros = auditadas.estado === "ok" && errosSobra.estado === "ok" ? razao(errosSobra.valor, auditadas.valor, "Sem OEs auditadas") : semBase("Precisa de auditoria e erros");
  const acuracidade = pctErros.estado === "ok" ? ok(Math.max(0, 1 - pctErros.valor), { num: pctErros.den - pctErros.num, den: pctErros.den, meta, excede: pctErros.num > pctErros.den }) : semBase(pctErros.motivo);
  const devolucao = c("dev") ? ok(soma(dev, "peso"), { nfs: new Set(dev.map((r) => r.filial + "|" + r.nf)).size, clientes: distintos(dev, "cliente") }) : semBase("LFTG0171 não cobre a competência");
  let prefrio = semBase("Pré-frio não cobre a competência");
  if (c("prefrio") && expedidas.estado === "ok") {
    const comTemp = pre.filter((r) => r.temp != null), oesExp = new Set(exp.map((r) => r.oe)), oesPre = new Set(pre.map((r) => r.oe).filter((o) => o != null && oesExp.has(o)));
    prefrio = { ...razao(oesPre.size, expedidas.valor, "Sem OEs expedidas"), oes: oesPre.size, den: expedidas.valor, media: comTemp.length ? soma(comTemp, "temp") / comTemp.length : null, medicoes: pre.length };
  }
  return { expedidas, auditadas, errosSobra, cobertura, pctErros, acuracidade, devolucao, prefrio };
}

const diasDoMes = (mes) => {
  const [y, m] = mes.split("-").map(Number);
  return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
};

/** Série por dia operacional: OEs expedidas, auditadas, erros (sobras) e kg devolvidos. */
export function serieDiaria(data, mes) {
  const exp = noMes(data.exp, mes), aud = [...noMes(data.aud, mes).filter((r) => ehExpedicao(r.processo)), ...noMes(data.waud, mes)];
  const sob = sobrasDe(noMes(data.erro, mes)), dev = noMes(data.dev, mes);
  return diasDoMes(mes).map((dia) => ({
    dia, exp: distintos(exp.filter((r) => r.ref === dia), "oe"), aud: distintos(aud.filter((r) => r.ref === dia), "oe"),
    erros: new Set(sob.filter((r) => r.ref === dia).map((r) => r.id + "|" + r.bloco)).size, devKg: soma(dev.filter((r) => r.ref === dia), "peso"),
  }));
}

// ---------- Auditorias e produtividade ----------
/** Erros WYMS por separador: o separador do item na carga (0406107W); sem o item, só se a carga teve um único separador. */
function sepDosErrosWyms(data, mes, I) {
  const g = (data.wsep || []).length ? resumoGeral(data, mes) : null, out = new Map(), aud = new Map();
  for (const a of g?.auditoriasW ?? []) for (const n of I.sepPorCarga.get(a.carga) ?? []) (aud.get(n) || aud.set(n, new Set()).get(n)).add(a.chave); // a auditoria conta para cada separador da carga
  out.aud = aud;
  for (const x of g?.anomaliasW ?? []) {
    const ss = I.sepPorItem.get(x.carga + "|" + x.item) ?? I.sepPorCarga.get(x.carga);
    if (ss?.size !== 1) continue;
    const n = [...ss][0];
    (out.get(n) || out.set(n, new Set()).get(n)).add(x.chave + "|" + x.item);
  }
  return out;
}

export function auditorias(data, mes) {
  const k = kpis(data, mes);
  const aud = noMes(data.aud, mes).filter((r) => ehExpedicao(r.processo)), sob = sobrasDe(noMes(data.erro, mes));
  const I = indices(data);
  // Por pessoa: auditorias = IDs distintos em que aparece; erros = sobras (ID + bloco) atribuídas a ela. Uma auditoria conta para cada pessoa envolvida.
  const porPessoa = (campo, extraE, max = 5) => {
    const a = new Map(), e = new Map(), nomes = new Set();
    if (extraE) for (const [n, set] of extraE) { e.set(n, set); nomes.add(n); }
    if (extraE?.aud) for (const [n, set] of extraE.aud) { a.set(n, set); nomes.add(n); }
    for (const r of aud) if (r[campo]) { (a.get(r[campo]) || a.set(r[campo], new Set()).get(r[campo])).add(r.id); nomes.add(r[campo]); }
    for (const r of sob) if (r[campo]) { (e.get(r[campo]) || e.set(r[campo], new Set()).get(r[campo])).add(r.id + "|" + r.bloco); nomes.add(r[campo]); }
    return [...nomes].map((n) => ({ nome: n, aud: a.get(n)?.size || 0, erros: e.get(n)?.size || 0 }))
      .sort((x, y) => y.aud - x.aud || y.erros - x.erros || x.nome.localeCompare(y.nome, "pt-BR")).slice(0, max);
  };
  // Placas: auditorias e peso devolvido calculados cada um no seu grão e só depois juntados pela placa
  const audPlaca = new Map();
  for (const r of aud) if (r.placa) (audPlaca.get(r.placa) || audPlaca.set(r.placa, new Set()).get(r.placa)).add(r.id);
  const devKgPlaca = new Map();
  for (const r of noMes(data.devdet, mes)) if (r.placa) devKgPlaca.set(r.placa, (devKgPlaca.get(r.placa) || 0) + (r.pesoNota ?? 0));
  const placas = [...audPlaca.entries()].map(([p, s]) => ({ nome: p, aud: s.size, devKg: devKgPlaca.get(p) ?? 0 }))
    .sort((x, y) => y.aud - x.aud || x.nome.localeCompare(y.nome, "pt-BR")).slice(0, 5);
  const oes = new Map();
  for (const r of sob) if (r.oe) oes.set(r.oe, (oes.get(r.oe) || 0) + 1); // divergências (ID + bloco) por OE
  const topOes = [...oes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([oe, v]) => ({ nome: oe, v }));
  return { kpis: k, serie: serieDiaria(data, mes), conferentes: porPessoa("conferente"), separadores: porPessoa("separador", sepDosErrosWyms(data, mes, I)), agentes: porPessoa("agente", null, Infinity), placas,
    placasDevBase: cobre(data, "devdet", mes), topOes, temDescricao: I.descItem.size > 0 };
}

// ---------- Anomalias de expedição ----------
const responsavel = (r) => (norm(r.quem) === "SEPARADOR" ? r.separador : norm(r.quem) === "CONFERENTE" ? r.conferente : null);

export function anomalias(data, mes) {
  if (!cobre(data, "erro", mes)) return { estado: "sem-base", motivo: "Check List Erros não cobre a competência" };
  const I = indices(data), rows = noMes(data.erro, mes);
  const lin = rows.map((r) => {
    const kgMed = I.kgMed.get(r.item) ?? null, kg = r.qtd != null && kgMed != null ? Math.abs(r.qtd) * kgMed : null;
    const c = custoKg(I, r.item, mes);
    return { ...r, kg, valor: kg != null && c != null ? kg * c : null, colaborador: responsavel(r) };
  });
  const comKg = lin.filter((r) => r.kg != null), comValor = lin.filter((r) => r.valor != null);
  const porDia = diasDoMes(mes).map((dia) => ({ dia, valor: soma(comValor.filter((r) => r.ref === dia), "valor"), ocorrencias: lin.filter((r) => r.ref === dia).length }));
  const grupo = (chave, medida = "valor") => {
    const m = new Map();
    for (const r of lin) { const k = chave(r); if (k == null) continue; const o = m.get(k) || { v: 0, n: 0, qtd: 0 }; o.v += r[medida] ?? 0; o.n++; o.qtd += r.qtd != null ? Math.abs(r.qtd) : 0; m.set(k, o); }
    return m;
  };
  const rot = (m, f = (k) => k) => ranking(m).map(([k, o]) => ({ nome: f(k), v: o.v, n: o.n, qtd: o.qtd }));
  return {
    estado: "ok",
    ocorrencias: lin.length, qtd: lin.reduce((a, r) => a + (r.qtd != null ? Math.abs(r.qtd) : 0), 0),
    kgEstado: I.kgMed.size ? "ok" : "sem-base", valorEstado: I.custo.size && I.kgMed.size ? "ok" : "sem-base",
    kg: I.kgMed.size ? soma(comKg, "kg") : null, kgLinhas: comKg.length, valor: I.custo.size && I.kgMed.size ? soma(comValor, "valor") : null, valorLinhas: comValor.length,
    porDia, porProcesso: rot(grupo((r) => r.processo ?? "Sem processo")), porFuncao: rot(grupo((r) => r.quem ?? "Sem função")),
    porTipo: rot(grupo((r) => r.tipo ?? "Sem tipo")), colaboradores: rot(grupo((r) => r.colaborador)),
    itens: rot(grupo((r) => r.item), (k) => `${k}${I.descItem.get(k) ? " · " + I.descItem.get(k) : ""}`),
  };
}

// ---------- Devoluções ----------
export function devolucoes(data, mes) {
  if (!cobre(data, "dev", mes)) return { estado: "sem-base", motivo: "LFTG0171 não cobre a competência" };
  const I = indices(data), rows = noMes(data.dev, mes);
  const rotulo = (campo, desc) => { const t = new Map(); for (const r of rows) if (r[campo] != null && r[desc] && !t.has(r[campo])) t.set(r[campo], r[desc]); return (k) => `${k}${t.has(k) ? " · " + t.get(k) : ""}`; };
  const m = (chave, f) => { const g = new Map(); for (const r of rows) { const k = chave(r); if (k == null) continue; const o = g.get(k) || { v: 0, n: 0 }; o.v += r.peso ?? 0; o.n++; g.set(k, o); } return ranking(g).map(([k, o]) => ({ nome: f ? f(k, o) : k, v: o.v, n: o.n, chave: k })); };
  const clientes = m((r) => r.cliente).map((c) => {
    const notas = new Map();
    for (const r of rows) if (r.cliente === c.chave) { const o = notas.get(chaveNf(r.filial, r.nf)) || { v: 0, n: 0, nf: r.nf }; o.v += r.peso ?? 0; o.n++; notas.set(chaveNf(r.filial, r.nf), o); }
    return { ...c, notas: ranking(notas, 3).map(([, o]) => ({ nf: o.nf, v: o.v })) };
  });
  // Vínculo devolução → auditoria: NF (ou NF ref) → OE no Expedido → auditoria da OE até 30 dias antes da devolução
  let kgAud = 0, kgSemAud = 0, kgSemOe = 0;
  const temExp = cobre(data, "exp", mes) && (cobre(data, "aud", mes) || cobre(data, "waud", mes));
  const audW = new Map(); for (const w of data.waud || []) if (w.oe) (audW.get(w.oe) || audW.set(w.oe, []).get(w.oe)).push(w.ref); // auditorias WYMS por OE
  // Sem OE pela NF: LFTG0171 (NF, NF ref, item) → WYMS Devolução física (NF/item → carga) → pesagem da placa → OE da expedição
  const cargaOe = (data.devfis || []).length && (data.balanca || []).length ? cargaOePorPesagem(data) : null, cargasDaNf = new Map();
  if (cargaOe) for (const f of data.devfis) if (f.nf && f.carga && cargaOe.has(f.carga)) (cargasDaNf.get(f.nf) || cargasDaNf.set(f.nf, []).get(f.nf)).push(f);
  let viaPesagem = 0;
  const devPorPlaca = new Map(); // placa → pesagens de devolução com carga ligada a uma OE
  if (cargaOe) for (const w of data.balanca) if (w.placa && w.op?.startsWith("DEV") && cargaOe.has(w.carga)) (devPorPlaca.get(w.placa) || devPorPlaca.set(w.placa, []).get(w.placa)).push(w);
  const oeViaPlaca = (r) => { // placa + data de entrada da devolução ≈ pesagem de devolução da placa (até 2 dias)
    const alvo = Date.parse((r.dtEntrada || r.dt).replace(" ", "T")); let melhor = null, dist = 2 * 864e5 + 1;
    for (const w of devPorPlaca.get(r.placa) || []) { const x = Math.abs(Date.parse(w.dt.replace(" ", "T")) - alvo); if (x < dist) { dist = x; melhor = w; } }
    return melhor ? cargaOe.get(melhor.carga) : null;
  };
  const oeViaWyms = (r) => { for (const nf of [r.nf, r.nfRef]) { const fs = cargasDaNf.get(nf); if (!fs) continue; const f = fs.find((x) => x.item === r.item) || fs[0]; return cargaOe.get(f.carga); } return r.placa ? oeViaPlaca(r) : null; };
  if (temExp) for (const r of rows) {
    let oe = oeDaNf(I, r);
    if (!oe && cargaOe) { oe = oeViaWyms(r); if (oe) viaPesagem++; }
    const kg = r.peso ?? 0;
    if (!oe) { kgSemOe += kg; continue; }
    const auditada = [...(I.audPorOe.get(oe) || []), ...(audW.get(oe) || [])].some((d) => d <= r.ref && dias(d, r.ref) <= JANELA_DEV_AUDITORIA_DIAS);
    if (auditada) kgAud += kg; else kgSemAud += kg;
  }
  return {
    estado: "ok", kg: soma(rows, "peso"), nfs: new Set(rows.map((r) => r.filial + "|" + r.nf)).size, clientesN: distintos(rows, "cliente"), linhas: rows.length,
    itens: m((r) => r.item, rotulo("item", "nmItem")),
    motivos: m((r) => r.motivo, rotulo("motivo", "dsMotivo")),
    clientes, serie: serieDiaria(data, mes),
    vinculo: temExp ? { estado: "ok", kgAud, kgSemAud, kgSemOe, viaPesagem } : { estado: "sem-base", motivo: "Expedido Mês e uma base de auditoria (HashData ou WYMS) precisam cobrir a competência" },
  };
}

// ---------- Testes de aderência ----------
export function aderencia(data, mes, hoje = null) {
  if (!cobre(data, "teste", mes)) return { estado: "sem-base", motivo: "Check List Teste de Aderência não cobre a competência" };
  const I = indices(data), testes = noMes(data.teste, mes);
  const temRetorno = (data.devdet || []).length > 0;
  const minRetorno = temRetorno ? data.devdet.reduce((m, r) => (r.ref < m ? r.ref : m), "9999") : null;
  const base = hoje ?? (temRetorno ? data.devdet.reduce((m, r) => (r.ref > m ? r.ref : m), "0000") : null); // fim dos dados de retorno, não o relógio: resultado reproduzível
  const res = testes.map((t) => {
    const placa = t.placa ?? I.placaPorOe.get(t.oe) ?? null, viagem = I.viagemPorOe.get(t.oe) ?? null;
    if (!temRetorno) return { ...t, placa, resultado: null };
    const itens = new Set(t.itens.map((i) => i.item).filter(Boolean));
    if (viagem && (I.devdetPorViagem.get(viagem) || []).some((d) => d.ref >= t.ref)) return { ...t, placa, resultado: "retornou", via: "viagem" };
    if (placa && (I.devdetPorPlaca.get(placa) || []).some((d) => itens.has(d.item) && d.ref >= t.ref && dias(t.ref, d.ref) <= JANELA_ADERENCIA_DIAS)) return { ...t, placa, resultado: "retornou", via: "placa+item" };
    if (t.ref < minRetorno) return { ...t, placa, resultado: null }; // a base de retorno começa depois do teste: não dá para afirmar
    return { ...t, placa, resultado: dias(t.ref, base) < JANELA_ADERENCIA_DIAS ? "aguardando" : "nao-retornou" };
  });
  const n = (r) => res.filter((x) => x.resultado === r).length;
  const retornou = n("retornou"), nao = n("nao-retornou"), aguardando = n("aguardando");
  const porPlaca = new Map();
  for (const t of res) { if (!t.placa) continue; const o = porPlaca.get(t.placa) || { retornou: 0, nao: 0, aguardando: 0, total: 0 }; o.total++; if (t.resultado === "retornou") o.retornou++; else if (t.resultado === "nao-retornou") o.nao++; else if (t.resultado === "aguardando") o.aguardando++; porPlaca.set(t.placa, o); }
  const placas = [...porPlaca.entries()].map(([nome, o]) => ({ nome, ...o })).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 10);
  const oesRepetidas = (() => { const c = new Map(); for (const t of testes) if (t.oe) c.set(t.oe, (c.get(t.oe) || 0) + 1); return [...c.values()].filter((v) => v > 1).length; })();
  const resolvidos = retornou + nao;
  return {
    estado: "ok", testes: distintos(testes, "id"), itens: testes.reduce((a, t) => a + t.itens.length, 0), retornou, naoRetornou: nao, aguardando, semResultado: res.filter((x) => x.resultado == null).length, oesRepetidas,
    retornoEstado: temRetorno ? "ok" : "sem-base", pctRetornou: resolvidos ? retornou / resolvidos : null, pctNao: resolvidos ? nao / resolvidos : null, resolvidos,
    placas, transportadores: { estado: "sem-base", motivo: "Base Transportadores não está entre as fontes" }, linhas: res,
  };
}

// ---------- Pré-frio ----------
export function prefrio(data, mes, limite = LIMITE_PREFRIO_C) {
  if (!cobre(data, "prefrio", mes)) return { estado: "sem-base", motivo: "Pré-frio não cobre a competência" };
  const rows = noMes(data.prefrio, mes), comTemp = rows.filter((r) => r.temp != null), fora = comTemp.filter((r) => r.temp > limite);
  const status = new Map(), placas = new Map();
  for (const r of rows) status.set(r.status ?? "Sem status", (status.get(r.status ?? "Sem status") || 0) + 1);
  for (const r of rows) if (r.placa) { const o = placas.get(r.placa) || { n: 0, s: 0, nt: 0 }; o.n++; if (r.temp != null) { o.s += r.temp; o.nt++; } placas.set(r.placa, o); }
  const expRows = cobre(data, "exp", mes) ? noMes(data.exp, mes) : null, oesExp = expRows ? new Set(expRows.map((r) => r.oe)) : null, exp = oesExp ? oesExp.size : null;
  return {
    estado: "ok", medicoes: rows.length, oes: distintos(rows, "oe"), semTemp: rows.length - comTemp.length, media: comTemp.length ? soma(comTemp, "temp") / comTemp.length : null,
    fora: fora.length, dentro: comTemp.length - fora.length, limite, pontos: comTemp.map((r) => ({ dia: r.ref, temp: r.temp })), cobertura: exp != null ? razao(new Set(rows.map((r) => r.oe).filter((o) => o != null && oesExp.has(o))).size, exp, "Sem OEs expedidas") : semBase("Expedido Mês não cobre a competência"),
    status: [...status.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt-BR")),
    placas: [...placas.entries()].map(([nome, o]) => ({ nome, n: o.n, media: o.nt ? o.s / o.nt : null })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 10),
  };
}

// ---------- Amostragem ----------
export function amostragem(data, mes) {
  if (!cobre(data, "amostra", mes)) return { estado: "sem-base", motivo: "Amostragem CDMI não cobre a competência" };
  const I = indices(data), rows = noMes(data.amostra, mes), g = new Map();
  for (const r of rows) {
    const k = `${r.item}|${r.sif ?? ""}`, o = g.get(k) || { item: r.item, sif: r.sif, ids: new Set(), caixas: 0, sb: 0, se: 0, pares: 0 };
    o.ids.add(r.id); o.caixas++;
    if (r.pesoBal != null && r.pesoEtq != null) { o.sb += r.pesoBal; o.se += r.pesoEtq; o.pares++; } // médias só no mesmo universo: caixas com os dois pesos
    g.set(k, o);
  }
  const itens = [...g.values()].map((o) => ({ item: o.item, descricao: I.descItem.get(o.item) ?? null, sif: o.sif, coletas: o.ids.size, caixas: o.caixas, pares: o.pares,
    mediaBal: o.pares ? o.sb / o.pares : null, mediaEtq: o.pares ? o.se / o.pares : null,
    dif: o.pares ? (o.sb - o.se) / o.pares : null, pct: o.pares && o.se ? (o.sb - o.se) / o.se : null }))
    .sort((a, b) => b.coletas - a.coletas || String(a.item).localeCompare(String(b.item)));
  return { estado: "ok", coletas: distintos(rows, "id"), caixas: rows.length, pares: itens.reduce((a, i) => a + i.pares, 0), itens };
}

/** Linhas que compõem um número, para o "Ver registros". */
export function registros(data, fonte, mes) {
  let rows = noMes(data[fonte], mes);
  if (fonte === "aud") rows = rows.filter((r) => ehExpedicao(r.processo));
  if (fonte === "erro") rows = sobrasDe(rows);
  if (fonte === "erro-todas") rows = noMes(data.erro, mes);
  return rows;
}

/** Resumo por fonte para a tela de conferência: período efetivo e quantidade de linhas. */
export function resumoFontes(data) {
  return FONTES.map((id) => {
    const rows = data[id] || [], refs = CADASTROS.includes(id) ? [] : rows.map((r) => r.ref).sort();
    return { id, linhas: rows.length, min: refs[0] ?? null, max: refs.at(-1) ?? null, cadastro: CADASTROS.includes(id) };
  });
}

/** Bases que param mais de 7 dias antes do fim da competência (ou do dado mais novo): explica mês vazio. Mesma regra do legado (stale_bases). */
export function basesParadas(data, mes) {
  const ult = {};
  let novo = "";
  for (const id of PERIODICAS) for (const r of data[id] || []) { const d = r.ref.slice(0, 10); if (d > (ult[id] || "")) ult[id] = d; if (d > novo) novo = d; }
  if (!novo) return [];
  const fimMes = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).toISOString().slice(0, 10);
  const fim = fimMes < novo ? fimMes : novo;
  const limite = new Date(Date.parse(fim) - 7 * 864e5).toISOString().slice(0, 10);
  return Object.entries(ult).filter(([, d]) => d < limite).sort((a, b) => a[1].localeCompare(b[1])).map(([id, ate]) => ({ id, ate }));
}

// ---------- Resumo geral: auditorias HashData (xlsx) + WYMS (CSV), como o painel antigo (core.metrics) ----------
/** Faixa em que auditado ÷ conferido vale (fora dela a auditoria é incompleta e não gera erro). */
const FAIXA_AUDITADO = [0.5, 1.5];
const somaPor = (m, k, v) => { if (k != null) m.set(k, (m.get(k) ?? 0) + (v ?? 0)); };

/** Divergências por item das auditorias WYMS do mês: 1 por item com |auditado − conferido| ≥ 1 caixa, auditoria completa. */
function anomaliasWyms(data, mes, auds, I) {
  const ids = new Set(auds.filter((a) => a.w).map((a) => a.id)), det = new Map();
  for (const r of data.wdet || []) if (ids.has(r.id)) (det.get(r.id) || det.set(r.id, []).get(r.id)).push(r);
  const out = []; let incompletas = 0;
  for (const a of auds) {
    if (!a.w) continue;
    const rows = det.get(a.id) || [], qc = new Map(), qa = new Map(), pc = new Map(), pa = new Map();
    let tc = 0, ta = 0;
    for (const r of rows) { tc += r.qtdConf ?? 0; ta += r.qtdAud ?? 0; somaPor(qc, r.itemConf, r.qtdConf); somaPor(qa, r.itemAud, r.qtdAud); somaPor(pc, r.itemConf, r.pesoConf); somaPor(pa, r.itemAud, r.pesoAud); }
    if (tc > 0 && (ta / tc < FAIXA_AUDITADO[0] || ta / tc > FAIXA_AUDITADO[1])) { incompletas++; continue; }
    for (const item of new Set([...qc.keys(), ...qa.keys()])) {
      const saldo = (qa.get(item) ?? 0) - (qc.get(item) ?? 0);
      if (Math.abs(saldo) < 1) continue;
      const dPeso = Math.abs((pa.get(item) ?? 0) - (pc.get(item) ?? 0)), kgMed = I.kgMed.get(item);
      const kg = dPeso > 0 ? dPeso : kgMed != null ? Math.abs(saldo) * kgMed : null, c = custoKg(I, item, mes);
      out.push({ chave: "W:" + a.id, id: a.id, carga: a.carga, item, tipo: saldo > 0 ? "SOBRA" : "FALTA", caixas: Math.abs(saldo), kg, valor: kg != null && c != null ? kg * c : null });
    }
  }
  return { lista: out, incompletas };
}

export function resumoGeral(data, mes, meta = META_ACURACIDADE) {
  const cH = cobre(data, "aud", mes), cW = cobre(data, "waud", mes);
  if (!cH && !cW) return { estado: "sem-base", motivo: "Nenhuma base de auditoria cobre a competência" };
  const I = indices(data), proc = new Map();
  for (const r of data.wconf || []) if (!proc.has(r.id)) proc.set(r.id, r.processo);
  const auds = new Map();
  if (cH) for (const r of noMes(data.aud, mes)) if (ehExpedicao(r.processo) && !auds.has("H:" + r.id)) auds.set("H:" + r.id, { chave: "H:" + r.id, id: r.id, oe: r.oe });
  if (cW) for (const r of noMes(data.waud, mes)) { const p = proc.get(r.id); if (p && !ehExpedicao(p)) continue; if (!auds.has("W:" + r.id)) auds.set("W:" + r.id, { chave: "W:" + r.id, id: r.id, oe: r.oe, carga: r.carga, w: true }); }
  const lista = [...auds.values()], cargas = new Set(lista.map((a) => a.oe ?? "c" + a.carga));
  // Peso auditado: peso da auditoria quando existe (checklist de erros), senão peso faturado da OE, uma vez por OE (o peso se repete em cada NF)
  const pesoOe = new Map(); for (const r of data.exp || []) if (r.oe && r.peso != null && !pesoOe.has(r.oe)) pesoOe.set(r.oe, r.peso);
  const pesoProprio = new Map(); for (const r of noMes(data.erro, mes)) if (r.pesoAud != null && !pesoProprio.has(r.id)) pesoProprio.set(r.id, r.pesoAud);
  let peso = 0; const oesSemPeso = new Set();
  for (const a of lista) { if (!a.w && pesoProprio.has(a.id)) peso += pesoProprio.get(a.id); else if (a.oe) oesSemPeso.add(a.oe); }
  for (const oe of oesSemPeso) peso += pesoOe.get(oe) ?? 0;
  // Anomalias: HashData (linha de divergência) + WYMS (item divergente)
  const X = cH ? anomalias(data, mes) : null, W = cW && cobre(data, "wdet", mes) ? anomaliasWyms(data, mes, lista, I) : { lista: [], incompletas: 0 };
  const sH = cH && cobre(data, "erro", mes) ? sobrasDe(noMes(data.erro, mes)) : [];
  // O checklist de erros tem ID próprio: liga à auditoria pela OE
  const oesSobra = new Set(sH.map((r) => r.oe).filter(Boolean));
  const comErro = new Set([...lista.filter((a) => !a.w && a.oe && oesSobra.has(a.oe)).map((a) => a.chave), ...W.lista.map((x) => x.chave)]);
  const base = lista.filter((a) => (a.w ? cobre(data, "wdet", mes) : cobre(data, "erro", mes)));
  const erros = base.filter((a) => comErro.has(a.chave)).length;
  const kgW = W.lista.reduce((s, x) => s + (x.kg ?? 0), 0), vW = W.lista.reduce((s, x) => s + (x.valor ?? 0), 0);
  const expOes = new Set(noMes(data.exp, mes).map((r) => r.oe)), expedidas = cobre(data, "exp", mes) ? expOes.size : null;
  const auditadasEmExp = expedidas != null ? [...cargas].filter((o) => expOes.has(o)).length : null;
  return {
    // anomalias HashData: 1 por OE com erro (bate com os 34 de abril do legado)
    anomaliasW: W.lista, auditoriasW: lista.filter((a) => a.w), estado: "ok", auditorias: lista.length, cargasAuditadas: cargas.size, pesoAuditado: peso, expedidas,
    cobertura: expedidas ? auditadasEmExp / expedidas : null,
    anomalias: (cH ? new Set(noMes(data.erro, mes).filter((r) => !r.processo || ehExpedicao(r.processo)).map((r) => r.oe ?? "i" + r.id)).size : 0) + W.lista.length, pesoAnomalias: (X?.kg ?? 0) + kgW, perdaContida: (X?.valor ?? 0) + vW,
    semKg: W.lista.filter((x) => x.kg == null).length, semCusto: W.lista.filter((x) => x.valor == null).length, incompletas: W.incompletas,
    acuracidade: base.length ? { valor: Math.max(0, 1 - erros / base.length), erros, den: base.length, meta, excede: erros > base.length } : null,
  };
}

/**
 * Carga de devolução → OE de expedição, pela sequência de pesagem de cada placa: depois de uma EXPEDIÇÃO (com OE), o lançamento seguinte
 * da placa; se for DEVOLUÇÃO com carga, ela pertence a essa OE (só até JANELA_DEV_DIAS depois; placas TSP ficam fora).
 */
function cargaOePorPesagem(data, placasTsp = new Set()) {
  const porPlaca = new Map();
  for (const r of data.balanca || []) if (r.placa && !placasTsp.has(r.placa)) (porPlaca.get(r.placa) || porPlaca.set(r.placa, []).get(r.placa)).push(r);
  const cargaOe = new Map();
  for (const l of porPlaca.values()) {
    l.sort((a, b) => (a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0));
    l.forEach((r, i) => {
      if (!r.op?.startsWith("EXP") || !r.oe) return;
      for (let j = i + 1; j < l.length; j++) {
        const n = l[j];
        if (n.op?.startsWith("EXP") && (n.oe === r.oe || (n.carga && n.carga === r.carga))) continue; // repesagem da mesma OE
        if (n.op?.startsWith("DEV") && n.carga && !cargaOe.has(n.carga) && (Date.parse(n.dt.replace(" ", "T")) - Date.parse(r.dt.replace(" ", "T"))) / 864e5 <= JANELA_DEV_DIAS) cargaOe.set(n.carga, r.oe);
        break;
      }
    });
  }
  return cargaOe;
}

// ---------- Erros por agente pela devolução (operational.agent_errors do legado) ----------
export const JANELA_DEV_DIAS = 2; // fora de TSP a devolução volta em até 2 dias da pesagem de expedição; depois disso não é desta OE
const MAX_CAIXAS = 1000; // linha com mais de 1.000 caixas de divergência fica fora (legado: absurd)
/**
 * Ligação pela pesagem: depois de uma pesagem de EXPEDIÇÃO (com OE), o lançamento seguinte da placa; se for DEVOLUÇÃO com carga,
 * essa carga de devolução pertence à OE. A devolução física (0403035W) dá o saldo de caixas por item (recebido − nota; só FALTA/SOBRA).
 * Placas TSP saem da sequência; nas demais só vale devolução pesada em até JANELA_DEV_DIAS da expedição (depois, a carga não voltou e a OE auditada não tem erro).
 * Erro = 1 por item com saldo ≥ 1 caixa, atribuído ao agente que auditou a OE antes da devolução; mais de um agente → pendente.
 */
export function errosPorAgente(data, mes, placasTsp = new Set()) {
  if (!cobre(data, "devfis", mes) || !cobre(data, "balanca", mes)) return { estado: "sem-base", motivo: "Precisa de WYMS Devolução física (0403035W) e Pesagem (0501107W) cobrindo a competência" };
  const cargaOe = cargaOePorPesagem(data, placasTsp);
  const auds = new Map(); // OE → auditorias (agente + data) dos dois sistemas
  const add = (r) => { if (r.oe && r.agente) (auds.get(r.oe) || auds.set(r.oe, []).get(r.oe)).push({ agente: r.agente, ref: r.ref }); };
  for (const r of data.aud || []) if (ehExpedicao(r.processo)) add(r);
  for (const r of data.waud || []) add(r);
  const vistos = new Set(), saldo = new Map(); // carga → item → { saldo, ref, placa }
  for (const r of noMes(data.devfis, mes)) {
    if (!r.carga || !r.item || !/^(FALTA|SOBRA)$/.test(r.tipo ?? "")) continue;
    const chave = [r.carga, r.item, r.nf, r.qtdNf, r.qtdRec, r.tipo, r.dt].join("|");
    if (vistos.has(chave)) continue; // linha idêntica repetida não soma
    vistos.add(chave);
    const d = r.qtdRec != null && r.qtdNf != null ? r.qtdRec - r.qtdNf : r.difCx;
    if (d == null || Math.abs(d) > MAX_CAIXAS) continue;
    const m = saldo.get(r.carga) || saldo.set(r.carga, new Map()).get(r.carga), o = m.get(r.item) || { s: 0, ref: r.ref, placa: r.placa };
    o.s += d; m.set(r.item, o);
  }
  const por = new Map(); let itens = 0, pendentes = 0, semOe = 0, semAud = 0, tsp = 0;
  const cargas = new Set();
  for (const [carga, m] of saldo) {
    const itensErro = [...m.values()].filter((o) => Math.abs(o.s) >= 1);
    if (!itensErro.length) continue;
    cargas.add(carga);
    if (itensErro.some((o) => placasTsp.has(o.placa))) { tsp += itensErro.length; continue; }
    const oe = cargaOe.get(carga);
    if (!oe) { semOe += itensErro.length; continue; }
    for (const o of itensErro) {
      const ag = new Set((auds.get(oe) || []).filter((a) => a.ref <= o.ref).map((a) => a.agente));
      if (!ag.size) semAud++;
      else if (ag.size > 1) pendentes++;
      else { const n = [...ag][0]; por.set(n, (por.get(n) ?? 0) + 1); itens++; }
    }
  }
  const lista = [...por.entries()].map(([nome, v]) => ({ nome, v })).sort((a, b) => b.v - a.v || a.nome.localeCompare(b.nome, "pt-BR"));
  const devCargas = new Set((data.devfis || []).map((r) => r.carga)), voltou = new Set();
  for (const [c, oe] of cargaOe) if (devCargas.has(c) && (auds.get(oe) || []).some((a) => a.ref.startsWith(mes))) voltou.add(oe);
  return { estado: "ok", auditadasQueVoltaram: voltou.size, total: itens, agentes: lista, pendentes, semOe, semAuditoria: semAud, tsp, cargasComErro: cargas.size, cargasLigadas: [...cargas].filter((c) => cargaOe.has(c)).length };
}

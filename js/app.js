import { kpis, serieDiaria, meses, registros, resumoFontes, FONTES, META_ACURACIDADE } from "./rules.js";
import { colunas, barra, fmtInt, fmtDec, fmtPct, esc } from "./charts.js";
import { importar } from "./importer.js";
import { carregar, limparTudo } from "./store.js";
import { dadosDemo, MES_DEMO } from "./demo.js";

const $ = (id) => document.getElementById(id);
const estado = { data: {}, arquivos: {}, demo: false, mes: null, ultimo: [] };
const NOMES = { exp: "Expedido Mês", aud: "Check List Auditoria", erro: "Check List Erros de Expedição", prefrio: "Pré-frio", dev: "Devolução (LFTG0171)" };

const mesRotulo = (m) => { const [y, mo] = m.split("-").map(Number); return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, mo - 1, 1))); };
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");

let timer;
function aviso(txt) { const s = $("status"); s.textContent = txt; s.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => s.classList.remove("on"), 4500); }

// ---------- carga ----------
async function recarregar() {
  const bruto = await carregar();
  estado.data = {}; estado.arquivos = {};
  for (const id of FONTES) { estado.data[id] = bruto[id]?.rows || []; estado.arquivos[id] = bruto[id]?.arquivos || []; }
  render();
}

async function aoEscolher(files) {
  if (!files.length) return;
  estado.demo = false;
  aviso("Lendo planilhas… pode levar alguns segundos");
  const { relatorio } = await importar([...files], window.XLSX, aviso);
  estado.ultimo = relatorio;
  await recarregar();
  const novos = relatorio.filter((r) => r.status === "importado").length;
  aviso(novos ? `${novos} fonte(s) importada(s). Veja "Fontes e conferência".` : "Nada novo foi importado. Veja o relatório em Fontes e conferência.");
  if (!novos) trocarAba("fontes");
}

// ---------- KPIs ----------
function cartao({ titulo, valor, detalhe, fonte, extra = "", largo = false }) {
  const sem = valor == null;
  return `<article class="kpi${largo ? " largo" : ""}"><h3>${esc(titulo)}</h3>
    <div class="v${sem ? " sem" : ""}">${sem ? "Sem base" : valor}</div>
    <div class="d">${detalhe}</div>${extra}
    ${fonte && !sem ? `<button type="button" class="btn mini" data-ver="${fonte}">Ver registros</button>` : ""}</article>`;
}

function render() {
  const lista = meses(estado.data);
  const tem = lista.length > 0;
  $("vazio").hidden = tem;
  $("painel").hidden = !tem;
  $("campo-mes").hidden = !tem;
  $("aviso-demo").hidden = !estado.demo;
  const n = FONTES.filter((id) => estado.data[id]?.length).length;
  $("carga").textContent = tem ? `${n} de ${FONTES.length} fontes carregadas${estado.demo ? " (fictícias)" : ""}` : "Nenhuma planilha carregada";
  if (!tem) return;
  if (!lista.includes(estado.mes)) estado.mes = lista[0];
  $("mes").innerHTML = lista.map((m) => `<option value="${m}"${m === estado.mes ? " selected" : ""}>${esc(mesRotulo(m))}</option>`).join("");
  desenharVisao();
  desenharFontes();
}

function desenharVisao() {
  const { data, mes } = estado, k = kpis(data, mes), ml = mesRotulo(mes);
  const ok = (x) => x.estado === "ok";
  const motivo = (x) => `<span title="${esc(x.motivo || "")}">${esc(x.motivo || "Fonte ausente")}</span>`;

  $("kpis-auditoria").innerHTML = [
    cartao({ titulo: "OEs expedidas", valor: ok(k.expedidas) ? fmtInt(k.expedidas.valor) : null, detalhe: ok(k.expedidas) ? "OEs distintas no mês (data de faturamento ajustada)" : motivo(k.expedidas), fonte: "exp" }),
    cartao({ titulo: "OEs auditadas", valor: ok(k.auditadas) ? fmtInt(k.auditadas.valor) : null, detalhe: ok(k.auditadas) ? `${fmtInt(k.auditadas.eventos)} auditorias (eventos) no processo Expedição` : motivo(k.auditadas), fonte: "aud" }),
    cartao({ titulo: "Cobertura de auditoria", valor: ok(k.cobertura) ? fmtPct(k.cobertura.valor) : null, detalhe: ok(k.cobertura) ? `${fmtInt(k.cobertura.num)} auditadas ÷ ${fmtInt(k.cobertura.den)} expedidas` : motivo(k.cobertura),
      extra: ok(k.cobertura) ? barra({ valor: k.cobertura.valor, cor: "var(--aud)" }) : "" }),
    cartao({ titulo: "Erros de prevenção (sobras)", valor: ok(k.errosSobra) ? fmtInt(k.errosSobra.valor) : null, detalhe: ok(k.errosSobra) ? `${fmtInt(k.errosSobra.divergencias)} divergências de todos os tipos no mês` : motivo(k.errosSobra), fonte: "erro" }),
  ].join("");

  const aco = k.acuracidade, bate = ok(aco) && aco.valor >= META_ACURACIDADE;
  $("kpis-resultado").innerHTML = [
    cartao({ titulo: "Acuracidade", largo: true, valor: ok(aco) ? fmtPct(aco.valor) : null,
      detalhe: ok(aco) ? `${bate ? "Dentro" : "Abaixo"} da meta de ${fmtPct(META_ACURACIDADE, 0)} · ${fmtInt(k.errosSobra.valor)} sobras em ${fmtInt(k.auditadas.valor)} OEs auditadas (${fmtPct(k.pctErros.valor)} de erro)` : motivo(k.pctErros),
      extra: ok(aco) ? barra({ valor: aco.valor, meta: META_ACURACIDADE, cor: bate ? "var(--ok)" : "var(--alerta)" }) : "" }),
    cartao({ titulo: "Peso devolvido", valor: ok(k.devolucao) ? `${fmtDec(k.devolucao.valor, 1)} kg` : null, detalhe: ok(k.devolucao) ? `${fmtInt(k.devolucao.nfs)} notas · ${fmtInt(k.devolucao.clientes)} clientes` : motivo(k.devolucao), fonte: "dev" }),
    cartao({ titulo: "Pré-frio", valor: ok(k.prefrio) ? fmtPct(k.prefrio.valor) : null,
      detalhe: ok(k.prefrio) ? `${fmtInt(k.prefrio.oes)} de ${fmtInt(k.prefrio.den)} OEs com medição${k.prefrio.media != null ? ` · média ${fmtDec(k.prefrio.media, 1)} °C` : ""}` : motivo(k.prefrio), fonte: "prefrio" }),
  ].join("");

  const serie = serieDiaria(data, mes), rot = (d, curto) => (curto ? String(+d.dia.slice(8)) : dataBr(d.dia));
  const t1 = ok(k.expedidas) && ok(k.auditadas) ? `Em ${ml}, ${fmtInt(k.auditadas.valor)} OEs foram auditadas de ${fmtInt(k.expedidas.valor)} expedidas` + (ok(k.errosSobra) ? `, com ${fmtInt(k.errosSobra.valor)} sobras` : "") : `Expedição, auditoria e sobras por dia em ${ml} (falta fonte)`;
  const s1 = [{ chave: "exp", nome: "OEs expedidas", cor: "var(--exp)" }, { chave: "aud", nome: "OEs auditadas", cor: "var(--aud)" }, { chave: "erros", nome: "Erros (sobras)", cor: "var(--err)" }];
  const g1 = colunas({ dados: serie, series: s1.map((s) => ({ ...s, cor: getComputedStyle(document.documentElement).getPropertyValue(s.cor.slice(4, -1)).trim() })), rotulo: rot, titulo: t1 });
  $("t-dia").textContent = t1; $("graf-dia").innerHTML = g1.svg; $("tab-dia").innerHTML = g1.tabela;
  $("leg-dia").innerHTML = s1.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join("") + `<span>Eixo X: dia operacional · Y: quantidade de OEs</span>`;

  const t2 = ok(k.devolucao) ? `${fmtDec(k.devolucao.valor, 1)} kg devolvidos em ${ml}, em ${fmtInt(k.devolucao.nfs)} notas` : `Peso devolvido por dia em ${ml} (falta fonte)`;
  const g2 = colunas({ dados: serie, series: [{ chave: "devKg", nome: "kg devolvidos", cor: getComputedStyle(document.documentElement).getPropertyValue("--dev").trim() }], rotulo: rot, unidade: " kg", formato: (n) => fmtDec(n, n < 10 ? 1 : 0), titulo: t2 });
  $("t-dev").textContent = t2; $("graf-dev").innerHTML = g2.svg; $("tab-dev").innerHTML = g2.tabela;
}

function desenharFontes() {
  const meta = estado.arquivos;
  $("tab-fontes").innerHTML = `<div class="rolagem"><table class="tabela"><thead><tr><th>Fonte</th><th class="num">Linhas</th><th>Período efetivo</th><th>Arquivos</th></tr></thead><tbody>${resumoFontes(estado.data)
    .map((f) => `<tr><td>${esc(NOMES[f.id])}</td><td class="num">${f.linhas ? fmtInt(f.linhas) : '<span class="etq ruim">Sem base</span>'}</td><td>${f.linhas ? `${dataBr(f.min)} a ${dataBr(f.max)}` : "—"}</td><td>${
      (meta[f.id] || []).map((a) => `${esc(a.arquivo)} <span class="nota">(${fmtInt(a.aceitas)} aceitas, ${fmtInt(a.rejeitadas)} rejeitadas)</span>`).join("<br>") || (estado.demo && f.linhas ? "Demonstração" : "—")}</td></tr>`).join("")}</tbody></table></div>`;
  $("rel-import").innerHTML = estado.ultimo.length
    ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Arquivo</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>${estado.ultimo.map((r) => `<tr><td>${esc(r.arquivo)}${r.aba ? ` <span class="nota">· aba ${esc(r.aba)}</span>` : ""}</td><td><span class="etq ${r.status === "importado" ? "ok" : r.status === "repetido" ? "" : "ruim"}">${esc(r.status)}</span></td><td>${
        r.nome ? `${esc(r.nome)} · cabeçalho na linha ${r.header ?? "?"} · ${fmtInt(r.lidas)} lidas, ${fmtInt(r.aceitas ?? 0)} aceitas, ${fmtInt(r.rejeitadas ?? 0)} rejeitadas${r.min ? ` · ${dataBr(r.min)} a ${dataBr(r.max)}` : ""}${r.rejeicoes?.length ? ` · linhas rejeitadas: ${r.rejeicoes.map((x) => x.linha).join(", ")}` : ""}` : esc(r.motivo || "")}</td></tr>`).join("")}</tbody></table></div>`
    : `<p class="nota">Nenhuma importação nesta sessão.</p>`;
}

// ---------- registros (drill-down) ----------
const COLS = { exp: ["oe", "nf", "placa", "dt", "ref", "peso", "tipo"], aud: ["id", "oe", "placa", "dt", "agente", "processo"], erro: ["id", "bloco", "oe", "tipo", "item", "qtd", "ref"], prefrio: ["oe", "placa", "dt", "temp", "tipologia", "status"], dev: ["nf", "nfRef", "cliente", "dsMotivo", "item", "peso", "ref"] };
let linhasAtuais = [], colsAtuais = [];
const csvCel = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

function verRegistros(fonte) {
  linhasAtuais = registros(estado.data, fonte, estado.mes); colsAtuais = COLS[fonte];
  $("reg-t").textContent = `${NOMES[fonte]} · ${mesRotulo(estado.mes)}`;
  $("reg-nota").textContent = `${fmtInt(linhasAtuais.length)} linhas que compõem o número${linhasAtuais.length > 200 ? " (mostrando 200; o CSV traz todas)" : ""}.`;
  $("reg-corpo").innerHTML = `<table class="tabela"><thead><tr>${colsAtuais.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhasAtuais.slice(0, 200)
    .map((r) => `<tr>${colsAtuais.map((c) => `<td>${esc(r[c] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  $("reg").showModal();
}

function baixarCsv() {
  const txt = [colsAtuais.join(";")].concat(linhasAtuais.map((r) => colsAtuais.map((c) => csvCel(r[c])).join(";"))).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/csv;charset=utf-8" })), download: `registros-${estado.mes}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
}

// ---------- abas e eventos ----------
function trocarAba(qual) {
  for (const [id, painel] of [["visao", "visao"], ["fontes", "fontes"]]) {
    const ativa = id === qual;
    $("aba-" + id).setAttribute("aria-selected", ativa); $("aba-" + id).tabIndex = ativa ? 0 : -1; $(painel).hidden = !ativa;
  }
}

$("aba-visao").onclick = () => trocarAba("visao");
$("aba-fontes").onclick = () => trocarAba("fontes");
document.querySelector(".abas").addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const v = $("aba-visao").getAttribute("aria-selected") === "true"; trocarAba(v ? "fontes" : "visao"); $(v ? "aba-fontes" : "aba-visao").focus(); } });
$("mes").onchange = (e) => { estado.mes = e.target.value; desenharVisao(); };
for (const id of ["btn-importar", "btn-importar-2"]) $(id).onclick = () => $("arquivos").click();
$("arquivos").onchange = (e) => { aoEscolher(e.target.files); e.target.value = ""; };
$("btn-demo").onclick = () => { estado.demo = true; estado.data = dadosDemo(); estado.arquivos = {}; estado.mes = MES_DEMO; render(); };
$("btn-sair-demo").onclick = () => { estado.demo = false; recarregar(); };
$("btn-limpar").onclick = async () => { if (confirm("Apagar todos os dados guardados neste navegador? As planilhas originais não são afetadas.")) { await limparTudo(); estado.ultimo = []; estado.demo = false; await recarregar(); aviso("Dados apagados."); } };
$("reg-csv").onclick = baixarCsv;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-ver]"); if (b) verRegistros(b.dataset.ver); });
for (const ev of ["dragover", "dragleave", "drop"]) document.addEventListener(ev, (e) => {
  e.preventDefault();
  $("vazio").classList.toggle("arrastando", ev === "dragover");
  if (ev === "drop") aoEscolher(e.dataTransfer.files);
});

recarregar().catch(() => { aviso("Este navegador bloqueou o armazenamento local; a importação não será guardada."); render(); });

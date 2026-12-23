import { errosPorAgente, resumoGeral, basesParadas, kpis, auditorias, anomalias, devolucoes, aderencia, prefrio, amostragem, meses, registros, resumoFontes, FONTES, CADASTROS, META_ACURACIDADE, LIMITE_PREFRIO_C } from "./rules.js";
import { colunas, medidor, hbar, parHbar, legenda, COR, fmtInt, fmtDec, fmtPct, esc } from "./charts.js";
import { spec, SPECS } from "./sources.js";
import { importar } from "./importer.js";
import { carregar, limparTudo } from "./store.js";
import { dadosDemo, MES_DEMO } from "./demo.js";

const $ = (id) => document.getElementById(id);
const estado = { data: {}, arquivos: {}, demo: false, mes: null, ultimo: [], pagina: "geral", limite: LIMITE_PREFRIO_C };
const NOMES = {
  ...Object.fromEntries(SPECS.map((s) => [s.id, s.nome])), // fontes WYMS usam o nome da própria spec
  exp: "Expedido Mês", aud: "Check List Auditoria", erro: "Check List Erros de Expedição", teste: "Check List Teste de Aderência", amostra: "Amostragem CDMI",
  prefrio: "Pré-frio", dev: "Devolução (LFTG0171)", devdet: "Entrada de devolução (LEMG0148)", item: "Base Itens", custo: "Custo Item", frete: "Frete viagem Placa OE",
};
// exige: fontes que o processo precisa para existir; qualquer: basta uma delas
const PAGINAS = [
  { id: "geral", nome: "Visão geral" },
  { grupo: "Processos" },
  { id: "auditorias", nome: "Auditorias e produtividade", exige: ["exp", "aud"] },
  { id: "anomalias", nome: "Anomalias de expedição", exige: ["erro"] },
  { id: "devolucoes", nome: "Devoluções", exige: ["dev"] },
  { id: "aderencia", nome: "Testes de aderência", exige: ["teste"] },
  { id: "prefrio", nome: "Pré-frio e amostragem", qualquer: ["prefrio", "amostra"] },
  { grupo: "Dados" },
  { id: "fontes", nome: "Fontes e conferência" },
];

const mesRotulo = (m) => { const [y, mo] = m.split("-").map(Number); return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, mo - 1, 1))); };
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
const fmtBRL = (n) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
const temFonte = (id) => (estado.data[id] || []).length > 0;
const ok = (x) => x && x.estado === "ok";
const motivo = (x) => esc((x && x.motivo) || "Fonte ausente");

let timer;
function aviso(txt) { const s = $("status"); s.textContent = txt; s.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => s.classList.remove("on"), 4500); }

// ---------- carga ----------
const PLACAS_CHAVE = "painel-cdmi-placas-tsp"; // só placas de caminhão, guardadas neste navegador
const placasTsp = () => { try { return new Set((localStorage.getItem(PLACAS_CHAVE) || "").split(/[\s,;]+/).filter(Boolean)); } catch { return new Set(); } };
async function recarregar() {
  const bruto = await carregar();
  estado.data = {}; estado.arquivos = {};
  for (const id of FONTES) { estado.data[id] = bruto[id]?.rows || []; estado.arquivos[id] = bruto[id]?.arquivos || []; }
  estado.data._arq = estado.arquivos; // cobertura por período de cada arquivo importado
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
  aviso(novos ? `${novos} fonte(s) importada(s).` : "Nada novo foi importado. Veja o relatório em Fontes e conferência.");
  if (!novos) ir("fontes");
}

// ---------- blocos de interface ----------
function kpi({ titulo, valor, detalhe, ver, extra = "", largo = false }) {
  const sem = valor == null;
  return `<article class="kpi${largo ? " largo" : ""}"><h3>${esc(titulo)}</h3><div class="v${sem ? " sem" : ""}">${sem ? "Sem base" : valor}</div><div class="d">${detalhe}</div>${extra}${ver && !sem ? `<button type="button" class="btn mini" data-ver="${ver}">Ver registros</button>` : ""}</article>`;
}
const painel = (titulo, un, corpo, largo = false) => `<article class="cartao${largo ? " largo" : ""}"><h3>${esc(titulo)}</h3>${un ? `<p class="un">${esc(un)}</p>` : ""}${corpo}</article>`;
const grupo = (titulo, corpo, classe = "paineis") => `<section class="grupo"><h2 class="grupo-t">${esc(titulo)}</h2><div class="${classe}">${corpo}</div></section>`;
const semBaseBloco = (x) => `<p class="nota">Sem base: ${motivo(x)}.</p>`;
const tabelaGrafico = (t) => `<details><summary>Ver tabela do gráfico</summary>${t}</details>`;
const rotDia = (d, curto) => (curto ? String(+d.dia.slice(8)) : dataBr(d.dia));

function graficoDia(serie, series, un, formato) {
  const g = colunas({ dados: serie, series, rotulo: rotDia, titulo: un, formato });
  return `${g.svg}${legenda(series)}${tabelaGrafico(g.tabela)}`;
}

// ---------- páginas ----------
function medidores(G) {
  const ok = G.estado === "ok", ac = ok ? G.acuracidade : null, cob = ok ? G.cobertura : null;
  const um = (titulo, valor, detalhe, opcoes) => `<article class="kpi"><h3>${titulo}</h3>${valor == null ? '<div class="v sem">Sem base</div>' : medidor({ valor, rotulo: titulo, ...opcoes })}<div class="d">${detalhe}</div></article>`;
  const semAc = "Precisa de auditoria e base de erros (Check List Erros ou WYMS Detalhe)";
  return `<section class="grupo"><h2 class="grupo-t">Auditorias</h2><div class="medidores">${
    um("% auditado", cob, cob != null ? `${fmtInt(G.cargasAuditadas)} cargas auditadas ÷ ${fmtInt(G.expedidas)} expedidas` : "Precisa de expedição e auditoria", { cor: COR.aud })}${
    um("% erros localizados", ac ? ac.erros / ac.den : null, ac ? `${fmtInt(ac.erros)} auditorias com erro em ${fmtInt(ac.den)}` : semAc, { cor: COR.err })}${
    um("Acuracidade", ac ? ac.valor : null, ac ? `${ac.valor >= META_ACURACIDADE ? "Dentro" : "Abaixo"} da meta de ${fmtPct(META_ACURACIDADE, 0)}` : semAc, { cor: COR.aud, meta: META_ACURACIDADE })
  }</div></section>`;
}

function pgGeral() {
  const { data, mes } = estado, k = kpis(data, mes), G = resumoGeral(data, mes), an = anomalias(data, mes), dv = devolucoes(data, mes), ad = aderencia(data, mes), pf = prefrio(data, mes, estado.limite), am = amostragem(data, mes);
  const dl = (linhas) => `<dl>${linhas.map(([t, v]) => `<dt>${esc(t)}</dt><dd${v == null ? ' class="sem"' : ""}>${v ?? "Sem base"}</dd>`).join("")}</dl>`;
  const card = (id, titulo, corpo) => `<article class="proc"><div class="proc-topo"><h3>${esc(titulo)}</h3><button type="button" class="btn mini" data-ir="${id}">Abrir</button></div>${corpo}</article>`;
  const v = (x, f) => (ok(x) ? f(x.valor) : null);
  const cards = [
    card("auditorias", "Auditorias e produtividade", dl([["OEs expedidas", v(k.expedidas, fmtInt)], ["Cargas auditadas", G.estado === "ok" ? fmtInt(G.cargasAuditadas) : null], ["Cobertura de auditoria", G.cobertura != null ? fmtPct(G.cobertura) : null], ["Acuracidade (meta 95%)", G.acuracidade ? fmtPct(G.acuracidade.valor) : null]])),
    card("anomalias", "Anomalias de expedição", G.estado === "ok" ? dl([["Anomalias", fmtInt(G.anomalias)], ["Peso das anomalias", `${fmtDec(G.pesoAnomalias, 1)} kg`], ["Perda contida", fmtBRL(G.perdaContida)], ["Peso auditado", `${fmtDec(G.pesoAuditado, 0)} kg`]]) : ok(an) ? dl([["Ocorrências", fmtInt(an.ocorrencias)], ["Itens (quantidade)", fmtInt(an.qtd)], ["Peso estimado", an.kgEstado === "ok" ? `${fmtDec(an.kg, 1)} kg` : null], ["Valor estimado", an.valorEstado === "ok" ? fmtBRL(an.valor) : null]]) : semBaseBloco(an)),
    card("devolucoes", "Devoluções", ok(dv) ? dl([["Peso devolvido", `${fmtDec(dv.kg, 1)} kg`], ["Notas", fmtInt(dv.nfs)], ["Clientes", fmtInt(dv.clientesN)], ["Peso de cargas auditadas", dv.vinculo.estado === "ok" && dv.kg ? fmtPct(dv.vinculo.kgAud / dv.kg) : null]]) : semBaseBloco(dv)),
    card("aderencia", "Testes de aderência", ok(ad) ? dl([["Testes aplicados", fmtInt(ad.testes)], ["Retornou", ad.retornoEstado === "ok" ? fmtInt(ad.retornou) : null], ["Não retornou", ad.retornoEstado === "ok" ? fmtInt(ad.naoRetornou) : null], ["Aguardando", ad.retornoEstado === "ok" ? fmtInt(ad.aguardando) : null]]) : semBaseBloco(ad)),
    card("prefrio", "Pré-frio e amostragem", (ok(pf) ? dl([["Medições de pré-frio", fmtInt(pf.medicoes)], ["OEs com pré-frio", ok(pf.cobertura) ? fmtPct(pf.cobertura.valor) : null], ["Temperatura média", pf.media != null ? `${fmtDec(pf.media, 1)} °C` : null], ["Fora da meta", fmtInt(pf.fora)]]) : semBaseBloco(pf)) + (ok(am) ? dl([["Coletas de amostragem", fmtInt(am.coletas)]]) : "")),
  ].join("");
  const serie = colunas({ dados: require_serie(), series: sDia(), rotulo: rotDia, titulo: "Expedidas, auditadas e erros por dia" });
  return medidores(G) + `<section class="grupo"><h2 class="grupo-t">Processos</h2><div class="processos">${cards}</div></section>` +
    grupo("Dia a dia", painel("Expedidas × Auditadas × Erros", `Unidade: OEs · Eixo X: dia operacional · ${mesRotulo(mes)}`, `${serie.svg}${legenda(sDia())}${tabelaGrafico(serie.tabela)}`, true), "paineis");
}
const sDia = () => [{ chave: "exp", nome: "OEs expedidas", cor: COR.exp }, { chave: "aud", nome: "OEs auditadas", cor: COR.aud }, { chave: "erros", nome: "Erros (sobras)", cor: COR.err }];
const require_serie = () => auditorias(estado.data, estado.mes).serie;

function pgAuditorias() {
  const A = auditorias(estado.data, estado.mes), k = A.kpis, G = resumoGeral(estado.data, estado.mes), EA = errosPorAgente(estado.data, estado.mes, placasTsp()), { mes } = estado, gok = G.estado === "ok";
  const cartoes = [
    kpi({ titulo: "OEs expedidas", valor: ok(k.expedidas) ? fmtInt(k.expedidas.valor) : null, detalhe: ok(k.expedidas) ? "OEs distintas, data de faturamento ajustada" : motivo(k.expedidas), ver: "exp" }),
    kpi({ titulo: "Cargas auditadas", valor: gok ? fmtInt(G.cargasAuditadas) : null, detalhe: gok ? `${fmtInt(G.auditorias)} auditorias · HashData e WYMS` : motivo(G), ver: "aud" }),
    kpi({ titulo: "Peso auditado", valor: gok ? `${fmtDec(G.pesoAuditado, 0)} kg` : null, detalhe: "Peso faturado das OEs auditadas, uma vez por OE" }),
    kpi({ titulo: "Anomalias", valor: gok ? fmtInt(G.anomalias) : null, detalhe: gok ? `${fmtDec(G.pesoAnomalias, 1)} kg · HashData por OE com erro, WYMS por item divergente${G.incompletas ? ` · ${fmtInt(G.incompletas)} auditorias incompletas fora` : ""}` : motivo(G), ver: "erro-todas" }),
    kpi({ titulo: "Perda contida", valor: gok ? fmtBRL(G.perdaContida) : null, detalhe: gok ? `Peso da anomalia × custo do item${G.semCusto ? ` · ${fmtInt(G.semCusto)} sem custo` : ""}${G.semKg ? ` · ${fmtInt(G.semKg)} sem peso` : ""}` : motivo(G) }),
  ].join("");
  const pares = (itens) => parHbar({ itens, a: { chave: "aud", nome: "Auditorias", cor: COR.aud }, b: { chave: "erros", nome: "Erros localizados", cor: COR.err } });
  const placas = A.placas.length ? `<div class="duplo"><div>${hbar({ linhas: A.placas.map((p) => ({ rot: p.nome, segs: [{ v: p.aud, cor: COR.aud }] })) })}<p class="un">Auditorias</p></div><div>${A.placasDevBase ? hbar({ linhas: A.placas.map((p) => ({ rot: p.nome, segs: [{ v: p.devKg, cor: COR.dev }] })), formato: (n) => fmtDec(n, 1), unidade: " kg" }) : semBaseBloco({ motivo: "LEMG0148 não cobre a competência" })}<p class="un">Peso da devolução (kg)</p></div></div>` : `<p class="nota">Sem registros no recorte.</p>`;
  return `<section class="grupo"><h2 class="grupo-t">Indicadores</h2><div class="kpis">${cartoes}</div></section>` + medidores(G) +
    grupo("Dia a dia", painel("Expedidas × Auditadas × Erros", `Unidade: OEs · Eixo X: dia operacional · ${mesRotulo(mes)}`, graficoDia(A.serie, sDia(), "OEs por dia", fmtInt), true)) +
    grupo("Quem audita e quem erra",
      painel("Top 5 conferentes", "Auditorias × erros localizados (sobras) · ordem: auditorias, depois erros, depois nome", pares(A.conferentes)) +
      painel("Top 5 separadores", "Auditorias × erros localizados (sobras) · mesma ordem", pares(A.separadores)) +
      painel("Top 5 placas auditadas × peso devolvido", "Dois painéis na mesma ordem; cada um na sua unidade", placas) +
      painel("Auditorias por agente × erros", "Contagens por agente de prevenção", pares(A.agentes)) +
      painel("Erros confirmados pela devolução", EA.estado === "ok" ? `Unidade: itens com saldo ≥ 1 caixa · ${fmtInt(EA.cargasLigadas)} de ${fmtInt(EA.cargasComErro)} cargas devolvidas com divergência ligadas à OE pela pesagem · ${fmtInt(EA.semAuditoria)} itens de OEs sem auditoria${EA.pendentes ? ` · ${fmtInt(EA.pendentes)} pendentes (mais de um agente)` : ""} · ${fmtInt(EA.auditadasQueVoltaram)} OEs auditadas voltaram em até 2 dias (fora TSP)` : "Devolução física e pesagem WYMS", (EA.estado === "ok" ? (EA.agentes.length ? hbar({ linhas: EA.agentes.slice(0, 5).map((a) => ({ rot: a.nome, segs: [{ v: a.v, cor: COR.err }] })) }) : `<p class="nota">Nenhum erro confirmado no recorte.</p>`) : semBaseBloco(EA)) + (EA.estado === "ok" ? `<details class="nota"><summary>Placas TSP (${fmtInt(placasTsp().size)}) ignoradas</summary><textarea id="placas-tsp" name="placas-tsp" spellcheck="false" autocomplete="off" rows="3" aria-label="Placas TSP, separadas por espaço ou vírgula">${[...placasTsp()].join(" ")}</textarea></details>` : "")) +
      painel("Top 5 OEs com mais divergências (sobra)", "Unidade: divergências (ID + bloco)", hbar({ linhas: A.topOes.map((o) => ({ rot: "OE " + o.nome, segs: [{ v: o.v, cor: COR.err }] })) })));
}

function pgAnomalias() {
  const X = anomalias(estado.data, estado.mes);
  if (!ok(X)) return `<section class="vazio-pg"><h2>Sem base</h2><p>${motivo(X)}. Importe o Check List Erros de Expedição.</p></section>`;
  const r$ = X.valorEstado === "ok";
  const lin = (l, f = fmtBRL, u = "") => hbar({ linhas: l.map((o) => ({ rot: o.nome, segs: [{ v: o.v, cor: COR.aud }], texto: `${f(o.v)}${u} · ${fmtInt(o.qtd)} un` })) });
  const nota$ = `<p class="nota">Sem base: importe Base Itens e Custo Item.</p>`;
  const serie = colunas({ dados: X.porDia, series: [{ chave: "valor", nome: "Valorização (R$)", cor: COR.aud }], rotulo: rotDia, formato: fmtInt, titulo: "Valorização por dia" });
  return `<section class="grupo"><h2 class="grupo-t">Indicadores</h2><div class="kpis">${[
    kpi({ titulo: "Ocorrências", valor: fmtInt(X.ocorrencias), detalhe: "Linhas de divergência (ID + bloco)", ver: "erro-todas" }),
    kpi({ titulo: "Itens em divergência", valor: fmtInt(X.qtd), detalhe: "Soma das quantidades em valor absoluto" }),
    kpi({ titulo: "Peso estimado", valor: X.kgEstado === "ok" ? `${fmtDec(X.kg, 1)} kg` : null, detalhe: X.kgEstado === "ok" ? `${fmtInt(X.kgLinhas)} de ${fmtInt(X.ocorrencias)} linhas com peso · quantidade × kg médio (Base Itens)` : "Importe Base Itens" }),
    kpi({ titulo: "Valor estimado", valor: r$ ? fmtBRL(X.valor) : null, detalhe: r$ ? `${fmtInt(X.valorLinhas)} linhas valorizadas · peso × custo do mês (Custo Item). Regra a reconciliar` : "Importe Base Itens e Custo Item" }),
  ].join("")}</div></section>` +
    grupo("Valorização",
      painel("Valorização por dia", `Unidade: R$ · ${mesRotulo(estado.mes)}`, r$ ? `${serie.svg}${tabelaGrafico(serie.tabela)}` : nota$, true) +
      painel("Valorização por processo", "Unidade: R$ · ocorrências em itens", r$ ? lin(X.porProcesso) : nota$) +
      painel("Valorização por função responsável", "Quem errou, como registrado no checklist", r$ ? lin(X.porFuncao) : nota$) +
      painel("Top 5 colaboradores", "R$ atribuído ao separador ou conferente indicado como responsável", r$ ? lin(X.colaboradores) : nota$) +
      painel("Top 5 itens mais pontuados", "Unidade: R$ · quantidade de itens ao lado", r$ ? lin(X.itens) : nota$) +
      painel("Divergência principal", "Por tipo de divergência (falta, sobra e outros) · R$", r$ ? lin(X.porTipo) : nota$));
}

function pgDevolucoes() {
  const D = devolucoes(estado.data, estado.mes);
  if (!ok(D)) return `<section class="vazio-pg"><h2>Sem base</h2><p>${motivo(D)}. Importe o relatório LFTG0171.</p></section>`;
  const v = D.vinculo, kg = (n) => `${fmtDec(n, 1)} kg`;
  const lista = (l) => hbar({ linhas: l.map((o) => ({ rot: o.nome, segs: [{ v: o.v, cor: COR.dev }], texto: kg(o.v) })) });
  const serie = colunas({ dados: D.serie, series: [{ chave: "devKg", nome: "kg devolvidos", cor: COR.dev }], rotulo: rotDia, unidade: " kg", formato: (n) => fmtDec(n, n < 10 ? 1 : 0), titulo: "Peso devolvido por dia" });
  const cli = D.clientes.map((c) => `<details class="cli"><summary><span class="rot">${esc(c.nome)}</span><span class="trilho"><i style="width:${(c.v / D.clientes[0].v) * 100}%;background:${COR.dev}"></i></span><span class="val">${kg(c.v)}</span></summary><ol class="notas">${c.notas.map((n) => `<li>Nota ${esc(n.nf)} <b>${kg(n.v)}</b></li>`).join("")}</ol></details>`).join("");
  return `<section class="grupo"><h2 class="grupo-t">Indicadores</h2><div class="kpis">${[
    kpi({ titulo: "Peso devolvido", valor: kg(D.kg), detalhe: "Soma do peso das notas, por data de emissão", ver: "dev" }),
    kpi({ titulo: "Notas de devolução", valor: fmtInt(D.nfs), detalhe: "NF distintas (filial + nota)" }),
    kpi({ titulo: "Clientes", valor: fmtInt(D.clientesN), detalhe: "Clientes distintos no mês" }),
    kpi({ titulo: "Peso em cargas auditadas", valor: v.estado === "ok" && D.kg ? fmtPct(v.kgAud / D.kg) : null, detalhe: v.estado === "ok" ? `${kg(v.kgAud)} de ${kg(D.kg)} · NF → OE → auditoria em até 30 dias antes` : esc(v.motivo) }),
  ].join("")}</div></section>` +
    grupo("Peso devolvido",
      painel("Peso devolvido por dia", `Unidade: kg · ${mesRotulo(estado.mes)}`, `${serie.svg}${tabelaGrafico(serie.tabela)}`, true) +
      painel("Top 5 itens", "Unidade: kg · código e descrição", lista(D.itens)) +
      painel("Top 5 motivos", "Unidade: kg · código e texto do motivo", lista(D.motivos)) +
      painel("Top 5 clientes e notas", "Unidade: kg · abra um cliente para ver as 3 maiores notas", cli || `<p class="nota">Sem registros.</p>`) +
      painel("Devolução × auditoria da OE", "Unidade: kg · vínculo por NF no Expedido Mês", v.estado === "ok" ? hbar({ max: D.kg, linhas: [
        { rot: "Com auditoria da OE", segs: [{ v: v.kgAud, cor: COR.aud }], texto: kg(v.kgAud) }, { rot: "Sem auditoria", segs: [{ v: v.kgSemAud, cor: COR.err }], texto: kg(v.kgSemAud) }, { rot: "NF sem OE no Expedido", segs: [{ v: v.kgSemOe, cor: COR.neutro }], texto: kg(v.kgSemOe) }] }) : semBaseBloco(v)));
}

function pgAderencia() {
  const A = aderencia(estado.data, estado.mes);
  if (!ok(A)) return `<section class="vazio-pg"><h2>Sem base</h2><p>${motivo(A)}. Importe o Check List Teste de Aderência.</p></section>`;
  const r = A.retornoEstado === "ok", n = (x) => (r ? fmtInt(x) : null), pct = (x) => (x == null ? 0 : x);
  return `<section class="grupo"><h2 class="grupo-t">Indicadores</h2><div class="kpis">${[
    kpi({ titulo: "Testes aplicados", valor: fmtInt(A.testes), detalhe: `${fmtInt(A.itens)} itens testados${A.oesRepetidas ? ` · ${fmtInt(A.oesRepetidas)} OEs com mais de uma aplicação` : ""}`, ver: "teste" }),
    kpi({ titulo: "Retornou", valor: n(A.retornou), detalhe: "Item voltou pela viagem da OE ou por placa + item em até 15 dias" }),
    kpi({ titulo: "Não retornou", valor: n(A.naoRetornou), detalhe: "Sem retorno e fora da janela de 15 dias" }),
    kpi({ titulo: "Aguardando", valor: n(A.aguardando), detalhe: "Janela de 15 dias ainda aberta no fim dos dados de retorno" }),
  ].join("")}</div></section>` +
    grupo("Resultado",
      painel("Resultado %", "Sobre testes com resultado (retornou + não retornou); aguardando fica de fora", r && A.resolvidos ? hbar({ max: 1, formato: (x) => fmtPct(x), linhas: [
        { rot: "Retornou", segs: [{ v: pct(A.pctRetornou), cor: COR.aud }], texto: `${fmtPct(pct(A.pctRetornou))} · ${fmtInt(A.retornou)} de ${fmtInt(A.resolvidos)}` },
        { rot: "Não retornou", segs: [{ v: pct(A.pctNao), cor: COR.err }], texto: `${fmtPct(pct(A.pctNao))} · ${fmtInt(A.naoRetornou)} de ${fmtInt(A.resolvidos)}` }] }) : `<p class="nota">Sem base: importe a entrada de devolução (LEMG0148) para o resultado.</p>`) +
      painel("Testes aplicados por placa", "Unidade: testes · 10 placas com mais testes", `${hbar({ linhas: A.placas.map((p) => ({ rot: p.nome, segs: [{ v: p.retornou, cor: COR.aud, nome: "Retornou" }, { v: p.nao, cor: COR.err, nome: "Não retornou" }, { v: p.aguardando, cor: COR.neutro, nome: "Aguardando" }] })) })}${legenda([{ nome: "Retornou", cor: COR.aud }, { nome: "Não retornou", cor: COR.err }, { nome: "Aguardando", cor: COR.neutro }])}`) +
      painel("Testes aplicados por transportador", "Unidade: testes", semBaseBloco(A.transportadores)));
}

function pgPrefrio() {
  const P = prefrio(estado.data, estado.mes, estado.limite), M = amostragem(estado.data, estado.mes);
  const ctrl = `<label class="campo controle">Limite de temperatura (°C)<input type="number" id="limite" step="0.5" value="${estado.limite}"></label><p class="nota">Hipótese do legado: acima do limite conta como fora da meta.</p>`;
  const bloco1 = ok(P) ? `<section class="grupo"><h2 class="grupo-t">Pré-frio</h2>${ctrl}<div class="kpis">${[
    kpi({ titulo: "Medições", valor: fmtInt(P.medicoes), detalhe: `${fmtInt(P.oes)} OEs distintas · ${fmtInt(P.semTemp)} sem temperatura`, ver: "prefrio" }),
    kpi({ titulo: "OEs com pré-frio", valor: ok(P.cobertura) ? fmtPct(P.cobertura.valor) : null, detalhe: ok(P.cobertura) ? `${fmtInt(P.cobertura.num)} de ${fmtInt(P.cobertura.den)} OEs expedidas` : motivo(P.cobertura) }),
    kpi({ titulo: "Temperatura média", valor: P.media != null ? `${fmtDec(P.media, 1)} °C` : null, detalhe: "Média das medições com temperatura" }),
    kpi({ titulo: "Fora da meta", valor: fmtInt(P.fora), detalhe: `${fmtInt(P.dentro)} dentro · limite ${fmtDec(P.limite, 1)} °C` }),
  ].join("")}</div><div class="paineis">${
    painel("Status do pré-frio", "Unidade: medições · percentual sobre o total", hbar({ linhas: P.status.map((s) => ({ rot: s.nome, segs: [{ v: s.n, cor: COR.aud }], texto: `${fmtInt(s.n)} · ${fmtPct(s.n / P.medicoes)}` })) })) +
    painel("Placas auditadas e aplicadas", "10 placas com mais medições", `<div class="rolagem"><table class="tabela"><thead><tr><th>Placa</th><th class="num">Medições</th><th class="num">Média °C</th></tr></thead><tbody>${P.placas.map((p) => `<tr><td>${esc(p.nome)}</td><td class="num">${fmtInt(p.n)}</td><td class="num">${p.media != null ? fmtDec(p.media, 1) : "—"}</td></tr>`).join("")}</tbody></table></div>`)
  }</div></section>` : `<section class="grupo"><h2 class="grupo-t">Pré-frio</h2>${semBaseBloco(P)}</section>`;
  const bloco2 = ok(M) ? `<section class="grupo"><h2 class="grupo-t">Amostragem</h2><div class="kpis">${[
    kpi({ titulo: "Coletas", valor: fmtInt(M.coletas), detalhe: "IDs de coleta distintos", ver: "amostra" }),
    kpi({ titulo: "Caixas medidas", valor: fmtInt(M.caixas), detalhe: `${fmtInt(M.pares)} com balança e etiqueta` }),
  ].join("")}</div>${painel("Amostragem por item e SIF", "Médias só nas caixas com os dois pesos · diferença = balança − etiqueta · tolerância ainda não definida", `<div class="rolagem"><table class="tabela"><thead><tr><th>Item</th><th>SIF</th><th class="num">Coletas</th><th class="num">Pares</th><th class="num">Balança</th><th class="num">Etiqueta</th><th class="num">Diferença</th><th class="num">Variação</th></tr></thead><tbody>${M.itens.map((i) => `<tr><td>${esc(i.item)}${i.descricao ? ` · ${esc(i.descricao)}` : ""}</td><td>${esc(i.sif ?? "—")}</td><td class="num">${fmtInt(i.coletas)}</td><td class="num">${fmtInt(i.pares)}</td><td class="num">${i.mediaBal != null ? fmtDec(i.mediaBal, 2) : "—"}</td><td class="num">${i.mediaEtq != null ? fmtDec(i.mediaEtq, 2) : "—"}</td><td class="num">${i.dif != null ? fmtDec(i.dif, 2) : "—"}</td><td class="num">${i.pct != null ? fmtPct(i.pct, 2) : "—"}</td></tr>`).join("")}</tbody></table></div>`, true)}</section>` : `<section class="grupo"><h2 class="grupo-t">Amostragem</h2>${semBaseBloco(M)}</section>`;
  return bloco1 + bloco2;
}

function pgFontes() {
  const meta = estado.arquivos;
  const linhas = resumoFontes(estado.data).map((f) => `<tr><td>${esc(NOMES[f.id])}${f.cadastro ? ' <span class="nota">· cadastro</span>' : ""}</td><td class="num">${f.linhas ? fmtInt(f.linhas) : '<span class="etq ruim">Sem base</span>'}</td><td>${f.linhas && !f.cadastro ? `${dataBr(f.min)} a ${dataBr(f.max)}` : "—"}</td><td>${(meta[f.id] || []).map((a) => `${esc(a.arquivo)} <span class="nota">(${fmtInt(a.aceitas)} aceitas, ${fmtInt(a.rejeitadas)} rejeitadas)</span>`).join("<br>") || (estado.demo && f.linhas ? "Demonstração" : "—")}</td></tr>`).join("");
  const vinc = [
    ["Devolução → auditoria da OE", "NF (ou NF ref) → OE no Expedido → auditoria até 30 dias antes", ["dev", "exp", "aud"]],
    ["Teste de aderência → retorno", "OE → viagem (Frete) → LEMG0148, ou placa + item em até 15 dias", ["teste", "devdet"]],
    ["Anomalia → valor (R$)", "Item → kg médio (Base Itens) × custo do mês (Custo Item)", ["erro", "item", "custo"]],
    ["Placa → peso da devolução", "Placa da auditoria × peso da nota na LEMG0148", ["aud", "devdet"]],
  ].map(([n, d, ex]) => `<tr><td>${esc(n)}</td><td>${esc(d)}</td><td>${ex.every(temFonte) ? '<span class="etq ok">Disponível</span>' : `<span class="etq ruim">Falta ${ex.filter((e) => !temFonte(e)).map((e) => esc(NOMES[e])).join(", ")}</span>`}</td></tr>`).join("");
  const rel = estado.ultimo.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Arquivo</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>${estado.ultimo.map((r) => `<tr><td>${esc(r.arquivo)}${r.aba ? ` <span class="nota">· aba ${esc(r.aba)}</span>` : ""}</td><td><span class="etq ${r.status === "importado" ? "ok" : r.status === "repetido" ? "" : "ruim"}">${esc(r.status)}</span></td><td>${r.nome ? `${esc(r.nome)} · cabeçalho na linha ${r.header ?? "?"} · ${fmtInt(r.lidas)} lidas, ${fmtInt(r.aceitas ?? 0)} aceitas, ${fmtInt(r.rejeitadas ?? 0)} rejeitadas${r.min ? ` · ${dataBr(r.min)} a ${dataBr(r.max)}` : ""}${r.rejeicoes?.length ? ` · linhas rejeitadas: ${r.rejeicoes.map((x) => x.linha).join(", ")}` : ""}` : esc(r.motivo || "")}</td></tr>`).join("")}</tbody></table></div>` : `<p class="nota">Nenhuma importação nesta sessão.</p>`;
  return `<section class="grupo"><h2 class="grupo-t">Fontes carregadas e cobertura de datas</h2><div class="rolagem"><table class="tabela"><thead><tr><th>Fonte</th><th class="num">Linhas</th><th>Período efetivo</th><th>Arquivos</th></tr></thead><tbody>${linhas}</tbody></table></div></section>` +
    `<section class="grupo"><h2 class="grupo-t">Vínculos entre fontes</h2><div class="rolagem"><table class="tabela"><thead><tr><th>Vínculo</th><th>Regra</th><th>Estado</th></tr></thead><tbody>${vinc}</tbody></table></div></section>` +
    `<section class="grupo"><h2 class="grupo-t">Última importação</h2>${rel}</section><button type="button" class="btn perigo" id="btn-limpar">Apagar dados deste navegador</button>`;
}

const RENDER = { geral: pgGeral, auditorias: pgAuditorias, anomalias: pgAnomalias, devolucoes: pgDevolucoes, aderencia: pgAderencia, prefrio: pgPrefrio, fontes: pgFontes };

// ---------- navegação e tela ----------
function prontidao(p) {
  if (p.exige) return p.exige.every(temFonte);
  if (p.qualquer) return p.qualquer.some(temFonte);
  return true;
}

function desenharNav() {
  $("nav").innerHTML = PAGINAS.map((p) => p.grupo ? `<div class="nav-rotulo">${esc(p.grupo)}</div>` :
    `<button type="button" data-ir="${p.id}"${estado.pagina === p.id ? ' aria-current="page"' : ""}><span>${esc(p.nome)}</span>${prontidao(p) ? "" : '<span class="estado">Sem base</span>'}</button>`).join("");
}

function render() {
  const lista = meses(estado.data), tem = lista.length > 0;
  $("vazio").hidden = tem; $("pagina").hidden = !tem; $("campo-mes").hidden = !tem; $("aviso-demo").hidden = !estado.demo;
  const n = FONTES.filter(temFonte).length;
  $("carga").textContent = tem ? `${n} de ${FONTES.length} fontes carregadas${estado.demo ? " (fictícias)" : ""}` : "Nenhuma planilha carregada";
  desenharNav();
  const pag = PAGINAS.find((p) => p.id === estado.pagina) || PAGINAS[0];
  $("pagina-t").textContent = pag.nome;
  if (!tem) { $("pagina-sub").textContent = ""; return; }
  if (!lista.includes(estado.mes)) estado.mes = lista[0];
  $("mes").innerHTML = lista.map((m) => `<option value="${m}"${m === estado.mes ? " selected" : ""}>${esc(mesRotulo(m))}</option>`).join("");
  $("pagina-sub").textContent = estado.pagina === "fontes" ? "O que foi lido, de que período e quais vínculos estão disponíveis" : `Competência ${mesRotulo(estado.mes)}`;
  const par = basesParadas(estado.data, estado.mes), av = $("aviso-bases");
  av.hidden = !par.length;
  av.innerHTML = par.length ? `<p><strong>Base sem dados recentes, reimporte:</strong> ${par.map((b) => `${esc(spec(b.id).nome)} até ${b.ate.split("-").reverse().join("/")}`).join("; ")}. Esses números do mês ficam como “Sem base”.</p>` : "";
  $("pagina").innerHTML = RENDER[pag.id]();
}

function ir(id) { estado.pagina = id; render(); window.scrollTo({ top: 0 }); $("principal").focus({ preventScroll: true }); }

// ---------- registros (drill-down) ----------
const COLS = { exp: ["oe", "nf", "placa", "dt", "ref", "peso", "tipo"], aud: ["id", "oe", "placa", "dt", "agente", "conferente", "separador", "processo"], erro: ["id", "bloco", "oe", "tipo", "item", "qtd", "quem", "ref"], "erro-todas": ["id", "bloco", "oe", "tipo", "item", "qtd", "quem", "ref"],
  prefrio: ["oe", "placa", "dt", "temp", "tipologia", "status"], dev: ["filial", "nf", "nfRef", "cliente", "dsMotivo", "item", "peso", "ref"], teste: ["id", "oe", "placa", "dt", "agente", "qtdProdutos"], amostra: ["id", "caixa", "item", "sif", "pesoBal", "pesoEtq", "ref"] };
const TIT = { "erro-todas": "Check List Erros de Expedição (todas as divergências)", erro: "Check List Erros (sobras)" };
let linhasAtuais = [], colsAtuais = [];
const csvCel = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

function verRegistros(fonte) {
  linhasAtuais = registros(estado.data, fonte, estado.mes); colsAtuais = COLS[fonte];
  $("reg-t").textContent = `${TIT[fonte] || NOMES[fonte]} · ${mesRotulo(estado.mes)}`;
  $("reg-nota").textContent = `${fmtInt(linhasAtuais.length)} linhas que compõem o número${linhasAtuais.length > 200 ? " (mostrando 200; o CSV traz todas)" : ""}.`;
  $("reg-corpo").innerHTML = `<table class="tabela"><thead><tr>${colsAtuais.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhasAtuais.slice(0, 200).map((r) => `<tr>${colsAtuais.map((c) => `<td>${esc(r[c] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  $("reg").showModal();
}

function baixarCsv() {
  const txt = [colsAtuais.join(";")].concat(linhasAtuais.map((r) => colsAtuais.map((c) => csvCel(r[c])).join(";"))).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/csv;charset=utf-8" })), download: `registros-${estado.mes}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
}

// ---------- eventos ----------
$("mes").onchange = (e) => { estado.mes = e.target.value; render(); };
for (const id of ["btn-importar", "btn-importar-2"]) $(id).onclick = () => $("arquivos").click();
$("arquivos").onchange = (e) => { aoEscolher(e.target.files); e.target.value = ""; };
$("btn-demo").onclick = () => { estado.demo = true; estado.data = dadosDemo(); estado.arquivos = {}; estado.mes = MES_DEMO; render(); };
$("btn-sair-demo").onclick = () => { estado.demo = false; recarregar(); };
$("reg-csv").onclick = baixarCsv;
document.addEventListener("click", async (e) => {
  const v = e.target.closest("[data-ver]"), i = e.target.closest("[data-ir]");
  if (v) verRegistros(v.dataset.ver);
  else if (i) ir(i.dataset.ir);
  else if (e.target.id === "btn-limpar" && confirm("Apagar todos os dados guardados neste navegador? As planilhas originais não são afetadas.")) { await limparTudo(); estado.ultimo = []; estado.demo = false; await recarregar(); aviso("Dados apagados."); }
});
document.addEventListener("change", (e) => { if (e.target.id === "placas-tsp") { try { localStorage.setItem(PLACAS_CHAVE, [...new Set(e.target.value.toUpperCase().split(/[\s,;]+/).filter(Boolean))].join(" ")); } catch {} render(); return; } if (e.target.id === "limite") { const n = Number(String(e.target.value).replace(",", ".")); estado.limite = Number.isFinite(n) ? n : LIMITE_PREFRIO_C; render(); $("limite")?.focus(); } });
for (const ev of ["dragover", "dragleave", "drop"]) document.addEventListener(ev, (e) => {
  e.preventDefault();
  $("vazio").classList.toggle("arrastando", ev === "dragover");
  if (ev === "drop") aoEscolher(e.dataTransfer.files);
});

recarregar().catch(() => { aviso("Este navegador bloqueou o armazenamento local; a importação não será guardada."); render(); });

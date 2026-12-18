// Gráficos em SVG puro: sem biblioteca, texto sempre escapado, tooltip nativo (<title>) em cada barra.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const fmtInt = (n) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(n);
export const fmtDec = (n, d = 1) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
export const fmtPct = (n, d = 1) => `${fmtDec(n * 100, d)}%`;

function passo(max) {
  if (max <= 5) return Math.max(1, Math.ceil(max / 5));
  const bruto = max / 4, mag = 10 ** Math.floor(Math.log10(bruto)), r = bruto / mag;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
}

/**
 * Colunas agrupadas por dia. series: [{chave, nome, cor}]. unidade só entra no tooltip e no rótulo do eixo.
 * Devolve {svg, tabela}: a tabela é a mesma informação em texto, para conferir os números.
 */
export function colunas({ dados, series, rotulo, unidade = "", formato = fmtInt, titulo }) {
  const W = 760, H = 240, m = { t: 12, r: 8, b: 28, l: 44 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(1, ...dados.flatMap((d) => series.map((s) => d[s.chave] || 0)));
  const st = passo(max), topo = Math.ceil(max / st) * st;
  const y = (v) => m.t + ih - (v / topo) * ih;
  const gw = iw / dados.length, bw = Math.max(2, Math.min(14, (gw * 0.8) / series.length));
  let g = "";
  for (let v = 0; v <= topo; v += st) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.l - 6}" y="${y(v) + 4}" class="eixo" text-anchor="end">${formato(v)}</text>`;
  dados.forEach((d, i) => {
    const x0 = m.l + i * gw + (gw - bw * series.length) / 2;
    const tip = `${rotulo(d)}\n` + series.map((s) => `${s.nome}: ${formato(d[s.chave] || 0)}${unidade}`).join("\n");
    g += `<g><title>${esc(tip)}</title><rect x="${m.l + i * gw}" y="${m.t}" width="${gw}" height="${ih}" fill="transparent"/>`;
    series.forEach((s, k) => { const v = d[s.chave] || 0; if (v > 0) g += `<rect x="${x0 + k * bw}" y="${y(v)}" width="${bw - 0.5}" height="${m.t + ih - y(v)}" fill="${s.cor}" rx="1"/>`; });
    g += "</g>";
    if (i % Math.ceil(dados.length / 12) === 0) g += `<text x="${m.l + i * gw + gw / 2}" y="${H - 8}" class="eixo" text-anchor="middle">${esc(rotulo(d, true))}</text>`;
  });
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}" class="grafico">${g}</svg>`;
  const tabela = `<table class="tabela"><thead><tr><th>Dia</th>${series.map((s) => `<th class="num">${esc(s.nome)}</th>`).join("")}</tr></thead><tbody>${dados
    .filter((d) => series.some((s) => d[s.chave]))
    .map((d) => `<tr><td>${esc(rotulo(d))}</td>${series.map((s) => `<td class="num">${formato(d[s.chave] || 0)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  return { svg, tabela };
}

/** Barra de progresso com marca de meta (substitui a rosca). valor e meta em 0..1. */
export function barra({ valor, meta = null, cor = "var(--ok)", rotuloMeta = "meta" }) {
  const v = Math.max(0, Math.min(1, valor));
  const marca = meta == null ? "" : `<span class="meta" style="left:${meta * 100}%"><span class="meta-rotulo">${esc(rotuloMeta)} ${fmtPct(meta, 0)}</span></span>`;
  return `<div class="barra" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${(v * 100).toFixed(1)}"><span class="barra-v" style="width:${v * 100}%;background:${cor}"></span>${marca}</div>`;
}

export { esc };

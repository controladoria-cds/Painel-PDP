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

/** Medidor em meia-lua, com marca de meta opcional. valor e meta em 0..1. */
export function medidor({ valor, meta = null, cor = "var(--azul)", rotulo }) {
  const v = Math.max(0, Math.min(1, valor));
  const ponto = (f, r) => `${(120 - r * Math.cos(Math.PI * f)).toFixed(1)} ${(115 - r * Math.sin(Math.PI * f)).toFixed(1)}`;
  const arco = `M${ponto(0, 80)}A80 80 0 0 1 ${ponto(1, 80)}`;
  const escala = [0, 0.25, 0.5, 0.75, 1].map((f) => { const [x, y] = ponto(f, 102).split(" "); return `<text class="escala" x="${x}" y="${y}">${f * 100}</text>`; }).join("");
  const marca = meta == null ? "" : `<path class="alvo" d="M${ponto(meta, 66)}L${ponto(meta, 94)}"/>`;
  const texto = `${rotulo}: ${fmtPct(valor)}${meta == null ? "" : `, meta ${fmtPct(meta, 0)}`}`;
  return `<svg class="medidor" viewBox="0 0 240 128" role="img" aria-label="${esc(texto)}"><path class="fundo" d="${arco}"/>${v ? `<path class="arco" d="${arco}" pathLength="100" stroke-dasharray="${v * 100} 100" style="stroke:${cor}"/>` : ""}${marca}${escala}<text class="valor" x="120" y="112">${fmtPct(valor)}</text></svg>`;
}

export const COR = { exp: "#8fa8c8", aud: "#1f3a5f", err: "#a8402f", dev: "#3f6190", neutro: "#c4b99f", ok: "#1f3a5f", alerta: "#a8402f" };

/**
 * Barras horizontais em HTML. linhas: [{rot, segs:[{v, cor, nome}], texto}]. Escala comum a todas as linhas (ou `max`).
 * Tooltip nativo (title) com o rótulo e cada série; o valor aparece escrito ao lado da barra.
 */
export function hbar({ linhas, formato = fmtInt, max = null, unidade = "" }) {
  const m = max ?? Math.max(1e-9, ...linhas.map((l) => l.segs.reduce((a, g) => a + (g.v || 0), 0)));
  if (!linhas.length) return `<p class="nota">Sem registros no recorte.</p>`;
  return linhas.map((l) => {
    const tot = l.segs.reduce((a, g) => a + (g.v || 0), 0);
    const tip = `${l.rot}\n` + l.segs.map((g) => `${g.nome ? g.nome + ": " : ""}${formato(g.v || 0)}${unidade}`).join("\n");
    return `<div class="hbar" title="${esc(tip)}"><span class="rot">${esc(l.rot)}</span><span class="trilho">${l.segs.map((g) => `<i style="width:${((g.v || 0) / m) * 100}%;background:${g.cor}"></i>`).join("")}</span><span class="val">${l.texto ?? formato(tot) + unidade}</span></div>`;
  }).join("");
}

/** Duas séries por item, uma barra de cada, na mesma escala. */
export function parHbar({ itens, a, b }) {
  const max = Math.max(1e-9, ...itens.flatMap((i) => [i[a.chave] || 0, i[b.chave] || 0]));
  return itens.map((i) => `<div class="par"><div class="par-t">${esc(i.nome)}</div>${hbar({ max, linhas: [
    { rot: a.nome, segs: [{ v: i[a.chave], cor: a.cor, nome: a.nome }], texto: (a.formato || fmtInt)(i[a.chave] || 0) },
    { rot: b.nome, segs: [{ v: i[b.chave], cor: b.cor, nome: b.nome }], texto: (b.formato || fmtInt)(i[b.chave] || 0) }] })}</div>`).join("") || `<p class="nota">Sem registros no recorte.</p>`;
}

export const legenda = (itens) => `<div class="legenda">${itens.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join("")}</div>`;

export { esc };

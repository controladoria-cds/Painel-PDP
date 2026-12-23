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
 * Caminho SVG suavizado (Hermite cúbica monótona): passa por todos os pontos e não ultrapassa os valores,
 * então um dia zerado não vira número negativo no desenho.
 */
export function curva(pts) {
  if (!pts.length) return "";
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) {
    const a = d[i - 1] ?? d[i] ?? 0, b = d[i] ?? a;
    m.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  let c = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3;
    c += `C${x0 + h},${y0 + m[i] * h} ${x1 - h},${y1 - m[i + 1] * h} ${x1},${y1}`;
  }
  return c;
}

/**
 * Colunas agrupadas por dia. series: [{chave, nome, cor}]. unidade só entra no tooltip e no rótulo do eixo.
 * Devolve {svg, tabela}: a tabela é a mesma informação em texto, para conferir os números.
 */
export function colunas({ dados, series, rotulo, unidade = "", formato = fmtInt, titulo, linha = null, valores = false }) {
  const faixa = linha ? 64 : 0, W = 760, H = 240 + faixa, m = { t: 16 + faixa, r: 8, b: 28, l: 44 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(1, ...dados.flatMap((d) => series.map((s) => d[s.chave] || 0)));
  const st = passo(max), topo = Math.ceil(max / st) * st;
  const y = (v) => m.t + ih - (v / topo) * ih;
  const gw = iw / dados.length, bw = Math.max(2, Math.min(28, (gw * 0.86) / series.length));
  const todas = linha ? [...series, linha] : series;
  let g = "";
  for (let v = 0; v <= topo; v += st) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.l - 6}" y="${y(v) + 4}" class="eixo" text-anchor="end">${formato(v)}</text>`;
  dados.forEach((d, i) => {
    const x0 = m.l + i * gw + (gw - bw * series.length) / 2;
    const tip = `${rotulo(d)}\n` + todas.map((s) => `${s.nome}: ${formato(d[s.chave] || 0)}${unidade}`).join("\n");
    g += `<g><title>${esc(tip)}</title><rect x="${m.l + i * gw}" y="0" width="${gw}" height="${H - m.b}" fill="transparent"/>`;
    series.forEach((s, k) => {
      const v = d[s.chave] || 0;
      if (v <= 0) return;
      g += `<rect x="${x0 + k * bw}" y="${y(v)}" width="${bw - 0.5}" height="${m.t + ih - y(v)}" fill="${s.cor}" rx="1"/>`;
      if (valores) g += `<text x="${x0 + k * bw + bw / 2}" y="${y(v) - 3}" class="num-g" text-anchor="middle">${formato(v)}</text>`;
    });
    g += "</g>";
    if (i % Math.ceil(dados.length / 16) === 0) g += `<text x="${m.l + i * gw + gw / 2}" y="${H - 8}" class="eixo" text-anchor="middle">${esc(rotulo(d, true))}</text>`;
  });
  if (linha) { // faixa própria no topo, com escala separada, para a série pequena não sumir
    const lm = Math.max(1, ...dados.map((d) => d[linha.chave] || 0));
    const pts = dados.map((d, i) => [m.l + i * gw + gw / 2, faixa - 8 - ((d[linha.chave] || 0) / lm) * (faixa - 26), d[linha.chave] || 0]);
    g += `<path class="curva" d="${curva(pts)}" pathLength="1" fill="none" stroke="${linha.cor}" stroke-width="2"/>` +
      pts.map(([x, py, v]) => `<circle cx="${x}" cy="${py}" r="2.5" fill="${linha.cor}"/><text x="${x}" y="${py - 6}" class="num-g" text-anchor="middle" style="fill:${linha.cor}">${fmtInt(v)}</text>`).join("");
  }
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}" class="grafico">${g}</svg>`;
  const tabela = `<table class="tabela"><thead><tr><th>Dia</th>${todas.map((s) => `<th class="num">${esc(s.nome)}</th>`).join("")}</tr></thead><tbody>${dados
    .filter((d) => todas.some((s) => d[s.chave]))
    .map((d) => `<tr><td>${esc(rotulo(d))}</td>${todas.map((s) => `<td class="num">${formato(d[s.chave] || 0)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  return { svg, tabela };
}

/** Medidor em meia-lua, com marca de meta opcional. valor e meta em 0..1. */
export function medidor({ valor, meta = null, cor = "var(--azul)", rotulo }) {
  const v = Math.max(0, Math.min(1, valor));
  const ponto = (f, r) => `${(120 - r * Math.cos(Math.PI * f)).toFixed(1)} ${(115 - r * Math.sin(Math.PI * f)).toFixed(1)}`;
  const arco = `M${ponto(0, 80)}A80 80 0 0 1 ${ponto(1, 80)}`;
  const escala = [0, 0.25, 0.5, 0.75, 1].map((f) => { const [x, y] = ponto(f, 102).split(" "); return `<text class="escala" x="${x}" y="${y}">${f * 100}</text>`; }).join("");
  const marca = meta == null ? "" : `<path class="alvo" d="M${ponto(meta, 66)}L${ponto(meta, 94)}"/><text class="alvo-t" x="${ponto(meta, 106).split(" ")[0]}" y="${ponto(meta, 106).split(" ")[1]}">${fmtPct(meta, 0)}</text>`;
  const texto = `${rotulo}: ${fmtPct(valor)}${meta == null ? "" : `, meta ${fmtPct(meta, 0)}`}`;
  return `<svg class="medidor" viewBox="0 0 240 128" role="img" aria-label="${esc(texto)}"><path class="fundo" d="${arco}"/>${v ? `<path class="arco" d="${arco}" pathLength="100" stroke-dasharray="${v * 100} 100" style="stroke:${cor}"/>` : ""}${marca}${escala}<text class="valor" x="120" y="112">${fmtPct(valor)}</text></svg>`;
}

export const COR = { exp: "#a9c2ee", aud: "#1b5bc4", err: "#c0392b", dev: "#5f86cc", neutro: "#c5cdd9", ok: "#1b5bc4", alerta: "#c0392b" };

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

/** Duas séries por item, barras finas empilhadas na vertical (a em cima de b), mesma escala. */
export function parHbar({ itens, a, b }) {
  if (!itens.length) return `<p class="nota">Sem registros no recorte.</p>`;
  const max = Math.max(1e-9, ...itens.flatMap((i) => [i[a.chave] || 0, i[b.chave] || 0]));
  const barraDe = (i, s) => { const v = i[s.chave] || 0; return `<span class="pb" title="${esc(`${i.nome} · ${s.nome}: ${fmtInt(v)}`)}"><span class="trilho"><i style="width:${(v / max) * 100}%;background:${s.cor}"></i></span><span class="val">${fmtInt(v)}</span></span>`; };
  return itens.map((i) => `<div class="par"><span class="rot" title="${esc(i.nome)}">${esc(i.nome)}</span><div>${barraDe(i, a)}${barraDe(i, b)}</div></div>`).join("") + legenda([a, b]);
}

/** Rosca de duas partes com o percentual da primeira no centro (pedido: igual ao painel anterior). */
export function rosca({ parte, resto, rotulo }) {
  const tot = parte.v + resto.v, v = tot ? parte.v / tot : 0;
  return `<svg class="rosca" viewBox="0 0 120 120" role="img" aria-label="${esc(`${rotulo}: ${fmtPct(v)}`)}"><circle cx="60" cy="60" r="46" fill="none" stroke="${resto.cor}" stroke-width="18"/>${v ? `<circle cx="60" cy="60" r="46" fill="none" stroke="${parte.cor}" stroke-width="18" pathLength="100" stroke-dasharray="${v * 100} 100" transform="rotate(-90 60 60)"/>` : ""}<text x="60" y="66" class="valor">${fmtPct(v)}</text></svg>` + legenda([parte, resto]);
}

/** Colunas (medições) com linha de temperatura média por placa; cada uma na sua escala. */
export function placasTemp(linhas) {
  if (!linhas.length) return `<p class="nota">Sem registros no recorte.</p>`;
  const W = 380, H = 240, base = H - 28, gw = W / linhas.length;
  const nMax = Math.max(1, ...linhas.map((l) => l.n)), temps = linhas.map((l) => l.media).filter((t) => t != null);
  const tMin = Math.min(...temps), tAmp = Math.max(1e-9, Math.max(...temps) - tMin);
  const yT = (t) => 110 - ((t - tMin) / tAmp) * 80;
  const pts = linhas.map((l, i) => (l.media == null ? null : [i * gw + gw / 2, yT(l.media), l.media])).filter(Boolean);
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Medições e temperatura média por placa">${linhas.map((l, i) => { const h = (l.n / nMax) * 90; return `<rect x="${i * gw + gw * 0.2}" y="${base - h}" width="${gw * 0.6}" height="${h}" fill="${COR.aud}" rx="2"/><text x="${i * gw + gw / 2}" y="${base - h - 4}" class="num-g" text-anchor="middle">${l.n}</text><text x="${i * gw + gw / 2}" y="${H - 10}" class="eixo" text-anchor="middle">${esc(l.nome)}</text>`; }).join("")}<path class="curva" d="${curva(pts)}" pathLength="1" fill="none" stroke="${COR.err}" stroke-width="2"/>${pts.map(([x, y, t]) => `<circle cx="${x}" cy="${y}" r="3" fill="${COR.err}"/><text x="${x}" y="${y - 8}" class="num-g" text-anchor="middle" style="fill:${COR.err}">${fmtDec(t, 1)} °C</text>`).join("")}</svg>` + legenda([{ nome: "Medições", cor: COR.aud }, { nome: "Temperatura média", cor: COR.err }]);
}

/** Um ponto por medição (dia × temperatura) com a linha do limite. Acima do limite = losango vermelho. */
export function dispersao({ pontos, dias, limite }) {
  if (!pontos.length) return `<p class="nota">Sem medições com temperatura.</p>`;
  const W = 760, H = 250, m = { t: 12, r: 8, b: 28, l: 40 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const ts = pontos.map((p) => p.temp), min = Math.floor(Math.min(limite, ...ts) / 5) * 5, max = Math.max(min + 5, Math.ceil(Math.max(limite, ...ts) / 5) * 5);
  const y = (t) => m.t + ih - ((t - min) / (max - min)) * ih, idx = new Map(dias.map((d, i) => [d, i])), gw = iw / dias.length;
  const st = Math.max(5, Math.ceil((max - min) / 30) * 5);
  let g = "";
  for (let v = min; v <= max; v += st) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.l - 6}" y="${y(v) + 4}" class="eixo" text-anchor="end">${v}</text>`;
  dias.forEach((d, i) => { if (i % Math.ceil(dias.length / 16) === 0) g += `<text x="${m.l + i * gw + gw / 2}" y="${H - 8}" class="eixo" text-anchor="middle">${+d.slice(8)}</text>`; });
  for (const p of pontos) {
    if (!idx.has(p.dia)) continue;
    const x = m.l + idx.get(p.dia) * gw + gw / 2, py = y(p.temp), fora = p.temp > limite;
    g += `${fora ? `<circle cx="${x}" cy="${py}" r="2.8" fill="${COR.err}"` : `<rect x="${x - 2.6}" y="${py - 2.6}" width="5.2" height="5.2" transform="rotate(45 ${x} ${py})" fill="${COR.dev}"`}><title>${p.dia.split("-").reverse().join("/")}: ${fmtDec(p.temp, 1)} °C</title>${fora ? "</circle>" : "</rect>"}`;
  }
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(limite)}" y2="${y(limite)}" class="limite"/><text x="${W - m.r}" y="${y(limite) - 4}" class="eixo" text-anchor="end">Limite: ${fmtDec(limite, 1)} °C</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Temperaturas por dia">${g}</svg>` + legenda([{ nome: "Fora da meta", cor: COR.err }, { nome: "Dentro", cor: COR.dev }]);
}

export const legenda = (itens) => `<div class="legenda">${itens.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join("")}</div>`;

export { esc };

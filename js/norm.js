// Normalização de cabeçalhos e valores. Sem DOM: roda no navegador e no Node (testes).

/** Chave de cabeçalho: sem acento, maiúscula, só A-Z0-9 (resolve quebras de linha e espaços). */
export function norm(s) {
  if (s == null) return "";
  return String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function S(v) {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

export const UP = (v) => S(v)?.toUpperCase() ?? null;

/** Código (item, OE, NF, RG, login): sempre texto, preserva zeros à esquerda; tira o ".0" de número lido como float. */
export function COD(v) {
  if (typeof v === "number" && Number.isInteger(v)) return String(v);
  let s = S(v);
  if (s && /^\d+\.0$/.test(s)) s = s.slice(0, -2);
  return s;
}

/** Número com vírgula decimal (1.234,56) ou ponto. Devolve null se não for número. */
export function NUM(v) {
  if (v == null || typeof v === "boolean") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\u00a0/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const INT = (v) => { const n = NUM(v); return n == null ? null : Math.round(n); };

const pad = (n) => String(n).padStart(2, "0");
const BR = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;

function fmt(y, mo, d, h = 0, mi = 0, se = 0) {
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi, se));
  // rejeita 31/02 etc.: a data refeita precisa bater com a lida
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d || h > 23 || mi > 59 || se > 59) return null;
  return `${y}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(mi)}:${pad(se)}`;
}

/** Data/hora -> 'YYYY-MM-DD HH:MM:SS' (sem fuso) ou null. Aceita serial do Excel, dd/mm/aaaa e ISO. */
export function DT(v) {
  if (v == null) return null;
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : fmt(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate(), v.getUTCHours(), v.getUTCMinutes(), v.getUTCSeconds());
  }
  if (typeof v === "number") {
    if (!(v > 20000 && v < 80000)) return null;
    const t = new Date(Math.round((v - 25569) * 86400) * 1000); // aritmética inteira em segundos, sem depender do fuso
    return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds());
  }
  const s = String(v).trim();
  let m = BR.exec(s);
  if (m) return fmt(+m[3], +m[2], +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = ISO.exec(s);
  if (m) return fmt(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  return null;
}

const PL = /(?<![A-Z0-9])([A-Z]{3}-?\d[A-Z0-9]-?\d{2})(?![A-Z0-9])/;
export function PLACA(v) {
  const s = UP(v);
  if (!s) return null;
  const m = PL.exec(s);
  if (m) return m[1].replace(/-/g, "");
  const r = s.replace(/[^A-Z0-9]/g, "");
  return r && r.length <= 8 ? r : null;
}

/** Dia seguinte em 'YYYY-MM-DD'. */
export function maisUmDia(iso) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Data operacional do fechamento: faturamento após 10h59 (hora > 10) conta no dia seguinte. */
export function dataAjustada(dt) {
  return Number(dt.slice(11, 13)) > 10 ? maisUmDia(dt) : dt.slice(0, 10);
}

// Nome e sobrenome (último); Júnior, Filho e afins levam o sobrenome junto.
export function nomeCurto(nome) {
  const p = String(nome ?? "").trim().split(/\s+/);
  const n = /^(JUNIOR|JÚNIOR|JR\.?|FILHO|NETO|SOBRINHO)$/i.test(p.at(-1)) ? 2 : 1;
  return p.length > n + 1 ? [p[0], ...p.slice(-n)].join(" ") : p.join(" ");
}

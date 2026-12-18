// Conferência local com planilhas reais: node scripts/conferir-real.mjs "<pasta com os .xlsx>"
// Imprime só agregados por mês. Não grava nada e não envia nada.
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pasta = process.argv[2];
if (!pasta) { console.error('Uso: node scripts/conferir-real.mjs "<pasta com os .xlsx>"'); process.exit(1); }
const ctx = { console, Buffer, TextDecoder, TextEncoder, setTimeout, Uint8Array, ArrayBuffer }; ctx.self = ctx.window = ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, "js/vendor/xlsx.full.min.js"), "utf8"), ctx);
const { lerAba, lerLinhas } = await import(pathToFileURL(path.join(raiz, "js/sources.js")));
const { linhasCsv } = await import(pathToFileURL(path.join(raiz, "js/csv.js")));
const R = await import(pathToFileURL(path.join(raiz, "js/rules.js")));
const data = {}, arq = {};
for (const f of fs.readdirSync(pasta).filter((f) => /\.(xlsx|csv)$/i.test(f))) {
  const csv = /\.csv$/i.test(f);
  const wb = csv ? { SheetNames: ["csv"] } : ctx.XLSX.read(fs.readFileSync(path.join(pasta, f)), { type: "buffer", cellFormula: false, bookVBA: false });
  for (const aba of wb.SheetNames) {
    const r = csv ? await lerLinhas(linhasCsv(fs.createReadStream(path.join(pasta, f)))) : lerAba(ctx.XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: null, blankrows: false }));
    if (!r) continue;
    data[r.fonte] = (data[r.fonte] || []).concat(r.registros);
    (arq[r.fonte] = arq[r.fonte] || []).push({ min: r.min, max: r.max });
  }
}
data._arq = arq;
const v = (k) => (k.estado === "ok" ? k.valor : "sem base");
const pct = (k) => (k.estado === "ok" ? (k.valor * 100).toFixed(1) + "%" : "sem base");
const g = (m) => { const x = R.resumoGeral(data, m); return x.estado !== "ok" ? "sem base" : `cargas=${x.cargasAuditadas} aud=${x.auditorias} peso=${x.pesoAuditado.toFixed(2)} anom=${x.anomalias} kgAnom=${x.pesoAnomalias.toFixed(1)} perda=${x.perdaContida.toFixed(2)} acur=${x.acuracidade ? (x.acuracidade.valor * 100).toFixed(2) + "%" : "sem base"}`; };
console.log("mes      expedidas auditadas cobertura sobras acuracidade anomalias");
for (const mes of R.meses(data).reverse()) {
  const k = R.kpis(data, mes);
  console.log(mes, String(v(k.expedidas)).padStart(9), String(v(k.auditadas)).padStart(9), pct(k.cobertura).padStart(9), String(v(k.errosSobra)).padStart(6), pct(k.acuracidade).padStart(11), String(R.anomalias(data, mes).ocorrencias ?? "sem base").padStart(9), "|", g(mes));
}
console.log("Bases paradas em", R.meses(data)[0], JSON.stringify(R.basesParadas(data, R.meses(data)[0])));
for (const mes of R.meses(data).reverse()) { const e = R.errosPorAgente(data, mes); if (e.estado === "ok") console.log("erros por agente", mes, `total=${e.total} agentes=${e.agentes.length} pend=${e.pendentes} semOe=${e.semOe} semAud=${e.semAuditoria} cargasErro=${e.cargasComErro} ligadas=${e.cargasLigadas}`); }
for (const mes of ["2026-08", "2026-12"]) { const A = R.auditorias(data, mes), g = R.resumoGeral(data, mes); console.log("separadores", mes, "anomalias WYMS", g.anomaliasW.length, "top (aud/erros):", A.separadores.map((x) => `${x.aud}/${x.erros}`).join(" ")); }

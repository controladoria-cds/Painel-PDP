// Leitura de .xlsx no navegador (SheetJS vendorizado). Não executa macros e não atualiza vínculos externos:
// .xlsm é lido só como dados. Cada arquivo é lido, validado e só então publicado (ou nada muda).
import { lerAba } from "./sources.js";
import { lerCsv } from "./csv.js";

const MAX_CSV = 60 * 1024 * 1024; // CSV maior (WYMS 0406107W, 100+ MB) ainda não é lido: não cabe em memória de uma vez
import { mesclar, carregar, gravar } from "./store.js";

async function sha256(buf) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Importa vários arquivos. Devolve um relatório por arquivo/aba; falha em um não derruba os outros. */
export async function importar(files, XLSX, aoProgredir = () => {}) {
  const relatorio = [];
  let dados = await carregar();
  for (const f of files) {
    aoProgredir(`Lendo ${f.name}…`);
    try {
      const csv = /\.csv$/i.test(f.name);
      if (!csv && !/\.(xlsx|xlsm)$/i.test(f.name)) { relatorio.push({ arquivo: f.name, status: "ignorado", motivo: "Só .xlsx, .xlsm e .csv" }); continue; }
      if (csv && f.size > MAX_CSV) { relatorio.push({ arquivo: f.name, status: "ignorado", motivo: `CSV de ${Math.round(f.size / 1048576)} MB: grande demais para esta versão` }); continue; }
      const buf = await f.arrayBuffer();
      const hash = await sha256(buf);
      const wb = csv ? { SheetNames: ["csv"], matriz: lerCsv(buf) } : XLSX.read(buf, { type: "array", cellDates: false, cellFormula: false, bookVBA: false });
      let reconhecida = false;
      for (const aba of wb.SheetNames) {
        const matriz = csv ? wb.matriz : XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: null, blankrows: false });
        const r = lerAba(matriz);
        if (!r) continue;
        reconhecida = true;
        const m = mesclar(dados[r.fonte], { hash: `${hash}:${aba}`, arquivo: f.name, aba, em: new Date().toISOString(), header: r.header, dim: r.dim,
          lidas: r.lidas, aceitas: r.aceitas, rejeitadas: r.rejeitadas, rejeicoes: r.rejeicoes, min: r.min, max: r.max, registros: r.registros });
        if (m.duplicado) { relatorio.push({ arquivo: f.name, aba, fonte: r.fonte, nome: r.nome, status: "repetido", lidas: r.lidas }); continue; }
        await gravar(r.fonte, { rows: m.rows, arquivos: m.arquivos });
        dados[r.fonte] = { rows: m.rows, arquivos: m.arquivos };
        relatorio.push({ arquivo: f.name, aba, fonte: r.fonte, nome: r.nome, status: "importado", header: r.header, lidas: r.lidas, aceitas: r.aceitas, rejeitadas: r.rejeitadas, rejeicoes: r.rejeicoes, min: r.min, max: r.max });
      }
      if (!reconhecida) relatorio.push({ arquivo: f.name, status: "não reconhecido", motivo: "Nenhuma aba tem os cabeçalhos de uma fonte conhecida" });
    } catch (e) {
      relatorio.push({ arquivo: f.name, status: "erro", motivo: String(e.message || e) }); // a última carga boa continua valendo
    }
  }
  return { relatorio, dados };
}

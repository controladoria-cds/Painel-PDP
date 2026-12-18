// CSV dos exports WYMS: separador ';', UTF-8 (cai para Windows-1252). Devolve matriz de linhas, como o SheetJS.
export function lerCsv(buf) {
  let txt;
  try { txt = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { txt = new TextDecoder("windows-1252").decode(buf); }
  if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
  const sep = (txt.slice(0, txt.indexOf("\n") + 1).match(/;/g) || []).length >= (txt.slice(0, txt.indexOf("\n") + 1).match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur.replace(/\r$/, "")); rows.push(row); }
  return rows.map((r) => r.map((v) => (v === "" ? null : v)));
}

/** Fluxo de blocos de bytes de um File do navegador (File.stream). */
export async function* blocosDe(file) {
  const r = file.stream().getReader();
  for (;;) { const { done, value } = await r.read(); if (done) return; yield value; }
}

/** Linhas de um CSV lido em blocos (UTF-8, aspas, ';' ou ','). Não guarda o arquivo na memória. */
export async function* linhasCsv(blocos) {
  const dec = new TextDecoder("utf-8");
  let sep = null, row = [], cur = "", q = false, primeiro = true, pendenteCR = false;
  const fecha = () => { row.push(cur); cur = ""; const r = row.map((v) => (v === "" ? null : v)); row = []; return r; };
  for await (const bloco of blocos) {
    let txt = dec.decode(bloco, { stream: true });
    if (primeiro) {
      if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
      const l = txt.slice(0, txt.indexOf("\n") + 1);
      sep = (l.match(/;/g) || []).length >= (l.match(/,/g) || []).length ? ";" : ",";
      primeiro = false;
    }
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ""; }
      else if (c === "\n") { if (cur.endsWith("\r")) cur = cur.slice(0, -1); yield fecha(); }
      else cur += c;
    }
  }
  if (cur !== "" || row.length) yield fecha();
}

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

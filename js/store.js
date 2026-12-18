// Persistência local (IndexedDB). Os dados ficam só neste navegador: nada é enviado a servidor.

/**
 * Junta um arquivo novo à fonte. Reimportar o mesmo hash não muda nada; um arquivo de período
 * substitui as linhas já guardadas dentro do intervalo [min, max] dele (versões substituídas saem).
 * Arquivo "parte" (nome termina em "(2)" ou " - 2": exportação dividida por tamanho) só acrescenta: os períodos das partes se sobrepõem.
 * Pura: não toca no IndexedDB, por isso é testável.
 */
export function mesclar(atual, novo) {
  const { rows = [], arquivos = [] } = atual || {};
  if (arquivos.some((a) => a.hash === novo.hash)) return { rows, arquivos, duplicado: true };
  if (novo.dim) { const { registros: todos, ...i } = novo; return { rows: todos, arquivos: [i], duplicado: false }; } // cadastro: a carga nova substitui a anterior
  const manter = novo.min && novo.max && !novo.parte ? rows.filter((r) => r.ref < novo.min || r.ref > novo.max) : rows;
  const { registros, ...info } = novo;
  return { rows: manter.concat(registros), arquivos: arquivos.concat([info]), duplicado: false };
}

const DB = "painel-cdmi", ST = "fontes";
const abrir = () => new Promise((ok, err) => {
  const rq = indexedDB.open(DB, 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore(ST);
  rq.onsuccess = () => ok(rq.result);
  rq.onerror = () => err(rq.error);
});
const tx = async (modo, fn) => {
  const db = await abrir();
  return new Promise((ok, err) => {
    const t = db.transaction(ST, modo);
    const res = fn(t.objectStore(ST));
    t.oncomplete = () => { db.close(); ok(res.result); };
    t.onerror = t.onabort = () => { db.close(); err(t.error); };
  });
};

export async function carregar() {
  const out = {};
  const db = await abrir();
  await new Promise((ok, err) => {
    const rq = db.transaction(ST).objectStore(ST).openCursor();
    rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else ok(); };
    rq.onerror = () => err(rq.error);
  });
  db.close();
  return out;
}

export const gravar = (fonte, valor) => tx("readwrite", (s) => s.put(valor, fonte));
export const limparTudo = () => tx("readwrite", (s) => s.clear());

// Dados FICTÍCIOS para demonstrar o painel sem planilha. Gerador determinístico; nada vem de arquivo real.
export const MES_DEMO = "2026-03";

export function dadosDemo() {
  let s = 20260301;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const d = { exp: [], aud: [], erro: [], prefrio: [], dev: [] };
  let oe = 5000, id = 0;
  const clientes = ["Mercado Alfa", "Atacado Beta", "Rede Gama", "Empório Delta", "Distribuidora Ômega"];
  const motivos = ["Avaria no transporte", "Produto fora do prazo", "Pedido em duplicidade", "Recusa do cliente"];
  for (let dia = 1; dia <= 31; dia++) {
    const ref = `${MES_DEMO}-${String(dia).padStart(2, "0")}`;
    if (new Date(Date.UTC(2026, 2, dia)).getUTCDay() === 0) continue; // domingo sem expedição
    const n = 28 + Math.floor(rnd() * 14);
    for (let k = 0; k < n; k++) {
      const o = String(++oe);
      for (let l = 0; l < 1 + Math.floor(rnd() * 3); l++) d.exp.push({ oe: o, nf: `NF${o}${l}`, ref, dt: `${ref} 09:00:00`, peso: 800 + rnd() * 900, tipo: "VENDA" });
      if (rnd() < 0.42) {
        const a = `A${++id}`;
        d.aud.push({ id: a, oe: o, ref, processo: "EXPEDIÇÃO", agente: "AGENTE " + (1 + Math.floor(rnd() * 3)) });
        if (rnd() < 0.12) d.erro.push({ id: a, bloco: 1, oe: o, ref, tipo: rnd() < 0.7 ? "SOBRA" : "FALTA", item: String(100 + Math.floor(rnd() * 20)), qtd: 1 + Math.floor(rnd() * 4) });
      }
      if (rnd() < 0.55) for (let m = 0; m < 1 + Math.floor(rnd() * 2); m++) d.prefrio.push({ oe: o, ref, temp: -7 + rnd() * 8, status: "OK" });
    }
    for (let k = 0; k < 2 + Math.floor(rnd() * 5); k++) {
      const c = clientes[Math.floor(rnd() * clientes.length)];
      d.dev.push({ nf: `D${dia}${k}`, cliente: c, ref, motivo: motivos[Math.floor(rnd() * motivos.length)], peso: 15 + rnd() * 160 });
    }
  }
  return d;
}

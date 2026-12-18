// Dados FICTÍCIOS para demonstrar o painel sem planilha. Gerador determinístico; nada vem de arquivo real.
export const MES_DEMO = "2026-03";

export function dadosDemo() {
  let s = 20260301;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const d = { exp: [], aud: [], erro: [], teste: [], amostra: [], prefrio: [], dev: [], devdet: [], item: [], custo: [], frete: [] };
  const itens = Array.from({ length: 12 }, (_, i) => ({ item: String(101 + i), descricao: ["Coxa", "Peito", "Asa", "Sobrecoxa", "Linguiça", "Hambúrguer", "Empanado", "Costela", "Pernil", "Bacon", "Salsicha", "Kibe"][i], kgMed: 8 + (i % 6) * 2 }));
  d.item = itens;
  for (const it of itens) for (const mes of ["2026-02", "2026-03"]) for (const filial of ["10", "20"]) d.custo.push({ filial, item: it.item, mes, custo: 9 + (+it.item % 7) + (filial === "20" ? 0.5 : 0) });
  const placas = ["MKR4A21", "QTB7C90", "RSD1F33", "NAB5G48", "PLO9H12", "TUV3J77", "XYZ2K05", "ABC6L81", "DEF8M14", "GHI0N69"];
  const conferentes = ["CONFERENTE A", "CONFERENTE B", "CONFERENTE C", "CONFERENTE D"], separadores = ["SEPARADOR A", "SEPARADOR B", "SEPARADOR C", "SEPARADOR D", "SEPARADOR E"], agentes = ["AGENTE 1", "AGENTE 2", "AGENTE 3"];
  const clientes = ["Mercado Alfa", "Atacado Beta", "Rede Gama", "Empório Delta", "Distribuidora Ômega", "Supermercado Sigma"];
  const motivos = [["1", "Avaria no transporte"], ["2", "Produto fora do prazo"], ["3", "Pedido em duplicidade"], ["4", "Recusa do cliente"]];
  let oe = 5000, id = 0;
  const lista = [];
  for (let dia = 1; dia <= 31; dia++) {
    const ref = `${MES_DEMO}-${String(dia).padStart(2, "0")}`;
    if (new Date(Date.UTC(2026, 2, dia)).getUTCDay() === 0) continue;
    const n = 26 + Math.floor(rnd() * 14);
    for (let k = 0; k < n; k++) {
      const o = String(++oe), placa = pick(placas), nf = `NF${o}`;
      d.exp.push({ oe: o, nf, placa, ref, dt: `${ref} 09:00:00`, peso: 800 + rnd() * 900, tipo: "VENDA" });
      d.frete.push({ oe: o, viagem: "V" + o, placa });
      lista.push({ oe: o, nf, placa, ref });
      if (rnd() < 0.42) {
        const a = `A${++id}`, c = pick(conferentes), sp = pick(separadores);
        d.aud.push({ id: a, oe: o, placa, ref, processo: "EXPEDIÇÃO", agente: pick(agentes), conferente: c, separador: sp });
        if (rnd() < 0.14) for (let b = 1; b <= 1 + Math.floor(rnd() * 2); b++) d.erro.push({ id: a, bloco: b, oe: o, placa, ref, processo: "EXPEDIÇÃO", tipo: rnd() < 0.65 ? "SOBRA" : "FALTA", item: pick(itens).item, qtd: 1 + Math.floor(rnd() * 4), quem: rnd() < 0.6 ? "SEPARADOR" : "CONFERENTE", conferente: c, separador: sp });
      }
      if (rnd() < 0.06) d.teste.push({ id: `T${++id}`, oe: o, placa, ref, agente: pick(agentes), itens: [{ item: pick(itens).item, qtd: 2 }] });
      if (rnd() < 0.55) for (let m = 0; m < 1 + Math.floor(rnd() * 2); m++) { const t = -7 + rnd() * 8.5; d.prefrio.push({ oe: o, placa, ref, temp: t, tipologia: "CONGELADO", status: t > 0 ? "FORA DA META" : "OK" }); }
    }
    if (dia % 3 === 0) for (let c = 0; c < 2; c++) { const it = pick(itens), sif = pick(["SIF 101", "SIF 202"]), a = `S${++id}`; for (let cx = 1; cx <= 3; cx++) { const e = it.kgMed; d.amostra.push({ id: a, caixa: cx, ref, item: it.item, sif, agente: pick(agentes), pesoEtq: e, pesoBal: e + (rnd() - 0.45) * 0.4 }); } }
    for (let k = 0; k < 2 + Math.floor(rnd() * 5); k++) {
      const origem = lista[Math.floor(rnd() * lista.length)], it = pick(itens), mo = pick(motivos), nf = `D${dia}${k}`;
      d.dev.push({ filial: "10", nf, nfRef: origem.nf, ref, cliente: pick(clientes), motivo: mo[0], dsMotivo: mo[1], item: it.item, nmItem: it.descricao, peso: 15 + rnd() * 160 });
      if (rnd() < 0.65) d.devdet.push({ filial: "10", nf, nfAcb: nf, viagem: "V" + origem.oe, placa: origem.placa, item: it.item, ref, pesoNota: 10 + rnd() * 150 });
    }
  }
  return d;
}

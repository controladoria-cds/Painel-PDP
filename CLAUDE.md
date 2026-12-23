# Painel-CDMI-Web
- Site estático (GitHub Pages), JS em módulos ES, sem build. Teste: `node --test`. Servir: `python -m http.server 8123`.
- `js/`: `norm` (valores), `sources` (fontes por cabeçalho), `rules` (KPIs), `store`/`importer` (IndexedDB, SheetJS), `charts`, `app`, `demo`.
- Repositório PÚBLICO: nunca versionar planilha, CSV ou banco (ver `.gitignore`). Testes só com dados sintéticos.
- Não guardar CPF, contato ou coluna fora do `map` de cada fonte em `js/sources.js`.
- Regras e pendências: `REGRAS.md`. Só marcar "validada" após reconciliar com o Excel.
- UI: `PRODUCT.md` e `DESIGN.md`. Sem ícone em KPI, título curto, medidor/barra com marca de meta, rosca só no % de retorno.
- Irmão `../Painel-CDMI` é o painel Streamlit antigo, com banco real: não tocar, não commitar.

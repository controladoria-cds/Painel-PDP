# js/
- `norm.js`: cabeçalho, código, número, data, placa, data ajustada (10h59/11h00).
- `sources.js`: fontes por cabeçalho (linha 1 a 8) e conversão em fatos; só colunas mapeadas. Planilhas e fontes WYMS: 0406119W (auditorias), 0406132W, 0406120W, 0403035W (devolução física), 0501107W (pesagem), 0406107W (separador).
- `csv.js`: CSV do WYMS em fluxo (`;` ou `,`), sem guardar o arquivo na memória.
- `importer.js`: lê .xlsx/.xlsm com SheetJS (sem macros) e CSV via `csv.js`.
- `store.js`: IndexedDB e `mesclar` (hash repetido, substituição de período).
- `rules.js`: vínculos e regras por processo, cobertura por fonte. `errosPorAgente`: pesagem liga carga devolvida à OE (até 2 dias), saldo ≥ 1 caixa, agente que auditou antes; mais de um = pendente; placas TSP fora.
- `charts.js`: colunas SVG, barras horizontais, barra com meta.
- `demo.js`: dados fictícios. `app.js`: interface (placas TSP em `localStorage`).
- `vendor/`: SheetJS (não editar).

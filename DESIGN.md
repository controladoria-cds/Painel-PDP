# Design
- **Mundo:** relatório de operação; bege com tons de azul escuro. Menu lateral por processo (navy), sem enfeite.
- **Cores:** (`:root` em `css/styles.css`, `COR` em `js/charts.js`): fundo `#ece3d0`, cartão `#f7f2e6`, texto/menu `#14233a`, auditado `#1f3a5f`, devolução `#3f6190`, expedido `#8fa8c8`, neutro `#c4b99f`, erro/alerta `#a8402f`. Sem roxo, sem gradiente.
- **Tipo:** system-ui; pesos 400/600; números com `tabular-nums`; rótulos em caixa de frase. Título de gráfico curto, não frase.
- **Espaço:** grade de 4 px; cartões com 16 de padding e 16 de vão; grupos separados por 32.
- **Componentes:** KPI = rótulo, número, detalhe com numerador/denominador, "Ver registros". Como no painel anterior: medidor meia-lua com marca de meta, colunas com valor e linha de erros, barras pareadas, rosca só no % de retorno, dispersão de temperatura com linha de limite. Visão geral reúne as seções das abas. Gráfico = SVG com tooltip e tabela equivalente. Ajuste de um cartão (ex.: placas TSP, `<details>`) fica dentro do próprio cartão.
- **Telas estreitas:** abaixo de 860 px o menu lateral vira barra no topo; as grades se ajustam à largura.
- **Estados:** foco visível 3 px; botões 44 px; movimento só em cor/transform curto; respeita `prefers-reduced-motion`.

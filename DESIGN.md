# Design
- **Mundo:** relatório de operação; fundo cinza-azulado claro, cartões brancos, azul primário (modelo do book de descarte). Menu em trilho que abre no hover/foco, marcador desliza; a aba entra com movimento (desligado em `prefers-reduced-motion`). Linhas de gráfico sempre suavizadas (`curva()`).
- **Cores:** (`:root` em `css/styles.css`, `COR` em `js/charts.js`): fundo `#eef1f7`, cartão `#fff`, texto `#141b2a`, auditado `#1b5bc4`, devolução `#5f86cc`, expedido `#a9c2ee`, neutro `#c5cdd9`, erro/alerta `#c0392b`. Sem roxo, sem gradiente.
- **Tipo:** system-ui; pesos 400/600; números com `tabular-nums`; rótulos em caixa de frase. Título de gráfico curto, não frase.
- **Espaço:** grade de 4 px; cartões com 16 de padding e 16 de vão; grupos separados por 32.
- **Componentes:** KPI = rótulo, número, detalhe com numerador/denominador, "Ver registros". Como no painel anterior: medidor meia-lua com marca de meta, colunas com valor e linha de erros, barras pareadas, rosca só no % de retorno, dispersão de temperatura com linha de limite. Visão geral reúne as seções das abas. Gráfico = SVG com tooltip e tabela equivalente. Ajuste de um cartão (ex.: placas TSP, `<details>`) fica dentro do próprio cartão.
- **Telas estreitas:** abaixo de 860 px o menu lateral vira barra no topo; as grades se ajustam à largura.
- **Estados:** foco visível 3 px; botões 44 px; movimento só em cor/transform curto; respeita `prefers-reduced-motion`.

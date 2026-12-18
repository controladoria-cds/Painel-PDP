# Design
- **Mundo:** papel de relatório de operação; neutros quentes, uma cor de ação.
- **Cores:** fundo `#f5f4ef`, cartão `#fff`, texto `#1c2420`, ação/auditado `#1f6f54`, erro `#b3412f`, expedido `#aebcc4`, devolução `#3d5a73`. Sem roxo, sem gradiente.
- **Tipo:** system-ui; pesos 400/600; números com `tabular-nums`; rótulos em caixa de frase.
- **Espaço:** grade de 4 px; cartões com 16 de padding e 16 de vão; grupos separados por 32.
- **Componentes:** KPI = rótulo, número, detalhe com numerador/denominador, "Ver registros". Barra de progresso com marca de meta no lugar de rosca. Gráfico = SVG com tooltip e tabela equivalente.
- **Estados:** foco visível 3 px; botões 44 px; movimento só em cor/transform curto; respeita `prefers-reduced-motion`.

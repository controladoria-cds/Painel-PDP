# Regras dos indicadores

Conceito herdado do painel legado (Automação CD Itajaí), reimplementado em `js/rules.js`. **Nada está validado contra o Excel**: só marcar "validada" depois de bater número a número com os fechamentos.

## Vínculos entre fontes
| Vínculo | Regra | Status |
|---|---|---|
| Devolução → auditoria da OE | NF ref (depois NF) → OE no Expedido (filial + NF quando o Expedido traz filial) → auditoria EXPEDIÇÃO da OE até 30 dias antes da devolução | Conceito do legado; janela a confirmar |
| Teste → retorno | OE → viagem (Frete) → entrada LEMG0148 na viagem; senão placa + item em até 15 dias; senão aguardando (janela aberta no fim dos dados) ou não retornou | Hipótese (REGRAS legado: origem de Retornou não confirmada) |
| Anomalia → R$ | kg = \|qtd\| × kg médio (Base Itens, só se valor único) · R$ = kg × custo do mês (Custo Item, média das filiais, último mês ≤ ocorrência) | Pendente: unidade da qtd e do custo |
| Placa → peso devolvido | auditorias (Check List) e peso da nota (LEMG0148) calculados à parte e juntados pela placa | A reconciliar |

## Indicadores
| Indicador | Regra | Status |
|---|---|---|
| OEs expedidas | OEs distintas, data ajustada (hora > 10 → dia seguinte) | A reconciliar |
| OEs auditadas | OEs distintas, processo EXPEDIÇÃO; eventos (IDs) à parte | A reconciliar |
| Cobertura | auditadas ÷ expedidas; `Sem base` se não há OE expedida | A reconciliar |
| Erros (sobras) | (ID + bloco) tipo SOBRA, processo EXPEDIÇÃO (ou sem processo); todas as divergências à parte | A reconciliar |
| Acuracidade | 1 − sobras ÷ auditadas, mínimo 0 (aviso se há mais sobras que OEs); meta 95% | A reconciliar |
| Anomalias | ocorrências, itens (qtd), kg e R$ como quatro medidas | Pendente (R$) |
| Devolução | kg das notas (LFTG0171), NF = filial + nota, clientes distintos; top itens, motivos, clientes e 3 maiores notas | A reconciliar; custo e sinal por motivo pendentes |
| Aderência | testes = IDs distintos; % sobre resolvidos (retornou + não retornou) | Hipótese; transportador sem fonte |
| Pré-frio | medições; OEs com medição ∩ Expedido ÷ expedidas; fora da meta = temp > limite (padrão 0 °C, editável) | Limite é hipótese do legado |
| Amostragem | por item e SIF; médias só em caixas com balança e etiqueta; diferença = balança − etiqueta | Tolerância não definida |

## Sem base × zero
- Fonte cobre o mês quando algum arquivo importado tem período que o inclui. Contagem 0 dentro da cobertura é zero. Fora dela, `Sem base`.
- Sem Base Itens ou Custo Item, kg e R$ ficam `Sem base` (não zero).

## WYMS e resumo geral (porte do painel antigo, `resumoGeral`)
| Indicador | Regra | Conferência |
|---|---|---|
| Auditorias | HashData (Check List, processo Expedição) + WYMS 0406119W finalizadas; cargas = OEs distintas | Dez/2026: 9 (igual ao legado) |
| Peso auditado | peso faturado da OE, uma vez por OE (o peso se repete em cada NF); peso da coleta quando existe | Dez/2026: 116.112,74 kg (igual) |
| Anomalias | WYMS: item com \|auditado − conferido\| ≥ 1 cx, auditoria com auditado÷conferido entre 0,5 e 1,5; HashData: 1 por OE com erro | Dez: 1 (igual); Abr: 34 (igual ao app antigo) |
| Peso das anomalias | peso auditado − conferido do item; sem peso: caixas × KG MED | Dez: 498 kg (igual) |
| Perda contida | kg × custo do item no mês (Custo Item) | Dez: R$ 2.824,19 (legado R$ 2.824) |
| Acuracidade | 1 − auditorias com erro ÷ auditorias | Dez: 88,89% (igual) |

- Desde jul/2026 as auditorias estão no WYMS; o Check List HashData quase não tem registro depois de julho.
- CSV lido em fluxo, sem limite de tamanho (os 4 arquivos de 0406107W, 1,7 milhão de linhas, leem em ~12 s em Node). Fontes: 0406119W, 0406132W, 0406120W, 0403035W, 0501107W e 0406107W (separador, reduzido a carga × OE × item × separador).
- Separador do erro WYMS: o separador do item na carga; sem o item, só se a carga teve um único separador. Auditoria conta para cada separador da carga.
- Erros por agente pela devolução (`errosPorAgente`): pesagem 0501107W liga a carga devolvida à OE (lançamento seguinte da placa após a expedição); devolução física 0403035W dá o saldo de caixas por item (só FALTA/SOBRA, ≥ 1 cx, linha idêntica não soma, > 1.000 cx fora); erro = 1 por item, do agente que auditou a OE antes da devolução. Regra de 2 dias: fora de TSP só liga a devolução pesada em até 2 dias da expedição (depois a carga não voltou, sem erro); placas TSP (campo na tela, guardado no navegador) saem da sequência. A reconciliar: sem número de referência do legado; TSP e carga completa manuais não existem aqui.
- Abril/2026 do Excel antigo (erros 10, auditorias 152, peso 740 mil kg) não bate: o Excel usou outra versão das bases.

## Pendentes
- Cliente da LFTG0171 pode ser pessoa física: fica só no navegador de quem importa.
- Testes por transportador: Base Transportadores ausente.
- Devolução de carga completa e TSP, rondas e HashData × WYMS: não implementados.
- Expedido Mês pode não trazer a filial; sem ela a NF pode colidir entre filiais.
- Corte de 10h no faturamento e custo por filial do CD: conferir com a planilha real.
- Revisão (`reviewer`) do commit de regras: 17 achados, tratados exceto custo por filial e nome de cliente.

- Exportação dividida em partes (nome termina em `(2)` ou ` - 2`, ex.: LFTG0171 (1)/(2), 0406107W - 1..4): cada parte só acrescenta; nas demais, arquivo novo substitui o período dele.

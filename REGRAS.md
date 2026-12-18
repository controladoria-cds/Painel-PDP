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

## Pendentes
- Cliente da LFTG0171 pode ser pessoa física: fica só no navegador de quem importa.
- Testes por transportador: Base Transportadores ausente.
- Devolução de carga completa e TSP, rondas e HashData × WYMS: não implementados.
- CSVs WYMS (107W em 4 partes, 461 MB): exigem leitura em partes no navegador.
- Expedido Mês pode não trazer a filial; sem ela a NF pode colidir entre filiais.
- Corte de 10h no faturamento e custo por filial do CD: conferir com a planilha real.
- Revisão (`reviewer`) do commit de regras: 17 achados, tratados exceto custo por filial e nome de cliente.

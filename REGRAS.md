# Regras dos indicadores

Nenhuma regra está **validada contra o Excel**. Os fechamentos (.xlsb/.xlsm) não foram reconciliados. Só marcar "validada" depois de bater número a número.

| Indicador | Regra implementada (`js/rules.js`) | Status |
|---|---|---|
| OEs expedidas | OEs distintas em Expedido Mês, na data ajustada (hora > 10 vai para o dia seguinte; 10h59 fica, 11h00 passa) | A reconciliar |
| OEs auditadas | OEs distintas do Check List Auditoria com processo EXPEDIÇÃO; eventos (IDs) mostrados à parte | A reconciliar |
| Cobertura | auditadas ÷ expedidas; `Sem base` se não há OE expedida | A reconciliar |
| Erros (sobras) | linhas de divergência (ID + bloco) com tipo SOBRA; total de divergências mostrado à parte | A reconciliar |
| Acuracidade | 1 − sobras ÷ auditadas; meta 95% fixa no código | A reconciliar |
| Devolução | soma de Qt Peso (LFTG0171) por data de emissão; NF e clientes distintos | A reconciliar; sentido e sinal por motivo não conferidos |
| Pré-frio | OEs distintas com medição ÷ expedidas; média °C das medições | A reconciliar; filtro FORA DA META do legado não reproduzido |
| Sem base × zero | fonte cobre o mês (entre a menor e a maior data carregada) com contagem 0 = zero; fora da cobertura = `Sem base` | Decisão de projeto |
| Reimportação | mesmo arquivo (hash + aba) não muda nada; arquivo de período substitui as linhas do mesmo intervalo de datas | Implementado e testado |

## Pendentes (fora do marco 1)
- Valor prevenido (R$): unidade da quantidade e do custo não confirmada.
- Retornou / Não retornou (aderência): depende de LEMG0148 na viagem da OE; hipótese.
- Testes por transportador: sem fonte (Base Transportadores ausente dos anexos).
- Amostragem: tolerância e sentido da variação não confirmados.
- Placas × devolução: a série do legado (rótulo "Qnt Anomalias") conflita com o título; resolver antes de publicar.
- Expedido Mês repete OE por NF/item: a contagem distinta de OE não depende disso, mas o peso por OE ainda precisa de regra.
- CSVs WYMS (107W em 4 partes, 461 MB): exigem leitura em partes no navegador; não implementado.

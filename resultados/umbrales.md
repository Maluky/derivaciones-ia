# F12 · Umbrales del embudo

Regla de selección fijada antes de correr (encabezado de `evaluacion/umbrales.ts`). MedGemma 2 E4B sin ajuste, modo decisión; embudo con la segunda opinión de A2. Comprobación: el atajo coincide con `clasificar()` en los 549 casos.

## Selección

1. **Gold:** 833 combinaciones factibles de 833. Costo mínimo 0,00, en una meseta de umbral de Urgente entre 0.001 y 0.5. Elegido: U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6.
2. **Conformal en los 150 Urgentes del set v1:** el mayor umbral con 0 perdidos es **0.175**. Cota: tasa de urgentes perdidos ≤ 1/(n+1) = 0,0066, **solo si** los textos nuevos fueran intercambiables con el set v1. El set v2 muestra que no lo son: es una cota condicional, no una promesa.
3. **Final:** U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 (antes: U 0.2 · P 0.6 · R 0.9 · esp 0.6/0.6).

## Antes y después (v2 no se usó para elegir)

| Conjunto | Umbrales | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|---|
| Gold (40) | v0.1.0 | 0 | 0/8 | 0,00 | 0,0% | 0,0% | 97,5% | 0 |
| Gold (40) | **F12** | 0 | 0/8 | 0,00 | 0,0% | 0,0% | 97,5% | 0 |
| Set v1 (301) | v0.1.0 | 0 | 1/150 | 0,07 | 2,0% | 0,0% | 98,7% | 2 |
| Set v1 (301) | **F12** | 0 | 0/150 | 0,03 | 1,7% | 3,1% | 98,7% | 1 |
| Set v2 (208, validación) | v0.1.0 | 0 | 14/154 | 1,44 | 0,0% | 0,0% | 93,3% | 14 |
| Set v2 (208, validación) | **F12** | 0 | 4/154 | 0,41 | 0,0% | 0,0% | 94,2% | 5 |

Diferencia de costo (F12 − v0.1.0), bootstrap por plantilla o grupo de variantes, 1.000 réplicas, IC 95%: Gold (40) [0,00; 0,00] · Set v1 (301) [-0,21; 0,06] · Set v2 (208, validación) [-1,75; -0,41].

## Sensibilidad a la matriz de costos (paso 1 repetido en el gold)

| Matriz | Umbrales elegidos | Costo en el gold |
|---|---|---|
| Aprobada | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |
| U→P 10 · U→R 50 | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |
| U→P 40 · U→R 200 | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |
| Revisión 0,5 | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |
| Revisión 2 | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |
| Sobre-triage ×3 (P→U 6 · R→U 9) | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 |

# D13 · Mezclas en el entrenamiento y clasificadores calibrados, contra el embudo con MedGemma

Pre-registro D13 en `protocolo/registro.md`. Entrenamiento: 5833 textos (los de D12 + 2.000 mezclas), etiquetados por el embudo con MedGemma. «-cal» = calibrado (sigmoide, 5 pliegues agrupados). Criterio de éxito (fijado antes): en el v2, 0 Urgente → Regular y ≤ 4 Urgentes perdidos; revisión ≤ 25% en v1, v2 y las 120. La columna «Cumple» es informativa: la selección se hace solo con el v1.

## Estudiante solo

| Embedding | Clasificador | Umbrales | v1: costo · perdidas · revisión | v2: costo · perdidas · revisión | Sobre-triage v1 · v2 | Especialidad v1 | Revisión en las 120 | Cumple el criterio en v2 |
|---|---|---|---|---|---|---|---|---|
| **Embudo con MedGemma** | — | v0.2.0 | 0,03 · 0/150 · rev 1,7% | 0,41 · 4/154 · rev 0,0% | 3,1% · 0,0% | 98,7% | 0,8% | — |
| potion | logistica | Bayes | 0,82 · 0/150 · rev 58,1% | 0,52 · 0/154 · rev 40,9% | 21,1% · 22,5% | 70,7% | 75,8% | no |
| potion | logistica-cal | Bayes | 0,78 · 0/150 · rev 58,1% | 0,50 · 0/154 · rev 39,9% | 18,0% · 20,0% | 69,4% | 67,5% | no |
| potion | mlp | Bayes | 0,77 · 0/150 · rev 50,2% | 0,54 · 0/154 · rev 38,5% | 20,3% · 25,0% | 68,4% | 70,8% | no |
| potion | mlp-cal | Bayes | 0,77 · 0/150 · rev 59,8% | 0,56 · 0/154 · rev 44,7% | 15,6% · 20,0% | 68,4% | 80,0% | no |
| potion | lightgbm | Bayes | 0,73 · 0/150 · rev 54,2% | 0,48 · 0/154 · rev 31,7% | 14,8% · 30,0% | 66,7% | 45,0% | no |
| potion | lightgbm-cal | Bayes | 0,73 · 0/150 · rev 60,1% | 0,43 · 0/154 · rev 31,7% | 11,7% · 22,5% | 70,4% | 78,3% | no |
| e5-small | logistica | Bayes | 0,67 · 0/150 · rev 39,2% | 0,32 · 0/154 · rev 23,1% | 25,0% · 20,0% | 69,4% | 50,8% | no |
| e5-small | logistica-cal | Bayes | 0,69 · 0/150 · rev 36,2% | 0,34 · 0/154 · rev 18,3% | 32,0% · 32,5% | 67,3% | 34,2% | no |
| e5-small | mlp | Bayes | 0,60 · 0/150 · rev 47,8% | 0,33 · 0/154 · rev 26,9% | 11,7% · 15,0% | 69,7% | 70,0% | no |
| e5-small | mlp-cal | Bayes | 0,65 · 0/150 · rev 41,2% | 0,36 · 0/154 · rev 23,1% | 22,7% · 27,5% | 67,0% | 59,2% | no |
| e5-small | lightgbm | Bayes | 0,68 · 0/150 · rev 36,5% | 0,29 · 0/154 · rev 17,8% | 29,7% · 22,5% | 65,0% | 25,0% | no |
| e5-small | lightgbm-cal | Bayes | 0,73 · 0/150 · rev 44,5% | 0,31 · 0/154 · rev 21,6% | 27,3% · 20,0% | 70,4% | 80,0% | no |
| e5-base | logistica | Bayes | 0,59 · 0/150 · rev 48,5% | 0,34 · 0/154 · rev 26,0% | 10,9% · 20,0% | 75,8% | 61,7% | no |
| e5-base | logistica-cal | Bayes | 0,64 · 0/150 · rev 38,9% | 0,33 · 0/154 · rev 27,4% | 26,6% · 15,0% | 74,1% | 51,7% | no |
| e5-base | mlp | Bayes | 0,61 · 0/150 · rev 45,2% | 0,36 · 0/154 · rev 30,3% | 15,6% · 15,0% | 72,4% | 76,7% | no |
| e5-base | mlp-cal | Bayes | 0,63 · 0/150 · rev 46,2% | 0,35 · 0/154 · rev 29,8% | 17,2% · 12,5% | 70,7% | 72,5% | no |
| e5-base | lightgbm | Bayes | 0,63 · 1/150 · rev 34,6% | 0,35 · 0/154 · rev 26,0% | 21,9% · 17,5% | 67,7% | 17,5% | no |
| e5-base | lightgbm-cal | Bayes | 0,65 · 0/150 · rev 50,2% | 0,34 · 0/154 · rev 31,7% | 16,4% · 7,5% | 71,7% | 78,3% | no |
| bge-m3 | logistica | Bayes | 0,62 · 0/150 · rev 43,9% | 0,37 · 0/154 · rev 28,8% | 18,8% · 20,0% | 81,1% | 72,5% | no |
| bge-m3 | logistica-cal | Bayes | 0,57 · 0/150 · rev 44,2% | 0,37 · 0/154 · rev 31,3% | 15,6% · 17,5% | 79,1% | 65,8% | no |
| bge-m3 | mlp | Bayes | 0,56 · 0/150 · rev 40,9% | 0,86 · 1/154 (**1 → R**) · rev 30,3% | 14,8% · 10,0% | 82,2% | 75,0% | no |
| bge-m3 | mlp-cal | Bayes | 0,60 · 0/150 · rev 45,8% | 0,35 · 0/154 · rev 28,8% | 15,6% · 17,5% | 81,8% | 71,7% | no |
| bge-m3 | lightgbm | Bayes | 0,54 · 0/150 · rev 32,2% | 0,27 · 0/154 · rev 20,7% | 23,4% · 15,0% | 73,7% | 11,7% | no |
| bge-m3 | lightgbm-cal | Bayes | 0,64 · 0/150 · rev 41,2% | 0,29 · 0/154 · rev 24,5% | 25,8% · 15,0% | 75,4% | 75,8% | no |
| gemma2 | logistica | Bayes | 0,56 · 0/150 · rev 47,5% | 0,36 · 0/154 · rev 30,8% | 9,4% · 15,0% | 80,1% | 75,8% | no |
| gemma2 | logistica-cal | Bayes | 0,54 · 0/150 · rev 47,2% | 0,34 · 0/154 · rev 32,7% | 8,6% · 7,5% | 80,1% | 71,7% | no |
| gemma2 | mlp | Bayes | 0,54 · 0/150 · rev 44,2% | 0,34 · 0/154 · rev 29,3% | 10,2% · 12,5% | 87,5% | 72,5% | no |
| gemma2 | mlp-cal | Bayes | 0,55 · 0/150 · rev 47,8% | 0,35 · 0/154 · rev 30,8% | 7,8% · 12,5% | 83,5% | 75,0% | no |
| gemma2 | lightgbm | Bayes | 0,48 · 1/150 · rev 31,9% | 0,29 · 0/154 · rev 22,1% | 8,6% · 15,0% | 73,7% | 13,3% | no |
| gemma2 | lightgbm-cal | Bayes | 0,58 · 0/150 · rev 52,5% | 0,31 · 0/154 · rev 28,4% | 6,3% · 10,0% | 74,4% | 70,8% | no |

## Embudo con estudiante (Bayes)

| Embedding | Clasificador | Umbrales | v1: costo · perdidas · revisión | v2: costo · perdidas · revisión | Sobre-triage v1 · v2 | Especialidad v1 | Revisión en las 120 | Cumple el criterio en v2 |
|---|---|---|---|---|---|---|---|---|
| **Embudo con MedGemma** | — | v0.2.0 | 0,03 · 0/150 · rev 1,7% | 0,41 · 4/154 · rev 0,0% | 3,1% · 0,0% | 98,7% | 0,8% | — |
| potion | logistica | Bayes | 0,32 · 0/150 · rev 10,0% | 12,10 · 35/154 (**20 → R**) · rev 12,5% | 21,1% · 22,5% | 91,6% | 15,0% | no |
| potion | logistica-cal | Bayes | 0,28 · 0/150 · rev 10,6% | 12,30 · 29/154 (**22 → R**) · rev 13,5% | 18,0% · 20,0% | 91,9% | 12,5% | no |
| potion | mlp | Bayes | 0,30 · 0/150 · rev 8,6% | 14,49 · 38/154 (**25 → R**) · rev 11,5% | 20,3% · 25,0% | 91,6% | 15,8% | no |
| potion | mlp-cal | Bayes | 0,25 · 0/150 · rev 10,0% | 17,04 · 43/154 (**30 → R**) · rev 12,5% | 15,6% · 20,0% | 91,2% | 16,7% | no |
| potion | lightgbm | Bayes | 0,22 · 0/150 · rev 8,3% | 10,69 · 25/154 (**19 → R**) · rev 9,6% | 14,8% · 30,0% | 93,6% | 6,7% | no |
| potion | lightgbm-cal | Bayes | 0,20 · 0/150 · rev 9,6% | 9,39 · 21/154 (**17 → R**) · rev 9,6% | 11,7% · 22,5% | 92,3% | 15,8% | no |
| e5-small | logistica | Bayes | 0,31 · 0/150 · rev 3,3% | 2,56 · 7/154 (**4 → R**) · rev 7,7% | 25,0% · 20,0% | 91,2% | 2,5% | no |
| e5-small | logistica-cal | Bayes | 0,37 · 0/150 · rev 4,3% | 1,88 · 4/154 (**3 → R**) · rev 5,3% | 32,0% · 32,5% | 91,2% | 2,5% | no |
| e5-small | mlp | Bayes | 0,16 · 0/150 · rev 5,3% | 2,75 · 9/154 (**4 → R**) · rev 8,7% | 11,7% · 15,0% | 91,2% | 10,0% | no |
| e5-small | mlp-cal | Bayes | 0,27 · 0/150 · rev 4,0% | 2,69 · 8/154 (**4 → R**) · rev 6,3% | 22,7% · 27,5% | 91,6% | 6,7% | no |
| e5-small | lightgbm | Bayes | 0,37 · 0/150 · rev 6,0% | 1,83 · 4/154 (**3 → R**) · rev 4,3% | 29,7% · 22,5% | 90,2% | 5,0% | no |
| e5-small | lightgbm-cal | Bayes | 0,34 · 0/150 · rev 6,0% | 1,73 · 3/154 (**3 → R**) · rev 6,7% | 27,3% · 20,0% | 91,2% | 15,8% | no |
| e5-base | logistica | Bayes | 0,16 · 0/150 · rev 6,0% | 5,54 · 12/154 (**10 → R**) · rev 7,7% | 10,9% · 20,0% | 91,2% | 8,3% | no |
| e5-base | logistica-cal | Bayes | 0,29 · 0/150 · rev 4,3% | 5,42 · 11/154 (**10 → R**) · rev 8,2% | 26,6% · 15,0% | 91,9% | 6,7% | no |
| e5-base | mlp | Bayes | 0,20 · 0/150 · rev 4,7% | 8,72 · 19/154 (**16 → R**) · rev 8,2% | 15,6% · 15,0% | 91,9% | 14,2% | no |
| e5-base | mlp-cal | Bayes | 0,21 · 0/150 · rev 4,3% | 7,16 · 16/154 (**13 → R**) · rev 8,2% | 17,2% · 12,5% | 92,3% | 12,5% | no |
| e5-base | lightgbm | Bayes | 0,26 · 0/150 · rev 6,0% | 7,18 · 20/154 (**12 → R**) · rev 5,8% | 21,9% · 17,5% | 91,6% | 5,0% | no |
| e5-base | lightgbm-cal | Bayes | 0,21 · 0/150 · rev 6,6% | 5,50 · 16/154 (**9 → R**) · rev 9,6% | 16,4% · 7,5% | 92,6% | 15,8% | no |
| bge-m3 | logistica | Bayes | 0,22 · 0/150 · rev 4,7% | 6,88 · 17/154 (**12 → R**) · rev 7,7% | 18,8% · 20,0% | 92,3% | 13,3% | no |
| bge-m3 | logistica-cal | Bayes | 0,17 · 0/150 · rev 4,7% | 8,61 · 18/154 (**16 → R**) · rev 7,7% | 15,6% · 17,5% | 92,9% | 10,0% | no |
| bge-m3 | mlp | Bayes | 0,19 · 0/150 · rev 6,0% | 8,98 · 22/154 (**16 → R**) · rev 6,7% | 14,8% · 10,0% | 92,6% | 15,8% | no |
| bge-m3 | mlp-cal | Bayes | 0,19 · 0/150 · rev 6,0% | 5,84 · 15/154 (**10 → R**) · rev 7,7% | 15,6% · 17,5% | 92,9% | 13,3% | no |
| bge-m3 | lightgbm | Bayes | 0,27 · 0/150 · rev 6,6% | 6,21 · 15/154 (**11 → R**) · rev 4,3% | 23,4% · 15,0% | 92,6% | 3,3% | no |
| bge-m3 | lightgbm-cal | Bayes | 0,28 · 0/150 · rev 5,3% | 3,24 · 6/154 (**6 → R**) · rev 7,2% | 25,8% · 15,0% | 93,6% | 15,0% | no |
| gemma2 | logistica | Bayes | 0,14 · 0/150 · rev 6,0% | 6,87 · 17/154 (**12 → R**) · rev 9,1% | 9,4% · 15,0% | 91,6% | 14,2% | no |
| gemma2 | logistica-cal | Bayes | 0,13 · 0/150 · rev 7,0% | 7,76 · 18/154 (**14 → R**) · rev 9,6% | 8,6% · 7,5% | 93,3% | 14,2% | no |
| gemma2 | mlp | Bayes | 0,17 · 0/150 · rev 7,3% | 9,11 · 19/154 (**17 → R**) · rev 7,2% | 10,2% · 12,5% | 93,3% | 13,3% | no |
| gemma2 | mlp-cal | Bayes | 0,15 · 0/150 · rev 8,3% | 9,73 · 21/154 (**18 → R**) · rev 7,7% | 7,8% · 12,5% | 92,3% | 14,2% | no |
| gemma2 | lightgbm | Bayes | 0,23 · 1/150 · rev 7,3% | 6,55 · 14/154 (**12 → R**) · rev 6,3% | 8,6% · 15,0% | 93,3% | 4,2% | no |
| gemma2 | lightgbm-cal | Bayes | 0,14 · 0/150 · rev 10,0% | 4,89 · 10/154 (**9 → R**) · rev 9,1% | 6,3% · 10,0% | 92,6% | 15,8% | no |

## Embudo del runtime (umbrales re-elegidos en v1)

| Embedding | Clasificador | Umbrales | v1: costo · perdidas · revisión | v2: costo · perdidas · revisión | Sobre-triage v1 · v2 | Especialidad v1 | Revisión en las 120 | Cumple el criterio en v2 |
|---|---|---|---|---|---|---|---|---|
| **Embudo con MedGemma** | — | v0.2.0 | 0,03 · 0/150 · rev 1,7% | 0,41 · 4/154 · rev 0,0% | 3,1% · 0,0% | 98,7% | 0,8% | — |
| potion | logistica | U 0.5 · P 0.8 · R 0.8 | 0,50 · 0/150 · rev 7,3% | 8,43 · 27/154 (**13 → R**) · rev 10,1% | 37,5% · 32,5% | 91,2% | 10,8% | no |
| potion | logistica-cal | U 0.5 · P 0.7 · R 0.8 | 0,35 · 0/150 · rev 7,3% | 5,13 · 15/154 (**8 → R**) · rev 7,2% | 26,6% · 40,0% | 91,9% | 10,0% | no |
| potion | mlp | U 0.5 · P 0.9 · R 0.99 | 0,30 · 0/150 · rev 7,6% | 13,47 · 36/154 (**23 → R**) · rev 9,6% | 21,9% · 32,5% | 91,6% | 15,8% | no |
| potion | mlp-cal | U 0.5 · P 0.9 · R 0.95 | 0,28 · 0/150 · rev 8,3% | 14,90 · 38/154 (**26 → R**) · rev 12,0% | 20,3% · 25,0% | 91,2% | 15,8% | no |
| potion | lightgbm | U 0.5 · P 0.9 · R 0.9 | 0,31 · 0/150 · rev 6,3% | 8,52 · 20/154 (**15 → R**) · rev 7,2% | 24,2% · 35,0% | 92,9% | 4,2% | no |
| potion | lightgbm-cal | U 0.5 · P 0.7 · R 0.9 | 0,32 · 0/150 · rev 5,6% | 6,24 · 14/154 (**11 → R**) · rev 6,3% | 25,8% · 35,0% | 91,9% | 10,0% | no |
| e5-small | logistica | U 0.5 · P 0.7 · R 0.8 | 0,62 · 0/150 · rev 1,3% | 1,13 · 4/154 (**1 → R**) · rev 4,8% | 50,8% · 47,5% | 91,2% | 1,7% | no |
| e5-small | logistica-cal | U 0.5 · P 0.6 · R 0.8 | 0,56 · 0/150 · rev 2,3% | 1,49 · 4/154 (**2 → R**) · rev 2,9% | 47,7% · 40,0% | 91,2% | 0,8% | no |
| e5-small | mlp | U 0.5 · P 0.7 · R 0.8 | 0,28 · 0/150 · rev 3,7% | 2,17 · 7/154 (**3 → R**) · rev 4,8% | 23,4% · 30,0% | 91,2% | 5,8% | no |
| e5-small | mlp-cal | U 0.5 · P 0.7 · R 0.8 | 0,36 · 0/150 · rev 2,7% | 1,78 · 7/154 (**2 → R**) · rev 3,8% | 30,5% · 35,0% | 91,2% | 3,3% | no |
| e5-small | lightgbm | U 0.5 · P 0.8 · R 0.8 | 0,39 · 0/150 · rev 5,0% | 1,86 · 4/154 (**3 → R**) · rev 2,4% | 32,0% · 32,5% | 89,9% | 3,3% | no |
| e5-small | lightgbm-cal | U 0.5 · P 0.7 · R 0.8 | 0,41 · 0/150 · rev 5,3% | 1,76 · 3/154 (**3 → R**) · rev 4,8% | 33,6% · 30,0% | 90,9% | 3,3% | no |
| e5-base | logistica | U 0.5 · P 0.7 · R 0.8 | 0,49 · 0/150 · rev 3,0% | 1,36 · 3/154 (**2 → R**) · rev 6,3% | 41,4% · 30,0% | 91,2% | 3,3% | no |
| e5-base | logistica-cal | U 0.5 · P 0.7 · R 0.8 | 0,51 · 0/150 · rev 3,0% | 3,37 · 7/154 (**6 → R**) · rev 6,3% | 46,1% · 20,0% | 91,9% | 2,5% | no |
| e5-base | mlp | U 0.5 · P 0.8 · R 0.8 | 0,27 · 0/150 · rev 2,7% | 5,63 · 13/154 (**10 → R**) · rev 5,3% | 23,4% · 20,0% | 91,9% | 10,0% | no |
| e5-base | mlp-cal | U 0.5 · P 0.8 · R 0.8 | 0,25 · 0/150 · rev 2,0% | 4,46 · 10/154 (**8 → R**) · rev 5,8% | 21,1% · 12,5% | 92,3% | 10,0% | no |
| e5-base | lightgbm | U 0.075 · P 0.7 · R 0.95 | 0,65 · 0/150 · rev 1,0% | 0,41 · 1/154 · rev 1,9% | 58,6% · 50,0% | 89,6% | 0,0% | **sí** |
| e5-base | lightgbm-cal | U 0.5 · P 0.8 · R 0.8 | 0,29 · 0/150 · rev 5,6% | 4,50 · 14/154 (**7 → R**) · rev 6,7% | 23,4% · 17,5% | 92,6% | 10,8% | no |
| bge-m3 | logistica | U 0.5 · P 0.5 · R 0.8 | 0,38 · 0/150 · rev 2,7% | 2,14 · 7/154 (**3 → R**) · rev 5,3% | 32,8% · 25,0% | 92,3% | 5,0% | no |
| bge-m3 | logistica-cal | U 0.5 · P 0.4 · R 0.8 | 0,31 · 0/150 · rev 2,7% | 3,68 · 10/154 (**6 → R**) · rev 4,3% | 28,1% · 25,0% | 92,6% | 5,0% | no |
| bge-m3 | mlp | U 0.5 · P 0.7 · R 0.8 | 0,21 · 0/150 · rev 4,3% | 7,98 · 20/154 (**14 → R**) · rev 3,4% | 17,2% · 20,0% | 92,3% | 11,7% | no |
| bge-m3 | mlp-cal | U 0.5 · P 0.7 · R 0.8 | 0,21 · 0/150 · rev 4,0% | 4,29 · 12/154 (**7 → R**) · rev 2,9% | 17,2% · 25,0% | 92,9% | 12,5% | no |
| bge-m3 | lightgbm | U 0.5 · P 0.9 · R 0.8 | 0,33 · 0/150 · rev 4,7% | 6,22 · 15/154 (**11 → R**) · rev 2,9% | 27,3% · 20,0% | 92,3% | 2,5% | no |
| bge-m3 | lightgbm-cal | U 0.5 · P 0.6 · R 0.8 | 0,36 · 0/150 · rev 4,3% | 2,23 · 4/154 (**4 → R**) · rev 4,3% | 32,8% · 22,5% | 93,6% | 4,2% | no |
| gemma2 | logistica | U 0.5 · P 0.8 · R 0.8 | 0,31 · 0/150 · rev 4,3% | 2,81 · 9/154 (**4 → R**) · rev 6,3% | 22,7% · 32,5% | 91,6% | 5,8% | no |
| gemma2 | logistica-cal | U 0.5 · P 0.8 · R 0.8 | 0,21 · 0/150 · rev 4,7% | 3,67 · 10/154 (**6 → R**) · rev 6,7% | 15,6% · 17,5% | 93,3% | 9,2% | no |
| gemma2 | mlp | U 0.5 · P 0.9 · R 0.8 | 0,19 · 0/150 · rev 6,0% | 6,02 · 13/154 (**11 → R**) · rev 5,3% | 13,3% · 15,0% | 93,3% | 10,8% | no |
| gemma2 | mlp-cal | U 0.5 · P 0.9 · R 0.8 | 0,18 · 0/150 · rev 6,0% | 6,12 · 14/154 (**11 → R**) · rev 6,7% | 11,7% · 12,5% | 92,3% | 13,3% | no |
| gemma2 | lightgbm | U 0.5 · P 0.9 · R 0.9 | 0,18 · 0/150 · rev 6,3% | 5,50 · 12/154 (**10 → R**) · rev 4,8% | 11,7% · 15,0% | 92,6% | 2,5% | no |
| gemma2 | lightgbm-cal | U 0.5 · P 0.7 · R 0.8 | 0,16 · 0/150 · rev 6,6% | 3,86 · 8/154 (**7 → R**) · rev 6,3% | 10,9% · 15,0% | 92,6% | 4,2% | no |

## Elegidos con el v1 (menor costo sin Urgente → Regular en v1)

| Sistema | Embedding · clasificador | Umbrales | v2: costo · perdidas · revisión | Cumple el criterio | IC 95% de la diferencia de costo contra el embudo (v1 · v2) |
|---|---|---|---|---|---|
| Estudiante solo | gemma2 · lightgbm | Bayes | 0,29 · 0/154 · rev 22,1% | no | [0,31; 0,68] · [-0,58; 0,25] |
| Embudo con estudiante (Bayes) | gemma2 · logistica-cal | Bayes | 7,76 · 18/154 (**14 → R**) · rev 9,6% | no | [0,02; 0,22] · [3,08; 12,32] |
| Embudo del runtime (umbrales re-elegidos en v1) | gemma2 · lightgbm-cal | U 0.5 · P 0.7 · R 0.8 | 3,86 · 8/154 (**7 → R**) · rev 6,3% | no | [0,05; 0,24] · [0,56; 6,91] |

## Evaluación final en el gold (40), solo los elegidos (cuarta vez que se mira el gold)

| Sistema | Costo · perdidas · revisión | Especialidad | IC 95% contra el embudo |
|---|---|---|---|
| Embudo con MedGemma | 0,00 · 0/8 · rev 0,0% | 97,5% | — |
| Estudiante solo: gemma2 · lightgbm | 0,57 · 0/8 · rev 40,0% | 82,5% | [0,40; 0,75] |
| Embudo con estudiante (Bayes): gemma2 · logistica-cal | 0,40 · 0/8 · rev 12,5% | 97,5% | [0,17; 0,68] |
| Embudo del runtime (umbrales re-elegidos en v1): gemma2 · lightgbm-cal | 0,28 · 0/8 · rev 12,5% | 97,5% | [0,10; 0,45] |

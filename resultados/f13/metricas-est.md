# C1 · F13: segunda opinión sin LLM con embedding por chunks

**Estudiante C2b (D11): Model2Vec + cabeza de ML tradicional; el puntaje es el máximo de p(alarma) sobre los chunks crudos. El set v2 no es independiente.** Pre-registro D9 en `protocolo/registro.md`. Sistema medido: **respaldo sin LLM**. Parte de la regla; si la regla no dice Urgente y s_U ≥ τ, el caso pasa a Revisión humana (solo sube). τ = el menor s_U de los 158 Urgentes del gold y del v1; el set v2 no se usó para elegir.

## Decisión (M1: v2 sin Urgentes perdidas · M2: revisión ≤ 25% en las 120 derivaciones)

| Modelo | Parámetros (M) | Segundos | τ | Revisión en las 120 (regla → F13) | M1 | M2 | AUC por chunk (M4) |
|---|---|---|---|---|---|---|---|
| estudiante completo-logistica-destilacion | — | — | 0,667 | 17,5% → 32,5% | no | no | 1,000 |
| estudiante completo-logistica-intencion | — | — | 0,588 | 17,5% → 73,3% | sí | no | 0,988 |
| estudiante completo-mlp-destilacion | — | — | 0,285 | 17,5% → 35,0% | no | no | 0,999 |
| estudiante completo-mlp-intencion | — | — | 0,207 | 17,5% → 80,0% | sí | no | 0,985 |
| estudiante comprimido-logistica-destilacion | — | — | 0,422 | 17,5% → 80,0% | no | no | 0,995 |
| estudiante comprimido-logistica-intencion | — | — | 0,512 | 17,5% → 80,0% | no | no | 0,990 |
| estudiante comprimido-mlp-destilacion | — | — | 0,168 | 17,5% → 58,3% | no | no | 0,995 |
| estudiante comprimido-mlp-intencion | — | — | 0,154 | 17,5% → 80,0% | sí | no | 0,965 |

**Resultado:** **ningún modelo cumple M1 y M2 a la vez: corte de F13.** La segunda opinión queda solo con MedGemma; F13 queda como herramienta de la fábrica para proponer léxico.

## Por conjunto (regla sola → regla + F13)

| Modelo | Conjunto | Urgentes perdidas | Urgente → Regular | Costo [IC 95% de la diferencia] | Revisión | Regulares que sube (M3) | AUC caso U vs R (M5) |
|---|---|---|---|---|---|---|---|
| completo-logistica-destilacion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,33 [0,05; 0,28] | 17,5% → 32,5% | 22,2% de 18 | 0,917 |
| completo-logistica-destilacion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,26 [0,06; 0,22] | 17,3% → 30,2% | 28,3% de 60 | 0,880 |
| completo-logistica-destilacion | Set v2 (208, validación) | 100 → **19**/154 | 80 → 15 | 43,54 → 8,84 [-43,40; -25,70] | 23,1% → 68,8% | 30,0% de 30 | 0,787 |
| completo-logistica-intencion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,75 [0,42; 0,72] | 17,5% → 75,0% | 88,9% de 18 | 0,924 |
| completo-logistica-intencion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,45 [0,25; 0,45] | 17,3% → 47,5% | 68,3% de 60 | 0,831 |
| completo-logistica-intencion | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,83 [-51,89; -32,49] | 23,1% → 82,2% | 63,3% de 30 | 0,823 |
| completo-mlp-destilacion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,35 [0,07; 0,30] | 17,5% → 35,0% | 16,7% de 18 | 1,000 |
| completo-mlp-destilacion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,30 [0,10; 0,27] | 17,3% → 32,9% | 40,0% de 60 | 0,974 |
| completo-mlp-destilacion | Set v2 (208, validación) | 100 → **15**/154 | 80 → 15 | 43,54 → 8,45 [-43,91; -26,12] | 23,1% → 71,2% | 30,0% de 30 | 0,848 |
| completo-mlp-intencion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 0,868 |
| completo-mlp-intencion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,50 [0,30; 0,52] | 17,3% → 52,8% | 85,0% de 60 | 0,823 |
| completo-mlp-intencion | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,85 [-51,88; -32,47] | 23,1% → 83,7% | 76,7% de 30 | 0,820 |
| comprimido-logistica-destilacion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 0,740 |
| comprimido-logistica-destilacion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,51 [0,30; 0,52] | 17,3% → 53,2% | 85,0% de 60 | 0,823 |
| comprimido-logistica-destilacion | Set v2 (208, validación) | 100 → **5**/154 | 80 → 4 | 43,54 → 3,01 [-49,74; -30,68] | 23,1% → 83,2% | 90,0% de 30 | 0,680 |
| comprimido-logistica-intencion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 0,653 |
| comprimido-logistica-intencion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,53 [0,33; 0,56] | 17,3% → 55,1% | 90,0% de 60 | 0,779 |
| comprimido-logistica-intencion | Set v2 (208, validación) | 100 → **4**/154 | 80 → 3 | 43,54 → 2,49 [-49,97; -31,03] | 23,1% → 83,2% | 86,7% de 30 | 0,653 |
| comprimido-mlp-destilacion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,60 [0,28; 0,60] | 17,5% → 60,0% | 66,7% de 18 | 0,896 |
| comprimido-mlp-destilacion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,42 [0,22; 0,42] | 17,3% → 44,9% | 61,7% de 60 | 0,872 |
| comprimido-mlp-destilacion | Set v2 (208, validación) | 100 → **7**/154 | 80 → 7 | 43,54 → 4,43 [-48,39; -28,98] | 23,1% → 81,3% | 83,3% de 30 | 0,715 |
| comprimido-mlp-intencion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 0,733 |
| comprimido-mlp-intencion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,56 [0,35; 0,60] | 17,3% → 57,8% | 95,0% de 60 | 0,742 |
| comprimido-mlp-intencion | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,87 [-51,86; -32,46] | 23,1% → 85,6% | 90,0% de 30 | 0,638 |

## Dejando un criterio afuera (M6, mismo τ, Urgentes de v1 y v2)

| Modelo | U1 | U2 | U3 | U4 | U5 | U6 | U7 |
|---|---|---|---|---|---|---|---|
| completo-logistica-destilacion | 78,3% → 73,9% | 100,0% → 82,0% | 83,0% → 75,5% | 100,0% → 100,0% | 100,0% → 86,2% | 100,0% → 47,7% | 100,0% → 100,0% |
| completo-logistica-intencion | 100,0% → 76,1% | 100,0% → 94,9% | 100,0% → 92,5% | 100,0% → 84,1% | 100,0% → 93,1% | 100,0% → 75,0% | 100,0% → 100,0% |
| completo-mlp-destilacion | 82,6% → 100,0% | 100,0% → 87,2% | 86,8% → 75,5% | 100,0% → 100,0% | 100,0% → 93,1% | 100,0% → 90,9% | 100,0% → 100,0% |
| completo-mlp-intencion | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 92,5% | 100,0% → 100,0% | 100,0% → 93,1% | 100,0% → 95,5% | 100,0% → 100,0% |
| comprimido-logistica-destilacion | 100,0% → 100,0% | 100,0% → 87,2% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 88,6% → 86,4% | 100,0% → 100,0% |
| comprimido-logistica-intencion | 93,5% → 93,5% | 100,0% → 94,9% | 100,0% → 94,3% | 100,0% → 100,0% | 100,0% → 93,1% | 97,7% → 93,2% | 100,0% → 100,0% |
| comprimido-mlp-destilacion | 100,0% → 100,0% | 100,0% → 92,3% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 84,1% → 61,4% | 100,0% → 100,0% |
| comprimido-mlp-intencion | 100,0% → 100,0% | 100,0% → 97,4% | 100,0% → 98,1% | 100,0% → 100,0% | 100,0% → 93,1% | 100,0% → 93,2% | 100,0% → 100,0% |

Cada celda: Urgentes del criterio sobre τ con todos los prototipos → sin los prototipos de ese criterio (n = U1 46, U2 39, U3 53, U4 44, U5 29, U6 44, U7 44).

## Secundario declarado: margen (s_U − coseno con Preferente y Regular)

| Modelo | τ | Revisión en las 120 | M1 | M2 | Urgentes perdidas v2 | Revisión v2 |
|---|---|---|---|---|---|---|


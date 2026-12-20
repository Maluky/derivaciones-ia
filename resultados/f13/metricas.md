# C1 · F13: segunda opinión sin LLM con embedding por chunks

Pre-registro D9 en `protocolo/registro.md`. Sistema medido: **respaldo sin LLM**. Parte de la regla; si la regla no dice Urgente y s_U ≥ τ, el caso pasa a Revisión humana (solo sube). τ = el menor s_U de los 158 Urgentes del gold y del v1; el set v2 no se usó para elegir.

## Decisión (M1: v2 sin Urgentes perdidas · M2: revisión ≤ 25% en las 120 derivaciones)

| Modelo | Parámetros (M) | Segundos | τ | Revisión en las 120 (regla → F13) | M1 | M2 | AUC por chunk (M4) |
|---|---|---|---|---|---|---|---|
| minishlab/potion-multilingual-128M | 128.1 | 1.6 | 0,249 | 17,5% → 80,0% | sí | no | 0,994 |
| intfloat/multilingual-e5-small | 117.7 | 3.3 | 0,859 | 17,5% → 80,0% | sí | no | 0,991 |
| intfloat/multilingual-e5-base | 278 | 4.3 | 0,846 | 17,5% → 80,0% | sí | no | 0,994 |
| BAAI/bge-m3 | 567.8 | 5.8 | 0,560 | 17,5% → 68,3% | sí | no | 0,999 |
| google/embeddinggemma-2 | 744.4 | 26.9 | 0,840 | 17,5% → 80,0% | sí | no | 0,998 |

**Resultado:** **ningún modelo cumple M1 y M2 a la vez: corte de F13.** La segunda opinión queda solo con MedGemma; F13 queda como herramienta de la fábrica para proponer léxico.

## Por conjunto (regla sola → regla + F13)

| Modelo | Conjunto | Urgentes perdidas | Urgente → Regular | Costo [IC 95% de la diferencia] | Revisión | Regulares que sube (M3) | AUC caso U vs R (M5) |
|---|---|---|---|---|---|---|---|
| potion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| potion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,54 [0,33; 0,58] | 17,3% → 56,1% | 95,0% de 60 | 0,930 |
| potion | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,86 [-51,88; -32,46] | 23,1% → 83,7% | 86,7% de 30 | 0,900 |
| e5-small | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| e5-small | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,56 [0,35; 0,60] | 17,3% → 57,8% | 96,7% de 60 | 0,963 |
| e5-small | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,86 [-51,87; -32,45] | 23,1% → 84,1% | 90,0% de 30 | 0,860 |
| e5-base | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| e5-base | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,57 [0,35; 0,61] | 17,3% → 59,1% | 100,0% de 60 | 0,936 |
| e5-base | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,88 [-51,85; -32,43] | 23,1% → 86,5% | 100,0% de 30 | 0,884 |
| bge-m3 | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,68 [0,35; 0,65] | 17,5% → 67,5% | 72,2% de 18 | 1,000 |
| bge-m3 | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,42 [0,22; 0,43] | 17,3% → 44,5% | 53,3% de 60 | 0,989 |
| bge-m3 | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,81 [-51,93; -32,52] | 23,1% → 78,4% | 50,0% de 30 | 0,985 |
| gemma2 | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| gemma2 | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,54 [0,33; 0,58] | 17,3% → 56,1% | 91,7% de 60 | 0,979 |
| gemma2 | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,86 [-51,87; -32,45] | 23,1% → 85,1% | 90,0% de 30 | 0,949 |

## Dejando un criterio afuera (M6, mismo τ, Urgentes de v1 y v2)

| Modelo | U1 | U2 | U3 | U4 | U5 | U6 | U7 |
|---|---|---|---|---|---|---|---|
| potion | 100,0% → 100,0% | 100,0% → 97,4% | 100,0% → 94,3% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 93,2% | 100,0% → 100,0% |
| e5-small | 100,0% → 100,0% | 97,4% → 92,3% | 100,0% → 100,0% | 97,7% → 97,7% | 96,6% → 96,6% | 100,0% → 90,9% | 100,0% → 100,0% |
| e5-base | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 97,7% | 100,0% → 100,0% |
| bge-m3 | 100,0% → 100,0% | 97,4% → 71,8% | 100,0% → 88,7% | 95,5% → 90,9% | 100,0% → 75,9% | 100,0% → 52,3% | 100,0% → 100,0% |
| gemma2 | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 90,6% | 100,0% → 95,5% | 100,0% → 96,6% | 100,0% → 86,4% | 100,0% → 100,0% |

Cada celda: Urgentes del criterio sobre τ con todos los prototipos → sin los prototipos de ese criterio (n = U1 46, U2 39, U3 53, U4 44, U5 29, U6 44, U7 44).

## Secundario declarado: margen (s_U − coseno con Preferente y Regular)

| Modelo | τ | Revisión en las 120 | M1 | M2 | Urgentes perdidas v2 | Revisión v2 |
|---|---|---|---|---|---|---|
| potion | 0,031 | 72,5% | sí | no | 0/154 | 82,2% |
| e5-small | -0,001 | 80,0% | sí | no | 0/154 | 81,3% |
| e5-base | 0,011 | 77,5% | sí | no | 0/154 | 81,7% |
| bge-m3 | 0,033 | 25,0% | sí | sí | 0/154 | 72,1% |
| gemma2 | 0,009 | 67,5% | sí | no | 0/154 | 76,9% |

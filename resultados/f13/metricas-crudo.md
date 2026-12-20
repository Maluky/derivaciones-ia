# C1 · F13: segunda opinión sin LLM con embedding por chunks

**Variante C2 (D10): chunks sin borrar lo negado; un chunk cuenta solo si la sonda de negación le da p < 0,5. El set v2 ya se miró en D9: aquí no es independiente.** Pre-registro D9 en `protocolo/registro.md`. Sistema medido: **respaldo sin LLM**. Parte de la regla; si la regla no dice Urgente y s_U ≥ τ, el caso pasa a Revisión humana (solo sube). τ = el menor s_U de los 158 Urgentes del gold y del v1; el set v2 no se usó para elegir.

## Decisión (M1: v2 sin Urgentes perdidas · M2: revisión ≤ 25% en las 120 derivaciones)

| Modelo | Parámetros (M) | Segundos | τ | Revisión en las 120 (regla → F13) | M1 | M2 | AUC por chunk (M4) |
|---|---|---|---|---|---|---|---|
| minishlab/potion-multilingual-128M | 128.1 | 1.6 | -Infinity | 17,5% → 80,0% | sí | no | 0,981 |
| intfloat/multilingual-e5-small | 117.7 | 3.3 | 0,870 | 17,5% → 80,0% | sí | no | 0,992 |
| intfloat/multilingual-e5-base | 278 | 4.3 | 0,868 | 17,5% → 80,0% | sí | no | 0,995 |
| BAAI/bge-m3 | 567.8 | 5.8 | 0,621 | 17,5% → 25,8% | sí | no | 1,000 |
| google/embeddinggemma-2 | 744.4 | 26.9 | 0,868 | 17,5% → 37,5% | no | no | 0,993 |

**Resultado:** **ningún modelo cumple M1 y M2 a la vez: corte de F13.** La segunda opinión queda solo con MedGemma; F13 queda como herramienta de la fábrica para proponer léxico.

## Por conjunto (regla sola → regla + F13)

| Modelo | Conjunto | Urgentes perdidas | Urgente → Regular | Costo [IC 95% de la diferencia] | Revisión | Regulares que sube (M3) | AUC caso U vs R (M5) |
|---|---|---|---|---|---|---|---|
| potion | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 0,986 |
| potion | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,57 [0,35; 0,61] | 17,3% → 59,1% | 100,0% de 60 | 0,912 |
| potion | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,88 [-51,85; -32,43] | 23,1% → 86,5% | 100,0% de 30 | 0,782 |
| e5-small | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| e5-small | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,54 [0,33; 0,57] | 17,3% → 55,1% | 93,3% de 60 | 0,960 |
| e5-small | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,85 [-51,88; -32,45] | 23,1% → 83,7% | 86,7% de 30 | 0,855 |
| e5-base | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,80 [0,47; 0,78] | 17,5% → 80,0% | 100,0% de 18 | 1,000 |
| e5-base | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,56 [0,35; 0,60] | 17,3% → 57,5% | 100,0% de 60 | 0,938 |
| e5-base | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,86 [-51,87; -32,45] | 23,1% → 84,1% | 86,7% de 30 | 0,881 |
| bge-m3 | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,25 [0,00; 0,17] | 17,5% → 25,0% | 0,0% de 18 | 1,000 |
| bge-m3 | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,18 [0,00; 0,11] | 17,3% → 21,3% | 0,0% de 60 | 1,000 |
| bge-m3 | Set v2 (208, validación) | 100 → **0**/154 | 80 → 0 | 43,54 → 0,77 [-51,96; -32,56] | 23,1% → 75,0% | 6,7% de 30 | 0,994 |
| gemma2 | Gold (40) | 0 → **0**/8 | 0 → 0 | 0,17 → 0,38 [0,07; 0,33] | 17,5% → 37,5% | 11,1% de 18 | 1,000 |
| gemma2 | Set v1 (301) | 0 → **0**/150 | 0 → 0 | 0,14 → 0,22 [0,03; 0,16] | 17,3% → 25,2% | 0,0% de 60 | 1,000 |
| gemma2 | Set v2 (208, validación) | 100 → **14**/154 | 80 → 14 | 43,54 → 7,92 [-44,03; -25,92] | 23,1% → 69,2% | 26,7% de 30 | 0,917 |

## Dejando un criterio afuera (M6, mismo τ, Urgentes de v1 y v2)

| Modelo | U1 | U2 | U3 | U4 | U5 | U6 | U7 |
|---|---|---|---|---|---|---|---|
| potion | 100,0% → 100,0% | 100,0% → 97,4% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% | 100,0% → 100,0% |
| e5-small | 100,0% → 95,7% | 97,4% → 92,3% | 100,0% → 92,5% | 97,7% → 88,6% | 96,6% → 96,6% | 100,0% → 88,6% | 100,0% → 100,0% |
| e5-base | 100,0% → 100,0% | 97,4% → 94,9% | 100,0% → 90,6% | 97,7% → 95,5% | 96,6% → 96,6% | 100,0% → 95,5% | 100,0% → 100,0% |
| bge-m3 | 100,0% → 41,3% | 94,9% → 56,4% | 100,0% → 20,8% | 100,0% → 88,6% | 93,1% → 24,1% | 100,0% → 9,1% | 100,0% → 38,6% |
| gemma2 | 100,0% → 78,3% | 97,4% → 35,9% | 100,0% → 35,8% | 81,8% → 43,2% | 100,0% → 41,4% | 81,8% → 9,1% | 100,0% → 88,6% |

Cada celda: Urgentes del criterio sobre τ con todos los prototipos → sin los prototipos de ese criterio (n = U1 46, U2 39, U3 53, U4 44, U5 29, U6 44, U7 44).

## Secundario declarado: margen (s_U − coseno con Preferente y Regular)

| Modelo | τ | Revisión en las 120 | M1 | M2 | Urgentes perdidas v2 | Revisión v2 |
|---|---|---|---|---|---|---|
| potion | -Infinity | 80,0% | sí | no | 0/154 | 86,5% |
| e5-small | 0,005 | 79,2% | no | no | 4/154 | 78,4% |
| e5-base | 0,011 | 77,5% | no | no | 3/154 | 80,8% |
| bge-m3 | 0,039 | 25,0% | sí | sí | 0/154 | 72,6% |
| gemma2 | 0,025 | 18,3% | no | sí | 9/154 | 68,3% |

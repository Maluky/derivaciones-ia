# D24 · Revisión humana en el embudo (G1 y G2)

Generado por `node evaluacion/evaluar_d24.ts`. Pre-registro en `protocolo/registro.md`.

| Conjunto | Sistema | Costo | Urgente → Regular | Urgentes perdidos | Revisión | Violan lo prohibido |
|---|---|---|---|---|---|---|
| 40 etiquetadas | Embudo D18 | 0 | 0 | 0 | 0% | 0 |
| | **Embudo D24** | 0,1 | 0 | 0 | 10% | 0 |
| | Regla sola, antes | 0,17 | 0 | 0 | 17,5% | 0 |
| | Regla sola con G2 | 0,2 | 0 | 0 | 20% | 0 |
| 120 derivaciones | Embudo D18 | 0 | 0 | 0 | 0% | 0 |
| | **Embudo D24** | 0,1 | 0 | 0 | 10% | 0 |
| | Regla sola, antes | 0,17 | 0 | 0 | 17,5% | 0 |
| | Regla sola con G2 | 0,2 | 0 | 0 | 20% | 0 |
| v1 (301) | Embudo D18 | 0 | 0 | 0 | 1,7% | 1 |
| | **Embudo D24** | 0 | 0 | 0 | 3% | 0 |
| | Regla sola, antes | 0,14 | 0 | 0 | 17,3% | 0 |
| | Regla sola con G2 | 0,15 | 0 | 0 | 18,6% | 0 |
| v1 borde (10) | Embudo D18 | 0 | 0 | 0 | 30% | 1 |
| | **Embudo D24** | 0 | 0 | 0 | 40% | 0 |
| | Regla sola, antes | 0,2 | 0 | 0 | 60% | 0 |
| | Regla sola con G2 | 0,2 | 0 | 0 | 60% | 0 |
| v2 (208) | Embudo D18 | 0,1 | 0 | 1 | 0% | 1 |
| | **Embudo D24** | 0,16 | 0 | 1 | 6,7% | 1 |
| | Regla sola, antes | 43,54 | 80 | 100 | 23,1% | 100 |
| | Regla sola con G2 | 38,49 | 70 | 90 | 33,7% | 90 |

El costo cuenta solo los casos con urgencia esperada (las 120 tienen 40 con etiqueta).

## Criterios pre-registrados

- ✔ 0 Urgente → Regular en 40, v1 y v2
- ✔ Urgentes perdidos ≤ D18 (0 / 0 / 1)
- ✔ Revisión ≤ 25% en 40, v1, v2 y 120
- ✔ 0 violaciones de lo prohibido en los 10 borde
- ✔ Costo en las 40 ≤ 0,17

**Veredicto: cumple.**

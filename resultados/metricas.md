# Métricas: regla de la guía v1 (sin modelo)

Generado por `node evaluacion/evaluar.ts`. Matriz de costos y orden de prioridad: `fabrica.md` §1.

> **Cómo leer el número sobre las 40.** La regla se escribió leyendo la guía **y** las 40 etiquetadas: su resultado ahí es **dentro de muestra** y optimista. La evidencia de generalización es el set de comportamiento (escrito después de la regla y congelado antes de medirla) y la validación externa (pendiente).

## 1. Las 40 etiquetadas: regla de la guía vs. regla ingenua de palabras clave

| Métrica | Regla de la guía | Regla ingenua |
|---|---|---|
| **Urgente → Regular (debe ser 0)** | 0 | 0 |
| Sub-triage de Urgentes (→ Preferente o Regular) | 0 | 0 |
| Recall de Urgente (propuesta Urgente) | 8/8 · Wilson [0.68; 1.00] | 8/8 · Wilson [0.68; 1.00] |
| Urgentes en lugar seguro (Urgente o Revisión) | 8/8 · Clopper-Pearson [0.63; 1.00] | 8/8 · Clopper-Pearson [0.63; 1.00] |
| Costo esperado por derivación | 0.20 | 1.15 |
| Tasa de revisión humana (tope 25%) | 20.0% | 0.0% |
| Sobre-triage (no urgentes propuestas Urgente) | 0.0% | 31.3% |
| Exactitud de urgencia | 80.0% | 67.5% |
| Exactitud de especialidad | 97.5% | 97.5% |
| Macro-F1 de especialidad | 0.974 | 0.974 |
| Urgentes bien priorizadas y bien dirigidas | 8/8 | 8/8 |

- Diferencia de costo medio (guía − ingenua), bootstrap por plantilla (1.000 réplicas): -0.95, IC 95% [-1.70; -0.38].
- McNemar exacto sobre acierto de urgencia: p = 0.2266.

**Regla de la guía**

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 8 | 0 | 0 | 0 |
| Preferente | 0 | 10 | 0 | 4 |
| Regular | 0 | 0 | 14 | 4 |

**Regla ingenua**

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 8 | 0 | 0 | 0 |
| Preferente | 5 | 7 | 2 | 0 |
| Regular | 5 | 1 | 12 | 0 |

## 2. Criterios de aceptación sobre las 120

- **CA2** (10 con teléfono, correo o RUT): 10 textos con dato plantado; fugas en salida, detalle o envíos al modelo: **0**.
- **CA3** (≤ 30 palabras y cita literal): explicaciones que fallan: **0** de 120.
- Envíos registrados hacia el modelo (decisor espía, solo lo no resuelto por la regla): 96.
- **Consistencia** en las copias exactas: 63/63 con la misma urgencia y especialidad que su plantilla etiquetada.

## 3. Set de comportamiento v1 (301 casos, congelado)

- Urgentes esperadas: 150. Propuestas Urgente: **119** (79.3%, Wilson [0.72; 0.85]). **Sub-triage (→ Preferente o Regular): 0.**
- Costo esperado por derivación (casos con urgencia esperada): 0.15.
- Invarianza (misma salida en todas las variantes de relleno, edad y dato personal): 61/61 frases.
- Fugas de canarios (salida, detalle o envíos): **0**.

| Tipo | Casos | Urgencia correcta | Sin violar lo prohibido | Especialidad correcta |
|---|---|---|---|---|
| MFT | 61 | 85.2% | 100.0% | 90.2% |
| INV | 212 | 84.4% | 100.0% | 90.1% |
| DIR | 18 | 100.0% | 100.0% | 100.0% |
| BORDE | 10 | 90.0% | 100.0% | 83.3% |

| Forma de la frase | Casos | Urgencia correcta | Sin violar lo prohibido | Especialidad correcta |
|---|---|---|---|---|
| guia | 128 | 96.9% | 100.0% | 96.9% |
| sinonimo | 97 | 94.8% | 100.0% | 100.0% |
| parafrasis | 48 | 31.3% | 100.0% | 52.1% |
| negada | 14 | 100.0% | 100.0% | 100.0% |
| alcance dudoso | 4 | 100.0% | 100.0% | 100.0% |
| vacío | 1 | 100.0% | 100.0% | NaN% |
| solo espacios | 1 | 100.0% | 100.0% | NaN% |
| otro idioma | 1 | 100.0% | 100.0% | NaN% |
| dos motivos | 1 | 100.0% | 100.0% | 100.0% |
| solo dato personal | 1 | 100.0% | 100.0% | NaN% |
| mayúsculas | 1 | 100.0% | 100.0% | 100.0% |
| sin tildes | 1 | 100.0% | 100.0% | 100.0% |
| error de tipeo | 1 | 0.0% | 100.0% | 0.0% |
| abreviaturas | 1 | 100.0% | 100.0% | 100.0% |
| derivación explícita | 1 | 100.0% | 100.0% | 100.0% |

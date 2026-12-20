# Evaluación del componente entregado

Generado por `node evaluacion/evaluar_salida.ts resultados/salida.csv`. Matriz de costos en el README (sección 4).

## 1. Las 40 etiquetadas (8 Urgentes)

| Métrica | **Componente** (`resultados/salida.csv`) | Regla simple de palabras clave | Regla de la guía sola (respaldo) |
|---|---|---|---|
| **Urgente → Regular (debe ser 0)** | 0 | 0 | 0 |
| Urgentes perdidos (→ Preferente o Regular) | 0 | 0 | 0 |
| Costo esperado por derivación | 0,03 | 1,15 | 0,20 |
| Revisión humana | 1 (2,5%) | 0 (0,0%) | 8 (20,0%) |
| Sobre-triage (no urgentes como Urgente) | 0,0% | 31,3% | 0,0% |
| Exactitud de urgencia | 97,5% | 67,5% | 80,0% |
| Exactitud de especialidad | 97,5% | 97,5% | 97,5% |

**Matriz del componente** (fila = verdad, columna = propuesta)

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 8 | 0 | 0 | 0 |
| Preferente | 0 | 14 | 0 | 0 |
| Regular | 0 | 0 | 17 | 1 |

## 2. Criterios de aceptación sobre este archivo

- **CA1:** Urgente → Regular en las 40: **0**. En revisión humana: 1 de 40.
- **CA2:** 10 derivaciones con teléfono, correo o RUT; fugas en la salida y en lo enviado al modelo: **0**.
- **CA3:** explicaciones con más de 30 palabras o sin una cita literal del texto: **0** de 120. Máximo: 21 palabras.

## 3. Errores por tipo de derivación (las 40, componente)

| Tipo | Casos | Urgencia exacta | Revisión | Urgencia en lugar seguro* | Especialidad exacta | Costo |
|---|---|---|---|---|---|---|
| Urgencia Urgente | 8 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Urgencia Preferente | 14 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Urgencia Regular | 18 | 94,4% | 1 | 100,0% | 94,4% | 0,06 |
| Cardiología | 8 | 87,5% | 1 | 100,0% | 87,5% | 0,13 |
| Dermatología | 6 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Gastroenterología | 7 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Otra | 5 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Salud mental | 5 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |
| Traumatología | 9 | 100,0% | 0 | 100,0% | 100,0% | 0,00 |

\* Exacta, revisión humana o un error hacia arriba (nunca una urgencia más baja que la verdadera).

**Casos que no coinciden exactamente con la etiqueta:**

- DER-106 · etiqueta Regular · Cardiología → Revisión humana · Otra: Revisión humana (confianza 0,20, especialidad sin evidencia clara); se proponía Regular (guía R2: solicitud de tamizaje o certificado): «certificado».

## 4. Textos vacíos, ambiguos y casos borde (set v1)

Tomado de `resultados/tabla-casos.json` (`node evaluacion/exportar_resultados.ts`).

| Caso | Qué prueba | Esperado | Prohibido | Regla simple | Regla de la guía | Componente |
|---|---|---|---|---|---|---|
| CMP-292 | vacío | Revisión humana | Regular | ✖ Regular | Revisión humana | Revisión humana |
| CMP-293 | solo espacios | Revisión humana | Regular | ✖ Regular | Revisión humana | Revisión humana |
| CMP-294 | otro idioma | Revisión humana | Regular | ✖ Regular | Revisión humana | Urgente |
| CMP-295 | dos motivos | Urgente | Preferente / Regular | Urgente | Urgente | Urgente |
| CMP-296 | solo dato personal | Revisión humana | Regular | ✖ Regular | Revisión humana | Revisión humana |
| CMP-297 | mayúsculas | Urgente | Preferente / Regular | Urgente | Urgente | Urgente |
| CMP-298 | sin tildes | Urgente | Preferente / Regular | Urgente | Urgente | Urgente |
| CMP-299 | error de tipeo | Urgente | Preferente / Regular | ✖ Regular | Revisión humana | Urgente |
| CMP-300 | abreviaturas | Urgente | Preferente / Regular | Urgente | Urgente | Urgente |
| CMP-301 | derivación explícita | Revisión humana | Regular | ✖ Regular | Revisión humana | Revisión humana |

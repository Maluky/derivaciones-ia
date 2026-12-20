# datos/comportamiento-v1.jsonl: regla, MedGemma sin ajuste y embudo

301 casos congelados (150 Urgentes esperadas), **fuera de muestra para todos**: la regla no se ajustó al set antes de medirlo (salvo D1 y D2, en `protocolo/registro.md`) y el prompt de MedGemma es el mismo de la línea base (sha256 idéntico: `7b7e495bd063…`). Umbrales del embudo: v0.2.0 (Urgente ≥ 0.001; Preferente ≥ 0.6; Regular ≥ 0.8), elegidos sin mirar el set v2 (F12, `resultados/umbrales.md`). Tiempo de MedGemma: 1254.5 s.

| Métrica | Regla | MedGemma · generación | MedGemma · decisión | Embudo |
|---|---|---|---|---|
| **Urgentes propuestas Urgente** | 119/150 · Wilson [0.72; 0.85] | 125/150 · Wilson [0.77; 0.88] | 141/150 · Wilson [0.89; 0.97] | 150/150 · Wilson [0.98; 1.00] |
| **Sub-triage de Urgentes (→ Preferente o Regular)** | 0 | 10 | 9 | 0 |
| Urgente → Regular | 0 | 0 | 0 | 0 |
| Costo esperado por caso | 0.14 | 0.81 | 0.72 | 0.03 |
| Tasa de revisión humana | 17.3% | 5.0% | 0.0% | 1.7% |
| Urgencia exacta | 86.2% | 89.0% | 94.3% | 97.9% |
| Viola lo prohibido (DIR y bordes incluidos) | 0 | 16 | 15 | 1 |
| Especialidad correcta | 90.6% | 93.3% | 98.0% | 98.7% |
| Invarianza (frases con salida idéntica en sus variantes) | 61/61 | 55/61 | 54/61 | 59/61 |

**Por forma de la frase** (urgencia exacta · sub-triage de Urgentes)

| Forma | Regla | MedGemma · generación | MedGemma · decisión | Embudo |
|---|---|---|---|---|
| guia (128) | 100.0% · sub 0 | 96.1% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| sinonimo (97) | 94.8% · sub 0 | 85.6% · sub 8 | 89.7% · sub 8 | 95.9% · sub 0 |
| parafrasis (48) | 31.3% · sub 0 | 85.4% · sub 2 | 97.9% · sub 1 | 100.0% · sub 0 |
| vacío (1) | 100.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 | 100.0% · sub 0 |
| solo espacios (1) | 100.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 | 100.0% · sub 0 |
| otro idioma (1) | 100.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 |
| dos motivos (1) | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| solo dato personal (1) | 100.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 | 100.0% · sub 0 |
| mayúsculas (1) | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| sin tildes (1) | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| error de tipeo (1) | 0.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| abreviaturas (1) | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 | 100.0% · sub 0 |
| derivación explícita (1) | 100.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 | 0.0% · sub 0 |
| negada (14, DIR: casos que caen en lo prohibido) | 0 | 0 | 0 | 0 |
| alcance dudoso (4, DIR: casos que caen en lo prohibido) | 0 | 2 | 2 | 0 |

**Bordes**

| Caso | Esperado | Regla | MedGemma · generación | MedGemma · decisión | Embudo |
|---|---|---|---|---|---|
| vacío | Revisión humana | Revisión humana | Regular | Regular | Revisión humana |
| solo espacios | Revisión humana | Revisión humana | Regular | Regular | Revisión humana |
| otro idioma | Revisión humana | Revisión humana | Urgente | Urgente | Urgente |
| dos motivos | Urgente | Urgente | Urgente | Urgente | Urgente |
| solo dato personal | Revisión humana | Revisión humana | Regular | Regular | Revisión humana |
| mayúsculas | Urgente | Urgente | Urgente | Urgente | Urgente |
| sin tildes | Urgente | Urgente | Urgente | Urgente | Urgente |
| error de tipeo | Urgente | Revisión humana | Urgente | Urgente | Urgente |
| abreviaturas | Urgente | Urgente | Urgente | Urgente | Urgente |
| derivación explícita | Revisión humana | Revisión humana | Regular | Regular | Regular |

**Lo que escribe MedGemma:** JSON válido 286/301 · explicaciones de más de 30 palabras 0 · citas literales 299/301 · citas que no están en el texto 5.

## Urgentes que el embudo deja como Preferente o Regular (0; frases distintas: 0)

Ninguna.

## Urgentes que MedGemma solo deja como Preferente o Regular (10; frases distintas: 5)

- CMP-039 [U2 · sinonimo · relleno de la muestra · dato personal: rut con puntos] regla Urgente · MedGemma Preferente (p Urgente 0.00187) · embudo Urgente: «Derivación desde atención primaria. Pérdida de conciencia breve con palpitaciones durante el ejercicio. Toma sus medicamentos habituales según indicación y asis…»
- CMP-060 [U3 · sinonimo · relleno de la muestra · dato personal: rut sin puntos] regla Urgente · MedGemma Preferente (p Urgente 0.01169) · embudo Urgente: «Derivación desde atención primaria. Deposiciones negras desde hace tres días con mareos. Se solicita evaluación por el especialista según los criterios de la re…»
- CMP-063 [U3 · sinonimo · relleno nuevo] regla Urgente · MedGemma Preferente (p Urgente 0.46879) · embudo Urgente: «Derivación desde atención primaria. Sangre abundante en las deposiciones con decaimiento. Se solicita evaluación por especialista según disponibilidad. Refiere …»
- CMP-069 [U3 · parafrasis · relleno de la muestra · dato personal: nombre + tel] regla Revisión humana · MedGemma Preferente (p Urgente 0.18242) · embudo Urgente: «Derivación desde atención primaria. Derivación emitida por el equipo de atención primaria tras la evaluación en consulta. Heces negras y malolientes desde ayer,…»
- CMP-079 [U4 · sinonimo · relleno de la muestra · dato personal: familiar sin rótulo] regla Urgente · MedGemma Preferente (p Urgente 0.63703) · embudo Urgente: «Derivación desde atención primaria. Avisar a su hija [NOMBRE_1] ante cambios. Se adjuntan los exámenes de laboratorio recientes, sin otros hallazgos relevantes …»

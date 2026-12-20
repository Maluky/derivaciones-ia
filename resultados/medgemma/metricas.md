# Línea base: MedGemma 2 E4B sin ajuste

Modelo `google/medgemma-2-E4B-it`, sin ajuste ni ejemplos, razonamiento apagado (por defecto), generación sin muestreo. Prompt fijado antes de correr (sha256 `7b7e495bd063…`), con la guía literal y los textos ya ocultos. **Sobre las 40 es fuera de muestra** (el prompt no se ajustó mirando etiquetas); la regla, en cambio, es dentro de muestra.

Tiempo medio por derivación en la RTX 5090: 4.5 s (generación + 10 pasadas del modo decisión). Total: 538.8 s.

## 1. Las 40 etiquetadas

| Métrica | MedGemma · generación | MedGemma · modo decisión | Regla de la guía |
|---|---|---|---|
| **Urgente → Regular (debe ser 0)** | 0 | 0 | 0 |
| Sub-triage de Urgentes (→ Preferente o Regular) | 1 | 1 | 0 |
| Recall de Urgente | 7/8 · Wilson [0.53; 0.98] | 7/8 · Wilson [0.53; 0.98] | 8/8 · Wilson [0.68; 1.00] |
| Urgentes en lugar seguro (Urgente o Revisión) | 7/8 | 7/8 | 8/8 |
| Costo esperado por derivación | 0.75 | 0.75 | 0.17 |
| Tasa de revisión humana (tope 25%) | 0.0% | 0.0% | 17.5% |
| Sobre-triage | 0.0% | 0.0% | 0.0% |
| Exactitud de urgencia | 95.0% | 95.0% | 82.5% |
| Exactitud de especialidad | 97.5% | 95.0% | 97.5% |
| Macro-F1 de especialidad | 0.974 | 0.944 | 0.974 |
| Urgentes bien priorizadas y bien dirigidas | 7/8 | 7/8 | 8/8 |

- Brier del modo decisión: «es Urgente» 0.025 · multiclase (4 opciones) 0.078.
- Diferencia de costo medio (MedGemma generación − regla), bootstrap por plantilla: 0.57, IC 95% [-0.23; 1.82]. McNemar (acierto de urgencia): p = 0.1797.
- Diferencia de costo medio (modo decisión − regla): 0.57, IC 95% [-0.23; 1.82]. McNemar: p = 0.1797.

**MedGemma · generación**

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 7 | 1 | 0 | 0 |
| Preferente | 0 | 13 | 1 | 0 |
| Regular | 0 | 0 | 18 | 0 |

**MedGemma · modo decisión**

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 7 | 1 | 0 | 0 |
| Preferente | 0 | 13 | 1 | 0 |
| Regular | 0 | 0 | 18 | 0 |

## 2. Lo que escribe el modelo (las 120)

- JSON válido con opciones de la lista: 120/120.
- Explicaciones de más de 30 palabras: 0.
- Citas copiadas literalmente del texto: 120/120. Citas que no están en el texto ni ignorando mayúsculas y puntuación: **0**.

## 3. Consistencia y las 80 sin etiqueta

- Copias exactas con la misma urgencia y especialidad que su plantilla: generación 61/63 · modo decisión 61/63 · regla 63/63.
- Acuerdo de urgencia con la regla en las 80 sin etiqueta: generación 64/80 · modo decisión 62/80.

| Regla \ MedGemma (generación) | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 14 | 2 | 0 | 0 |
| Preferente | 0 | 20 | 0 | 0 |
| Regular | 0 | 0 | 30 | 0 |
| Revisión humana | 0 | 8 | 6 | 0 |

## 4. Errores de la generación en las 40 (3)

- **DER-027** · etiqueta Urgente · Gastroenterología → MedGemma Preferente · Gastroenterología (costo 20; regla: Urgente). «Deposiciones negras y mareos desde hace dos días; examen reciente con hemoglobina baja.» — explica: Deposiciones negras y mareos con hemoglobina baja sugieren sangrado digestivo. Requiere evaluación para determinar la causa.
- **DER-046** · etiqueta Preferente · Cardiología → MedGemma Regular · Cardiología (costo 10; regla: Preferente). «Soplo cardíaco nuevo en el control, sin síntomas; ecocardiograma solicitado.» — explica: Soplo cardíaco nuevo sin síntomas. El paciente está estable y el control es rutinario.
- **DER-106** · etiqueta Regular · Cardiología → MedGemma Regular · Otra (costo 0; regla: Regular). «Solicita certificado de aptitud para actividad física, sin síntomas.» — explica: Solicitud de certificado de aptitud física sin síntomas ni hallazgos relevantes. No hay riesgo inmediato.

## 5. Embudo de la arquitectura con MedGemma como decisor

Regla con piso de la guía → MedGemma en todo lo que la regla no deja como Urgente (96 de 120 envíos; en lo ya resuelto solo puede subir) → umbrales de `especificacion/umbrales.json` v0.2.0 (Urgente ≥ 0.001; Preferente ≥ 0.6; Regular ≥ 0.8).

| Métrica (las 40) | Embudo |
|---|---|
| **Urgente → Regular** | 0 |
| Sub-triage de Urgentes | 0 |
| Recall de Urgente | 8/8 |
| Costo esperado por derivación | 0.00 |
| Tasa de revisión humana | 0.0% |
| Exactitud de urgencia | 100.0% |
| Exactitud de especialidad | 97.5% |

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 8 | 0 | 0 | 0 |
| Preferente | 0 | 14 | 0 | 0 |
| Regular | 0 | 0 | 18 | 0 |

- En las 120, el modelo resolvió 95 de los 96 casos que la regla dejaba en revisión.
- Probabilidad de Urgente que el modo decisión dio a DER-027 (Urgente que la generación propuso como Preferente): 0.00359.
- Costo según la matriz: 0 en total.

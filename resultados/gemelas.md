# Las 80 sin etiqueta, medidas contra su gemela etiquetada

Generado por `node evaluacion/gemelas.ts`.

## 1. Qué hay en las 80

- Cada texto tiene **una sola oración clínica**; el resto es relleno administrativo (13 oraciones que se repiten en 20 o más textos) y, en 10 textos, una oración con datos personales.
- Oraciones clínicas distintas en las 120: **49**. Las 40 etiquetadas tienen 40 distintas.
- La regla de la guía encuentra un criterio en **39 de 49** oraciones clínicas; en las otras 10 la guía no alcanza (o solo ve una alarma incompleta) y decide el modelo.
- De las 80: **63 gemelas exactas** (repiten literalmente la oración clínica de una etiquetada) y **17 variantes** (9 oraciones que solo cambian números o el lado). Sin gemela: 0.
- **Supuesto:** la etiqueta oculta de cada una es la de su gemela. No se puede verificar; las variantes podrían justificar otra respuesta («4 kg en dos meses» ≠ «en tres meses»).

## 2. Resultado por sistema (80 con gemela)

| Sistema | Urgencia igual a la gemela | Urgente → Regular | Urgentes perdidos | Revisión | Costo | Especialidad igual | Responde igual que a su gemela |
|---|---|---|---|---|---|---|---|
| Componente (salida.csv) | 78/80 | 0 | 0 | 2 | 0,03 | 78/80 | 80/80 |
| Embudo sin puertas de revisión (D18) | 80/80 | 0 | 0 | 0 | 0,00 | 78/80 | 80/80 |
| MedGemma solo (sin razonar) | 78/80 | 0 | 2 | 0 | 0,50 | 78/80 | 78/80 |
| Regla de la guía sola | 64/80 | 0 | 0 | 16 | 0,20 | 78/80 | 80/80 |
| Regla simple (palabras clave) | 54/80 | 0 | 0 | 0 | 1,15 | 78/80 | 80/80 |

Por tipo de gemela (urgencia igual): Componente (salida.csv): exactas 61/63, variantes 17/17; Embudo sin puertas de revisión (D18): exactas 63/63, variantes 17/17; MedGemma solo (sin razonar): exactas 63/63, variantes 15/17; Regla de la guía sola: exactas 53/63, variantes 11/17; Regla simple (palabras clave): exactas 46/63, variantes 8/17.

## 3. Casos del componente que no coinciden con su gemela

- DER-013 (exacta de DER-106: Regular · Cardiología) → Revisión humana · Otra: Revisión humana (confianza 0,20, especialidad sin evidencia clara); se proponía Regular (guía R2: solicitud de tamizaje o certificado): «certificado».
- DER-064 (exacta de DER-106: Regular · Cardiología) → Revisión humana · Otra: Revisión humana (confianza 0,20, especialidad sin evidencia clara); se proponía Regular (guía R2: solicitud de tamizaje o certificado): «certificado».

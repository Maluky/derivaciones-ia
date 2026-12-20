# Revisión de supuestos hasta el mejor sistema (embudo regla → MedGemma)

16-12-2026. Cada supuesto va con la evidencia que lo sostiene o lo debilita, medida en el estado actual del sistema: umbrales v0.2.0, A2 y B4. Estos son los estados posibles:

- **Sostenido:** hay evidencia a favor.
- **Débil:** hay evidencia parcial o en contra.
- **No se cumple:** la medición lo contradice.
- **Decisión:** no se puede verificar con datos; lo decidimos nosotros.

Cifras de base en las 120 derivaciones:

| | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| La regla | 24 | 30 | 45 | 21 |
| El embudo | 24 | 41 | 54 | 1 |

Al modelo se envían 96 casos, y cambia la urgencia en 20.

## 1. Datos y verdad

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 1.1 | Las 40 etiquetas son la verdad. | Vienen del desafío. DER-058 es dudosa (H6) y se dejó como está. | Sostenido |
| 1.2 | El gold mide el aporte del modelo a la urgencia. | La regla marca Urgente los 8 Urgentes del gold. Ninguna decisión de urgencia del gold depende del modelo: solo las 7 revisiones de la regla, que resuelve bien (7 de 7). | **Débil**: el gold no puede distinguir umbrales de urgencia; por eso F12 dio costo 0 en toda la grilla. |
| 1.3 | Las 40 representan a las 80 y a lo que evalúa el jurado. | Las plantillas se repiten entre las 40 y las 80. No hay más evidencia. | Débil, sin verificar |
| 1.4 | Los sets v1 y v2 representan errores reales. | Los escribió el mismo autor que la regla. El v2 se escribió conociendo B3. Después de C1, el v2 dejó de ser independiente para F13. | Débil: hace falta un tercero (fase D) |
| 1.5 | Las urgencias esperadas de los sets son la lectura correcta de la guía. | Son lectura nuestra, sin clínico. Está pendiente pedirle 30 casos al médico. | Decisión, sin verificar |

## 2. Costos y regla de aceptación

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 2.1 | La matriz de costos (Urgente → Regular = 100, Urgente → Preferente = 20, revisión = 1) refleja el daño. | La aprobó el autor. En F12, la elección de umbrales no cambia con 6 matrices distintas, pero eso pasa porque el gold no discrimina (1.2). | Decisión |
| 2.2 | La revisión humana cuesta lo mismo en todos los casos, y el único límite es el tope de 25%. | No modelamos la capacidad de quien revisa. | Decisión |
| 2.3 | Los grupos del bootstrap son independientes. | El v1 tiene 71 grupos y el v2 104, pero los grupos comparten plantillas y frases de alarma. El n efectivo es menor, así que los intervalos son optimistas. | Débil |

## 3. La regla

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 3.1 | Los sinónimos de `guia.json` (origen «sinonimo») son correctos. | Son interpretación nuestra y ningún clínico los revisó. | Decisión, sin verificar |
| 3.2 | Una negación incierta («sin fiebre y dolor de pecho») cuenta como afirmada. | Se eligió así por seguridad. Los tests de alcance dudoso pasan. | Sostenido |
| 3.3 | Un disparador léxico («sin», «no», «niega»…) basta para detectar la negación. | B5: «no puede controlar la orina» o «no quiere seguir viviendo» no completan su criterio. Esos casos van a revisión: no se pierden, pero quedan mal resueltos. | **No se cumple** para la pseudo-negación (riesgo bajo) |
| 3.4 | Una señal de alarma sin criterio completo debe ir a Revisión humana. | La guía dice «ante la duda, revisión». En el embudo el modelo solo puede subir estos casos a Urgente, nunca bajarlos. | Sostenido |

## 4. MedGemma (modo decisión)

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 4.1 | El prompt cero-ejemplos, fijado sin mirar etiquetas, da resultados fuera de muestra. | Se registró con sha256 antes de correr. | Sostenido |
| 4.2 | Aplicar softmax sobre la log-probabilidad **sumada** de cada opción da una probabilidad comparable entre opciones. | Las opciones tienen distinto número de tokens y la suma castiga a las largas. MedGemma **nunca** elige «Revisión humana»: su p máxima en las 120 es 1,8·10⁻⁴. La opción de revisión del modelo, en la práctica, no existe. | **No se cumple** como probabilidad; sirve como ranking |
| 4.3 | Una p(Urgente) muy chica sigue siendo informativa: el umbral es 0,001. | En los no urgentes del v1, la mediana de p(U) es 4·10⁻⁵ y solo 5 de 133 pasan 0,001. Funciona como ranking, pero las p se guardan redondeadas a 5 decimales y no están calibradas. | Débil: es un orden relativo, no una probabilidad |
| 4.4 | La especialidad se lee condicionada a la urgencia elegida. | Fue una decisión de diseño. La especialidad acierta 97,5% en el gold. | Sostenido |
| 4.5 | MedGemma solo ve texto oculto. | Se cumple con `ocultar()` más la guardia, y hay tests de privacidad. Falta la validación externa (MEDDOCAN). | Sostenido en lo nuestro, sin validar afuera |

## 5. El embudo

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 5.1 | La regla es un piso: el modelo solo sube. | Por diseño, desde A2. No hay ningún Urgente → Regular en el gold, el v1 ni el v2. | Sostenido |
| 5.2 | Si la regla no encuentra criterio, eso **no** es «duda», y el modelo puede decidir. | En las 120, 20 de las 21 revisiones de la regla son «sin criterio» y el modelo las pasa a Regular (9) o a Preferente (11). En las 7 que tienen etiqueta, acierta 7 de 7. La revisión humana cae a 1 de 120 (0,8%). | **Decisión con riesgo de lectura:** la guía dice «ante la duda, revisión», y el sistema casi nunca duda. Hay que justificarlo en el README o devolver a revisión los casos con baja confianza. **Actualización 20-12 (D24):** se cambió la decisión. Si no hay criterio y el modelo dice Regular, va a revisión (G1), igual que lo Preferente o Regular con confianza < 0,5 (G2): 12 de 120 a revisión. **Actualización 20-12 (D25):** G1 se acotó a los textos sin descripción clínica (hallazgo inespecífico afirmado o casi sin texto); con un diagnóstico nombrado, el modelo puede afirmar Regular. Quedan 3 de 120 a revisión, todos por G2. |
| 5.3 | El umbral de Urgente (0,001) está calibrado para la población que decide. | El conformal del v1 se apoyó en 26 Urgentes «sin criterio» (paráfrasis, tipeos), con p(U) mínima de 0,18. Pero las mezclas, donde la regla resuelve Regular o Preferente **por criterio**, no existen fuera del v2. Ahí el contexto baja p(U) por debajo de 0,001: quedan 4 Urgentes perdidos en el v2. | **Débil:** el umbral es el mínimo de la grilla, elegido por desempate, y lo validó solo el v2 |
| 5.4 | La cota conformal vale para textos nuevos. | Exige que los textos sean intercambiables. El v2 muestra que no lo son. | **No se cumple:** es una cota condicional |
| 5.5 | El tope de 25% de revisión es una restricción activa. | El embudo revisa el 0,8% de las 120. | No se cumple: nunca restringe. Con D24, el 10% de las 120: sigue sin restringir. |
| 5.6 | Si la regla está dudosa (confianza < 0,6), la especialidad del modelo es mejor. | La especialidad sube de 97,3% a 98,7% en el v1. | Sostenido |

## 6. Lo que viene después del embudo (C1 a C2b)

| # | Supuesto | Evidencia | Estado |
|---|---|---|---|
| 6.1 | Quitar lo negado antes de vectorizar protege contra la confusión de negaciones (`fabrica.md`, F13). | Borró «no quiere seguir viviendo» (D9). Leer la negación dentro del vector funciona mejor (D10). | **No se cumple** |
| 6.2 | El umbral de F13 se puede calibrar con los Urgentes del gold y del v1. | La población que importa (Urgentes que la regla deja en Preferente o Regular) es 0 fuera del v2. Es el mismo problema que en 5.3. | **No se cumple** |
| 6.3 | **El maestro del estudiante es bge-m3** (coseno más la sonda). | `fabrica.md` (F7) y `arquitectura.md` dicen que el estudiante lo entrena **el maestro del sistema**. El mejor sistema medido es el embudo con MedGemma, no bge-m3. Lo cambié sin registrarlo como desviación. | **Error de planteamiento (D11).** Corrección propuesta abajo. |

## Qué cambia

1. **Estudiante bien planteado (corrige 6.3).** Las entradas son los embeddings de cada texto o chunk. Las etiquetas son las **salidas del embudo**: la urgencia y especialidad finales, y p(U) de MedGemma. Esas etiquetas se calculan sobre textos que no se usan para evaluar: las 80 derivaciones sin etiqueta y las 1.931 frases generadas, a las que hay que correrles MedGemma, unos minutos. La medida principal es cuánto se parece el estudiante al embudo y cuánto cuesta en el gold, el v1 y el v2. Se pre-registra como D12.
2. **Lo que hay que decir o arreglar en la entrega:**
   - 5.2: justificar por qué el sistema casi nunca pide revisión, o devolver a revisión los casos de baja confianza.
   - 4.2 y 4.3: llamar a las p «puntajes de ranking», no probabilidades.
   - 5.3 y 5.4: advertir que el umbral no está calibrado para las mezclas.
3. **Datos frescos:** varios supuestos débiles (1.2, 1.4, 5.3, 6.2) solo se resuelven con textos que no escribimos nosotros: las 20 derivaciones del tercero y los 30 casos del médico. Hay que pedirlos ya.
